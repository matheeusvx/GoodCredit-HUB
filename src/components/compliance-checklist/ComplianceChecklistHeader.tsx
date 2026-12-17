import { PageHeader } from "../ui/PageHeader";

interface Props {
  title: string;
  modeLabel: string;
  saving: boolean;
  onBack: () => void;
  onSave: () => void;
}

export function ComplianceChecklistHeader({ saving, onBack, onSave }: Props) {
  return (
    <PageHeader
      title="Checklist de Conformidade"
      description="Registre as conferências internas deste processo."
      actions={
        <>
          <button type="button" onClick={onBack} className="btn-muted">
            Voltar
          </button>
          <button type="button" onClick={onSave} disabled={saving} className="btn-primary">
            {saving ? "Salvando..." : "Salvar agora"}
          </button>
        </>
      }
    />
  );
}
