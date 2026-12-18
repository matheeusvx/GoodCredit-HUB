import type { InstitutionSelection } from "../../lib/statement-analysis/institutionCatalog";
import { DocumentUpload } from "../profile-analysis/DocumentUpload";
import { createRelatedPartyIdentity } from "../../lib/statement-analysis/relatedPartyClassifier";
import type { IncomeAnalysisParties, StatementFileRecord } from "../../types/statementAnalysis";
import { StatementFileList } from "./StatementFileList";

export function StatementUpload({ clientName, files, parties, onClientName, onAddFiles, onRemoveFile, onParties, onStart, onClear, onInstitutionChange }: { clientName: string; files: StatementFileRecord[]; parties: IncomeAnalysisParties; onClientName: (value: string) => void; onAddFiles: (files: File[]) => void; onRemoveFile: (id: string) => void; onParties: (value: IncomeAnalysisParties) => void; onStart: () => void; onClear: () => void; onInstitutionChange: (id: string, selection: InstitutionSelection) => void }) {
  const accept = ".pdf,.csv,.xlsx,.xls,application/pdf,text/csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  function updateHolder(name: string, documentNumber: string) { onParties({ ...parties, accountHolder: name.trim() || documentNumber.trim() ? createRelatedPartyIdentity(name, documentNumber) : null }); }
  function updateSpouse(name: string, documentNumber: string) { onParties({ ...parties, spouses: name.trim() || documentNumber.trim() ? [createRelatedPartyIdentity(name, documentNumber)] : [] }); }
  return <main className="mx-auto max-w-[1500px] px-4 py-6 sm:px-6 xl:px-8">
    <section className="surface p-5 sm:p-6">
      <DocumentUpload title="Extratos ou comprovantes" hint="PDF, CSV, XLSX ou XLS. Arraste ou selecione os arquivos para leitura no navegador."
        clientName={clientName} onClientName={onClientName} files={files} multiple accept={accept}
        onFiles={onAddFiles} onAnalyze={onStart} />
      <details className="mt-4 text-sm">
        <summary className="cursor-pointer font-medium text-ink-soft">Partes relacionadas (opcional)</summary>
        <p className="mt-1 text-xs leading-5 text-slate-500">O titular pode ser identificado automaticamente no cabeçalho. Informe o cônjuge somente quando a relação estiver confirmada.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="text-xs font-bold text-slate-600">Nome do titular<input className="input-field mt-1" value={parties.accountHolder?.name || ""} onChange={(event) => updateHolder(event.target.value, parties.accountHolder?.documentNumber || "")} placeholder="Preenchimento opcional" /></label>
          <label className="text-xs font-bold text-slate-600">CPF do titular, opcional<input className="input-field mt-1" inputMode="numeric" value={parties.accountHolder?.documentNumber || ""} onChange={(event) => updateHolder(parties.accountHolder?.name || "", event.target.value)} placeholder="Somente para conferência local" /></label>
          <label className="text-xs font-bold text-slate-600">Nome do cônjuge, opcional<input className="input-field mt-1" value={parties.spouses[0]?.name || ""} onChange={(event) => updateSpouse(event.target.value, parties.spouses[0]?.documentNumber || "")} /></label>
          <label className="text-xs font-bold text-slate-600">CPF do cônjuge, opcional<input className="input-field mt-1" inputMode="numeric" value={parties.spouses[0]?.documentNumber || ""} onChange={(event) => updateSpouse(parties.spouses[0]?.name || "", event.target.value)} placeholder="Não é obrigatório" /></label>
        </div>
        <p className="mt-4 text-xs leading-5 text-slate-500">Sem cônjuge informado, o sistema não presume vínculo por sobrenome ou recorrência.</p>
      </details>
      <StatementFileList onInstitutionChange={onInstitutionChange} files={files} disabled={false} onRemove={onRemoveFile} />
      {files.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-ink-muted">Analise extratos bancários e comprovantes de plataformas em conjuntos separados.</p>
          <button type="button" className="btn-muted" onClick={onClear}>Limpar</button>
        </div>
      )}
    </section>
  </main>;
}
