import { useEffect, useMemo, useState } from "react";
import { PageHeader } from "../ui/PageHeader";
import { generateChecklist } from "../../lib/checklist/generateChecklist";
import { ChecklistFormData, GeneratedChecklist } from "../../types/checklist";
import { ChecklistActions } from "./ChecklistActions";
import { ChecklistConfigForm } from "./ChecklistConfigForm";
import { ChecklistResult } from "./ChecklistResult";

const FORM_STORAGE_KEY = "goodcredit-hub-checklist-form-v1";
const CHECKED_STORAGE_KEY = "goodcredit-hub-checklist-checked-v1";

const defaultForm: ChecklistFormData = {
  nome: "",
  participantType: "",
  personType: "",
  profile: "",
  banco: "NAO_INFORMADO",
  usaFgts: "NAO",
  tipoOperacao: "NAO_INFORMADO",
  possuiProcurador: "NAO",
  precisaMatriculaAtualizada: "NAO"
};

function readStoredForm(): ChecklistFormData {
  try {
    const stored = localStorage.getItem(FORM_STORAGE_KEY);
    return stored ? { ...defaultForm, ...JSON.parse(stored) } : defaultForm;
  } catch {
    return defaultForm;
  }
}

function readCheckedItems(): Record<string, boolean> {
  try {
    const stored = localStorage.getItem(CHECKED_STORAGE_KEY);
    return stored ? JSON.parse(stored) : {};
  } catch {
    return {};
  }
}

export function ChecklistPage() {
  const [form, setForm] = useState<ChecklistFormData>(() => readStoredForm());
  const [checklist, setChecklist] = useState<GeneratedChecklist | null>(null);
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>(() => readCheckedItems());
  const [submitted, setSubmitted] = useState(false);
  const errors = useMemo(() => validateForm(form), [form]);

  useEffect(() => {
    localStorage.setItem(FORM_STORAGE_KEY, JSON.stringify(form));
  }, [form]);

  useEffect(() => {
    localStorage.setItem(CHECKED_STORAGE_KEY, JSON.stringify(checkedItems));
  }, [checkedItems]);

  function patchForm(patch: Partial<ChecklistFormData>) {
    setForm((current) => ({ ...current, ...patch }));
  }

  function handleGenerate() {
    setSubmitted(true);
    if (errors.length > 0) return;
    setChecklist(generateChecklist(form));
    setCheckedItems({});
  }

  function handleClear() {
    setForm(defaultForm);
    setChecklist(null);
    setCheckedItems({});
    setSubmitted(false);
    localStorage.removeItem(FORM_STORAGE_KEY);
    localStorage.removeItem(CHECKED_STORAGE_KEY);
  }

  function toggleItem(itemKey: string) {
    setCheckedItems((current) => ({ ...current, [itemKey]: !current[itemKey] }));
  }

  return (
    <div>
      <PageHeader
        title="Checklist documental"
        description="Gere a lista de documentos conforme o perfil da operação."
        actions={<ChecklistActions checklist={checklist} onGenerate={handleGenerate} onClear={handleClear} />}
      />

      <main className="mx-auto grid max-w-[1700px] items-start gap-6 px-4 py-6 sm:px-6 xl:grid-cols-[minmax(360px,0.92fr)_1.08fr] xl:px-8">
        <ChecklistConfigForm form={form} onChange={patchForm} errors={submitted ? errors : []} />
        <div>
          {checklist ? (
            <ChecklistResult checklist={checklist} checkedItems={checkedItems} onToggleItem={toggleItem} />
          ) : (
            <p className="surface px-6 py-10 text-center text-sm text-ink-muted">
              Escolha participante, tipo de pessoa e perfil, depois clique em Gerar checklist.
            </p>
          )}
        </div>
      </main>
    </div>
  );
}

function validateForm(form: ChecklistFormData): string[] {
  const errors: string[] = [];
  if (!form.participantType) errors.push("Tipo de participante obrigatório.");
  if (!form.personType) errors.push("Tipo de pessoa obrigatório.");
  if (!form.profile) errors.push("Perfil obrigatório.");

  if (form.participantType === "COMPRADOR" && form.profile === "VENDEDOR_PJ") {
    errors.push("Para comprador, selecione um perfil de comprador.");
  }

  if (form.participantType === "VENDEDOR" && form.profile !== "VENDEDOR_PJ") {
    errors.push("Para vendedor, selecione o perfil Vendedor Pessoa Jurídica.");
  }

  if (form.profile === "VENDEDOR_PJ" && form.personType !== "PJ") {
    errors.push("Vendedor Pessoa Jurídica exige tipo de pessoa PJ.");
  }

  if ((form.profile === "COMPRADOR_CLT" || form.profile === "COMPRADOR_AUTONOMO") && form.personType !== "PF") {
    errors.push("Perfis de comprador desta versão usam Pessoa Física.");
  }

  return errors;
}
