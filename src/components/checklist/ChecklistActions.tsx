import { useState } from "react";
import { buildChecklistWhatsAppMessage } from "../../lib/checklist/messageBuilder";
import { GeneratedChecklist } from "../../types/checklist";
import { ChecklistPdfButton } from "./ChecklistPdfButton";

interface Props {
  checklist: GeneratedChecklist | null;
  onGenerate: () => void;
  onClear: () => void;
}

export function ChecklistActions({ checklist, onGenerate, onClear }: Props) {
  const [copied, setCopied] = useState(false);

  async function copyMessage() {
    if (!checklist) return;
    const message = buildChecklistWhatsAppMessage(checklist);
    await navigator.clipboard.writeText(message);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2200);
  }

  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" onClick={onClear} className="btn-muted">
        Limpar
      </button>
      <button type="button" disabled={!checklist} onClick={copyMessage} className="btn-muted">
        {copied ? "Mensagem copiada" : "Copiar mensagem"}
      </button>
      <ChecklistPdfButton checklist={checklist} />
      <button type="button" onClick={onGenerate} className="btn-primary">
        Gerar checklist
      </button>
    </div>
  );
}
