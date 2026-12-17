import { useState } from "react";
import { suggestReceipt } from "../../lib/registration/financial/collection";
import { todayInSaoPaulo } from "../../lib/registration/financial/dates";
import { formatCentsBRL } from "../../lib/registration/financial/money";
import type { RegistrationFinancialCase, RegistrationFinancialMetrics, RegistrationFinancialTransaction, RegistrationFinancialTransactionInput } from "../../types/registrationFinancial";
import { DateInput } from "./DateInput";
import { FinancialMoneyInput } from "./FinancialMoneyInput";
import { Alert, Button, Dialog, Field, INPUT, TEXTAREA } from "./ui";

export function DeleteCaseDialog({ financialCase, count, onClose, onConfirm }: {
  financialCase: RegistrationFinancialCase; count: number; onClose: () => void; onConfirm: () => Promise<void>;
}) {
  const [confirmation, setConfirmation] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const confirmed = confirmation.trim() === "EXCLUIR";
  async function submit() {
    if (!confirmed || saving) return;
    setSaving(true);
    try { await onConfirm(); }
    catch (reason) {
      setError(reason instanceof Error ? reason.message : "Não foi possível excluir o cliente.");
      setSaving(false);
    }
  }
  return (
    <Dialog title="Excluir cliente do balancete?" onClose={() => { if (!saving) onClose(); }}
      footer={<><Button onClick={onClose} disabled={saving}>Cancelar</Button>
        <Button variant="danger" disabled={!confirmed || saving} onClick={() => void submit()}>
          {saving ? "Excluindo..." : "Excluir definitivamente"}
        </Button></>}>
      <p className="break-words font-semibold text-ink">{financialCase.clientName} · Nº {financialCase.controlNumber ?? "—"}</p>
      {financialCase.processReference && <p className="break-words text-sm text-ink-soft">{financialCase.processReference}</p>}
      <p className="mt-3 text-sm text-ink-soft">Você vai apagar este processo, os dados de registro e todo o histórico financeiro
        ({count} {count === 1 ? "lançamento" : "lançamentos"}), incluindo recebimentos, ITBI, custas e cancelamentos.
        Os valores sairão do caixa e dos relatórios. Outros processos serão mantidos.</p>
      <p className="mt-3 text-sm font-semibold text-rose-700">Esta ação não pode ser desfeita.</p>
      <Field label="Digite EXCLUIR para confirmar" className="mt-4">
        <input data-autofocus className={INPUT} autoComplete="off" value={confirmation} disabled={saving}
          onChange={event => setConfirmation(event.target.value)} />
      </Field>
      {error && <div className="mt-3"><Alert tone="error">{error}</Alert></div>}
    </Dialog>
  );
}

export const DEPOSIT_BANKS = ["Banco do Brasil", "Bradesco", "Caixa", "Inter", "Itaú", "Nubank", "Santander"];

/** Money the client sent to GoodCredit, split between advisory fee and cost funds. */
export function ReceiptDialog({ financialCase, metrics, onClose, onConfirm }: {
  financialCase: RegistrationFinancialCase; metrics: RegistrationFinancialMetrics; onClose: () => void;
  onConfirm: (input: RegistrationFinancialTransactionInput) => Promise<void>;
}) {
  const suggestion = suggestReceipt(financialCase, metrics);
  const advisoryOnly = financialCase.operationMode === "ADVISORY_ONLY";
  const [advisory, setAdvisory] = useState(suggestion.advisory);
  const [costs, setCosts] = useState(suggestion.costs);
  const [date, setDate] = useState<string | null>(todayInSaoPaulo());
  const [bank, setBank] = useState("");
  const [method, setMethod] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const total = advisory + costs;
  async function submit() {
    if (total <= 0) { setError("Informe quanto foi recebido."); return; }
    if (!date) { setError("Informe a data do recebimento."); return; }
    setSaving(true);
    try {
      await onConfirm({
        transactionType: "INCOME", category: costs === 0 ? "Assessoria" : advisory === 0 ? "Recursos para custas" : "Pagamento total",
        transactionDate: date, amountCents: total, advisoryAllocationCents: advisory, costAllocationCents: costs,
        customerInterestCents: 0, customerTotalPaidCents: total, adjustmentDirection: null, depositBank: advisory > 0 ? bank : "",
        paymentMethod: method, installments: null, installmentAmountCents: null, cardBrand: "", beneficiary: "",
        referenceNumber: "", description: "Recebimento do cliente", notes: ""
      });
      onClose();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Não foi possível registrar o recebimento."); }
    finally { setSaving(false); }
  }
  return (
    <Dialog title="Registrar recebimento" subtitle={financialCase.clientName} onClose={onClose}
      footer={<><Button onClick={onClose}>Cancelar</Button><Button variant="primary" onClick={() => void submit()} disabled={saving}>{saving ? "Registrando..." : `Registrar ${formatCentsBRL(total)}`}</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Assessoria"><FinancialMoneyInput valueCents={advisory} onChange={setAdvisory} /></Field>
        <Field label="Para custas (ITBI e cartório)" hint={advisoryOnly ? "Somente assessoria: as custas são pagas pelo cliente." : undefined}>
          <FinancialMoneyInput valueCents={costs} onChange={setCosts} disabled={advisoryOnly} />
        </Field>
        <Field label="Data do recebimento"><DateInput value={date} onChange={setDate} /></Field>
        <Field label="Forma de pagamento"><input value={method} onChange={(event) => setMethod(event.target.value)} className={INPUT} placeholder="Pix, boleto, cartão..." /></Field>
        {advisory > 0 && <Field label="Banco que recebeu a assessoria" className="sm:col-span-2">
          <input list="receipt-banks" value={bank} maxLength={100} onChange={(event) => setBank(event.target.value)} className={INPUT} />
          <datalist id="receipt-banks">{DEPOSIT_BANKS.map((item) => <option key={item} value={item} />)}</datalist>
        </Field>}
      </div>
      <p className="mt-4 text-sm text-ink-soft">Falta receber {formatCentsBRL(metrics.outstandingTotalCents)}. Este recebimento: <strong className="font-semibold text-ink">{formatCentsBRL(total)}</strong>.</p>
      {total > metrics.outstandingTotalCents && metrics.outstandingTotalCents > 0 && <div className="mt-3"><Alert>O valor passa do que falta receber em {formatCentsBRL(total - metrics.outstandingTotalCents)}.</Alert></div>}
      {error && <div className="mt-3"><Alert tone="error">{error}</Alert></div>}
    </Dialog>
  );
}

/** Cancels an entry with a reason. It stays in the history, struck through. */
export function VoidDialog({ transaction, onClose, onConfirm }: { transaction: RegistrationFinancialTransaction; onClose: () => void; onConfirm: (reason: string) => Promise<void> }) {
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const automatic = transaction.referenceNumber === "AUTO:ITBI" ? " O pagamento do ITBI volta para Pendente." : transaction.referenceNumber === "AUTO:REGISTRY_FEES" ? " O pagamento das custas volta para Pendente." : "";
  async function submit() {
    if (!reason.trim()) { setError("Diga por que o lançamento está sendo cancelado."); return; }
    setSaving(true);
    try { await onConfirm(reason.trim()); onClose(); }
    catch (reason_) { setError(reason_ instanceof Error ? reason_.message : "Não foi possível cancelar."); setSaving(false); }
  }
  return (
    <Dialog title="Cancelar lançamento" subtitle={`${formatCentsBRL(transaction.amountCents)} · ${transaction.description || transaction.category || "sem descrição"}`} onClose={onClose}
      footer={<><Button onClick={onClose}>Voltar</Button><Button variant="danger" onClick={() => void submit()} disabled={saving}>{saving ? "Cancelando..." : "Cancelar lançamento"}</Button></>}>
      <p className="text-sm text-ink-soft">O lançamento continua no histórico, riscado, e deixa de contar nos saldos e no relatório.{automatic}</p>
      <Field label="Motivo" className="mt-4" error={error || undefined}><textarea value={reason} onChange={(event) => setReason(event.target.value)} className={TEXTAREA} /></Field>
    </Dialog>
  );
}

/** Lists what is still open before closing the case's accounts. */
export function FinalizeDialog({ metrics, onClose, onConfirm }: { metrics: RegistrationFinancialMetrics; onClose: () => void; onConfirm: () => Promise<void> }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const open = [
    metrics.outstandingTotalCents > 0 && `Falta receber ${formatCentsBRL(metrics.outstandingTotalCents)} do cliente.`,
    metrics.complementRequiredCents > 0 && `A GoodCredit pagou ${formatCentsBRL(metrics.complementRequiredCents)} a mais do que recebeu para custas.`,
    metrics.plannedExpensesCents > 0 && `Ainda há ${formatCentsBRL(metrics.plannedExpensesCents)} de ITBI ou custas a pagar.`,
    metrics.availableBalanceCents > 0 && `Sobram ${formatCentsBRL(metrics.availableBalanceCents)} de custas, que ficarão como valor a devolver.`
  ].filter((item): item is string => Boolean(item));
  async function submit() {
    setSaving(true);
    try { await onConfirm(); onClose(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Não foi possível finalizar."); setSaving(false); }
  }
  return (
    <Dialog title="Finalizar processo" onClose={onClose}
      footer={<><Button onClick={onClose}>Voltar</Button><Button variant="primary" onClick={() => void submit()} disabled={saving}>{saving ? "Finalizando..." : open.length ? "Finalizar mesmo assim" : "Finalizar processo"}</Button></>}>
      {open.length ? <>
        <p className="text-sm font-medium text-ink">Ainda há pendências:</p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink-soft">{open.map((item) => <li key={item}>{item}</li>)}</ul>
      </> : <p className="text-sm text-ink-soft">As contas deste processo fecham sem pendências.</p>}
      <p className="mt-4 text-sm text-ink-muted">Depois de finalizado, o processo só aceita alterações se for reaberto.</p>
      {error && <div className="mt-3"><Alert tone="error">{error}</Alert></div>}
    </Dialog>
  );
}
