import { useState } from "react";
import { isAutomaticPayment } from "../../lib/registration/financial/categories";
import { REGISTRATION_TRANSACTION_LABELS } from "../../lib/registration/financial/constants";
import { todayInSaoPaulo } from "../../lib/registration/financial/dates";
import { formatCentsBRL } from "../../lib/registration/financial/money";
import { EXPENSE_CATEGORIES } from "../../lib/registration/financial/operationalConstants";
import { validateRegistrationTransaction } from "../../lib/registration/financial/validation";
import type { RegistrationFinancialOperationMode, RegistrationFinancialTransaction, RegistrationFinancialTransactionInput, RegistrationFinancialTransactionType } from "../../types/registrationFinancial";
import { SegmentedControl } from "../ui/SegmentedControl";
import { DEPOSIT_BANKS } from "./CaseActionDialogs";
import { DateInput } from "./DateInput";
import { FinancialMoneyInput } from "./FinancialMoneyInput";
import { Alert, Button, Dialog, Field, INPUT, SelectInput, TEXTAREA } from "./ui";

const AUTOMATIC_INCOME_CATEGORIES = ["", "Assessoria", "Recursos para custas", "Pagamento total"];
type EditableType =Exclude<RegistrationFinancialTransactionType, "DIRECT_CUSTOMER_PAYMENT">;
export interface CaseOption { id: string; label: string; operationMode: RegistrationFinancialOperationMode }

function blank(type: RegistrationFinancialTransactionType): RegistrationFinancialTransactionInput {
  return {
    transactionType: type, category: type === "REFUND" ? "Devolução ao cliente" : "", transactionDate: todayInSaoPaulo(), amountCents: 0,
    advisoryAllocationCents: 0, costAllocationCents: 0, customerInterestCents: 0, customerTotalPaidCents: 0,
    adjustmentDirection: type === "ADJUSTMENT" ? "POSITIVE" : null, depositBank: "", paymentMethod: "", installments: null,
    installmentAmountCents: null, cardBrand: "", beneficiary: "", referenceNumber: "", description: "", notes: ""
  };
}

function fromRecord(item: RegistrationFinancialTransaction): RegistrationFinancialTransactionInput {
  const { id: _id, caseId: _caseId, ownerId: _ownerId, createdAt: _createdAt, updatedAt: _updatedAt, voidedAt: _voidedAt, voidReason: _voidReason, ...input } = item;
  return input;
}

/**
 * New or edited entry. Each type shows only its own fields; on an income the cost part is
 * whatever is not advisory, so the split can never disagree with the amount.
 */
export function TransactionDialog({ editing, initialType = "INCOME", cases, onClose, onSubmit }: {
  editing: RegistrationFinancialTransaction | null;
  initialType?: RegistrationFinancialTransactionType;
  /** The cases the entry may belong to. With one case, no choice is shown. */
  cases: CaseOption[];
  onClose: () => void;
  onSubmit: (caseId: string, input: RegistrationFinancialTransactionInput) => Promise<void>;
}) {
  const [caseId, setCaseId] = useState(editing?.caseId ?? (cases.length === 1 ? cases[0].id : ""));
  const [input, setInput] = useState<RegistrationFinancialTransactionInput>(() => (editing ? fromRecord(editing) : blank(initialType)));
  const [card, setCard] = useState(Boolean(editing && (editing.customerInterestCents > 0 || editing.installments)));
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const selected = cases.find((item) => item.id === caseId);
  const advisoryOnly = selected?.operationMode === "ADVISORY_ONLY";
  const automatic = Boolean(editing && isAutomaticPayment(editing));
  const type = input.transactionType;
  const costPart = Math.max(0, input.amountCents - input.advisoryAllocationCents);

  function set<K extends keyof RegistrationFinancialTransactionInput>(key: K, value: RegistrationFinancialTransactionInput[K]) {
    setInput((current) => ({ ...current, [key]: value }));
  }
  function changeType(next: EditableType) {
    setInput((current) => ({ ...blank(next), transactionDate: current.transactionDate, amountCents: current.amountCents, paymentMethod: current.paymentMethod, description: current.description }));
    setCard(false);
  }

  /** Fills the derived fields the person never types. */
  function finished(): RegistrationFinancialTransactionInput {
    if (type !== "INCOME") return { ...input, advisoryAllocationCents: 0, costAllocationCents: 0, customerInterestCents: 0, customerTotalPaidCents: 0, depositBank: "" };
    const advisory = advisoryOnly ? input.amountCents : Math.min(input.advisoryAllocationCents, input.amountCents);
    const costs = input.amountCents - advisory;
    const interest = card ? input.customerInterestCents : 0;
    return {
      ...input,
      category: AUTOMATIC_INCOME_CATEGORIES.includes(input.category) ? (costs === 0 ? "Assessoria" : advisory === 0 ? "Recursos para custas" : "Pagamento total") : input.category,
      advisoryAllocationCents: advisory, costAllocationCents: costs,
      customerInterestCents: interest, customerTotalPaidCents: input.amountCents + interest,
      depositBank: advisory > 0 ? input.depositBank : "",
      installments: card ? input.installments : null, installmentAmountCents: card ? input.installmentAmountCents : null, cardBrand: card ? input.cardBrand : ""
    };
  }

  async function submit() {
    const value = finished();
    const found = [
      ...(caseId ? [] : ["Escolha o processo."]),
      ...(type === "INCOME" && !advisoryOnly && input.advisoryAllocationCents > input.amountCents ? ["A parte da assessoria não pode passar do valor recebido."] : []),
      ...validateRegistrationTransaction(selected?.operationMode ?? "FULL_PAYMENT_TO_GOODCREDIT", value)
    ];
    setErrors(found);
    if (found.length) return;
    setSaving(true);
    try { await onSubmit(caseId, value); onClose(); }
    catch (reason) { setErrors([reason instanceof Error ? reason.message : "Não foi possível salvar o lançamento."]); setSaving(false); }
  }

  const title = editing ? "Editar lançamento" : type === "INCOME" ? "Registrar entrada" : type === "EXPENSE" ? "Registrar saída" : type === "REFUND" ? "Registrar devolução" : "Registrar ajuste";
  return (
    <Dialog title={title} subtitle={cases.length === 1 ? cases[0].label : undefined} size="lg" onClose={onClose}
      footer={<><Button onClick={onClose}>Cancelar</Button><Button variant="primary" onClick={() => void submit()} disabled={saving}>{saving ? "Salvando..." : editing ? "Salvar lançamento" : "Registrar"}</Button></>}>
      <div className="grid gap-5">
        {cases.length > 1 && <Field label="Processo">
          <SelectInput value={caseId} onChange={setCaseId} disabled={Boolean(editing)} placeholder="Escolha o processo" options={cases.map((item) => [item.id, item.label] as [string, string])} />
        </Field>}
        {automatic ? <Alert tone="info">Este lançamento veio do pagamento do {editing?.referenceNumber === "AUTO:ITBI" ? "ITBI" : "cartório"}. Para mudar valor ou data, cancele-o e registre o pagamento de novo pela ficha do processo.</Alert>
          : type === "DIRECT_CUSTOMER_PAYMENT" ? <p className="text-sm text-ink-soft">{REGISTRATION_TRANSACTION_LABELS.DIRECT_CUSTOMER_PAYMENT}</p>
          : <SegmentedControl<EditableType> label="Tipo de lançamento" fill value={type as EditableType} onChange={changeType} options={[
            { value: "INCOME", label: "Entrada" }, { value: "EXPENSE", label: "Saída" }, { value: "REFUND", label: "Devolução" }, { value: "ADJUSTMENT", label: "Ajuste" }
          ]} />}

        <div className="grid gap-4 sm:grid-cols-2">
          {type === "ADJUSTMENT" && <div className="flex flex-col gap-1.5 sm:col-span-2">
            <span className="text-[13px] font-medium text-ink-soft">O ajuste</span>
            <SegmentedControl label="Direção do ajuste" fill value={input.adjustmentDirection ?? "POSITIVE"} onChange={(value) => set("adjustmentDirection", value)} options={[
              { value: "POSITIVE", label: "Aumenta o saldo de custas" }, { value: "NEGATIVE", label: "Diminui o saldo de custas" }
            ]} />
          </div>}
          <Field label={type === "INCOME" ? "Valor recebido" : "Valor"}><FinancialMoneyInput valueCents={input.amountCents} disabled={automatic} onChange={(value) => set("amountCents", value)} /></Field>
          <Field label="Data"><DateInput value={input.transactionDate} disabled={automatic} onChange={(value) => set("transactionDate", value ?? "")} /></Field>

          {type === "INCOME" && !advisoryOnly && <>
            <Field label="Quanto disso é assessoria"><FinancialMoneyInput valueCents={input.advisoryAllocationCents} onChange={(value) => set("advisoryAllocationCents", value)} /></Field>
            <div className="flex flex-col justify-end gap-1.5 pb-2.5 text-sm text-ink-soft">Para custas: <strong className="font-semibold text-ink">{formatCentsBRL(costPart)}</strong></div>
          </>}
          {type === "INCOME" && (advisoryOnly || input.advisoryAllocationCents > 0) && <Field label="Banco que recebeu a assessoria">
            <input list="transaction-banks" maxLength={100} value={input.depositBank ?? ""} onChange={(event) => set("depositBank", event.target.value)} className={INPUT} />
            <datalist id="transaction-banks">{DEPOSIT_BANKS.map((bank) => <option key={bank} value={bank} />)}</datalist>
          </Field>}

          {type === "EXPENSE" && <Field label="Com o quê">
            <input list="expense-categories" value={input.category} disabled={automatic} onChange={(event) => set("category", event.target.value)} className={INPUT} />
            <datalist id="expense-categories">{EXPENSE_CATEGORIES.map((item) => <option key={item} value={item} />)}</datalist>
          </Field>}
          {(type === "EXPENSE" || type === "REFUND") && <Field label={type === "REFUND" ? "Quem recebeu a devolução" : "Pago a"}><input value={input.beneficiary} onChange={(event) => set("beneficiary", event.target.value)} className={INPUT} /></Field>}
          {type !== "ADJUSTMENT" && <Field label="Forma de pagamento"><input value={input.paymentMethod} onChange={(event) => set("paymentMethod", event.target.value)} className={INPUT} placeholder="Pix, boleto, cartão..." /></Field>}
          <Field label="Descrição" className="sm:col-span-2"><textarea value={input.description} onChange={(event) => set("description", event.target.value)} className={`${TEXTAREA} min-h-20`} /></Field>
        </div>

        {type === "INCOME" && <div className="rounded-lg border border-slate-200">
          <label className="flex cursor-pointer items-center gap-3 px-4 py-3 text-sm font-medium text-ink">
            <input type="checkbox" checked={card} onChange={(event) => setCard(event.target.checked)} className="h-4 w-4 accent-goodgreen-600" />
            O cliente pagou no cartão, com juros ou parcelado
          </label>
          {card && <div className="grid gap-4 border-t border-slate-200 p-4 sm:grid-cols-2">
            <Field label="Juros pagos pelo cliente"><FinancialMoneyInput valueCents={input.customerInterestCents} onChange={(value) => set("customerInterestCents", value)} /></Field>
            <Field label="Parcelas"><input type="number" min={1} inputMode="numeric" value={input.installments ?? ""} onChange={(event) => set("installments", event.target.value ? Math.max(1, Number(event.target.value)) : null)} className={INPUT} /></Field>
            <Field label="Valor da parcela"><FinancialMoneyInput valueCents={input.installmentAmountCents ?? 0} onChange={(value) => set("installmentAmountCents", value || null)} /></Field>
            <Field label="Bandeira"><input value={input.cardBrand} onChange={(event) => set("cardBrand", event.target.value)} className={INPUT} /></Field>
            <p className="text-sm text-ink-soft sm:col-span-2">Total pago pelo cliente: <strong className="font-semibold text-ink">{formatCentsBRL(input.amountCents + input.customerInterestCents)}</strong>. Os juros não entram no caixa do processo.</p>
          </div>}
        </div>}

        {errors.length > 0 && <Alert tone="error">{errors.map((error) => <p key={error}>{error}</p>)}</Alert>}
      </div>
    </Dialog>
  );
}
