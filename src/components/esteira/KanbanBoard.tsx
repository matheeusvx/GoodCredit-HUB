import { Loader2, Phone } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import type { EsteiraFilters, EsteiraItem, EsteiraStepCount } from "../../types/esteira";
import type { EsteiraClient } from "../../lib/esteira/client";
import { describeOwners, stepDisplayName } from "../../lib/esteira/contract";
import { DueBadge, shortDateWithWeekday } from "./esteiraUi";
import { clientName, focusSibling, OutdatedMark, type ListProps } from "./WorkItemList";

interface ColumnState {
  items: EsteiraItem[];
  total: number;
  nextCursor: number | null;
  loading: boolean;
  failed: boolean;
}

const EMPTY_COLUMN: ColumnState = { items: [], total: 0, nextCursor: null, loading: false, failed: false };

interface KanbanProps extends Omit<ListProps, "items" | "busy"> {
  client: EsteiraClient;
  filters: EsteiraFilters;
  steps: EsteiraStepCount[];
  /** Muda depois de cada ação ou recarga, para o quadro reler as colunas. */
  reloadKey: number;
  /** Chamado depois de arrastar um cartão para outra etapa (ou se der erro). */
  onMoved?: (text: string, tone: "ok" | "warn") => void;
}

/**
 * Kanban por etapa. Cada coluna lê a própria página no servidor com os mesmos filtros da tela.
 * A etapa vem do Rauzee, por isso os cartões não são arrastáveis.
 */
export function KanbanBoard({ client, filters, steps, reloadKey, today, currentUserId, directory, selectedId, onOpen, onMoved }: KanbanProps) {
  const visible = filters.stepId ? steps.filter((step) => step.id === filters.stepId) : steps;
  const canMove = Boolean(client.moveStep);
  const [dragging, setDragging] = useState<{ item: EsteiraItem; from: string } | null>(null);
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const [ghost, setGhost] = useState<{ x: number; y: number; width: number; offsetX: number; offsetY: number } | null>(null);
  const pointer = useRef<{ item: EsteiraItem; from: string; startX: number; startY: number; rect: DOMRect; active: boolean } | null>(null);
  const suppressClick = useRef(false);
  const boardRef = useRef<HTMLDivElement>(null);
  const pan = useRef<{ startX: number; scrollLeft: number; moved: boolean } | null>(null);
  const [panning, setPanning] = useState(false);

  // Arrastar o fundo do quadro rola as colunas para os lados.
  function startPan(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || event.pointerType === "touch") return;
    if ((event.target as HTMLElement).closest("button, a, input, select, [data-row-id]")) return;
    const board = boardRef.current;
    if (!board) return;
    pan.current = { startX: event.clientX, scrollLeft: board.scrollLeft, moved: false };
    board.setPointerCapture(event.pointerId);
  }
  function movePan(event: ReactPointerEvent<HTMLDivElement>) {
    const state = pan.current;
    const board = boardRef.current;
    if (!state || !board) return;
    const delta = event.clientX - state.startX;
    if (!state.moved && Math.abs(delta) < 4) return;
    if (!state.moved) {
      state.moved = true;
      setPanning(true);
    }
    board.scrollLeft = state.scrollLeft - delta;
  }
  function endPan(event: ReactPointerEvent<HTMLDivElement>) {
    if (!pan.current) return;
    pan.current = null;
    setPanning(false);
    boardRef.current?.releasePointerCapture(event.pointerId);
  }

  function startPointer(event: ReactPointerEvent<HTMLElement>, item: EsteiraItem, from: string) {
    if (event.button !== 0 || event.pointerType === "touch") return;
    pointer.current = { item, from, startX: event.clientX, startY: event.clientY, rect: event.currentTarget.getBoundingClientRect(), active: false };
  }

  useEffect(() => {
    const columnAt = (x: number, y: number) =>
      (document.elementFromPoint(x, y)?.closest("[data-kanban-step]") as HTMLElement | null)?.dataset.kanbanStep ?? null;
    const onMove = (event: PointerEvent) => {
      const state = pointer.current;
      if (!state) return;
      if (!state.active) {
        if (Math.hypot(event.clientX - state.startX, event.clientY - state.startY) < 6) return;
        state.active = true;
        setDragging({ item: state.item, from: state.from });
        document.body.style.userSelect = "none";
        document.body.style.cursor = "grabbing";
      }
      setGhost({
        x: event.clientX,
        y: event.clientY,
        width: state.rect.width,
        offsetX: state.startX - state.rect.left,
        offsetY: state.startY - state.rect.top
      });
      const name = columnAt(event.clientX, event.clientY);
      setDropTarget(name && name !== state.from ? name : null);
      // Rola o quadro quando o cartão chega perto das bordas.
      const board = boardRef.current;
      if (board) {
        const bounds = board.getBoundingClientRect();
        if (event.clientX > bounds.right - 60) board.scrollLeft += 18;
        else if (event.clientX < bounds.left + 60) board.scrollLeft -= 18;
      }
    };
    const onUp = (event: PointerEvent) => {
      const state = pointer.current;
      pointer.current = null;
      if (!state?.active) return;
      suppressClick.current = true;
      window.setTimeout(() => (suppressClick.current = false), 0);
      document.body.style.userSelect = "";
      document.body.style.cursor = "";
      setGhost(null);
      const name = columnAt(event.clientX, event.clientY);
      const step = visibleRef.current.find((candidate) => candidate.name === name);
      if (step) void dropRef.current(step, { item: state.item, from: state.from });
      else {
        setDragging(null);
        setDropTarget(null);
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !pointer.current?.active) return;
      pointer.current = null;
      document.body.style.userSelect = "";
      document.body.style.cursor = "";
      setGhost(null);
      setDragging(null);
      setDropTarget(null);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  async function drop(step: EsteiraStepCount, current: { item: EsteiraItem; from: string } | null) {
    setDragging(null);
    setDropTarget(null);
    if (!current || !step.id || current.from === step.name || !client.moveStep) return;
    const moved = { ...current.item, step_id: step.id, step_name: step.name };
    // Move na tela na hora; a releitura logo depois confirma responsáveis e contagens.
    setColumns((columns) => {
      const source = columns[current.from] ?? EMPTY_COLUMN;
      const target = columns[step.name] ?? EMPTY_COLUMN;
      return {
        ...columns,
        [current.from]: { ...source, items: source.items.filter((row) => row.work_item_id !== moved.work_item_id), total: Math.max(0, source.total - 1) },
        [step.name]: { ...target, items: [moved, ...target.items], total: target.total + 1 }
      };
    });
    try {
      await client.moveStep(moved.work_item_id, step.id, step.name);
      onMoved?.(`${clientName(moved)} foi para ${stepDisplayName(step.name)}. Os responsáveis da etapa passam a cuidar dele.`, "ok");
    } catch {
      onMoved?.(`Não foi possível mover ${clientName(moved)}. Nada foi alterado.`, "warn");
    }
  }
  const dropRef = useRef(drop);
  dropRef.current = drop;
  const visibleRef = useRef(visible);
  visibleRef.current = visible;

  const [columns, setColumns] = useState<Record<string, ColumnState>>({});
  const columnsRef = useRef(columns);
  columnsRef.current = columns;
  const lastReloadKey = useRef(reloadKey);
  const stepKey = visible.map((step) => `${step.name}:${step.id ?? ""}`).join("|");

  const loadColumn = useCallback(async (step: EsteiraStepCount, cursor: number, signal?: AbortSignal, keep = 0) => {
    if (!step.id) {
      setColumns((current) => ({ ...current, [step.name]: EMPTY_COLUMN }));
      return;
    }
    setColumns((current) => ({ ...current, [step.name]: { ...(current[step.name] ?? EMPTY_COLUMN), loading: true, failed: false } }));
    try {
      const scoped = { ...filters, stepId: step.id, stepName: step.name };
      let response = await client.list(scoped, cursor, signal);
      // Ao atualizar, relê tudo o que já estava aberto na coluna, não só a primeira página.
      while (response.nextCursor !== null && response.items.length < keep) {
        const page = await client.list(scoped, response.nextCursor, signal);
        response = { ...page, items: [...response.items, ...page.items] };
      }
      setColumns((current) => {
        const previous = current[step.name] ?? EMPTY_COLUMN;
        return {
          ...current,
          [step.name]: {
            items: cursor === 0 ? response.items : [...previous.items, ...response.items],
            total: response.counts[filters.queue],
            nextCursor: response.nextCursor,
            loading: false,
            failed: false
          }
        };
      });
    } catch (caught) {
      if (caught instanceof DOMException && caught.name === "AbortError") return;
      setColumns((current) => ({ ...current, [step.name]: { ...(current[step.name] ?? EMPTY_COLUMN), loading: false, failed: true } }));
    }
  }, [client, filters]);

  useEffect(() => {
    const controller = new AbortController();
    const refreshing = lastReloadKey.current !== reloadKey;
    lastReloadKey.current = reloadKey;
    for (const step of visible) void loadColumn(step, 0, controller.signal, refreshing ? columnsRef.current[step.name]?.items.length : 0);
    return () => controller.abort();
    // stepKey resume as etapas visíveis; reloadKey força nova leitura depois de uma ação.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadColumn, stepKey, reloadKey]);

  return (
    <div>
      <div
        ref={boardRef}
        onPointerDown={startPan}
        onPointerMove={movePan}
        onPointerUp={endPan}
        onPointerCancel={endPan}
        className={`flex gap-3 overflow-x-auto p-3 sm:p-4 ${panning ? "cursor-grabbing select-none" : "cursor-grab"} ${dragging || panning ? "" : "snap-x md:snap-none"}`}
        data-esteira-list
      >
        {visible.map((step) => {
          const column = columns[step.name] ?? { ...EMPTY_COLUMN, loading: Boolean(step.id) };
          const accepts = Boolean(dragging && step.id && dragging.from !== step.name);
          return (
            <section
              key={step.name}
              aria-label={`Etapa ${stepDisplayName(step.name)}`}
              data-kanban-step={step.name}
              className={`flex w-[82vw] max-w-[19rem] shrink-0 snap-start flex-col rounded-xl transition-colors sm:w-72 ${
                dropTarget === step.name ? "bg-goodgreen-50 ring-2 ring-inset ring-goodgreen-400" : accepts ? "bg-slate-100 ring-1 ring-inset ring-goodgreen-200" : "bg-slate-100/70"
              }`}
            >
              <header className="flex items-center justify-between gap-2 px-3 pb-2 pt-3">
                <h3 className="truncate font-sans text-sm font-bold tracking-normal text-ink">{stepDisplayName(step.name)}</h3>
                <span className="rounded-full bg-white px-2 py-0.5 text-xs font-semibold tabular-nums text-ink-muted shadow-sm">
                  {column.loading && !column.items.length ? "…" : column.total}
                </span>
              </header>
              <ol className="flex max-h-[calc(100vh-20rem)] min-h-[6rem] flex-col gap-2 overflow-y-auto px-2 pb-2">
                {column.items.map((item) => {
                  const owners = describeOwners(item.owner_user_ids, currentUserId, directory);
                  const selected = item.work_item_id === selectedId;
                  const draggable = canMove && item.can_edit === true;
                  const isDragging = dragging?.item.work_item_id === item.work_item_id;
                  return (
                    <li key={item.work_item_id}>
                      <button
                        type="button"
                        data-row-id={item.work_item_id}
                        onPointerDown={draggable ? (event) => startPointer(event, item, step.name) : undefined}
                        title={draggable ? "Arraste para outra etapa ou clique para abrir" : undefined}
                        onClick={(event) => {
                          if (suppressClick.current) return;
                          onOpen(item, null, event.currentTarget);
                        }}
                        onKeyDown={(event) => {
                          if (event.key === "ArrowDown" || event.key === "ArrowUp") focusSibling(event, `section[aria-label="Etapa ${stepDisplayName(step.name)}"] button[data-row-id]`);
                        }}
                        className={`block w-full rounded-lg border bg-white p-3 text-left shadow-sm outline-none transition hover:border-goodgreen-300 hover:shadow focus-visible:ring-2 focus-visible:ring-goodgreen-400 ${
                          selected ? "border-goodgreen-500 ring-1 ring-goodgreen-500" : "border-slate-200"
                        } ${draggable ? "cursor-grab active:cursor-grabbing" : ""} ${isDragging ? "opacity-40" : ""}`}
                      >
                        <span className="block truncate text-sm font-semibold text-ink" title={item.client_name ?? undefined}>{clientName(item)}</span>
                        <span className={`mt-0.5 block truncate text-xs ${owners.unassigned ? "font-semibold text-amber-800" : "text-ink-muted"}`}>{owners.short}</span>
                        <span className="mt-2 flex flex-wrap items-center gap-1.5">
                          <DueBadge date={item.next_contact_on} today={today} size="sm" />
                          {item.next_contact_on && <span className="text-[11px] tabular-nums text-ink-muted">{shortDateWithWeekday(item.next_contact_on)}</span>}
                        </span>
                        {item.next_action && <span className="mt-1.5 line-clamp-2 block text-xs text-ink-soft" title={item.next_action}>{item.next_action}</span>}
                        {(item.phone || item.missing_from_latest) && (
                          <span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-ink-muted">
                            {item.phone && <span className="inline-flex items-center gap-1"><Phone className="h-3 w-3" aria-hidden="true" />{item.phone}</span>}
                            {item.missing_from_latest && <OutdatedMark />}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
                {column.loading && (
                  <li className="flex items-center justify-center gap-2 py-3 text-xs text-ink-muted" aria-live="polite">
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Carregando…
                  </li>
                )}
                {!column.loading && column.failed && (
                  <li className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-800">
                    Não foi possível carregar.{" "}
                    <button type="button" className="font-semibold underline underline-offset-2" onClick={() => void loadColumn(step, 0)}>Tentar novamente</button>
                  </li>
                )}
                {!column.loading && !column.failed && !column.items.length && (
                  <li className="px-2 py-4 text-center text-xs text-ink-muted">Nenhum cliente aqui.</li>
                )}
                {!column.loading && column.nextCursor !== null && (
                  <li>
                    <button type="button" onClick={() => void loadColumn(step, column.nextCursor!)} className="w-full rounded-lg px-2 py-2 text-xs font-semibold text-goodgreen-700 hover:bg-white">
                      Ver mais ({column.total - column.items.length})
                    </button>
                  </li>
                )}
              </ol>
            </section>
          );
        })}
      </div>
      {ghost && dragging && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed z-[70] rotate-2 rounded-lg border border-goodgreen-400 bg-white p-3 shadow-lift"
          style={{ left: ghost.x - ghost.offsetX, top: ghost.y - ghost.offsetY, width: ghost.width }}
        >
          <span className="block truncate text-sm font-semibold text-ink">{clientName(dragging.item)}</span>
          <span className="mt-1 block text-xs text-ink-muted">
            {dropTarget ? `Soltar em ${stepDisplayName(dropTarget)}` : "Arraste até outra etapa"}
          </span>
        </div>
      )}
    </div>
  );
}
