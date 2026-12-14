import { CalendarDays, Loader2, RotateCcw } from "lucide-react";
import { useEffect, useId, useRef } from "react";
import type { EsteiraActionKind, EsteiraItem } from "../../types/esteira";
import { NOTE_MAX, SHORT_TEXT_MAX, validateDraft, type ActionDraft } from "../../lib/esteira/contract";
import { addDays, dateShortcuts, diffDays, formatCivilDate, formatCivilLong, isCivilDate } from "../../lib/esteira/dates";

export type FollowUp = "new" | "keep" | "close";

export interface FormState extends ActionDraft {
  followUp: FollowUp | null;
}

export const ACTION_TITLES: Record<EsteiraActionKind, string> = {
  schedule: "Agendar retorno",
  reschedule: "Reagendar retorno",
  cancel: "Cancelar retorno",
  contact: "Falei com o cliente",
  attempt: "Tentei, mas não atendeu"
};

const SUBMIT_LABELS: Record<EsteiraActionKind, string> = {
  schedule: "Agendar retorno",
  reschedule: "Salvar nova data",
  cancel: "Cancelar retorno",
  contact: "Salvar",
  attempt: "Salvar"
};

const CHANNELS = ["Telefone", "WhatsApp", "E-mail", "Presencial"];

/** Rascunho inicial: preserva próxima ação e interlocutor atuais, sem escolher nada por omissão. */
export function initialFormState(kind: EsteiraActionKind, item: EsteiraItem): FormState {
  return {
    kind,
    nextDate: undefined,
    followUp: null,
    note: "",
    channel: kind === "attempt" ? "Telefone" : "",
    contactTarget: item.contact_target ?? "",
    nextAction: item.next_action ?? ""
  };
}

/** Data que será enviada: undefined enquanto a escolha não foi feita. */
export function resolvedDraft(form: FormState, item: EsteiraItem): ActionDraft {
  if (form.kind === "contact" || form.kind === "attempt") {
    const nextDate = form.followUp === "close" ? null
      : form.followUp === "keep" ? item.next_contact_on
        : form.followUp === "new" ? form.nextDate
          : undefined;
    return { ...form, nextDate };
  }
  return form;
}

function DatePreview({ date, today }: { date: string; today: string }) {
  const delta = diffDays(today, date);
  const relative = delta === 0 ? "hoje" : delta === 1 ? "amanhã" : `em ${delta} dias`;
  return (
    <p className="mt-2 rounded-lg bg-goodgreen-50 px-3 py-2 text-sm text-goodgreen-900 ring-1 ring-inset ring-goodgreen-200" aria-live="polite">
      <CalendarDays className="mr-1.5 inline h-4 w-4 -translate-y-px" aria-hidden="true" />
      Retorno em <strong className="font-semibold">{formatCivilLong(date)}</strong> ({formatCivilDate(date)}), {relative}.
    </p>
  );
}

function DatePicker({ value, today, onChange }: { value: string | null | undefined; today: string; onChange: (date: string) => void }) {
  const shortcuts = dateShortcuts(today);
  const customId = useId();
  const isShortcut = shortcuts.some((shortcut) => shortcut.date === value);
  return (
    <div>
      <div role="group" aria-label="Atalhos de data" className="flex flex-wrap gap-1.5">
        {shortcuts.map((shortcut) => (
          <button
            key={shortcut.key}
            type="button"
            aria-pressed={value === shortcut.date}
            onClick={() => onChange(shortcut.date)}
            className={`inline-flex h-9 items-center rounded-lg border px-3 text-sm font-semibold outline-none transition focus-visible:ring-2 focus-visible:ring-goodgreen-400 ${
              value === shortcut.date ? "border-goodgreen-600 bg-goodgreen-600 text-white" : "border-slate-200 bg-white text-ink-soft hover:border-goodgreen-300 hover:text-ink"
            }`}
          >
            {shortcut.label}
          </button>
        ))}
        <label htmlFor={customId} className={`inline-flex h-9 items-center gap-2 rounded-lg border px-2 text-sm font-medium ${value && !isShortcut ? "border-goodgreen-600 ring-1 ring-goodgreen-600" : "border-slate-200"}`}>
          <span className="sr-only">Outra data</span>
          <span aria-hidden="true" className="pl-1 text-ink-muted">Outra</span>
          <input
            id={customId}
            type="date"
            min={today}
            max={addDays(today, 730)}
            value={value && !isShortcut ? value : ""}
            onChange={(event) => event.target.value && onChange(event.target.value)}
            className="h-7 rounded border-0 bg-transparent text-sm text-ink outline-none focus:ring-2 focus:ring-goodgreen-300"
          />
        </label>
      </div>
      {value && isCivilDate(value) && value >= today && <DatePreview date={value} today={today} />}
      {value && isCivilDate(value) && value < today && <p className="mt-2 text-sm font-medium text-rose-700">Não é possível marcar retorno em data passada.</p>}
    </div>
  );
}

const inputClass = "w-full rounded-lg border border-slate-300/80 bg-white px-3 text-sm text-ink shadow-sm outline-none transition placeholder:text-slate-400 hover:border-slate-400 focus:border-goodgreen-500 focus:ring-4 focus:ring-goodgreen-100";

interface ActionFormProps {
  item: EsteiraItem;
  today: string;
  form: FormState;
  onChange: (patch: Partial<FormState>) => void;
  onSubmit: () => void;
  onCancel: () => void;
  submitting: boolean;
  error: string | null;
  /** Falha incerta: oferecer repetir o mesmo envio. */
  retryable: boolean;
}

export function ActionForm({ item, today, form, onChange, onSubmit, onCancel, submitting, error, retryable }: ActionFormProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const kind = form.kind;
  const needsFollowUp = kind === "contact" || kind === "attempt";
  const draft = resolvedDraft(form, item);
  const problem = validateDraft(draft, item, today);
  const canKeep = Boolean(item.next_contact_on && item.next_contact_on >= today);
  const dateChoiceVisible = kind === "schedule" || kind === "reschedule" || (needsFollowUp && form.followUp === "new");
  const showTexts = kind !== "cancel" && (dateChoiceVisible || form.followUp === "keep");

  useEffect(() => {
    headingRef.current?.focus();
  }, [kind]);

  return (
    <form
      className="rounded-xl border border-goodgreen-200 bg-white p-4 shadow-sm"
      onSubmit={(event) => {
        event.preventDefault();
        if (!problem && !submitting) onSubmit();
      }}
      aria-labelledby="esteira-action-title"
      noValidate
    >
      <h3 id="esteira-action-title" ref={headingRef} tabIndex={-1} className="font-sans tracking-normal text-base font-bold text-ink outline-none">{ACTION_TITLES[kind]}</h3>

      {kind === "cancel" ? (
        <p className="mt-2 text-sm text-ink-soft">
          O retorno de <strong>{item.next_contact_on ? formatCivilDate(item.next_contact_on) : "—"}</strong> será desmarcado.
          O cliente continua na esteira, em “Sem retorno marcado”.
        </p>
      ) : kind === "reschedule" && item.next_contact_on ? (
        <p className="mt-1 text-sm text-ink-muted">Retorno marcado para {formatCivilDate(item.next_contact_on)}. Escolha o novo dia.</p>
      ) : kind === "schedule" ? (
        <p className="mt-1 text-sm text-ink-muted">Escolha o dia em que você vai falar com o cliente de novo.</p>
      ) : kind === "attempt" ? (
        <p className="mt-1 text-sm text-ink-muted">Anote a tentativa e decida quando tentar de novo.</p>
      ) : (
        <p className="mt-1 text-sm text-ink-muted">Anote o que foi conversado e o próximo passo.</p>
      )}

      <div className="mt-4 flex flex-col gap-4">
        {needsFollowUp && (
          <fieldset>
            <legend className="text-[13px] font-medium text-ink-soft">Canal</legend>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {CHANNELS.map((channel) => (
                <button
                  key={channel}
                  type="button"
                  aria-pressed={form.channel === channel}
                  onClick={() => onChange({ channel: form.channel === channel ? "" : channel })}
                  className={`inline-flex h-8 items-center rounded-md border px-2.5 text-[13px] font-medium outline-none transition focus-visible:ring-2 focus-visible:ring-goodgreen-400 ${
                    form.channel === channel ? "border-goodgreen-300 bg-goodgreen-50 text-goodgreen-800" : "border-slate-200 text-ink-soft hover:border-slate-300"
                  }`}
                >
                  {channel}
                </button>
              ))}
            </div>
          </fieldset>
        )}

        {needsFollowUp && (
          <fieldset>
            <legend className="text-[13px] font-medium text-ink-soft">E agora? <span className="text-rose-700">*</span></legend>
            <div className="mt-1.5 grid gap-1.5">
              {([
                ["new", "Marcar novo retorno", "Escolha o dia abaixo."],
                ...(canKeep ? [["keep", `Manter retorno de ${formatCivilDate(item.next_contact_on!)}`, "Fica a data que já estava marcada."]] : []),
                ["close", "Não marcar retorno agora", "O cliente fica na lista “Sem retorno marcado”."]
              ] as Array<[FollowUp, string, string]>).map(([value, label, hint]) => (
                <label
                  key={value}
                  className={`flex cursor-pointer items-start gap-2.5 rounded-lg border px-3 py-2 transition ${
                    form.followUp === value ? "border-goodgreen-500 bg-goodgreen-50/60" : "border-slate-200 hover:border-slate-300"
                  }`}
                >
                  <input
                    type="radio"
                    name="esteira-follow-up"
                    value={value}
                    checked={form.followUp === value}
                    onChange={() => onChange({ followUp: value })}
                    className="mt-0.5 h-4 w-4 accent-goodgreen-600"
                  />
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-ink">{label}</span>
                    <span className="block text-xs text-ink-muted">{hint}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        )}

        {dateChoiceVisible && (
          <fieldset>
            <legend className="mb-1.5 text-[13px] font-medium text-ink-soft">Data do retorno <span className="text-rose-700">*</span></legend>
            <DatePicker value={form.nextDate} today={today} onChange={(date) => onChange({ nextDate: date })} />
          </fieldset>
        )}

        {showTexts && (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 sm:col-span-2">
              <span className="text-[13px] font-medium text-ink-soft">Próxima ação</span>
              <input
                type="text"
                value={form.nextAction}
                maxLength={SHORT_TEXT_MAX}
                onChange={(event) => onChange({ nextAction: event.target.value })}
                placeholder="Ex.: Confirmar envio dos documentos"
                className={`${inputClass} h-10`}
              />
            </label>
            <label className="flex flex-col gap-1 sm:col-span-2">
              <span className="text-[13px] font-medium text-ink-soft">Falar com</span>
              <input
                type="text"
                value={form.contactTarget}
                maxLength={SHORT_TEXT_MAX}
                onChange={(event) => onChange({ contactTarget: event.target.value })}
                placeholder="Ex.: Cliente, cônjuge, corretor"
                className={`${inputClass} h-10`}
              />
            </label>
          </div>
        )}

        <label className="flex flex-col gap-1">
          <span className="flex items-baseline justify-between text-[13px] font-medium text-ink-soft">
            Observação
            <span className={`text-xs font-normal tabular-nums ${form.note.length > NOTE_MAX - 100 ? "text-amber-800" : "text-ink-muted"}`}>{form.note.length}/{NOTE_MAX}</span>
          </span>
          <textarea
            value={form.note}
            maxLength={NOTE_MAX}
            rows={kind === "cancel" ? 2 : 3}
            onChange={(event) => onChange({ note: event.target.value })}
            placeholder={kind === "attempt" ? "Ex.: Caixa postal, retornar no fim da tarde" : "Opcional"}
            className={`${inputClass} resize-y py-2`}
          />
        </label>
      </div>

      {error && (
        <div role="alert" className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800 ring-1 ring-inset ring-rose-200">
          {error}
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
        <button type="button" onClick={onCancel} className="btn-muted h-10" disabled={submitting}>
          Voltar
        </button>
        <button
          type="submit"
          disabled={Boolean(problem) || submitting}
          title={problem ?? undefined}
          className={kind === "cancel" ? "inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-rose-600 px-4 text-sm font-semibold text-white transition hover:bg-rose-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-rose-100 disabled:opacity-50" : "btn-primary"}
        >
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : retryable ? <RotateCcw className="h-4 w-4" aria-hidden="true" /> : null}
          {submitting ? "Salvando…" : retryable ? "Tentar novamente" : SUBMIT_LABELS[kind]}
        </button>
      </div>
      {problem && !submitting && (
        <p className="mt-2 text-right text-xs text-ink-muted">{problem}</p>
      )}
    </form>
  );
}
