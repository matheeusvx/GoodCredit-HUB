import { useEffect, useRef, useState } from "react";
import { DocumentUpload } from "./DocumentUpload";
import { RotateCcw } from "lucide-react";
import { BackLink } from "../ui/BackLink";
import { PageHeader } from "../ui/PageHeader";

import { processProfilePdf } from "../../lib/profile-analysis/processProfilePdf";

export function ProfilePdfPage<T extends object>({ onBack, title, description, fileTitle, instruction, parse, Result, multiple = false }: {
  onBack: () => void;
  title: string;
  description: string;
  fileTitle: string;
  instruction: string;
  parse: (lines: { text: string; pageNumber: number }[], ocr: boolean) => T;
  multiple?: boolean;
  Result: React.ComponentType<{ data: T; clientName: string; documents: T[]; failures: string[] }>;
}) {
  const [clientName, setClientName] = useState("");
  const active = useRef<AbortController | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [result, setResult] = useState<{ documents: T[]; failures: string[] }>();
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  useEffect(() => () => active.current?.abort(), []);

  function select(next: File[] = []) {
    active.current?.abort();
    setProgress("");
    setFiles(next);
    setResult(undefined);
    setError("");
  }

  async function analyze() {
    if (!files.length || progress) return;
    const controller = new AbortController();
    active.current = controller;
    const { signal } = controller;
    setError("");
    setProgress("Abrindo PDF…");
    try {
      const documents: T[] = [];
      const failures: string[] = [];
      for (const [index, file] of files.entries()) {
        const prefix = multiple ? `Arquivo ${index + 1} de ${files.length} · ` : "";
        const update = (label: string) => {
          if (!signal.aborted) setProgress(prefix + label);
        };
        update("Abrindo PDF…");
        try {
          const analysis = await processProfilePdf(parse, file, signal, update);
          documents.push(analysis);
        } catch (err) {
          if (signal.aborted) return;
          const message = err && typeof err === "object" && "message" in err ? String(err.message) : "";
          const reason = /senha/i.test(message) ? "Selecione uma cópia do PDF sem senha." : message || "Não foi possível ler o PDF.";
          failures.push(multiple ? `${file.name} — ${reason}` : reason);
        }
        if (signal.aborted) return;
      }
      if (documents.length) setResult({ documents, failures });
      else setError(failures.join("\n"));
    } finally {
      if (!signal.aborted) setProgress("");
    }
  }

  return (
    <>
      <BackLink label="Voltar para Análise de Perfil" onClick={onBack} maxWidth="max-w-[1500px]" />
      <PageHeader title={title} maxWidth="max-w-[1500px]"
        description={description}
        actions={files.length > 0 && <button className="btn-muted" onClick={() => { select(); setClientName(""); }}><RotateCcw size={16} />{progress ? "Cancelar" : "Nova análise"}</button>} />
      <main className="mx-auto flex max-w-[1500px] flex-col gap-5 px-4 py-6 sm:px-6 xl:px-8">
        {result ? <Result clientName={clientName.trim()} data={result.documents[0]} documents={result.documents} failures={result.failures} /> : (
          <section className="surface p-5 sm:p-6">
            <DocumentUpload title={fileTitle} hint={instruction} clientName={clientName} onClientName={setClientName}
              files={files} multiple={multiple} busy={!!progress} onAnalyze={analyze}
              onFiles={added => select(multiple ? [...files, ...added] : added)} />
            {multiple && files.length > 0 && (
              <ul className="mt-3 divide-y divide-slate-100 text-sm">
                {files.map((file, index) => (
                  <li key={index} className="flex items-center justify-between gap-3 py-2">
                    <span className="truncate">{file.name}</span>
                    <button type="button" disabled={!!progress} className="text-rose-700 disabled:opacity-50"
                      aria-label={`Remover ${file.name}`} onClick={() => select(files.filter((_, i) => i !== index))}>
                      Remover
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {progress && <p role="status" className="mt-4 text-sm text-ink-soft">{progress}</p>}
            {error && <p role="alert" className="mt-4 whitespace-pre-line text-sm text-rose-700">{error}</p>}
          </section>
        )}
      </main>
    </>
  );
}
