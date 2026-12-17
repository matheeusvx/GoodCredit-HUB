import { REGISTRATION_TRANSACTION_LABELS } from "../../lib/registration/financial/constants";
import { formatDateBR } from "../../lib/registration/financial/dates";
import { formatCentsBRL } from "../../lib/registration/financial/money";
import type { RegistrationFinancialTransaction } from "../../types/registrationFinancial";
import { Button } from "./ui";

function detail(item: RegistrationFinancialTransaction): string {
  if (item.transactionType === "INCOME" && item.advisoryAllocationCents > 0 && item.costAllocationCents > 0) {
    return `Assessoria ${formatCentsBRL(item.advisoryAllocationCents)} e custas ${formatCentsBRL(item.costAllocationCents)}`;
  }
  return [item.category, item.beneficiary && `para ${item.beneficiary}`, item.depositBank && `em ${item.depositBank}`].filter(Boolean).join(" · ");
}

export function FinancialTimeline({ transactions, disabled, onEdit, onVoid }: {
  transactions: RegistrationFinancialTransaction[]; disabled: boolean;
  onEdit: (item: RegistrationFinancialTransaction) => void; onVoid: (item: RegistrationFinancialTransaction) => void;
}) {
  if (transactions.length === 0) return <p className="rounded-lg border border-dashed border-slate-300 px-4 py-8 text-center text-sm text-ink-muted">Nenhum lançamento ainda.</p>;
  return (
    <div className="relative -mx-5 overflow-x-auto sm:-mx-6">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead className="border-y border-slate-200 bg-slate-50 text-[13px] text-ink-muted">
          <tr>
            <th className="py-2.5 pl-5 pr-3 font-medium sm:pl-6">Data</th>
            <th className="px-3 py-2.5 font-medium">Lançamento</th>
            <th className="px-3 py-2.5 text-right font-medium">Valor</th>
            <th className="py-2.5 pl-3 pr-5 sm:pr-6"><span className="sr-only">Ações</span></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {transactions.map((item) => {
            const voided = Boolean(item.voidedAt);
            const text = detail(item);
            return (
              <tr key={item.id} className={voided ? "text-ink-muted" : ""}>
                <td className="whitespace-nowrap py-3 pl-5 pr-3 align-top tabular-nums sm:pl-6">{formatDateBR(item.transactionDate)}</td>
                <td className="px-3 py-3 align-top">
                  <p className={`font-medium ${voided ? "line-through" : "text-ink"}`}>{REGISTRATION_TRANSACTION_LABELS[item.transactionType]}{item.description ? ` · ${item.description}` : ""}</p>
                  {text && <p className={`mt-0.5 text-[13px] text-ink-muted ${voided ? "line-through" : ""}`}>{text}</p>}
                  {voided && <p className="mt-0.5 text-[13px] text-rose-700">Cancelado em {formatDateBR(item.voidedAt)}{item.voidReason ? `: ${item.voidReason}` : ""}</p>}
                </td>
                <td className={`whitespace-nowrap px-3 py-3 text-right align-top font-semibold tabular-nums ${voided ? "line-through" : "text-ink"}`}>{formatCentsBRL(item.amountCents)}</td>
                <td className="whitespace-nowrap py-2 pl-3 pr-5 text-right align-top sm:pr-6">
                  {!voided && !disabled && <div className="inline-flex gap-1">
                    <Button size="sm" variant="quiet" onClick={() => onEdit(item)}>Editar</Button>
                    <Button size="sm" variant="quiet" onClick={() => onVoid(item)}>Cancelar</Button>
                  </div>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
