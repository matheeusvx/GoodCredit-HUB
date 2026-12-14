import {
  ArrowRightLeft,
  CalendarClock,
  CalendarPlus,
  CalendarX2,
  Check,
  CloudOff,
  Copy,
  Eye,
  Loader2,
  PhoneCall,
  PhoneMissed,
  UserRoundPen,
  X,
  type LucideIcon
} from "lucide-react";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import type {
  EsteiraActionKind,
  EsteiraDetailResponse,
  EsteiraDirectory,
  EsteiraEvent,
  EsteiraItem,
  EsteiraSubmitResponse
} from "../../types/esteira";
import { EsteiraApiError, type EsteiraClient } from "../../lib/esteira/client";
import { buildEventInput, describeOwners, ESTEIRA_PAGE_SIZE, newEventId, stepDisplayName } from "../../lib/esteira/contract";
import { agoLabel, formatCivilDate, formatInstant } from "../../lib/esteira/dates";
import { describeEvent, type HistoryTone } from "../../lib/esteira/history";
import { ActionForm, initialFormState, resolvedDraft, type FormState } from "./ActionForm";
import { TransferDialog } from "./TransferDialog";
import { DueBadge, idleOf, pendencyLabel, processLabel, relativeInstant, Tag } from "./esteiraUi";

export interface ChangeResult {
  before: EsteiraItem;
  after: EsteiraItem;
  kind: EsteiraActionKind;
  replayed: boolean;
}

/**
 * Transferência manual pela ficha: pronta, mas desligada até a liberação pela gestão.
 * O histórico continua reconhecendo transferências manuais já registradas.
 */
const MANUAL_TRANSFER_ENABLED: boolean = false;

interface DrawerProps {
  client: EsteiraClient;
  initialItem: EsteiraItem;
  initialMode: EsteiraActionKind | null;
  today: string;
  currentUserId: string | null;
  directory?: EsteiraDirectory;
  /** Muda a cada releitura da fila; a ficha acompanha se não houver nada em preenchimento. */
  refreshKey?: number;
  onClose: () => void;
  onChanged: (result: ChangeResult) => void;
  /** Transferência concluída: fechar e atualizar, pois quem enviou pode ter perdido o acesso. */
  onTransferred: (message: string) => void;
  /** O processo saiu da carteira (404): fechar e atualizar a fila. */
  onGone: (message: string) => void;
  onSessionExpired: () => void;
  /** Ferramentas exclusivas da demonstração. */
  demoTools?: (item: EsteiraItem, reload: () => void) => ReactNode;
}

const HISTORY_STYLES: Record<HistoryTone, { Icon: LucideIcon; className: string }> = {
  contact: { Icon: PhoneCall, className: "bg-goodgreen-50 text-goodgreen-700 ring-goodgreen-200" },
  attempt: { Icon: PhoneMissed, className: "bg-amber-50 text-amber-800 ring-amber-200" },
  schedule: { Icon: CalendarClock, className: "bg-goodgreen-50 text-goodgreen-700 ring-goodgreen-200" },
  cancel: { Icon: CalendarX2, className: "bg-slate-100 text-ink-soft ring-slate-200" },
  handoff: { Icon: ArrowRightLeft, className: "bg-slate-100 text-ink-soft ring-slate-200" },
  transfer: { Icon: UserRoundPen, className: "bg-goodgreen-600 text-white ring-goodgreen-700" },
  other: { Icon: CalendarClock, className: "bg-slate-100 text-ink-soft ring-slate-200" }
};

function HistoryList({ events, currentUserId, directory }: { events: EsteiraEvent[]; currentUserId: string | null; directory?: EsteiraDirectory }) {
  if (!events.length) {
    return <p className="rounded-lg bg-slate-50 px-3 py-3 text-sm text-ink-muted">Sem registro no Hub. Nenhuma tentativa, contato ou agendamento foi registrado para este processo.</p>;
  }
  return (
    <ol className="relative space-y-3 before:absolute before:bottom-2 before:left-[13px] before:top-2 before:w-px before:bg-slate-200">
      {events.map((event) => {
        const entry = describeEvent(event, currentUserId, directory);
        const { Icon, className } = HISTORY_STYLES[entry.tone];
        return (
          <li key={event.event_id} className="relative flex gap-3">
            <span className={`relative z-[1] mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ring-1 ring-inset ${className}`}>
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1 pb-1">
              <p className="text-sm font-semibold text-ink">{entry.title}</p>
              <p className="text-xs text-ink-muted">
                {entry.actor} · <time dateTime={event.occurred_at}>{formatInstant(event.occurred_at)}</time>
              </p>
              {entry.details.map((detail) => <p key={detail} className="mt-0.5 text-[13px] text-ink-soft">{detail}</p>)}
              {entry.note && <p className="mt-1 whitespace-pre-wrap break-words rounded-md bg-slate-50 px-2.5 py-1.5 text-[13px] text-ink-soft">{entry.note}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-ink-muted">{label}</dt>
      <dd className="mt-0.5 break-words text-sm text-ink">{children}</dd>
    </div>
  );
}

function PhoneValue({ phone }: { phone: string | null }) {
  const [copied, setCopied] = useState(false);
  return (
    <span className="inline-flex items-center gap-2">
      <span className={phone ? "tabular-nums" : "text-ink-muted"}>{phone ?? "Sem telefone"}</span>
      <button
        type="button"
        disabled={!phone}
        title={phone ? undefined : "O Rauzee não informou telefone para este cliente."}
        onClick={() => {
          if (!phone) return;
          void navigator.clipboard?.writeText(phone).then(() => {
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1600);
          });
        }}
        className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-200 px-2 text-xs font-medium text-ink-soft outline-none enabled:hover:border-slate-300 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-goodgreen-400"
      >
        {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
        {copied ? "Copiado" : "Copiar"}
      </button>
    </span>
  );
}

function errorMessage(error: EsteiraApiError): string {
  switch (error.status) {
    case 400: return "O Hub recusou os dados enviados. Revise os campos e tente novamente.";
    case 403: return "Acesso restrito: sua conta não pode editar este processo.";
    case 409: return "Este processo foi alterado por outra pessoa. Os dados foram recarregados: revise antes de enviar de novo.";
    case 422: return "A data, a ação ou a situação do retorno não é mais válida. Revise e tente novamente.";
    default: return "Não foi possível confirmar o registro. Tente novamente: o mesmo envio será repetido sem duplicar o histórico.";
  }
}

export function WorkItemDrawer({
  client,
  initialItem,
  initialMode,
  today,
  currentUserId,
  directory: listDirectory,
  refreshKey = 0,
  onClose,
  onChanged,
  onTransferred,
  onGone,
  onSessionExpired,
  demoTools
}: DrawerProps) {
  const workItemId = initialItem.work_item_id;
  const [detail, setDetail] = useState<EsteiraDetailResponse | null>(null);
  const [loadError, setLoadError] = useState<EsteiraApiError | null>(null);
  const [historyCursor, setHistoryCursor] = useState(0);
  const [hasMoreHistory, setHasMoreHistory] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [form, setForm] = useState<FormState | null>(() => (initialMode ? initialFormState(initialMode, initialItem) : null));
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [retryable, setRetryable] = useState(false);
  const pendingRef = useRef<{ key: string; eventId: string } | null>(null);
  const submittingRef = useRef(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const requestRef = useRef(0);
  const callbacks = useRef({ onGone, onSessionExpired });
  callbacks.current = { onGone, onSessionExpired };

  const [transferOpen, setTransferOpen] = useState(false);
  const transferRef = useRef<HTMLDivElement>(null);
  const transferButtonRef = useRef<HTMLButtonElement>(null);

  const directory = detail?.directory ?? listDirectory;
  const item = detail?.item ?? initialItem;
  const canEdit = detail ? detail.canEdit : undefined;

  const load = useCallback(async () => {
    const request = ++requestRef.current;
    setLoadError(null);
    try {
      const next = await client.detail(workItemId, 0);
      if (request !== requestRef.current) return null;
      setDetail(next);
      setHistoryCursor(0);
      setHasMoreHistory(next.events.length >= ESTEIRA_PAGE_SIZE);
      return next;
    } catch (error) {
      if (request !== requestRef.current) return null;
      if (error instanceof EsteiraApiError) {
        if (error.status === 404) callbacks.current.onGone("O processo não está mais disponível na sua carteira. Ele pode ter mudado de etapa ou sido encerrado no Rauzee.");
        else if (error.status === 401) callbacks.current.onSessionExpired();
        else setLoadError(error);
      } else {
        setLoadError(new EsteiraApiError("network", 0, "Não foi possível carregar a ficha."));
      }
      return null;
    }
  }, [client, workItemId]);

  useEffect(() => {
    void load();
  }, [load]);

  // Formulário aberto ou histórico antigo em leitura ficam como estão; um envio desatualizado recebe 409.
  const idleRef = useRef(true);
  idleRef.current = !form && !transferOpen && historyCursor === 0 && !loadingMore && !submitting;
  const seenRefresh = useRef(refreshKey);
  useEffect(() => {
    if (seenRefresh.current === refreshKey) return;
    seenRefresh.current = refreshKey;
    if (idleRef.current) void load();
  }, [load, refreshKey]);

  useEffect(() => {
    if (!initialMode) titleRef.current?.focus();
    const previousOverflow = document.body.style.overflow;
    if (window.matchMedia("(max-width: 767px)").matches) document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [initialMode]);

  const closeForm = useCallback(() => {
    setForm(null);
    setFormError(null);
    setRetryable(false);
    pendingRef.current = null;
    window.setTimeout(() => titleRef.current?.focus(), 0);
  }, []);

  /** Com resultado incerto a transferência pode ter sido gravada: relê antes de seguir. */
  const closeTransfer = useCallback((uncertain: boolean) => {
    setTransferOpen(false);
    if (uncertain) void load();
    window.setTimeout(() => transferButtonRef.current?.focus(), 0);
  }, [load]);

  // Escape fecha o formulário e, depois, a ficha. Tab circula dentro da ficha.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      // O modal de transferência trata o próprio Escape; aqui só o Tab muda de área.
      const root = transferOpen ? transferRef.current : panelRef.current;
      if (event.key === "Escape") {
        if (transferOpen) return;
        if (submittingRef.current) return;
        event.preventDefault();
        if (form) closeForm();
        else onClose();
        return;
      }
      if (event.key !== "Tab" || !root) return;
      const focusable = Array.from(root.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )).filter((element) => element.offsetParent !== null);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!root.contains(document.activeElement)) {
        event.preventDefault();
        first.focus();
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [closeForm, form, onClose, transferOpen]);

  function openForm(kind: EsteiraActionKind) {
    setForm(initialFormState(kind, item));
    setFormError(null);
    setRetryable(false);
    pendingRef.current = null;
  }

  async function loadMoreHistory() {
    if (!detail || loadingMore) return;
    setLoadingMore(true);
    const cursor = historyCursor + ESTEIRA_PAGE_SIZE;
    try {
      const next = await client.detail(workItemId, cursor);
      setDetail((current) => current && ({ ...current, events: [...current.events, ...next.events.filter((event) => !current.events.some((known) => known.event_id === event.event_id))] }));
      setHistoryCursor(cursor);
      setHasMoreHistory(next.events.length >= ESTEIRA_PAGE_SIZE);
    } catch {
      setHasMoreHistory(true);
    } finally {
      setLoadingMore(false);
    }
  }

  async function submit() {
    if (!form || submittingRef.current || canEdit !== true) return;
    const draft = resolvedDraft(form, item);
    const base = buildEventInput(item, draft, "00000000-0000-4000-8000-000000000000");
    const key = JSON.stringify({ ...base, event_id: null });
    // Um envio incerto é repetido com o mesmo event_id e o mesmo conteúdo.
    const eventId = pendingRef.current?.key === key ? pendingRef.current.eventId : newEventId();
    pendingRef.current = { key, eventId };
    submittingRef.current = true;
    setSubmitting(true);
    setFormError(null);
    try {
      const result: EsteiraSubmitResponse = await client.submit({ ...base, event_id: eventId });
      pendingRef.current = null;
      setRetryable(false);
      setForm(null);
      onChanged({ before: item, after: result.item, kind: form.kind, replayed: result.replayed });
      setDetail((current) => current && { ...current, item: { ...current.item, ...result.item } });
      void load();
      window.setTimeout(() => titleRef.current?.focus(), 0);
    } catch (caught) {
      const error = caught instanceof EsteiraApiError ? caught : new EsteiraApiError("network", 0, "Falha de comunicação.");
      if (error.status === 401) {
        onSessionExpired();
      } else if (error.status === 404) {
        onGone("O processo saiu da sua carteira antes do envio. Ele pode ter mudado de etapa no Rauzee. Nada foi registrado.");
      } else {
        if (!error.uncertain) pendingRef.current = null;
        setRetryable(error.uncertain);
        setFormError(errorMessage(error));
        if (error.status === 409 || error.status === 403) void load();
      }
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  const owners = describeOwners(item.owner_user_ids, currentUserId, directory);
  const idle = idleOf(item, today);
  const contact = relativeInstant(item.last_contact_at, today, "Sem contato registrado");
  const attempt = relativeInstant(item.last_attempt_at, today, "Sem tentativa registrada");
  const pendencies = pendencyLabel(item.pendency_count);

  const actions: Array<{ kind: EsteiraActionKind; label: string; Icon: LucideIcon; tone?: "danger" }> = [
    { kind: "contact", label: "Registrar contato", Icon: PhoneCall },
    { kind: "attempt", label: "Não atendeu", Icon: PhoneMissed },
    item.next_contact_on
      ? { kind: "reschedule", label: "Reagendar", Icon: CalendarClock }
      : { kind: "schedule", label: "Agendar retorno", Icon: CalendarPlus },
    ...(item.next_contact_on ? [{ kind: "cancel" as const, label: "Cancelar retorno", Icon: CalendarX2, tone: "danger" as const }] : [])
  ];

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="presentation">
      <div className="absolute inset-0 bg-ink/25 animate-fade" aria-hidden="true" onClick={() => !submitting && onClose()} />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="esteira-drawer-title"
        className="relative flex h-full w-full flex-col bg-canvas shadow-lift md:max-w-[560px] md:border-l md:border-slate-200"
        style={{ animation: "rise 320ms cubic-bezier(0.22, 1, 0.36, 1) backwards" }}
      >
        <header className="shrink-0 border-b border-slate-200 bg-white px-4 py-3 sm:px-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 id="esteira-drawer-title" ref={titleRef} tabIndex={-1} className="break-words font-sans text-lg font-bold leading-6 tracking-normal text-ink outline-none">
                {item.client_name ?? "Cliente sem nome"}
              </h2>
              <p className="mt-0.5 text-[13px] text-ink-muted">
                {processLabel(item)} · {stepDisplayName(item.step_name)}
              </p>
            </div>
            <button type="button" onClick={onClose} disabled={submitting} className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-ink-muted outline-none transition hover:bg-slate-100 hover:text-ink focus-visible:ring-2 focus-visible:ring-goodgreen-400" aria-label="Fechar ficha (Esc)">
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <DueBadge date={item.next_contact_on} today={today} />
            {item.next_contact_on && <span className="text-[13px] tabular-nums text-ink-soft">{formatCivilDate(item.next_contact_on)}</span>}
            {item.missing_from_latest && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-800">
                <CloudOff className="h-3.5 w-3.5" aria-hidden="true" /> Conferir no Rauzee
              </span>
            )}
          </div>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <div className="flex flex-col gap-4 p-4 sm:p-5">
            {loadError && (
              <div role="alert" className="flex items-center justify-between gap-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800 ring-1 ring-inset ring-rose-200">
                <span>{loadError.status === 403 ? "Acesso restrito a este processo." : "Não foi possível atualizar a ficha."}</span>
                <button type="button" onClick={() => void load()} className="font-semibold underline underline-offset-2">Tentar novamente</button>
              </div>
            )}

            {form ? (
              <ActionForm
                item={item}
                today={today}
                form={form}
                onChange={(patch) => {
                  setForm((current) => current && { ...current, ...patch });
                  setFormError(null);
                }}
                onSubmit={() => void submit()}
                onCancel={closeForm}
                submitting={submitting}
                error={formError}
                retryable={retryable}
              />
            ) : (
              <section aria-label="Ações" className="rounded-xl border border-slate-200/80 bg-white p-3 shadow-sm">
                {canEdit === true ? (
                  <div className="grid grid-cols-2 gap-2">
                    {actions.map(({ kind, label, Icon, tone }) => (
                      <button
                        key={kind}
                        type="button"
                        onClick={() => openForm(kind)}
                        className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border px-2.5 py-1.5 text-[13px] font-semibold leading-4 outline-none transition focus-visible:ring-2 focus-visible:ring-goodgreen-400 sm:text-sm ${
                          tone === "danger" ? "border-slate-200 text-rose-700 hover:border-rose-200 hover:bg-rose-50"
                            : kind === "contact" ? "border-goodgreen-600 bg-goodgreen-600 text-white hover:bg-goodgreen-700"
                              : "border-slate-200 text-ink-soft hover:border-goodgreen-300 hover:bg-goodgreen-50 hover:text-goodgreen-800"
                        }`}
                      >
                        <Icon className="h-4 w-4" aria-hidden="true" />
                        {label}
                      </button>
                    ))}
                    {MANUAL_TRANSFER_ENABLED && <button
                      ref={transferButtonRef}
                      type="button"
                      onClick={() => setTransferOpen(true)}
                      className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[13px] font-semibold leading-4 text-ink-soft outline-none transition hover:border-goodgreen-300 hover:bg-goodgreen-50 hover:text-goodgreen-800 focus-visible:ring-2 focus-visible:ring-goodgreen-400 sm:text-sm ${actions.length % 2 === 0 ? "col-span-2" : ""}`}
                    >
                      <UserRoundPen className="h-4 w-4" aria-hidden="true" />
                      Transferir responsável
                    </button>}
                  </div>
                ) : canEdit === false ? (
                  <p className="flex items-center gap-2 text-sm text-ink-soft">
                    <Eye className="h-4 w-4 text-ink-muted" aria-hidden="true" />
                    Somente leitura: você pode consultar este processo, mas não registrar ações nele.
                  </p>
                ) : (
                  <p className="flex items-center gap-2 text-sm text-ink-muted" aria-live="polite">
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Verificando permissão de edição…
                  </p>
                )}
              </section>
            )}

            <section aria-labelledby="esteira-next-title" className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm">
              <h3 id="esteira-next-title" className="font-sans tracking-normal text-sm font-bold text-ink">Próximo retorno</h3>
              {item.next_contact_on ? (
                <div className="mt-2 space-y-1 text-sm">
                  <p className="font-semibold text-ink">{formatCivilDate(item.next_contact_on)}</p>
                  <p className="text-ink-soft">{item.next_action ?? <span className="text-ink-muted">Sem anotação</span>}</p>
                  {item.contact_target && <p className="text-ink-muted">Falar com {item.contact_target}</p>}
                </div>
              ) : (
                <p className="mt-2 text-sm text-ink-muted">Sem retorno marcado.</p>
              )}
            </section>

            <section aria-labelledby="esteira-data-title" className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm">
              <h3 id="esteira-data-title" className="font-sans tracking-normal text-sm font-bold text-ink">Informações</h3>
              <dl className="mt-3 grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">
                <Detail label="Telefone"><PhoneValue phone={item.phone} /></Detail>
                <Detail label="Responsável">
                  <span className={owners.unassigned ? "font-semibold text-amber-800" : ""}>{owners.unassigned ? "Sem responsável" : owners.names.join(", ")}</span>
                  {item.manual_owner_id && <span className="mt-0.5 block text-xs text-ink-muted">Atribuição manual no Hub</span>}
                </Detail>
                <Detail label="Último contato">
                  {contact.exact ? <span title={contact.exact}>{contact.label}</span> : <span className="text-ink-muted">Nenhum ainda</span>}
                </Detail>
                <Detail label="Etapa">{stepDisplayName(item.step_name)}</Detail>
              </dl>
              <details className="group mt-3 border-t border-slate-100 pt-2">
                <summary className="cursor-pointer list-none rounded text-[13px] font-semibold text-goodgreen-700 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-goodgreen-400 [&::-webkit-details-marker]:hidden">
                  <span className="group-open:hidden">Ver mais detalhes</span>
                  <span className="hidden group-open:inline">Ver menos</span>
                </summary>
                <dl className="mt-3 grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">
                  <Detail label="Nº do processo">{item.source_id}</Detail>
                  <Detail label="Última tentativa">
                    {attempt.exact ? <>{attempt.exact} <span className="text-ink-muted">({attempt.label.toLowerCase()})</span></> : <span className="text-ink-muted">Nenhuma</span>}
                  </Detail>
                  <Detail label="Etiquetas">
                    {item.tags?.length ? <span className="flex flex-wrap gap-1">{item.tags.map((tag) => <Tag key={tag}>{tag}</Tag>)}</span> : <span className="text-ink-muted">Nenhuma</span>}
                  </Detail>
                  <Detail label="Pendências">{pendencies ?? <span className="text-ink-muted">Não informado</span>}</Detail>
                  <Detail label="Última movimentação do processo">
                    {item.source_updated_at ? <>{formatInstant(item.source_updated_at)} <span className="text-ink-muted">({idle === null ? "" : agoLabel(idle).toLowerCase()})</span></> : <span className="text-ink-muted">Sem data</span>}
                  </Detail>
                  <Detail label="Criado em">{item.source_created_at ? formatInstant(item.source_created_at) : <span className="text-ink-muted">Sem data</span>}</Detail>
                </dl>
              </details>
            </section>

            <section aria-labelledby="esteira-history-title" className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm">
              <h3 id="esteira-history-title" className="mb-3 font-sans tracking-normal text-sm font-bold text-ink">Histórico</h3>
              {detail ? (
                <>
                  <HistoryList events={detail.events} currentUserId={currentUserId} directory={directory} />
                  {hasMoreHistory && (
                    <button type="button" onClick={() => void loadMoreHistory()} disabled={loadingMore} className="btn-muted mt-3 h-9 w-full">
                      {loadingMore && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                      Carregar histórico anterior
                    </button>
                  )}
                </>
              ) : !loadError ? (
                <p className="flex items-center gap-2 text-sm text-ink-muted"><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Carregando histórico…</p>
              ) : null}
            </section>

            {demoTools && detail && demoTools(item, () => void load())}
          </div>
        </div>
      </div>
      {transferOpen && detail && (
        <TransferDialog
          ref={transferRef}
          client={client}
          item={item}
          currentUserId={currentUserId}
          directory={directory}
          reload={load}
          onClose={closeTransfer}
          onTransferred={onTransferred}
          onGone={onGone}
          onSessionExpired={onSessionExpired}
        />
      )}
    </div>
  );
}
