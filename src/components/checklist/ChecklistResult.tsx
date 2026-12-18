import { GeneratedChecklist } from "../../types/checklist";
import { ChecklistAlertBox } from "./ChecklistAlertBox";
import { ChecklistCategoryCard } from "./ChecklistCategoryCard";

interface Props {
  checklist: GeneratedChecklist;
  checkedItems: Record<string, boolean>;
  onToggleItem: (itemKey: string) => void;
}

const labels = {
  banco: {
    CAIXA: "Caixa",
    INTER: "Inter",
    BRADESCO: "Bradesco",
    ITAU: "Itaú",
    SANTANDER: "Santander",
    NAO_INFORMADO: "Não informado"
  },
  simNao: {
    SIM: "Sim",
    NAO: "Não"
  },
  operation: {
    NOVO: "Imóvel novo",
    USADO: "Imóvel usado",
    TERRENO: "Terreno",
    NAO_INFORMADO: "Não informado"
  }
};

export function ChecklistResult({ checklist, checkedItems, onToggleItem }: Props) {
  const { formData } = checklist;
  const categories = checklist.categories.filter((category) => category.items.length > 0);

  return (
    <section className="space-y-4">
      <div className="surface p-5 sm:p-6">
        <h2 className="text-xl font-bold text-ink">{formData.nome.trim() || checklist.profileLabel}</h2>
        <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-4">
          {formData.nome.trim() && <Fact label="Perfil" value={checklist.profileLabel} />}
          <Fact label="Banco" value={labels.banco[formData.banco]} />
          <Fact label="Operação" value={labels.operation[formData.tipoOperacao]} />
          <Fact label="FGTS" value={labels.simNao[formData.usaFgts]} />
          <Fact label="Procurador" value={labels.simNao[formData.possuiProcurador]} />
        </dl>
      </div>

      <ChecklistAlertBox alerts={checklist.importantAlerts} />

      <div className="grid gap-4 xl:grid-cols-2">
        {categories.map((category) => (
          <ChecklistCategoryCard key={category.id} category={category} checkedItems={checkedItems} onToggle={onToggleItem} />
        ))}
      </div>

      <ChecklistCategoryCard category={checklist.goldenRules} checkedItems={checkedItems} onToggle={onToggleItem} />
    </section>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-ink-muted">{label}</dt>
      <dd className="mt-0.5 font-semibold text-ink">{value}</dd>
    </div>
  );
}
