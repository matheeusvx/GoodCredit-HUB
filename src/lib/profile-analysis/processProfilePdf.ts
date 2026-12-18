import { PDF_IMPORT_CONFIG } from "../income-analysis/pdf/pdfConfig";
import { extractPdfText } from "../income-analysis/pdf/pdfTextExtractor";
import { processPdfWithOcr } from "../income-analysis/pdf/ocrProcessor";
import type { ReconstructedPdfLine } from "../../types/pdfImport";

export async function processProfilePdf<T>(parse: (lines: ReconstructedPdfLine[], ocr: boolean) => T, file: File, signal: AbortSignal, progress: (label: string) => void) {
  const { maxFileSizeMb, maxPages } = PDF_IMPORT_CONFIG;
  if (!file.size || !/\.pdf$/i.test(file.name)) throw new Error("Selecione um PDF válido e não vazio.");
  if (file.size > maxFileSizeMb * 1024 ** 2) throw new Error(`O arquivo excede ${maxFileSizeMb} MB.`);
  const { loadPdfFile } = await import("../income-analysis/pdf/pdfLoader");
  const { document } = await loadPdfFile(file);
  try {
    if (document.numPages > maxPages) throw new Error(`O limite é de ${maxPages} páginas por documento.`);
    const pages = Array.from({ length: document.numPages }, (_, i) => i + 1);
    const { lines, info } = await extractPdfText(document, pages, p => progress(p.label), signal);
    if (!info.scannedPages.length) return parse(lines, false);
    signal.throwIfAborted();
    const scanned = await processPdfWithOcr(document, info.scannedPages,
      p => progress(`OCR local · Página ${p.pageNumber} de ${document.numPages}`), signal);
    const typed = lines.filter(line => !info.scannedPages.includes(line.pageNumber));
    return parse([...typed, ...scanned].sort((a,b) => a.pageNumber - b.pageNumber), true);
  } finally {
    await document.loadingTask.destroy().catch(() => undefined);
  }
}
