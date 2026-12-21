import { useMemo, useState, type ReactNode } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useAuth } from "../../contexts/AuthContext";
import { DERIVED_COLLECTION_LABELS } from "../../lib/registration/financial/collectionStatus";
import { REGISTRATION_FINANCIAL_STATUS_LABELS } from "../../lib/registration/financial/constants";
import { formatDateBR, monthRange, todayInSaoPaulo } from "../../lib/registration/financial/dates";
import { formatCentsBRL } from "../../lib/registration/financial/money";
import { calculateCashFlowReport } from "../../lib/registration/financial/operationalReport";
import { IQ_STATUS_LABELS, PAYMENT_STATUS_LABELS } from "../../lib/registration/financial/operationalConstants";
import { downloadFinancialReportCsv, generateFinancialReportPdf } from "../../lib/registration/financial/reportExport";
import type { RegistrationFinancialCaseWithMetrics, RegistrationFinancialReportFilters, RegistrationFinancialTransaction } from "../../types/registrationFinancial";
import { SegmentedControl } from "../ui/SegmentedControl";
import { StatTile } from "../ui/StatTile";
import { DateInput } from "./DateInput";
import { Button, Field, INPUT, SelectInput } from "./ui";

type Period = "MONTH" | "PREVIOUS" | "3MONTHS" | "YEAR" | "CUSTOM";
const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const monthLabel = (competence: string) => { const [year, month] = competence.split("-"); return `${MONTHS[Number(month) - 1]}/${year.slice(2)}`; };
const compact = (value: number) => new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 }).format(value);

function periodRange(period: Exclude<Period, "CUSTOM">): Pick<RegistrationFinancialReportFilters, "startDate" | "endDate"> {
  const today = todayInSaoPaulo();
  if (period === "MONTH") return monthRange(0, today);
  if (period === "PREVIOUS") return monthRange(-1, today);
  if (period === "3MONTHS") return { startDate: monthRange(-2, today).startDate, endDate: monthRange(0, today).endDate };
  return { startDate: `${today.slice(0, 4)}-01-01`, endDate: `${today.slice(0, 4)}-12-31` };
}

export function FinancialReportTab({ records, transactions }: { records: RegistrationFinancialCaseWithMetrics[]; transactions: RegistrationFinancialTransaction[] }) {
  const { user } = useAuth();
  const [period, setPeriod] = useState<Period>("MONTH");
  const [more, setMore] = useState(false);
  const [filters, setFilters] = useState<RegistrationFinancialReportFilters>(() => ({ ...periodRange("MONTH"), clientSearch: "", processSearch: "", operationMode: "ALL", registryOffice: "", iqStatus: "ALL", paymentStatus: "ALL", collectionStatus: "ALL", archive: "ACTIVE" }));
  const [processSort, setProcessSort] = useState("PENDING_DESC");
  const report = useMemo(() => calculateCashFlowReport(records, transactions, filters), [records, transactions, filters]);
  const processes = useMemo(() => [...report.processes].sort((a, b) =>
    processSort === "CLIENT" ? a.clientName.localeCompare(b.clientName, "pt-BR")
      : processSort === "PROFIT_DESC" ? (b.projectedProfitCents ?? 0) - (a.projectedProfitCents ?? 0)
      : processSort === "INCOME_DESC" ? b.receivedCents - a.receivedCents
      : b.pendingReceivableCents - a.pendingReceivableCents), [report.processes, processSort]);
  function patch(value: Partial<RegistrationFinancialReportFilters>) { setFilters((current) => ({ ...current, ...value })); }
  function choosePeriod(next: Period) { setPeriod(next); if (next !== "CUSTOM") patch(periodRange(next)); }

  const outgoing = report.operationalExpensesCents + report.refundsCents;
  const chart = report.monthly.map((item) => ({ month: monthLabel(item.competence), Entradas: item.incomeCents / 100, Saídas: (item.expensesCents + item.refundsCents) / 100, Saldo: item.cumulativeBalanceCents / 100 }));
  const healthTone = report.healthStatus === "CRITICAL" ? "border-rose-200 bg-rose-50 text-rose-800" : report.healthStatus === "ATTENTION" ? "border-amber-200 bg-amber-50 text-amber-900" : "border-goodgreen-200 bg-goodgreen-50 text-goodgreen-800";
  const healthLabel = report.healthStatus === "CRITICAL" ? "Crítico" : report.healthStatus === "ATTENTION" ? "Atenção" : "Saudável";

  return (
    <section role="tabpanel" aria-label="Relatório" className="stagger space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <SegmentedControl<Period> label="Período" value={period} onChange={choosePeriod} options={[
          { value: "MONTH", label: "Este mês" }, { value: "PREVIOUS", label: "Mês anterior" }, { value: "3MONTHS", label: "3 meses" }, { value: "YEAR", label: "Este ano" }
        ]} />
        <div className="flex gap-2">
          <Button onClick={() => downloadFinancialReportCsv(report, filters)}>Baixar CSV</Button>
          <Button onClick={() => generateFinancialReportPdf(report, filters, user?.email ?? "Usuário autenticado")}>Baixar PDF</Button>
        </div>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <Field label="De" className="w-36"><DateInput value={filters.startDate} onChange={(value) => { if (value) { setPeriod("CUSTOM"); patch({ startDate: value }); } }} /></Field>
        <Field label="Até" className="w-36"><DateInput value={filters.endDate} onChange={(value) => { if (value) { setPeriod("CUSTOM"); patch({ endDate: value }); } }} /></Field>
        <Field label="Cliente" className="min-w-[200px] flex-1"><input type="search" value={filters.clientSearch} onChange={(event) => patch({ clientSearch: event.target.value })} className={INPUT} /></Field>
        <Button variant="quiet" onClick={() => setMore((value) => !value)} aria-expanded={more}>{more ? "Menos filtros" : "Mais filtros"}</Button>
      </div>
      {more && <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Field label="Processo ou nº"><input value={filters.processSearch} onChange={(event) => patch({ processSearch: event.target.value })} className={INPUT} /></Field>
        <Field label="Cartório"><input value={filters.registryOffice} onChange={(event) => patch({ registryOffice: event.target.value })} className={INPUT} /></Field>
        <Field label="Modalidade"><SelectInput placeholder={null} value={filters.operationMode} onChange={(value) => patch({ operationMode: value })} options={{ ALL: "Todas", FULL_PAYMENT_TO_GOODCREDIT: "Pagamento total", ADVISORY_ONLY: "Somente assessoria" }} /></Field>
        <Field label="Cobrança"><SelectInput placeholder={null} value={filters.collectionStatus} onChange={(value) => patch({ collectionStatus: value })} options={{ ALL: "Todas", ...DERIVED_COLLECTION_LABELS }} /></Field>
        <Field label="IQ"><SelectInput placeholder={null} value={filters.iqStatus} onChange={(value) => patch({ iqStatus: value })} options={{ ALL: "Todos", ...IQ_STATUS_LABELS }} /></Field>
        <Field label="Status de pagamento"><SelectInput placeholder={null} value={filters.paymentStatus} onChange={(value) => patch({ paymentStatus: value })} options={{ ALL: "Todos", ...PAYMENT_STATUS_LABELS }} /></Field>
        <Field label="Processos" hint="Movimentações de arquivados sempre contam no período."><SelectInput placeholder={null} value={filters.archive} onChange={(value) => patch({ archive: value })} options={{ ACTIVE: "Ativos", ARCHIVED: "Arquivados", ALL: "Todos" }} /></Field>
      </div>}

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatTile label="Saldo do período" value={formatCentsBRL(report.netBalanceCents)} tone={report.netBalanceCents < 0 ? "red" : "green"} emphasis />
        <StatTile label="Entradas" value={formatCentsBRL(report.netIncomeCents)} />
        <StatTile label="Saídas" value={formatCentsBRL(outgoing)} />
        <StatTile label="A receber" value={formatCentsBRL(report.receivableCents)} />
      </div>

      <p role="status" className={`rounded-lg border px-4 py-3 text-sm ${healthTone}`}><strong className="font-semibold">{healthLabel}.</strong> {report.healthExplanation}</p>

      <dl className="surface grid grid-cols-2 gap-x-8 gap-y-4 p-5 lg:grid-cols-4">
        <Figure label="Assessoria recebida" value={report.advisoryReceivedCents} />
        <Figure label="Recebido para custas" value={report.costFundsReceivedCents} />
        <Figure label="ITBI pago" value={report.itbiPaidCents} />
        <Figure label="Custas pagas" value={report.registryFeesPaidCents} />
        <Figure label="Devoluções" value={report.refundsCents} />
        <Figure label="A devolver" value={report.refundableCents} />
        <Figure label="ITBI e custas a pagar" value={report.pendingPaymentCents} />
        <Figure label="Pago direto pelo cliente" value={report.directCustomerPaymentsCents} hint="Fora do caixa" />
        <Figure label="Juros do cliente" value={report.customerInterestCents} hint="Fora do caixa" />
        <Figure label="Processos com divergência" text={String(report.divergenceCount)} />
        <Figure label="Processos conciliados" text={String(report.reconciledCount)} />
      </dl>

      {report.monthly.length === 0 ? <div className="surface px-6 py-10 text-center text-sm text-ink-muted">Nenhuma movimentação neste período.</div> : <>
        <div className="grid gap-5 xl:grid-cols-2">
          <Card title="Entradas e saídas por mês">
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={chart} margin={{ top: 8, right: 72, bottom: 0, left: 0 }}>
                <CartesianGrid vertical={false} stroke="#eef1f3" />
                <XAxis dataKey="month" tickLine={false} axisLine={{ stroke: "#e2e8f0" }} tick={{ fontSize: 12, fill: "#6b7884" }} />
                <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "#6b7884" }} tickFormatter={compact} width={48} />
                <Tooltip formatter={(value) => formatCentsBRL(Number(value) * 100)} />
                <Line type="monotone" dataKey="Entradas" stroke="#1f7c4e" strokeWidth={2} dot={false} isAnimationActive={false} label={<EndLabel count={chart.length} name="Entradas" color="#1f7c4e" />} />
                <Line type="monotone" dataKey="Saídas" stroke="#b45309" strokeWidth={2} dot={false} isAnimationActive={false} label={<EndLabel count={chart.length} name="Saídas" color="#b45309" />} />
              </LineChart>
            </ResponsiveContainer>
          </Card>
          <Card title="Saldo acumulado">
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={chart} margin={{ top: 8, right: 24, bottom: 0, left: 0 }}>
                <CartesianGrid vertical={false} stroke="#eef1f3" />
                <XAxis dataKey="month" tickLine={false} axisLine={{ stroke: "#e2e8f0" }} tick={{ fontSize: 12, fill: "#6b7884" }} />
                <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "#6b7884" }} tickFormatter={compact} width={48} />
                <Tooltip formatter={(value) => formatCentsBRL(Number(value) * 100)} />
                <Line type="monotone" dataKey="Saldo" stroke="#295a7f" strokeWidth={2} dot={false} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </Card>
        </div>
        <Table title="Valores por mês" headers={["Mês", "Entradas", "Saídas", "Saldo do mês", "Saldo acumulado"]}
          rows={report.monthly.map((item) => [monthLabel(item.competence), formatCentsBRL(item.incomeCents), formatCentsBRL(item.expensesCents + item.refundsCents), formatCentsBRL(item.netBalanceCents), formatCentsBRL(item.cumulativeBalanceCents)])} />
        <div className="grid gap-5 xl:grid-cols-2">
          <Table title="Por categoria" headers={["Categoria", "Entradas", "Saídas", "Saldo"]}
            rows={report.categories.filter((item) => item.incomeCents || item.expenseCents).map((item) => [item.category, formatCentsBRL(item.incomeCents), formatCentsBRL(item.expenseCents), formatCentsBRL(item.balanceCents)])} />
          {report.advisoryByBank.length > 0 && <Table title="Assessoria por banco" headers={["Banco", "Recebido"]} rows={report.advisoryByBank.map((item) => [item.bank, formatCentsBRL(item.amountCents)])} />}
        </div>
      </>}

      {processes.length > 0 && <Card title="Por processo" action={
        <select aria-label="Ordenar processos" value={processSort} onChange={(event) => setProcessSort(event.target.value)} className="h-8 rounded-md border border-slate-300 bg-white px-2 text-[13px] text-ink">
          <option value="PENDING_DESC">Mais a receber</option><option value="PROFIT_DESC">Maior lucro previsto</option><option value="INCOME_DESC">Mais recebido no período</option><option value="CLIENT">Cliente (A–Z)</option>
        </select>}>
        <div className="relative -mx-5 overflow-x-auto">
          <p className="mb-2 px-5 text-xs text-ink-muted">O resultado médio mensal considera todo o atendimento, independentemente do período filtrado.</p>
          <table className="w-full min-w-[960px] text-left text-sm">
            <thead className="border-y border-slate-200 bg-slate-50 text-[13px] text-ink-muted">
              <tr>{["Cliente", "Situação", "Resultado médio mensal", "Lucro previsto", "Recebido", "Pago", "A receber", "A devolver"].map((header, index) => <th key={header} className={`px-5 py-2.5 font-medium ${index > 1 ? "text-right" : ""}`}>{header}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {processes.map((item) => (
                <tr key={item.caseId}>
                  <td className="px-5 py-2.5"><p className="font-medium text-ink">{item.clientName}</p>{item.processReference && <p className="text-xs text-ink-muted">{item.processReference}</p>}<p className="whitespace-nowrap text-xs text-ink-muted">Início em {formatDateBR(item.openedAt)} · {item.serviceMonths === 1 ? "1 mês" : item.serviceMonths + " meses"}</p></td>
                  <td className="px-5 py-2.5 text-ink-soft">{REGISTRATION_FINANCIAL_STATUS_LABELS[item.status]}</td>
                  {[item.monthlyCashCents, item.projectedProfitCents, item.receivedCents, item.paidCents, item.pendingReceivableCents, item.refundableCents].map((value, index) =>
                    <td key={index} className="px-5 py-2.5 text-right tabular-nums">{value == null ? "—" : formatCentsBRL(value)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>}
    </section>
  );
}

/** Names a line at its last point, in place of a legend. */
function EndLabel(props: { x?: number; y?: number; index?: number; count: number; name: string; color: string }) {
  if (props.index !== props.count - 1 || props.x == null || props.y == null) return null;
  return <text x={props.x + 8} y={props.y} dy={4} fill={props.color} fontSize={12} fontWeight={600}>{props.name}</text>;
}

function Figure({ label, value, text, hint }: { label: string; value?: number; text?: string; hint?: string }) {
  return (
    <div>
      <dt className="text-[13px] text-ink-muted">{label}{hint && <span className="text-slate-400"> · {hint}</span>}</dt>
      <dd className="mt-0.5 font-semibold tabular-nums text-ink">{text ?? formatCentsBRL(value ?? 0)}</dd>
    </div>
  );
}

function Card({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="surface p-5">
      <div className="mb-4 flex min-h-8 items-center justify-between gap-3"><h3 className="text-base font-semibold text-ink">{title}</h3>{action}</div>
      {children}
    </section>
  );
}

function Table({ title, headers, rows }: { title: string; headers: string[]; rows: string[][] }) {
  return (
    <Card title={title}>
      <div className="relative -mx-5 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-y border-slate-200 bg-slate-50 text-[13px] text-ink-muted"><tr>{headers.map((header, index) => <th key={header} className={`px-5 py-2.5 font-medium ${index > 0 ? "text-right" : ""}`}>{header}</th>)}</tr></thead>
          <tbody className="divide-y divide-slate-100">{rows.map((row, rowIndex) => <tr key={rowIndex}>{row.map((cell, index) => <td key={index} className={`px-5 py-2.5 ${index === 0 ? "font-medium text-ink" : "text-right tabular-nums"}`}>{cell}</td>)}</tr>)}</tbody>
        </table>
      </div>
    </Card>
  );
}
