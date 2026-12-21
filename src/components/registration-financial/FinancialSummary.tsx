import type { ReactNode } from "react";
import { DERIVED_COLLECTION_LABELS } from "../../lib/registration/financial/collectionStatus";
import { REGISTRATION_FINANCIAL_STATUS_LABELS } from "../../lib/registration/financial/constants";
import { formatCentsBRL } from "../../lib/registration/financial/money";
import type { RegistrationDerivedCollectionStatus, RegistrationFinancialMetrics } from "../../types/registrationFinancial";

/**
 * The case in one strip. "A receber" leads because it is what the person acts on.
 * Complement and refund only appear when there is one; colour only marks something to do.
 */
export function FinancialSummary({ metrics, collection, action }: { metrics: RegistrationFinancialMetrics; collection: RegistrationDerivedCollectionStatus | null; action?: ReactNode }) {
  const toReceive = metrics.outstandingTotalCents;
  const refund = metrics.status === "VALUE_TO_REFUND" ? metrics.availableBalanceCents : 0;
  return (
    <section aria-label="Resumo do processo" className="surface p-5 sm:p-6">
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-ink-soft">{REGISTRATION_FINANCIAL_STATUS_LABELS[metrics.status]}</span>
        {collection && <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${collection === "PAID" ? "bg-goodgreen-50 text-goodgreen-800" : collection === "DO_NOT_CHARGE" ? "bg-slate-100 text-ink-soft" : "bg-amber-50 text-amber-900"}`}>{DERIVED_COLLECTION_LABELS[collection]}</span>}
      </div>
      <div className="mt-4 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <dl className="grid grid-cols-2 gap-x-8 gap-y-4 sm:flex sm:flex-wrap">
          <Figure label="A receber" value={formatCentsBRL(toReceive)} lead tone={toReceive > 0 ? "amber" : undefined} />
          {metrics.absorbedCostsCents > 0 && <Figure label="Custas descontadas da assessoria" value={formatCentsBRL(metrics.absorbedCostsCents)} />}
          <Figure label="Lucro previsto" value={metrics.projectedProfitCents == null ? "—" : formatCentsBRL(metrics.projectedProfitCents)} tone={(metrics.projectedProfitCents ?? 0) < 0 ? "red" : undefined} />
          <Figure label="Saldo de custas" value={formatCentsBRL(metrics.availableBalanceCents)} />
          {metrics.plannedExpensesCents > 0 && <Figure label="Custas a pagar" value={formatCentsBRL(metrics.plannedExpensesCents)} />}
          {metrics.complementRequiredCents > 0 && <Figure label="Pago a mais pela GoodCredit" value={formatCentsBRL(metrics.complementRequiredCents)} tone="red" />}
          {refund > 0 && <Figure label="A devolver ao cliente" value={formatCentsBRL(refund)} tone="amber" />}
        </dl>
        {action}
      </div>
      {metrics.serviceMonths > 0 && (
        <div className="mt-4 border-t border-slate-200 pt-4">
          <dl className="flex flex-wrap gap-x-8 gap-y-3">
            <Figure label="Tempo de atendimento" value={metrics.serviceMonths === 1 ? "1 mês" : metrics.serviceMonths + " meses"} />
            <Figure label="Resultado médio mensal" value={formatCentsBRL(metrics.monthlyCashCents ?? 0)} tone={(metrics.monthlyCashCents ?? 0) < 0 ? "red" : undefined} />
            {metrics.monthlyProjectedProfitCents != null && <Figure label="Lucro previsto por mês" value={formatCentsBRL(metrics.monthlyProjectedProfitCents)} />}
          </dl>
          <p className="mt-2 text-xs text-ink-muted">A média divide o resultado de caixa pelos meses de atendimento, incluindo o primeiro e o último.</p>
        </div>
      )}
    </section>
  );
}

function Figure({ label, value, lead = false, tone }: { label: string; value: string; lead?: boolean; tone?: "amber" | "red" }) {
  const color = tone === "red" ? "text-rose-700" : tone === "amber" && lead ? "text-amber-800" : "text-ink";
  return (
    <div className="min-w-0">
      <dt className="text-[13px] text-ink-muted">{label}</dt>
      <dd className={`mt-0.5 font-semibold tabular-nums ${lead ? "text-2xl" : "text-lg"} ${color}`}>{value}</dd>
    </div>
  );
}
