import { Info, Loader2, X } from "lucide-react";
import { forwardRef, useEffect, useRef, useState } from "react";
import type { EsteiraDirectory, EsteiraItem } from "../../types/esteira";
import { EsteiraApiError, type EsteiraClient } from "../../lib/esteira/client";
import { buildTransferInput, describeOwners, newEventId, NOTE_MAX, stepDisplayName, transferTargets } from "../../lib/esteira/contract";
import { clientName } from "./WorkItemList";

interface TransferDialogProps {
  client: EsteiraClient;
  item: EsteiraItem;
  currentUserId: string | null;
  directory?: EsteiraDirectory;
  /** Relê a ficha; em 404 a própria ficha se fecha. */
  reload: () => Promise<unknown>;
  onClose: (uncertain: boolean) => void;
  onTransferred: (message: string) => void;
  onGone: (message: string) => void;
  onSessionExpired: () => void;
}

export function transferErrorMessage(error: EsteiraApiError, restoring: boolean): string {
  switch (error.status) {
    case 400: return "O Hub recusou os dados enviados. Revise os campos e tente novamente.";
    case 403: return "Acesso restrito: sua conta não pode transferir este processo.";
    case 409: return "Este processo foi alterado por outra pessoa. Os dados foram recarregados: confira o responsável atual e confirme de novo.";
    case 422: return restoring
      ? "Não foi possível restaurar: a etapa não tem responsável configurado ou a atribuição manual já foi removida."
      : "Essa pessoa não pode receber o processo ou já é a responsável. Escolha outra.";
    default: return "Não foi possível confirmar a transferência. Tente novamente: ela não será duplicada.";
  }
}

/** Transferência de responsável, exclusiva do Hub. */
export const TransferDialog = forwardRef<HTMLDivElement, TransferDialogProps>(function TransferDialog(
  { client, item, currentUserId, directory, reload, onClose, onTransferred, onGone, onSessionExpired },
  ref
) {
  const [target, setTarget] = useState("");
  const [restore, setRestore] = useState(false);
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uncertain, setUncertain] = useState(false);
  const pendingRef = useRef<{ key: string; eventId: string } | null>(null);
  const submittingRef = useRef(false);
  const titleRef = useRef<HTMLHeadingElement>(null);

  const owners = describeOwners(item.owner_user_ids, currentUserId, directory);
  const targets = transferTargets(item.owner_user_ids, currentUserId, directory);
  const manual = Boolean(item.manual_owner_id);
  // Depois de uma recarga, a escolha anterior pode não valer mais.
  const restoring = restore && manual;
  const selected = targets.some((option) => option.id === target) ? target : "";
  const ready = restoring || Boolean(selected);

  useEffect(() => titleRef.current?.focus(), []);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || submittingRef.current) return;
      event.preventDefault();
      onClose(uncertain);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose, uncertain]);

  async function submit() {
    if (!ready || submittingRef.current) return;
    const ownerId = restoring ? null : selected;
    const key = JSON.stringify(buildTransferInput(item, ownerId, note, ""));
    // Um envio incerto é repetido com o mesmo event_id e o mesmo conteúdo.
    const eventId = pendingRef.current?.key === key ? pendingRef.current.eventId : newEventId();
    pendingRef.current = { key, eventId };
    submittingRef.current = true;
    setSubmitting(true);
    setError(null);
    try {
      await client.transfer(buildTransferInput(item, ownerId, note, eventId));
      onTransferred(ownerId === null
        ? `${clientName(item)} voltou para o responsável da etapa ${stepDisplayName(item.step_name)}.`
        : `${clientName(item)} foi transferido para ${ownerId === currentUserId ? "você" : directory?.[ownerId] ?? "o novo responsável"}.`);
    } catch (caught) {
      const failure = caught instanceof EsteiraApiError ? caught : new EsteiraApiError("network", 0, "Falha de comunicação.");
      if (failure.status === 401) onSessionExpired();
      else if (failure.status === 404) onGone("O processo não está mais disponível na sua carteira. A lista foi atualizada.");
      else {
        if (!failure.uncertain) pendingRef.current = null;
        setUncertain(failure.uncertain);
        // 409 e 422 indicam dados antigos: recarrega antes de liberar nova confirmação.
        if (failure.status === 409 || failure.status === 422 || failure.status === 403) await reload();
        setError(transferErrorMessage(failure, ownerId === null));
      }
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  return (
    <div className="absolute inset-0 z-10 flex items-center justify-center p-4">
      <div className="absolute inset-0 animate-fade bg-ink/40" aria-hidden="true" onClick={() => !submitting && onClose(uncertain)} />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby="esteira-transfer-title"
        className="relative flex max-h-full w-full max-w-md flex-col overflow-hidden rounded-xl bg-white shadow-lift"
      >
        <header className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="min-w-0">
            <h2 id="esteira-transfer-title" ref={titleRef} tabIndex={-1} className="font-sans text-base font-bold tracking-normal text-ink outline-none">Transferir responsável</h2>
            <p className="mt-0.5 truncate text-[13px] text-ink-muted">{clientName(item)}</p>
          </div>
          <button type="button" onClick={() => onClose(uncertain)} disabled={submitting} aria-label="Fechar transferência" className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ink-muted outline-none transition hover:bg-slate-100 hover:text-ink focus-visible:ring-2 focus-visible:ring-goodgreen-400">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </header>
        <form
          className="flex min-h-0 flex-col"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <div className="flex min-h-0 flex-col gap-4 overflow-y-auto px-5 py-4">
            <div>
              <p className="text-[13px] font-medium text-ink-soft">{owners.names.length > 1 ? "Responsáveis atuais" : "Responsável atual"}</p>
              <p className="mt-0.5 text-sm font-semibold text-ink">{owners.unassigned ? "Sem responsável" : owners.names.join(" e ")}</p>
              {manual && <p className="text-xs text-ink-muted">Atribuição manual no Hub</p>}
              {owners.names.length > 1 && <p className="text-xs text-ink-muted">Todos serão substituídos por quem você escolher.</p>}
            </div>

            {manual && (
              <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-slate-200 px-3 py-2.5 text-sm text-ink hover:bg-slate-50">
                <input
                  type="checkbox"
                  checked={restoring}
                  disabled={submitting}
                  onChange={(event) => {
                    setRestore(event.target.checked);
                    setError(null);
                  }}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-goodgreen-600"
                />
                <span>
                  <span className="block font-medium">Restaurar responsável da etapa</span>
                  <span className="block text-xs text-ink-muted">O processo volta para quem cuida de {stepDisplayName(item.step_name)}.</span>
                </span>
              </label>
            )}

            {!restoring && (
              <label className="flex flex-col gap-1">
                <span className="text-[13px] font-medium text-ink-soft">Novo responsável</span>
                <select
                  value={selected}
                  disabled={submitting || !targets.length}
                  onChange={(event) => {
                    setTarget(event.target.value);
                    setError(null);
                  }}
                  className="h-10 w-full rounded-lg border border-slate-300/80 bg-white px-3 pr-9 text-sm text-ink shadow-sm outline-none transition hover:border-slate-400 focus:border-goodgreen-500 focus:ring-4 focus:ring-goodgreen-100 disabled:opacity-60"
                >
                  <option value="">{targets.length ? "Escolha uma pessoa" : "Nenhum integrante disponível"}</option>
                  {targets.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
                </select>
              </label>
            )}

            <label className="flex flex-col gap-1">
              <span className="text-[13px] font-medium text-ink-soft">Justificativa (opcional)</span>
              <textarea
                value={note}
                maxLength={NOTE_MAX}
                rows={3}
                disabled={submitting}
                onChange={(event) => setNote(event.target.value)}
                placeholder="Ex.: Cobertura de férias"
                className="w-full resize-y rounded-lg border border-slate-300/80 bg-white px-3 py-2 text-sm text-ink shadow-sm outline-none transition placeholder:text-slate-400 hover:border-slate-400 focus:border-goodgreen-500 focus:ring-4 focus:ring-goodgreen-100"
              />
            </label>

            <p className="flex gap-2 rounded-lg bg-slate-50 px-3 py-2.5 text-[13px] text-ink-soft">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
              A transferência vale só no Hub e permanece até a próxima mudança de etapa.
            </p>

            {error && <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800 ring-1 ring-inset ring-rose-200">{error}</p>}
          </div>
          <footer className="flex flex-wrap justify-end gap-2 border-t border-slate-200 px-5 py-3">
            <button type="button" onClick={() => onClose(uncertain)} disabled={submitting} className="btn-muted">Cancelar</button>
            <button type="submit" disabled={!ready || submitting} className="btn-primary">
              {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {submitting ? "Transferindo…" : "Confirmar transferência"}
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
});
