import { Kanban, List, Sheet, Table2, type LucideIcon } from "lucide-react";
import { ESTEIRA_VIEWS, type EsteiraView } from "../../lib/esteira/viewPrefs";

const ICONS: Record<EsteiraView, LucideIcon> = { lista: List, tabela: Table2, planilha: Sheet, kanban: Kanban };

/** Alterna entre Lista, Tabela, Planilha e Kanban. A escolha fica salva no navegador. */
export function ViewSwitcher({ value, onChange }: { value: EsteiraView; onChange: (view: EsteiraView) => void }) {
  return (
    <div role="radiogroup" aria-label="Forma de visualizar" className="inline-flex shrink-0 rounded-lg bg-slate-100 p-0.5">
      {ESTEIRA_VIEWS.map((view) => {
        const Icon = ICONS[view.value];
        const active = view.value === value;
        return (
          <button
            key={view.value}
            type="button"
            role="radio"
            aria-checked={active}
            title={view.hint}
            onClick={() => onChange(view.value)}
            className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-[13px] font-semibold outline-none transition focus-visible:ring-2 focus-visible:ring-goodgreen-400 ${
              active ? "bg-white text-goodgreen-800 shadow-sm" : "text-ink-muted hover:text-ink"
            }`}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
            <span className={active ? "" : "sr-only sm:not-sr-only"}>{view.label}</span>
          </button>
        );
      })}
    </div>
  );
}
