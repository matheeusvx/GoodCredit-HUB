export type RegistrationFinancialTab = "PROCESSES" | "CASH_FLOW" | "REPORT";

const tabs = [
  { id: "PROCESSES" as const, label: "Processos" },
  { id: "CASH_FLOW" as const, label: "Entradas e saídas" },
  { id: "REPORT" as const, label: "Relatório" }
];

export function RegistrationFinancialTabs({ value, onChange }: { value: RegistrationFinancialTab; onChange: (value: RegistrationFinancialTab) => void }) {
  return (
    <div className="overflow-x-auto overflow-y-hidden border-b border-slate-200">
      <div className="flex gap-1" role="tablist" aria-label="Balancete cartorial">
        {tabs.map(({ id, label }) => (
          <button key={id} type="button" role="tab" aria-selected={value === id} onClick={() => onChange(id)}
            className={`-mb-px inline-flex h-11 items-center whitespace-nowrap border-b-2 px-4 text-sm font-semibold transition-colors ${value === id ? "border-goodgreen-600 text-ink" : "border-transparent text-ink-muted hover:text-ink"}`}>
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
