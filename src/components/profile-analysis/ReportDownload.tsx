import { Download } from "lucide-react";
import { useState } from "react";

export function ReportDownload({ download }: { download: () => void }) {
  const [failed, setFailed] = useState(false);
  function save() {
    setFailed(false);
    try {
      download();
    } catch {
      setFailed(true);
    }
  }

  return (
    <div className="shrink-0">
      <button type="button" className="btn-secondary" onClick={save}>
        <Download className="h-4 w-4" aria-hidden="true" /> Baixar relatório em PDF
      </button>
      {failed && <p role="alert" className="mt-2 text-sm text-rose-700">Falha ao gerar o PDF. Tente novamente.</p>}
    </div>
  );
}
