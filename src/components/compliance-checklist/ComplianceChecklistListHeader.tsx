import { PageHeader } from "../ui/PageHeader";

interface Props {
  refreshing: boolean;
  onNew: () => void;
  onRefresh: () => void;
}

export function ComplianceChecklistListHeader({ refreshing, onNew, onRefresh }: Props) {
  return (
    <PageHeader
      title="Checklist de Conformidade"
      description="Acompanhe as conferências internas de cada processo."
      actions={
        <>
          <button type="button" onClick={onRefresh} disabled={refreshing} className="btn-muted">
            {refreshing ? "Atualizando..." : "Atualizar"}
          </button>
          <button type="button" onClick={onNew} className="btn-primary">
            Novo checklist
          </button>
        </>
      }
    />
  );
}
