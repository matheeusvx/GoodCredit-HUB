import { duplicateCaseLabels } from "../../lib/registration/financial/caseLabels";
import { useMemo, useState } from "react";
import { REGISTRATION_TRANSACTION_LABELS } from "../../lib/registration/financial/constants";
import { formatDateBR } from "../../lib/registration/financial/dates";
import { formatCentsBRL } from "../../lib/registration/financial/money";
import type { RegistrationFinancialCaseWithMetrics, RegistrationFinancialTransaction, RegistrationFinancialTransactionInput, RegistrationFinancialTransactionType } from "../../types/registrationFinancial";
import { VoidDialog } from "./CaseActionDialogs";
import { DateInput } from "./DateInput";
import { TransactionDialog, type CaseOption } from "./FinancialTransactionForm";
import { Button, Field, INPUT, SelectInput } from "./ui";

type Dialog = { kind: "new"; type: RegistrationFinancialTransactionType } | { kind: "edit"; item: RegistrationFinancialTransaction } | { kind: "void"; item: RegistrationFinancialTransaction } | null;

export function CashFlowTab({ records, transactions, onSave, onVoid }: {
  records: RegistrationFinancialCaseWithMetrics[]; transactions: RegistrationFinancialTransaction[];
  onSave: (caseId: string, input: RegistrationFinancialTransactionInput, editingId: string | null) => Promise<void>;
  onVoid: (id: string, reason: string) => Promise<void>;
}) {
  const [dialog, setDialog] = useState<Dialog>(null);
  const [start, setStart] = useState<string | null>(null);
  const [end, setEnd] = useState<string | null>(null);
  const labels = useMemo(() => duplicateCaseLabels(records), [records]);
  const [search, setSearch] = useState("");
  const [type, setType] = useState<"ALL" | RegistrationFinancialTransactionType>("ALL");
  const [showVoided, setShowVoided] = useState(false);
  const cases = useMemo(() => new Map(records.map((record) => [record.financialCase.id, record.financialCase])), [records]);
  // Finalized or archived cases accept no entries: they are not offered and their entries cannot be edited here.
  const open = (id: string) => { const item = cases.get(id); return Boolean(item && !item.archivedAt && !item.financialFinalizedAt); };
  const options: CaseOption[] = records.filter(({ financialCase }) => open(financialCase.id))
    .map(({ financialCase: item }) => ({ id: item.id, label: `Nº ${item.controlNumber ?? "—"} · ${item.clientName}${labels.get(item.id) ?? ""}`, operationMode: item.operationMode }));

  const filtered = useMemo(() => {
    const term = search.trim().toLocaleLowerCase("pt-BR");
    return transactions.filter((item) => {
      const owner = cases.get(item.caseId);
      const text = `${owner?.controlNumber ?? ""}${labels.get(item.caseId) ?? ""} ${owner?.clientName ?? ""} ${owner?.processReference ?? ""} ${item.category} ${item.description} ${item.paymentMethod}`.toLocaleLowerCase("pt-BR");
      return (showVoided || !item.voidedAt) && (!start || item.transactionDate >= start) && (!end || item.transactionDate <= end)
        && (!term || text.includes(term)) && (type === "ALL" || item.transactionType === type);
    });
  }, [transactions, cases, labels, start, end, search, type, showVoided]);

  return (
    <section role="tabpanel" aria-label="Entradas e saídas" className="stagger space-y-5">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Buscar" className="min-w-[220px] flex-1"><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} className={INPUT} /></Field>
        <Field label="De" className="w-36"><DateInput value={start} onChange={setStart} /></Field>
        <Field label="Até" className="w-36"><DateInput value={end} onChange={setEnd} /></Field>
        <Field label="Tipo" className="w-52">
          <SelectInput value={type} placeholder={null} onChange={setType} options={[["ALL", "Todos"], ...Object.entries(REGISTRATION_TRANSACTION_LABELS)] as Array<["ALL" | RegistrationFinancialTransactionType, string]>} />
        </Field>
        <label className="inline-flex h-10 cursor-pointer items-center gap-2 text-sm text-ink-soft">
          <input type="checkbox" checked={showVoided} onChange={(event) => setShowVoided(event.target.checked)} className="h-4 w-4 accent-goodgreen-600" />Mostrar cancelados
        </label>
        <div className="flex gap-2">
          <Button onClick={() => setDialog({ kind: "new", type: "EXPENSE" })} disabled={!options.length}>Registrar saída</Button>
          <Button variant="primary" onClick={() => setDialog({ kind: "new", type: "INCOME" })} disabled={!options.length}>Registrar entrada</Button>
        </div>
      </div>

      {filtered.length === 0 ? <div className="surface px-6 py-12 text-center text-sm text-ink-muted">{transactions.length ? "Nenhum lançamento com esses filtros." : "Nenhum lançamento ainda."}</div> : (
        <div className="surface relative overflow-x-auto">
          <table className="w-full min-w-[960px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-[13px] text-ink-muted">
              <tr>{["Data", "Processo", "Lançamento", "Forma de pagamento", "Valor"].map((header) => <th key={header} className={`px-4 py-2.5 font-medium ${header === "Valor" ? "text-right" : ""}`}>{header}</th>)}<th className="px-4 py-2.5"><span className="sr-only">Ações</span></th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((item) => {
                const owner = cases.get(item.caseId);
                const voided = Boolean(item.voidedAt);
                const outgoing = item.transactionType === "EXPENSE" || item.transactionType === "REFUND" || (item.transactionType === "ADJUSTMENT" && item.adjustmentDirection === "NEGATIVE");
                return (
                  <tr key={item.id} className={voided ? "text-ink-muted" : ""}>
                    <td className="whitespace-nowrap px-4 py-3 align-top tabular-nums">{formatDateBR(item.transactionDate)}</td>
                    <td className="px-4 py-3 align-top"><p className="font-medium text-ink">Nº {owner?.controlNumber ?? "—"} · {owner?.clientName ?? "—"}{labels.get(item.caseId)}</p></td>
                    <td className="px-4 py-3 align-top">
                      <p className={voided ? "line-through" : "text-ink"}>{REGISTRATION_TRANSACTION_LABELS[item.transactionType]}{item.category ? ` · ${item.category}` : ""}</p>
                      {(item.description || item.depositBank) && <p className="mt-0.5 text-[13px] text-ink-muted">{[item.description, item.depositBank && `em ${item.depositBank}`].filter(Boolean).join(" · ")}</p>}
                      {voided && <p className="mt-0.5 text-[13px] text-rose-700">Cancelado em {formatDateBR(item.voidedAt)}{item.voidReason ? `: ${item.voidReason}` : ""}</p>}
                    </td>
                    <td className="px-4 py-3 align-top">{item.paymentMethod || "—"}</td>
                    <td className={`whitespace-nowrap px-4 py-3 text-right align-top font-semibold tabular-nums ${voided ? "line-through" : outgoing ? "text-ink" : "text-goodgreen-700"}`}>{outgoing ? "− " : ""}{formatCentsBRL(item.amountCents)}</td>
                    <td className="whitespace-nowrap px-4 py-2 text-right align-top">
                      {!voided && open(item.caseId) && <div className="inline-flex gap-1">
                        <Button size="sm" variant="quiet" onClick={() => setDialog({ kind: "edit", item })}>Editar</Button>
                        <Button size="sm" variant="quiet" onClick={() => setDialog({ kind: "void", item })}>Cancelar</Button>
                      </div>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {(dialog?.kind === "new" || dialog?.kind === "edit") && <TransactionDialog
        editing={dialog.kind === "edit" ? dialog.item : null}
        initialType={dialog.kind === "new" ? dialog.type : dialog.item.transactionType}
        cases={dialog.kind === "edit" ? options.filter((option) => option.id === dialog.item.caseId) : options}
        onClose={() => setDialog(null)}
        onSubmit={(caseId, input) => onSave(caseId, input, dialog.kind === "edit" ? dialog.item.id : null)} />}
      {dialog?.kind === "void" && <VoidDialog transaction={dialog.item} onClose={() => setDialog(null)} onConfirm={(reason) => onVoid(dialog.item.id, reason)} />}
    </section>
  );
}
