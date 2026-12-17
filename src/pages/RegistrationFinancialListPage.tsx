import { useCallback, useEffect, useState } from "react";
import { CashFlowTab } from "../components/registration-financial/CashFlowTab";
import { ControlProcessesTab } from "../components/registration-financial/ControlProcessesTab";
import { FinancialReportTab } from "../components/registration-financial/FinancialReportTab";
import { NewCaseDialog } from "../components/registration-financial/NewCaseDialog";
import { OperationalPaymentDialog, type OperationalPaymentRequest } from "../components/registration-financial/OperationalPaymentDialog";
import { RegistrationFinancialTabs, type RegistrationFinancialTab } from "../components/registration-financial/RegistrationFinancialTabs";
import { Alert, useConfirm } from "../components/registration-financial/ui";
import { activeTransactions } from "../lib/registration/financial/categories";
import { formatCentsBRL } from "../lib/registration/financial/money";
import { navigateRegistration, registrationFinancialEditorPath } from "../lib/registration/financial/navigation";
import { ITBI_PAYMENT_STATUS_LABELS, REGISTRY_COSTS_PAYMENT_STATUS_LABELS } from "../lib/registration/financial/operationalConstants";
import {
  createFinancialTransaction, listMyFinancialWorkspaceData, registerOperationalPayment, updateFinancialCaseFields,
  updateFinancialTransaction, voidFinancialTransaction, type RegistrationOperationalCasePatch
} from "../services/registrationFinancialService";
import type { RegistrationFinancialCaseWithMetrics, RegistrationFinancialTransaction, RegistrationFinancialTransactionInput } from "../types/registrationFinancial";

const LIST_PATH = "/registro?ferramenta=balancete&aba=processos";

function tabFromUrl(): RegistrationFinancialTab {
  const value = new URLSearchParams(window.location.search).get("aba");
  return value === "movimentacoes" ? "CASH_FLOW" : value === "relatorio" ? "REPORT" : "PROCESSES";
}

export function RegistrationFinancialListPage({ creating = false }: { creating?: boolean }) {
  const [tab, setTab] = useState<RegistrationFinancialTab>(tabFromUrl);
  const [records, setRecords] = useState<RegistrationFinancialCaseWithMetrics[]>([]);
  const [transactions, setTransactions] = useState<RegistrationFinancialTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [paymentRequest, setPaymentRequest] = useState<OperationalPaymentRequest | null>(null);
  const { confirm, element: confirmDialog } = useConfirm();

  const load = useCallback(async () => {
    try {
      const data = await listMyFinancialWorkspaceData();
      setRecords(data.records);
      setTransactions(data.transactions);
      setMessage("");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Não foi possível carregar o balancete."); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => {
    const refresh = () => { void load(); };
    refresh();
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, [load]);

  function changeTab(next: RegistrationFinancialTab) {
    setTab(next);
    const url = new URL(window.location.href);
    url.searchParams.set("aba", next === "PROCESSES" ? "processos" : next === "CASH_FLOW" ? "movimentacoes" : "relatorio");
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}`);
  }

  async function quickUpdate(id: string, patch: RegistrationOperationalCasePatch) {
    const previous = records;
    setRecords((items) => items.map((record) => (record.financialCase.id === id ? { ...record, financialCase: { ...record.financialCase, ...patch } } : record)));
    try { await updateFinancialCaseFields(id, patch); await load(); }
    catch (error) { setRecords(previous); setMessage(error instanceof Error ? error.message : "Não foi possível salvar a alteração."); throw error; }
  }

  /** "Pago" opens the payment window; leaving "Pago" cancels the payment entry that was posted. */
  async function costStatus(record: RegistrationFinancialCaseWithMetrics, target: "ITBI" | "REGISTRY_FEES", status: string) {
    const item = record.financialCase;
    if (status === "PAID_BY_GOODCREDIT" || status === "PAID_BY_CLIENT") {
      setPaymentRequest({ caseId: item.id, clientName: item.clientName, target, payer: status === "PAID_BY_GOODCREDIT" ? "GOODCREDIT" : "CLIENT", suggestedAmountCents: target === "ITBI" ? item.itbiAmountCents : item.registryCostsCents });
      throw new DOMException("Aguardando a janela de pagamento", "AbortError");
    }
    const reference = target === "ITBI" ? "AUTO:ITBI" : "AUTO:REGISTRY_FEES";
    const posted = activeTransactions(transactions).find((entry) => entry.caseId === item.id && entry.referenceNumber === reference);
    if (posted) {
      const label = (target === "ITBI" ? ITBI_PAYMENT_STATUS_LABELS : REGISTRY_COSTS_PAYMENT_STATUS_LABELS)[status as keyof typeof REGISTRY_COSTS_PAYMENT_STATUS_LABELS];
      if (!(await confirm({ title: "Cancelar o pagamento registrado?", message: `Já existe um pagamento registrado de ${formatCentsBRL(posted.amountCents)} em ${item.clientName}. Mudar para "${label}" cancela esse lançamento.`, confirmLabel: "Cancelar lançamento", danger: true }))) throw new DOMException("Cancelado", "AbortError");
      await voidFinancialTransaction(posted.id, `Pagamento alterado para ${label}`);
    }
    await quickUpdate(item.id, target === "ITBI"
      ? { itbiPaymentStatus: status as RegistrationFinancialCaseWithMetrics["financialCase"]["itbiPaymentStatus"] }
      : { registryCostsPaymentStatus: status as RegistrationFinancialCaseWithMetrics["financialCase"]["registryCostsPaymentStatus"] });
  }

  async function saveTransaction(caseId: string, input: RegistrationFinancialTransactionInput, editingId: string | null) {
    if (editingId) await updateFinancialTransaction(editingId, input); else await createFinancialTransaction(caseId, input);
    await load();
  }
  async function voidTransaction(id: string, reason: string) { await voidFinancialTransaction(id, reason); await load(); }

  return (
    <div className="space-y-5">
      <RegistrationFinancialTabs value={tab} onChange={changeTab} />
      {message && <Alert>{message}</Alert>}
      {loading ? <div className="surface p-10 text-center text-sm text-ink-muted">Carregando processos...</div>
        : tab === "PROCESSES" ? <ControlProcessesTab records={records} onNew={() => navigateRegistration("/registro/balancete/novo")} onOpen={(id) => navigateRegistration(registrationFinancialEditorPath(id))} onQuickUpdate={quickUpdate} onCostStatus={costStatus} />
        : tab === "CASH_FLOW" ? <CashFlowTab records={records} transactions={transactions} onSave={saveTransaction} onVoid={voidTransaction} />
        : <FinancialReportTab records={records} transactions={transactions} />}
      {paymentRequest && <OperationalPaymentDialog request={paymentRequest} onClose={() => setPaymentRequest(null)}
        onConfirm={async (value) => { await registerOperationalPayment({ ...paymentRequest, ...value }); await load(); }} />}
      {confirmDialog}
      {creating && <NewCaseDialog onClose={() => navigateRegistration(LIST_PATH, true)} onCreated={(id) => navigateRegistration(registrationFinancialEditorPath(id), true)} />}
    </div>
  );
}
