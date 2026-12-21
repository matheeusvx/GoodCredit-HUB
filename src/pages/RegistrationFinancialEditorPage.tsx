import { useAuth } from "../contexts/AuthContext";
import { ArrowLeft } from "lucide-react";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { DeleteCaseDialog, FinalizeDialog, ReceiptDialog, VoidDialog } from "../components/registration-financial/CaseActionDialogs";
import { DateInput } from "../components/registration-financial/DateInput";
import { FinancialMoneyInput } from "../components/registration-financial/FinancialMoneyInput";
import { FinancialSummary } from "../components/registration-financial/FinancialSummary";
import { FinancialTimeline } from "../components/registration-financial/FinancialTimeline";
import { TransactionDialog } from "../components/registration-financial/FinancialTransactionForm";
import { OperationalPaymentDialog, type OperationalPaymentRequest } from "../components/registration-financial/OperationalPaymentDialog";
import { Alert, Button, Field, INPUT, Section, SelectInput, TEXTAREA, useConfirm } from "../components/registration-financial/ui";
import { SegmentedControl } from "../components/ui/SegmentedControl";
import { caseDraftKey, useRegistrationCaseAutosave, type CaseSaveStatus } from "../hooks/useRegistrationCaseAutosave";
import { calculateRegistrationFinancialMetrics, canChangeOperationMode } from "../lib/registration/financial/calculations";
import { activeTransactions } from "../lib/registration/financial/categories";
import { toCaseInput } from "../lib/registration/financial/caseInput";
import { deriveCollectionStatus, collectionChoices, type CollectionChoice } from "../lib/registration/financial/collectionStatus";
import { todayInSaoPaulo } from "../lib/registration/financial/dates";
import { navigateRegistration } from "../lib/registration/financial/navigation";
import { generateRegistrationFinancialPdf } from "../lib/registration/financial/pdf";
import { IQ_STATUS_LABELS, ITBI_PAYMENT_STATUS_LABELS, PAYMENT_STATUS_LABELS, REGISTRY_COSTS_PAYMENT_STATUS_LABELS, SELLER_PAYMENT_STATUS_LABELS } from "../lib/registration/financial/operationalConstants";
import {
  archiveFinancialCase, createFinancialTransaction, deleteFinancialCase, finalizeFinancialCase, getMyFinancialCaseById, listRegistrationOperationalSuggestions,
  registerOperationalPayment, reopenFinancialCase, restoreFinancialCase, updateFinancialTransaction, voidFinancialTransaction
} from "../services/registrationFinancialService";
import type { RegistrationFinancialCase, RegistrationFinancialCaseInput, RegistrationFinancialTransaction, RegistrationFinancialTransactionType } from "../types/registrationFinancial";

const LIST_PATH = "/registro?ferramenta=balancete&aba=processos";
type CostTarget = "ITBI" | "REGISTRY_FEES";
type Dialogs =
  | { kind: "delete" }
  | { kind: "receipt" } | { kind: "finalize" } | { kind: "payment"; request: OperationalPaymentRequest }
  | { kind: "void"; transaction: RegistrationFinancialTransaction }
  | { kind: "transaction"; editing: RegistrationFinancialTransaction | null; type: RegistrationFinancialTransactionType }
  | null;

export function RegistrationFinancialEditorPage({ caseId }: { caseId: string }) {
  const { user } = useAuth();
  const draftKey = caseDraftKey(caseId, user?.id);
  const [record, setRecord] = useState<RegistrationFinancialCase | null>(null);
  const [input, setInput] = useState<RegistrationFinancialCaseInput | null>(null);
  const [transactions, setTransactions] = useState<RegistrationFinancialTransaction[]>([]);
  const [loadError, setLoadError] = useState("");
  const [message, setMessage] = useState("");
  const [dialog, setDialog] = useState<Dialogs>(null);
  const [draft, setDraft] = useState<RegistrationFinancialCaseInput | null>(null);
  const [suggestions, setSuggestions] = useState({ referrals: [] as string[], bankBranches: [] as string[], registryOffices: [] as string[] });
  const { confirm, element: confirmDialog } = useConfirm();
  const locked = Boolean(record?.archivedAt || record?.financialFinalizedAt);

  const autosave = useRegistrationCaseAutosave({
    caseId, draftKey, input: input ?? ({} as RegistrationFinancialCaseInput), enabled: Boolean(record && input) && !locked,
    onSaved: useCallback((saved: RegistrationFinancialCase) => setRecord(saved), [])
  });
  const { reset } = autosave;

  const load = useCallback(async () => {
    try {
      const detail = await getMyFinancialCaseById(caseId);
      const fresh = toCaseInput(detail.financialCase);
      setRecord(detail.financialCase);
      setTransactions(detail.transactions);
      setInput(fresh);
      reset(fresh, detail.financialCase.updatedAt);
      setLoadError("");
      const stored = localStorage.getItem(draftKey);
      const kept = stored ? (JSON.parse(stored) as { input: RegistrationFinancialCaseInput }).input : null;
      setDraft(kept && JSON.stringify(kept) !== JSON.stringify(fresh) ? kept : null);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Não foi possível carregar o processo.");
    }
  }, [caseId, draftKey, reset]);
  useEffect(() => { void load(); void listRegistrationOperationalSuggestions().then(setSuggestions).catch(() => undefined); }, [load]);

  const current = useMemo(() => (record && input ? { ...record, ...input } : null), [record, input]);
  const metrics = useMemo(() => (current ? calculateRegistrationFinancialMetrics(current, transactions) : null), [current, transactions]);
  if (loadError && !record) return <Alert tone="error">{loadError}</Alert>;
  if (!record || !input || !current || !metrics) return <div className="surface p-10 text-center text-sm text-ink-muted">Carregando processo...</div>;
  const collection = deriveCollectionStatus(current, metrics);
  const live = activeTransactions(transactions);

  function set<K extends keyof RegistrationFinancialCaseInput>(key: K, value: RegistrationFinancialCaseInput[K]) {
    setInput((value_) => (value_ ? { ...value_, [key]: value } : value_));
  }

  /** Money actions run on the saved case: save what is typed first, then reload what the server now has. */
  async function act(run: () => Promise<void>) {
    setMessage("");
    await autosave.flush();
    if (!autosave.isClean()) throw new Error("As últimas alterações não foram salvas. Resolva o aviso abaixo do título antes de mexer em valores.");
    await run();
    await load();
  }

  async function leave() { await autosave.flush(); navigateRegistration(LIST_PATH); }

  async function prepareDelete() {
    await autosave.flush();
    if (!autosave.isClean()) {
      setMessage("Confira as alterações não salvas ou recarregue o processo antes de excluir.");
      return;
    }
    setMessage("");
    setDialog({ kind: "delete" });
  }

  async function removeCase() {
    await deleteFinancialCase(caseId, record!.updatedAt);
    try { localStorage.removeItem(draftKey); }
    finally { navigateRegistration(LIST_PATH, true); }
  }

  async function changeMode(next: RegistrationFinancialCaseInput["operationMode"]) {
    if (next === input!.operationMode) return;
    const check = canChangeOperationMode(transactions, next);
    if (!check.allowed) { setMessage(check.reason); return; }
    if (live.length && !(await confirm({ title: "Mudar a modalidade?", message: "Este processo já tem lançamentos. Mudar a modalidade muda o que é cobrado do cliente.", confirmLabel: "Mudar modalidade" }))) return;
    set("operationMode", next);
  }

  async function changeCostStatus(target: CostTarget, status: string) {
    const amount = target === "ITBI" ? input!.itbiAmountCents : input!.registryCostsCents;
    if (status === "PAID_BY_GOODCREDIT" || status === "PAID_BY_CLIENT") {
      setDialog({ kind: "payment", request: { caseId, clientName: input!.clientName, target, payer: status === "PAID_BY_GOODCREDIT" ? "GOODCREDIT" : "CLIENT", suggestedAmountCents: amount } });
      return;
    }
    const reference = target === "ITBI" ? "AUTO:ITBI" : "AUTO:REGISTRY_FEES";
    const posted = live.find((item) => item.referenceNumber === reference);
    const key = target === "ITBI" ? "itbiPaymentStatus" : "registryCostsPaymentStatus";
    if (posted) {
      const labels: Record<string, string> = target === "ITBI" ? ITBI_PAYMENT_STATUS_LABELS : REGISTRY_COSTS_PAYMENT_STATUS_LABELS;
      if (!(await confirm({ title: "Cancelar o pagamento registrado?", message: `Já existe um pagamento registrado de ${new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(posted.amountCents / 100)}. Mudar para "${labels[status]}" cancela esse lançamento.`, confirmLabel: "Cancelar lançamento", danger: true }))) return;
      try { await act(() => voidFinancialTransaction(posted.id, `Pagamento alterado para ${labels[status]}`)); }
      catch (error) { setMessage(error instanceof Error ? error.message : "Não foi possível alterar o pagamento."); return; }
    }
    set(key, status as RegistrationFinancialCaseInput[typeof key]);
  }

  function changeSellerPayment(status: RegistrationFinancialCaseInput["sellerPaymentStatus"]) {
    setInput((value) => value && ({ ...value, sellerPaymentStatus: status, sellerPaymentDate: status === "PAID" && !value.sellerPaymentDate ? todayInSaoPaulo() : value.sellerPaymentDate }));
  }

  async function toggleArchived() {
    const restoring = Boolean(record!.archivedAt);
    if (!restoring && !(await confirm({ title: "Arquivar este processo?", message: "Ele sai da lista principal, mas continua no relatório.", confirmLabel: "Arquivar" }))) return;
    try { await act(() => (restoring ? restoreFinancialCase(caseId) : archiveFinancialCase(caseId))); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Não foi possível arquivar."); }
  }
  async function reopen() {
    if (!(await confirm({ title: "Reabrir este processo?", message: "Ele volta a aceitar alterações e lançamentos.", confirmLabel: "Reabrir" }))) return;
    try { await act(() => reopenFinancialCase(caseId)); } catch (error) { setMessage(error instanceof Error ? error.message : "Não foi possível reabrir."); }
  }

  const choices = collectionChoices(input.collectionStatus, metrics);
  const single = [{ id: caseId, label: `Nº ${record.controlNumber ?? "—"} · ${input.clientName}`, operationMode: input.operationMode }];

  return (
    <div className="space-y-5">
      <datalist id="referral-list">{suggestions.referrals.map((value) => <option key={value} value={value} />)}</datalist>
      <datalist id="bank-list">{suggestions.bankBranches.map((value) => <option key={value} value={value} />)}</datalist>
      <datalist id="registry-list">{suggestions.registryOffices.map((value) => <option key={value} value={value} />)}</datalist>

      <div>
        <button type="button" onClick={() => void leave()} className="-ml-2 inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[13px] font-medium text-ink-muted transition-colors hover:bg-slate-100 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-400/60">
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />Processos
        </button>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="truncate text-2xl font-semibold text-ink">Nº {record.controlNumber ?? "—"} · {input.clientName || "Sem nome"}</h2>
            <SaveIndicator status={locked ? "IDLE" : autosave.status} savedAt={autosave.savedAt} message={autosave.message} locked={locked} onRetry={() => void autosave.retry()} onReload={() => void load()} />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => void autosave.flush().then(() => generateRegistrationFinancialPdf({ financialCase: current, transactions, metrics }))}>Baixar PDF</Button>
            {!record.archivedAt && (record.financialFinalizedAt ? <Button onClick={() => void reopen()}>Reabrir</Button> : <Button onClick={() => setDialog({ kind: "finalize" })}>Finalizar processo</Button>)}
            <Button onClick={() => void toggleArchived()}>{record.archivedAt ? "Restaurar" : "Arquivar"}</Button>
            {record.ownerId === user?.id && <Button variant="danger" onClick={() => void prepareDelete()}>Excluir cliente</Button>}
          </div>
        </div>
      </div>

      {draft && !locked && <Alert>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span>Há alterações deste processo que não chegaram a ser salvas neste navegador.</span>
          <span className="flex gap-2">
            <Button size="sm" variant="primary" onClick={() => { setInput(draft); setDraft(null); }}>Recuperar</Button>
            <Button size="sm" onClick={() => { localStorage.removeItem(draftKey); setDraft(null); }}>Descartar</Button>
          </span>
        </div>
      </Alert>}
      {message && <Alert>{message}</Alert>}
      {locked && <Alert tone="info">Processo {record.archivedAt ? "arquivado" : "finalizado"}. Para alterar, {record.archivedAt ? "restaure" : "reabra"} o processo.</Alert>}

      <FinancialSummary metrics={metrics} collection={collection}
        action={!locked && metrics.outstandingTotalCents > 0 && <Button variant="primary" onClick={() => setDialog({ kind: "receipt" })}>Registrar recebimento</Button>} />

      <Section title="Cliente">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Field label="Cliente" className="xl:col-span-2" error={!input.clientName.trim() ? "Informe o nome do cliente." : undefined}><Text value={input.clientName} onChange={(value) => set("clientName", value)} disabled={locked} /></Field>
          <Field label="Referência do processo"><Text value={input.processReference} onChange={(value) => set("processReference", value)} disabled={locked} /></Field>
          <Field label="Cidade"><Text value={input.city} onChange={(value) => set("city", value)} disabled={locked} /></Field>
          <Field label="Início do atendimento na GoodCredit">
            <input type="date" required max={todayInSaoPaulo()} value={input.openedAt} onChange={event => set("openedAt", event.target.value)} disabled={locked} className={INPUT} />
          </Field>
          <Field label="Data de assinatura"><DateInput value={input.signingDate} onChange={(value) => set("signingDate", value)} disabled={locked} /></Field>
          <Field label="Indicação"><Text value={input.referralSource} onChange={(value) => set("referralSource", value)} disabled={locked} list="referral-list" /></Field>
          <Field label="Agência/Banco"><Text value={input.bankBranch} onChange={(value) => set("bankBranch", value)} disabled={locked} list="bank-list" /></Field>
          <Field label="IQ"><SelectInput value={input.iqStatus} options={IQ_STATUS_LABELS} onChange={(value) => set("iqStatus", value)} disabled={locked} /></Field>
        </div>
      </Section>

      <Section title="Valores">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <span className="text-[13px] font-medium text-ink-soft">Modalidade</span>
            <div className={locked ? "pointer-events-none opacity-60" : ""}>
              <SegmentedControl label="Modalidade" fill value={input.operationMode} onChange={(next) => void changeMode(next)} options={[
                { value: "FULL_PAYMENT_TO_GOODCREDIT", label: "Pagamento total" }, { value: "ADVISORY_ONLY", label: "Somente assessoria" }
              ]} />
            </div>
          </div>
          <Field label="Status de pagamento"><SelectInput value={input.paymentStatus} options={PAYMENT_STATUS_LABELS} onChange={(value) => set("paymentStatus", value)} disabled={locked} /></Field>
          <Field label="Cobrança">
            <SelectInput<CollectionChoice> value={choices.value} placeholder={null} disabled={locked}
              onChange={(value) => set("collectionStatus", value === "AUTO" ? null : value)}
              options={choices.options} />
          </Field>
          <Field label="Assessoria"><FinancialMoneyInput valueCents={input.advisoryFeeExpectedCents} onChange={(value) => set("advisoryFeeExpectedCents", value)} disabled={locked} /></Field>
          <Field label="Preço fechado com o cliente" hint="Já com a assessoria. Deixe vazio se não houver."><FinancialMoneyInput valueCents={input.agreedTotalCents ?? 0} onChange={(value) => set("agreedTotalCents", value)} disabled={locked} /></Field>
          <Field label="Quem paga ou reembolsa" className="sm:col-span-2"><Text value={input.payerName ?? ""} onChange={(value) => set("payerName", value)} disabled={locked} /></Field>
        </div>
      </Section>

      <Section title="ITBI e cartório">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Field label="Valor do ITBI"><FinancialMoneyInput valueCents={input.itbiAmountCents} onChange={(value) => set("itbiAmountCents", value)} disabled={locked || input.itbiPaymentStatus === "PAID_BY_GOODCREDIT" || input.itbiPaymentStatus === "PAID_BY_CLIENT"} /></Field>
          <Field label="Pagamento do ITBI"><SelectInput value={input.itbiPaymentStatus} options={ITBI_PAYMENT_STATUS_LABELS} onChange={(value) => void changeCostStatus("ITBI", value)} disabled={locked} /></Field>
          <Field label="Valor das custas"><FinancialMoneyInput valueCents={input.registryCostsCents} onChange={(value) => set("registryCostsCents", value)} disabled={locked || input.registryCostsPaymentStatus === "PAID_BY_GOODCREDIT" || input.registryCostsPaymentStatus === "PAID_BY_CLIENT"} /></Field>
          <Field label="Pagamento das custas"><SelectInput value={input.registryCostsPaymentStatus} options={REGISTRY_COSTS_PAYMENT_STATUS_LABELS} onChange={(value) => void changeCostStatus("REGISTRY_FEES", value)} disabled={locked} /></Field>
          <Field label="Cartório" className="sm:col-span-2"><Text value={input.registryOffice} onChange={(value) => set("registryOffice", value)} disabled={locked} list="registry-list" /></Field>
          <Field label="Protocolo" className="sm:col-span-2"><Text value={input.protocolReference} onChange={(value) => set("protocolReference", value)} disabled={locked} /></Field>
        </div>
      </Section>

      <Section title="Andamento">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Status operacional" className="sm:col-span-3"><textarea value={input.operationalStatus} onChange={(event) => set("operationalStatus", event.target.value)} disabled={locked} className={TEXTAREA} /></Field>
          <Field label="Entrega no banco"><DateInput value={input.bankDeliveryDate} onChange={(value) => set("bankDeliveryDate", value)} disabled={locked} /></Field>
          <Field label="Pagamento ao vendedor"><SelectInput value={input.sellerPaymentStatus} options={SELLER_PAYMENT_STATUS_LABELS} onChange={changeSellerPayment} disabled={locked} /></Field>
          <Field label="Data do pagamento ao vendedor"><DateInput value={input.sellerPaymentDate} onChange={(value) => set("sellerPaymentDate", value)} disabled={locked} /></Field>
          <Field label="Observações" className="sm:col-span-3"><textarea value={input.notes} onChange={(event) => set("notes", event.target.value)} disabled={locked} className={TEXTAREA} /></Field>
        </div>
      </Section>

      <Section title={`Lançamentos (${live.length})`} actions={!locked && <Button size="sm" onClick={() => setDialog({ kind: "transaction", editing: null, type: "EXPENSE" })}>Novo lançamento</Button>}>
        <FinancialTimeline transactions={transactions} disabled={locked}
          onEdit={(item) => setDialog({ kind: "transaction", editing: item, type: item.transactionType })}
          onVoid={(item) => setDialog({ kind: "void", transaction: item })} />
      </Section>

      {dialog?.kind === "delete" && <DeleteCaseDialog financialCase={record} count={transactions.length}
        onClose={() => setDialog(null)} onConfirm={removeCase} />}
      {dialog?.kind === "receipt" && <ReceiptDialog financialCase={current} metrics={metrics} onClose={() => setDialog(null)}
        onConfirm={(value) => act(() => createFinancialTransaction(caseId, value))} />}
      {dialog?.kind === "finalize" && <FinalizeDialog metrics={metrics} onClose={() => setDialog(null)} onConfirm={() => act(() => finalizeFinancialCase(caseId))} />}
      {dialog?.kind === "payment" && <OperationalPaymentDialog request={dialog.request} onClose={() => setDialog(null)}
        onConfirm={(value) => act(() => registerOperationalPayment({ ...dialog.request, ...value }))} />}
      {dialog?.kind === "void" && <VoidDialog transaction={dialog.transaction} onClose={() => setDialog(null)}
        onConfirm={(reason) => act(() => voidFinancialTransaction(dialog.transaction.id, reason))} />}
      {dialog?.kind === "transaction" && <TransactionDialog editing={dialog.editing} initialType={dialog.type} cases={single} onClose={() => setDialog(null)}
        onSubmit={(id, value) => act(() => (dialog.editing ? updateFinancialTransaction(dialog.editing.id, value) : createFinancialTransaction(id, value)))} />}
      {confirmDialog}
    </div>
  );
}

function Text({ value, onChange, disabled, list }: { value: string; onChange: (value: string) => void; disabled: boolean; list?: string }) {
  return <input list={list} value={value} onChange={(event) => onChange(event.target.value)} disabled={disabled} className={INPUT} autoComplete="off" />;
}

function SaveIndicator({ status, savedAt, message, locked, onRetry, onReload }: {
  status: CaseSaveStatus; savedAt: Date | null; message: string; locked: boolean; onRetry: () => void; onReload: () => void;
}) {
  let content: ReactNode;
  if (locked) content = <span className="text-ink-muted">Somente leitura</span>;
  else if (status === "PENDING" || status === "SAVING") content = <span className="text-ink-muted">Salvando...</span>;
  else if (status === "SAVED" && savedAt) content = <span className="text-ink-muted">Salvo às {savedAt.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</span>;
  else if (status === "INVALID") content = <span className="text-rose-700">Não salvo: {message}</span>;
  else if (status === "ERROR") content = <span className="text-rose-700">Não foi salvo. <button type="button" onClick={onRetry} className="font-semibold underline underline-offset-2">Tentar de novo</button></span>;
  else if (status === "CONFLICT") content = <span className="text-rose-700">{message} <button type="button" onClick={onReload} className="font-semibold underline underline-offset-2">Recarregar</button></span>;
  else content = <span className="text-ink-muted">As alterações são salvas sozinhas</span>;
  return <p className="mt-1 min-h-5 text-[13px]" aria-live="polite">{content}</p>;
}
