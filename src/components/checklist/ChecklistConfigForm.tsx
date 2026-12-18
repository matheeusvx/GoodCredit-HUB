import type React from "react";
import { ChecklistFormData, ChecklistProfile } from "../../types/checklist";

interface Props {
  form: ChecklistFormData;
  onChange: (patch: Partial<ChecklistFormData>) => void;
  errors: string[];
}

const profileOptions: Array<{ value: ChecklistProfile; label: string; participant: "COMPRADOR" | "VENDEDOR" }> = [
  { value: "COMPRADOR_CLT", label: "Empregado CLT", participant: "COMPRADOR" },
  { value: "COMPRADOR_AUTONOMO", label: "Profissional autônomo", participant: "COMPRADOR" },
  { value: "VENDEDOR_PJ", label: "Pessoa jurídica", participant: "VENDEDOR" }
];

export function ChecklistConfigForm({ form, onChange, errors }: Props) {
  const availableProfiles = profileOptions.filter((option) => !form.participantType || option.participant === form.participantType);

  return (
    <section className="space-y-4">
      {errors.length > 0 && (
        <ul role="alert" className="space-y-1 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {errors.map((error) => (
            <li key={error}>{error}</li>
          ))}
        </ul>
      )}

      <div className="surface divide-y divide-slate-100">
        <fieldset className="p-5 sm:p-6">
          <legend className="sr-only">Cliente</legend>
          <div className="grid gap-4 md:grid-cols-3">
            <label className="field">
              <span>Cliente ou processo</span>
              <input value={form.nome} onChange={(event) => onChange({ nome: event.target.value })} />
            </label>
            <SelectField
              label="Participante"
              value={form.participantType}
              onChange={(value) => {
                const participantType = value as ChecklistFormData["participantType"];
                onChange({
                  participantType,
                  profile: participantType === "VENDEDOR" && form.personType === "PJ" ? "VENDEDOR_PJ" : ""
                });
              }}
            >
              <option value="">Selecione</option>
              <option value="COMPRADOR">Comprador</option>
              <option value="VENDEDOR">Vendedor</option>
            </SelectField>
            <SelectField
              label="Tipo de pessoa"
              value={form.personType}
              onChange={(value) => {
                const personType = value as ChecklistFormData["personType"];
                onChange({
                  personType,
                  profile: form.participantType === "VENDEDOR" && personType === "PJ" ? "VENDEDOR_PJ" : form.profile
                });
              }}
            >
              <option value="">Selecione</option>
              <option value="PF">Pessoa física</option>
              <option value="PJ">Pessoa jurídica</option>
            </SelectField>
          </div>
        </fieldset>

        <fieldset className="p-5 sm:p-6">
          <legend className="float-left mb-3 w-full text-[13px] font-medium leading-5 text-ink-soft">Perfil</legend>
          <div className="clear-left flex flex-wrap gap-2">
            {availableProfiles.map((option) => (
              <label
                key={option.value}
                className="flex h-10 cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-medium text-ink-soft transition hover:border-slate-300 has-[:checked]:border-goodgreen-500 has-[:checked]:bg-goodgreen-50 has-[:checked]:text-goodgreen-800"
              >
                <input
                  type="radio"
                  name="checklist-profile"
                  checked={form.profile === option.value}
                  onChange={() => onChange({ profile: option.value })}
                  className="h-4 w-4 accent-goodgreen-600"
                />
                {option.label}
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="p-5 sm:p-6">
          <legend className="float-left mb-4 w-full text-base font-bold text-ink">Operação</legend>
          <div className="clear-left grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
            <SelectField
              label="Banco"
              value={form.banco}
              onChange={(banco) => onChange({ banco: banco as ChecklistFormData["banco"] })}
              className="lg:col-span-2"
            >
              <option value="NAO_INFORMADO">Não informado</option>
              <option value="CAIXA">Caixa</option>
              <option value="INTER">Inter</option>
              <option value="BRADESCO">Bradesco</option>
              <option value="ITAU">Itaú</option>
              <option value="SANTANDER">Santander</option>
            </SelectField>
            <SelectField
              label="Tipo de operação"
              value={form.tipoOperacao}
              onChange={(tipoOperacao) => onChange({ tipoOperacao: tipoOperacao as ChecklistFormData["tipoOperacao"] })}
              className="lg:col-span-4"
            >
              <option value="NAO_INFORMADO">Não informado</option>
              <option value="NOVO">Aquisição de imóvel novo</option>
              <option value="USADO">Aquisição de imóvel usado</option>
              <option value="TERRENO">Aquisição de terreno</option>
            </SelectField>
            <SelectField
              label="Usa FGTS?"
              value={form.usaFgts}
              onChange={(usaFgts) => onChange({ usaFgts: usaFgts as ChecklistFormData["usaFgts"] })}
              className="lg:col-span-2"
            >
              <option value="NAO">Não</option>
              <option value="SIM">Sim</option>
            </SelectField>
            <SelectField
              label="Possui procurador?"
              value={form.possuiProcurador}
              onChange={(possuiProcurador) =>
                onChange({ possuiProcurador: possuiProcurador as ChecklistFormData["possuiProcurador"] })
              }
              className="lg:col-span-2"
            >
              <option value="NAO">Não</option>
              <option value="SIM">Sim</option>
            </SelectField>
            <SelectField
              label="Matrícula atualizada?"
              value={form.precisaMatriculaAtualizada}
              onChange={(precisaMatriculaAtualizada) =>
                onChange({
                  precisaMatriculaAtualizada: precisaMatriculaAtualizada as ChecklistFormData["precisaMatriculaAtualizada"]
                })
              }
              className="lg:col-span-2"
            >
              <option value="NAO">Não</option>
              <option value="SIM">Sim</option>
            </SelectField>
          </div>
        </fieldset>
      </div>
    </section>
  );
}

function SelectField({
  label,
  value,
  onChange,
  children,
  className = ""
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={`field ${className}`}>
      <span>{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)} className="select-field">
        {children}
      </select>
    </label>
  );
}
