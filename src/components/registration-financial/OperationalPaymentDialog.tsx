import { useState } from "react";
import { todayInSaoPaulo } from "../../lib/registration/financial/dates";
import { DateInput } from "./DateInput";
import { FinancialMoneyInput } from "./FinancialMoneyInput";
import { Alert, Button, Dialog, Field, INPUT, TEXTAREA } from "./ui";

export interface OperationalPaymentRequest { caseId: string; clientName: string; target: "ITBI" | "REGISTRY_FEES"; payer: "GOODCREDIT" | "CLIENT"; suggestedAmountCents: number; }

export function OperationalPaymentDialog({ request, onClose, onConfirm }: { request: OperationalPaymentRequest; onClose: () => void; onConfirm: (value: { amountCents: number; date: string; paymentMethod: string; reference: string; notes: string }) => Promise<void> }) {
  const [amountCents, setAmount] = useState(request.suggestedAmountCents);
  const [date, setDate] = useState<string | null>(todayInSaoPaulo());
  const [paymentMethod, setMethod] = useState("");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  async function submit() {
    if (amountCents <= 0) { setError("Informe o valor pago."); return; }
    if (!date) { setError("Informe a data do pagamento."); return; }
    setSaving(true);
    try { await onConfirm({ amountCents, date, paymentMethod, reference, notes }); onClose(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Não foi possível registrar o pagamento."); }
    finally { setSaving(false); }
  }
  return (
    <Dialog
      title={`Pagamento do ${request.target === "ITBI" ? "ITBI" : "cartório"}`}
      subtitle={`${request.clientName} · ${request.payer === "GOODCREDIT" ? "pago pela GoodCredit" : "pago pelo cliente"}`}
      onClose={onClose}
      footer={<><Button onClick={onClose}>Cancelar</Button><Button variant="primary" onClick={() => void submit()} disabled={saving}>{saving ? "Registrando..." : "Registrar pagamento"}</Button></>}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={request.target === "ITBI" ? "Valor do ITBI" : "Valor das custas"}><FinancialMoneyInput valueCents={amountCents} onChange={setAmount} /></Field>
        <Field label="Data do pagamento"><DateInput value={date} onChange={setDate} /></Field>
        <Field label="Forma de pagamento"><input value={paymentMethod} onChange={(event) => setMethod(event.target.value)} className={INPUT} placeholder="Pix, boleto..." /></Field>
        <Field label="Comprovante ou guia"><input value={reference} onChange={(event) => setReference(event.target.value)} className={INPUT} /></Field>
        <Field label="Observação" className="sm:col-span-2"><textarea value={notes} onChange={(event) => setNotes(event.target.value)} className={TEXTAREA} /></Field>
      </div>
      {request.payer === "GOODCREDIT" && <p className="mt-4 text-sm text-ink-muted">Vira uma saída do caixa deste processo.</p>}
      {error && <div className="mt-4"><Alert tone="error">{error}</Alert></div>}
    </Dialog>
  );
}
