import { LoaderCircle, Upload } from "lucide-react";
import { useRef, useState } from "react";

type UploadProps = {
  clientName: string;
  onClientName: (name: string) => void;
  title: string;
  hint: string;
  files: readonly { name: string }[];
  onFiles: (files: File[]) => void;
  onAnalyze: () => void;
  multiple?: boolean;
  accept?: string;
  busy?: boolean;
};

export function DocumentUpload({
  clientName, onClientName, title, hint, files, onFiles, onAnalyze,
  multiple = false, accept = "application/pdf,.pdf", busy = false,
}: UploadProps) {
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const selected = files.length > 0;
  const action = accept.includes(".csv") ? "Selecionar arquivos" : "Selecionar PDF";

  function add(list: FileList | null) {
    if (busy || !list?.length) return;
    if (!multiple && list.length > 1) {
      setError("Selecione apenas um documento por vez.");
      return;
    }
    setError("");
    onFiles(Array.from(list));
  }

  return (
    <>
      <label className="block text-sm font-semibold text-ink">
        Nome do cliente
        <input type="text" className="input-field mt-2 w-full font-normal" placeholder="Nome para o relatório (opcional)"
          maxLength={150} disabled={busy} value={clientName} onChange={event => onClientName(event.target.value)} />
      </label>
      <h2 className="mt-5 text-sm font-semibold text-ink">{title}</h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
        <button type="button" disabled={busy} onClick={() => input.current?.click()}
          onDragOver={event => { event.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={event => { event.preventDefault(); setDragging(false); add(event.dataTransfer.files); }}
          className={`flex min-h-24 w-full items-center gap-4 rounded-xl border-2 border-dashed p-5 text-left transition hover:border-goodgreen-300 hover:bg-goodgreen-50/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-500 disabled:opacity-60 ${dragging || selected ? "border-goodgreen-500 bg-goodgreen-50/60" : "border-goodgreen-300 bg-goodgreen-50/30"}`}>
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white text-goodgreen-700 shadow-sm">
            <Upload size={18} strokeWidth={1.75} aria-hidden="true" />
          </span>
          <span className="min-w-0">
            <strong className="block truncate text-sm font-semibold text-ink">
              {selected ? multiple ? "Adicionar arquivos" : files[0].name : action}
            </strong>
            <span className="mt-0.5 block text-xs text-ink-muted">{selected && !multiple ? "Clique para trocar o arquivo" : hint}</span>
          </span>
        </button>
        <input hidden type="file" ref={input} multiple={multiple} accept={accept} disabled={busy}
          onChange={event => { add(event.target.files); event.target.value = ""; }} />
        <button type="button" className="btn-primary" disabled={!selected || busy || !!error} onClick={onAnalyze}>
          {busy && <LoaderCircle className="h-4 w-4 animate-spin" />}
          {busy ? "Analisando..." : files.length > 1 ? `Analisar ${files.length} documentos` : "Analisar documento"}
        </button>
      </div>
      {error && <p role="alert" className="mt-3 text-sm text-rose-700">{error}</p>}
    </>
  );
}
