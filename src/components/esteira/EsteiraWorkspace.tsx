import { AlertTriangle, ChevronLeft, ChevronRight, Loader2, RefreshCw, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type {
  EsteiraActionKind,
  EsteiraFilters,
  EsteiraItem,
  EsteiraListResponse,
  EsteiraQueue,
  EsteiraStepCount
} from "../../types/esteira";
import { EsteiraApiError, type EsteiraClient } from "../../lib/esteira/client";
import { countActiveFilters, DEFAULT_FILTERS, stepDisplayName } from "../../lib/esteira/contract";
import { formatInstant, todayInSaoPaulo } from "../../lib/esteira/dates";
import { changeMessage } from "../../lib/esteira/feedback";
import { AUTO_REFRESH_CHECK_MS, shouldAutoRefresh } from "../../lib/esteira/autoRefresh";
import { clearEsteiraLaunch, peekEsteiraLaunch } from "../../lib/esteira/launch";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import { PageHeader } from "../ui/PageHeader";
import {
  ActiveFilterChips,
  FilterFields,
  idleFilterLabel,
  MobileFilterButton,
  MoreFiltersButton,
  QueueBar,
  type ActiveChip,
  type OwnerOption
} from "./EsteiraControls";
import {
  AccessDenied,
  AwaitingFirstSync,
  EmptyPortfolio,
  LoadFailure,
  NoResults,
  QueueClear,
  SessionExpired
} from "./EsteiraStates";
import { QUEUE_LABELS } from "./esteiraUi";
import { ListSkeleton, WorkItemCards, WorkItemTable } from "./WorkItemList";
import { ColumnPicker, SpreadsheetView } from "./SpreadsheetView";
import { KanbanBoard } from "./KanbanBoard";
import { ViewSwitcher } from "./ViewSwitcher";
import { listAcrossSteps } from "../../lib/esteira/multiStep";
import { loadColumns, loadView, saveColumns, saveView, type EsteiraView, type SheetColumn } from "../../lib/esteira/viewPrefs";
import { WorkItemDrawer, type ChangeResult } from "./WorkItemDrawer";

export interface EsteiraWorkspaceProps {
  client: EsteiraClient;
  currentUserId: string | null;
  onSessionExpired: () => void;
  /** Muda quando a demonstração troca de perfil ou cenário, forçando nova leitura. */
  reloadSignal?: number;
  banner?: ReactNode;
  demoTools?: (item: EsteiraItem, reload: () => void, refreshList: () => void) => ReactNode;
}

interface Selection {
  item: EsteiraItem;
  mode: EsteiraActionKind | null;
  trigger: HTMLElement | null;
}

const EMPTY_STEPS: EsteiraStepCount[] = ["Prospecção", "Crédito", "Engenharia", "FGTS", "Jurídico", "Finalização"]
  .map((name) => ({ name, id: null, count: 0 }));

function syncDescription(data: EsteiraListResponse | null): string {
  if (!data) return "Carregando a carteira…";
  const sync = data.sync.loan;
  if (!sync?.lastSuccessfulSyncAt) return "Aguardando os primeiros dados do Rauzee.";
  return `Atualizado em ${formatInstant(sync.lastSuccessfulSyncAt)}.`;
}

export function EsteiraWorkspace({ client, currentUserId, onSessionExpired, reloadSignal = 0, banner, demoTools }: EsteiraWorkspaceProps) {
  const [filters, setFilters] = useState<EsteiraFilters>(() => ({ ...DEFAULT_FILTERS, ...peekEsteiraLaunch()?.filters }));
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 300);
  const [cursors, setCursors] = useState<number[]>([0]);
  const [reloadTick, setReloadTick] = useState(0);
  const [data, setData] = useState<EsteiraListResponse | null>(null);
  const [error, setError] = useState<EsteiraApiError | null>(null);
  const [loading, setLoading] = useState(true);
  const [portfolioTotal, setPortfolioTotal] = useState<number | null>(null);
  const [selection, setSelection] = useState<Selection | null>(() => {
    const item = peekEsteiraLaunch()?.item;
    return item ? { item, mode: null, trigger: null } : null;
  });
  useEffect(clearEsteiraLaunch, []);
  const [toast, setToast] = useState<{ id: number; text: string; tone: "ok" | "warn" } | null>(null);
  const [mobileFilters, setMobileFilters] = useState(false);
  const [view, setViewState] = useState<EsteiraView>(() => loadView());
  const [columns, setColumnsState] = useState<SheetColumn[]>(() => loadColumns());
  const [moreFilters, setMoreFilters] = useState(false);
  const [selectedSteps, setSelectedSteps] = useState<string[]>([]);
  const [allSteps, setAllSteps] = useState<EsteiraStepCount[]>(EMPTY_STEPS);
  const setView = useCallback((next: EsteiraView) => {
    setViewState(next);
    saveView(next);
  }, []);
  const setColumns = useCallback((next: SheetColumn[]) => {
    setColumnsState(next);
    saveColumns(next);
  }, []);
  const [refreshFailed, setRefreshFailed] = useState(false);
  /** A próxima leitura é automática: não bloqueia a lista nem troca a tela por um erro passageiro. */
  const backgroundRef = useRef(false);
  const lastReadRef = useRef(Date.now());
  const requestRef = useRef(0);
  const listTopRef = useRef<HTMLDivElement>(null);
  const mobileFilterTrigger = useRef<HTMLElement | null>(null);
  const cursor = cursors[cursors.length - 1];

  // A busca com debounce entra nos filtros do servidor e volta à primeira página.
  useEffect(() => {
    setFilters((current) => (current.q === debouncedSearch ? current : { ...current, q: debouncedSearch }));
    setCursors([0]);
  }, [debouncedSearch]);

  const seenSignal = useRef(reloadSignal);
  useEffect(() => {
    if (seenSignal.current === reloadSignal) return;
    seenSignal.current = reloadSignal;
    setSelection(null);
    setCursors([0]);
    setPortfolioTotal(null);
  }, [reloadSignal]);

  useEffect(() => {
    const controller = new AbortController();
    const request = ++requestRef.current;
    const background = backgroundRef.current;
    backgroundRef.current = false;
    lastReadRef.current = Date.now();
    if (!background) setLoading(true);
    const chosen = allSteps.filter((step) => selectedSteps.includes(step.name));
    const request$ = chosen.length > 1
      ? listAcrossSteps(client, filters, chosen, cursor, controller.signal)
      : client.list(filters, cursor, controller.signal);
    request$
      .then((next) => {
        if (request !== requestRef.current) return;
        // Página esvaziada após uma ação: volta uma página.
        if (!next.items.length && cursor > 0) {
          setCursors((current) => (current.length > 1 ? current.slice(0, -1) : current));
          return;
        }
        setData(next);
        setRefreshFailed(false);
        if (!selectedSteps.length) setAllSteps(next.steps);
        setError(null);
        setLoading(false);
        if (countActiveFilters(filters) === 0 && !selectedSteps.length) setPortfolioTotal(next.counts.all);
      })
      .catch((caught: unknown) => {
        if (caught instanceof DOMException && caught.name === "AbortError") return;
        if (request !== requestRef.current) return;
        const failure = caught instanceof EsteiraApiError ? caught : new EsteiraApiError("network", 0, "Falha de comunicação.");
        setLoading(false);
        if (background && failure.uncertain) setRefreshFailed(true);
        else setError(failure);
      });
    return () => controller.abort();
    // allSteps só muda quando não há etapa escolhida; incluí-lo aqui leria a lista duas vezes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [client, filters, cursor, reloadTick, reloadSignal, selectedSteps]);

  const changeSteps = useCallback((names: string[]) => {
    setSelectedSteps(names);
    const single = names.length === 1 ? allSteps.find((step) => step.name === names[0]) : undefined;
    setFilters((current) => ({ ...current, stepId: single?.id ?? null, stepName: single?.name ?? null }));
    setCursors([0]);
  }, [allSteps]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 6500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const reload = useCallback(() => setReloadTick((tick) => tick + 1), []);

  // A cada cinco minutos, só com a aba visível; ao voltar para a aba, atualiza se já passou o prazo.
  useEffect(() => {
    const check = () => {
      if (!shouldAutoRefresh(document.hidden, lastReadRef.current, Date.now())) return;
      lastReadRef.current = Date.now();
      backgroundRef.current = true;
      reload();
    };
    const timer = window.setInterval(check, AUTO_REFRESH_CHECK_MS);
    document.addEventListener("visibilitychange", check);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [reload]);

  const updateFilters = useCallback((patch: Partial<EsteiraFilters>) => {
    setFilters((current) => ({ ...current, ...patch }));
    setCursors([0]);
  }, []);

  const clearFilters = useCallback(() => {
    setSearch("");
    setFilters((current) => ({ ...DEFAULT_FILTERS, queue: current.queue }));
    setSelectedSteps([]);
    setCursors([0]);
  }, []);

  const today = data?.today ?? todayInSaoPaulo();
  const canViewAll = data?.canViewAll ?? false;
  const directory = data?.directory;
  const activeCount = countActiveFilters({ ...filters, q: search }) + (selectedSteps.length > 1 ? 1 : 0);
  const advancedCount = (filters.minIdle ? 1 : 0) + (filters.tag.trim() ? 1 : 0) + (filters.sortIdle ? 1 : 0);

  const ownerOptions = useMemo<OwnerOption[]>(() => {
    const options: OwnerOption[] = [
      { value: "all", label: canViewAll ? "Todos os responsáveis" : "Toda a minha carteira" },
      { value: "me", label: "Minha carteira" }
    ];
    if (canViewAll) options.push({ value: "unassigned", label: "Sem responsável" });
    if (canViewAll && directory) {
      const names = Object.entries(directory).sort(([, a], [, b]) => a.localeCompare(b, "pt-BR"));
      for (const [id, name] of names) {
        if (id !== currentUserId) options.push({ value: id, label: name });
      }
    }
    if (!options.some((option) => option.value === filters.owner)) options.push({ value: filters.owner, label: "Responsável selecionado" });
    return options;
  }, [canViewAll, currentUserId, directory, filters.owner]);

  const tagSuggestions = useMemo(
    () => Array.from(new Set((data?.items ?? []).flatMap((item) => item.tags ?? []))).sort((a, b) => a.localeCompare(b, "pt-BR")),
    [data]
  );

  const chips: ActiveChip[] = [];
  for (const name of selectedSteps) chips.push({ key: `step-${name}`, label: stepDisplayName(name), onRemove: () => changeSteps(selectedSteps.filter((value) => value !== name)) });
  if (filters.owner !== "all") chips.push({ key: "owner", label: `Responsável: ${ownerOptions.find((option) => option.value === filters.owner)?.label ?? "selecionado"}`, onRemove: () => updateFilters({ owner: "all" }) });
  if (search.trim()) chips.push({ key: "q", label: `Nome: “${search.trim()}”`, onRemove: () => setSearch("") });
  if (filters.tag.trim()) chips.push({ key: "tag", label: `Etiqueta: ${filters.tag.trim()}`, onRemove: () => updateFilters({ tag: "" }) });
  if (filters.minIdle) chips.push({ key: "idle", label: idleFilterLabel(filters.minIdle), onRemove: () => updateFilters({ minIdle: "" }) });
  if (filters.sortIdle) chips.push({ key: "sort", label: "Parados há mais tempo primeiro", onRemove: () => updateFilters({ sortIdle: false }) });

  const openItem = useCallback((item: EsteiraItem, mode: EsteiraActionKind | null, trigger: HTMLElement) => {
    setSelection({ item, mode, trigger });
  }, []);

  const closeDrawer = useCallback(() => {
    setSelection((current) => {
      const trigger = current?.trigger;
      const id = current?.item.work_item_id;
      window.setTimeout(() => {
        if (trigger && document.body.contains(trigger)) trigger.focus();
        else {
          const row = id ? document.querySelector<HTMLElement>(`[data-row-id="${id}"]`) : null;
          (row ?? listTopRef.current)?.focus();
        }
      }, 0);
      return null;
    });
  }, []);

  const handleChanged = useCallback((result: ChangeResult) => {
    setToast({ id: Date.now(), tone: "ok", text: changeMessage(result.kind, result.before, result.after, today, filters.queue, result.replayed) });
    setSelection((current) => current && { ...current, item: { ...current.item, ...result.after }, mode: null });
    reload();
  }, [filters.queue, reload, today]);

  const handleTransferred = useCallback((message: string) => {
    setToast({ id: Date.now(), tone: "ok", text: message });
    // O total só é relido sem filtros; some do cabeçalho até lá para não mostrar número antigo.
    setPortfolioTotal(null);
    closeDrawer();
    reload();
  }, [closeDrawer, reload]);

  const handleGone = useCallback((message: string) => {
    setToast({ id: Date.now(), tone: "warn", text: message });
    // O total só é relido sem filtros; some do cabeçalho até lá para não mostrar número antigo.
    setPortfolioTotal(null);
    closeDrawer();
    reload();
  }, [closeDrawer, reload]);

  const sessionExpired = error?.status === 401;
  const queueTotal = data ? data.counts[filters.queue] : 0;
  const firstIndex = cursor + 1;
  const lastIndex = data ? cursor + data.items.length : 0;
  const awaitingSync = data && !data.sync.loan?.lastSuccessfulSyncAt;
  const syncFailed = Boolean(data?.sync.loan?.failed && data.sync.loan.lastSuccessfulSyncAt);

  let content: ReactNode;
  if (sessionExpired) content = <SessionExpired onSignIn={onSessionExpired} />;
  else if (error?.status === 403) content = <AccessDenied />;
  else if (error) content = <LoadFailure network={error.kind === "network"} onRetry={reload} />;
  else if (!data) content = <ListSkeleton />;
  else if (awaitingSync && data.counts.all === 0) content = <AwaitingFirstSync onRetry={reload} />;
  else if (!data.items.length) {
    if (activeCount > 0) content = <NoResults onClear={clearFilters} />;
    else if (data.counts.all === 0) content = <EmptyPortfolio />;
    else content = <QueueClear queueLabel={QUEUE_LABELS[filters.queue]} onShowAll={() => updateFilters({ queue: "all" })} />;
  } else {
    const listProps = {
      items: data.items,
      today,
      currentUserId,
      directory,
      selectedId: selection?.item.work_item_id ?? null,
      busy: loading,
      onOpen: openItem
    };
    if (view === "kanban") {
      content = (
        <KanbanBoard
          client={client}
          filters={filters}
          steps={selectedSteps.length ? allSteps.filter((step) => selectedSteps.includes(step.name)) : allSteps}
          reloadKey={reloadTick + reloadSignal * 1000}
          today={today}
          currentUserId={currentUserId}
          directory={directory}
          selectedId={listProps.selectedId}
          onOpen={openItem}
          onMoved={(text, tone) => {
            setToast({ id: Date.now(), tone, text });
            reload();
          }}
        />
      );
    } else if (view === "planilha") content = <SpreadsheetView {...listProps} columns={columns} />;
    else if (view === "tabela") {
      content = (
        <>
          <WorkItemTable {...listProps} />
          <WorkItemCards {...listProps} mobileOnly />
        </>
      );
    } else content = <WorkItemCards {...listProps} />;
  }

  const headerDescription = [
    portfolioTotal !== null && data?.sync.loan?.lastSuccessfulSyncAt ? `${portfolioTotal} ${portfolioTotal === 1 ? "cliente em atendimento" : "clientes em atendimento"}.` : null,
    syncDescription(data),
    refreshFailed ? "Sem conexão agora: mostrando os últimos dados carregados." : null
  ].filter(Boolean).join(" ");

  return (
    <>
      <PageHeader
        title="Esteira de Atendimento"
        maxWidth="max-w-none !px-3 sm:!px-4"
        description={headerDescription}
        actions={
          <>
          <ViewSwitcher value={view} onChange={setView} />
          <button type="button" onClick={reload} disabled={loading} className="btn-muted h-9" title="Busca de novo os dados mais recentes.">
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
            Atualizar
          </button>
          </>
        }
      />
      {banner}
      <main className="flex w-full flex-col gap-3 px-3 py-3 sm:px-4">
        {syncFailed && (
          <div role="alert" className="flex items-start gap-2.5 rounded-xl bg-amber-50 px-4 py-2.5 text-sm text-amber-900 ring-1 ring-inset ring-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p>
              <strong className="font-semibold">Os dados podem estar desatualizados.</strong>{" "}
              A última atualização do Rauzee foi em {formatInstant(data!.sync.loan!.lastSuccessfulSyncAt!)}.
            </p>
          </div>
        )}
        <section className="surface overflow-hidden" aria-label="Fila de atendimento">
          <div className="flex flex-col gap-3 border-b border-slate-200/80 px-3 py-3 sm:px-4">
            <QueueBar value={filters.queue} counts={data?.counts ?? null} onChange={(queue: EsteiraQueue) => updateFilters({ queue })} />
            <div className="hidden flex-wrap items-center gap-2 md:flex">
              <FilterFields search={search} onSearch={setSearch} filters={filters} onChange={updateFilters} ownerOptions={ownerOptions} tagSuggestions={tagSuggestions} steps={allSteps} selectedSteps={selectedSteps} onStepsChange={changeSteps} layout="inline" part="basic" />
              <MoreFiltersButton open={moreFilters} count={advancedCount} onClick={() => setMoreFilters((value) => !value)} />
              <div className="ml-auto flex items-center gap-2">
                {view === "planilha" && <ColumnPicker columns={columns} onChange={setColumns} />}
              </div>
            </div>
            {moreFilters && (
              <div className="hidden rounded-lg bg-slate-50 p-2 md:block">
                <FilterFields search={search} onSearch={setSearch} filters={filters} onChange={updateFilters} ownerOptions={ownerOptions} tagSuggestions={tagSuggestions} steps={allSteps} selectedSteps={selectedSteps} onStepsChange={changeSteps} layout="inline" part="advanced" />
              </div>
            )}
            <div className="flex items-center gap-2 md:hidden">
              <MobileFilterButton count={activeCount} onClick={() => {
                mobileFilterTrigger.current = document.activeElement as HTMLElement | null;
                setMobileFilters(true);
              }} />
              {loading && <Loader2 className="h-4 w-4 animate-spin text-ink-muted" aria-label="Carregando" />}
            </div>
            <ActiveFilterChips chips={chips} onClear={clearFilters} />
          </div>

          <div ref={listTopRef} tabIndex={-1} className="outline-none" aria-live="polite" aria-busy={loading}>
            {content}
          </div>

          {data && data.items.length > 0 && !error && view !== "kanban" && (
            <nav aria-label="Paginação" className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 px-4 py-2.5 text-sm">
              <p className="tabular-nums text-ink-muted">
                <strong className="font-semibold text-ink">{firstIndex}–{lastIndex}</strong> de {queueTotal}
              </p>
              <div className="flex items-center gap-1.5">
                <button type="button" className="btn-muted h-8 px-2.5" disabled={cursors.length <= 1 || loading} onClick={() => {
                  setCursors((current) => current.slice(0, -1));
                  listTopRef.current?.scrollIntoView({ block: "start" });
                }}>
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />Anterior
                </button>
                <button type="button" className="btn-muted h-8 px-2.5" disabled={data.nextCursor === null || loading} onClick={() => {
                  if (data.nextCursor !== null) setCursors((current) => [...current, data.nextCursor!]);
                  listTopRef.current?.scrollIntoView({ block: "start" });
                }}>
                  Próxima<ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </nav>
          )}
        </section>
      </main>

      {mobileFilters && (
        <MobileFilterPanel
          onClose={() => {
            setMobileFilters(false);
            window.setTimeout(() => mobileFilterTrigger.current?.focus(), 0);
          }}
          resultCount={data ? data.counts[filters.queue] : null}
        >
          <FilterFields search={search} onSearch={setSearch} filters={filters} onChange={updateFilters} ownerOptions={ownerOptions} tagSuggestions={tagSuggestions} steps={allSteps} selectedSteps={selectedSteps} onStepsChange={changeSteps} layout="stacked" />
          {activeCount > 0 && <button type="button" onClick={clearFilters} className="btn-muted mt-4 w-full">Limpar filtros</button>}
        </MobileFilterPanel>
      )}

      {selection && (
        <WorkItemDrawer
          key={selection.item.work_item_id}
          client={client}
          initialItem={selection.item}
          initialMode={selection.mode}
          today={today}
          currentUserId={currentUserId}
          directory={directory}
          refreshKey={reloadTick}
          onClose={closeDrawer}
          onChanged={handleChanged}
          onTransferred={handleTransferred}
          onGone={handleGone}
          onSessionExpired={onSessionExpired}
          demoTools={demoTools ? (item, reloadDetail) => demoTools(item, reloadDetail, reload) : undefined}
        />
      )}

      {toast && (
        <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex justify-center px-4">
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto flex max-w-xl items-start gap-3 rounded-xl px-4 py-3 text-sm shadow-lift ring-1 ${
              toast.tone === "ok" ? "bg-goodgreen-800 text-white ring-goodgreen-700" : "bg-amber-50 text-amber-900 ring-amber-200"
            }`}
            style={{ animation: "rise 360ms cubic-bezier(0.22, 1, 0.36, 1) backwards" }}
          >
            <p className="min-w-0 flex-1">{toast.text}</p>
            <button type="button" onClick={() => setToast(null)} className="-mr-1 rounded p-0.5 opacity-80 outline-none hover:opacity-100 focus-visible:ring-2 focus-visible:ring-goodgreen-300" aria-label="Fechar aviso">
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}

function MobileFilterPanel({ children, onClose, resultCount }: { children: ReactNode; onClose: () => void; resultCount: number | null }) {
  const panelRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    panelRef.current?.querySelector<HTMLElement>("input, select, button")?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previous;
    };
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-white" role="dialog" aria-modal="true" aria-labelledby="esteira-filters-title" ref={panelRef}>
      <header className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
        <h2 id="esteira-filters-title" className="font-sans text-lg font-bold tracking-normal text-ink">Filtros</h2>
        <button type="button" onClick={onClose} className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-ink-muted hover:bg-slate-100" aria-label="Fechar filtros">
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto p-4">{children}</div>
      <footer className="border-t border-slate-200 p-4">
        <button type="button" onClick={onClose} className="btn-primary w-full">
          {resultCount === null ? "Ver resultados" : `Ver ${resultCount} ${resultCount === 1 ? "processo" : "processos"}`}
        </button>
      </footer>
    </div>
  );
}
