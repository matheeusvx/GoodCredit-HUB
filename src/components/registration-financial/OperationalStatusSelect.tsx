import { useState } from "react";

/** Colour only for what needs a hand (amber) or is done (green). Banks and plain labels stay neutral. */
const ATTENTION = new Set(["TO_CHARGE", "PENDING", "DUE_BY_GOODCREDIT", "PARTIAL", "CHARGE_SENT", "NO_PAYMENT"]);
const DONE = new Set(["PAID", "PAID_BY_GOODCREDIT", "PAID_BY_CLIENT", "FULL_PAYMENT"]);

export function toneFor(key: string | null | undefined): string {
  if (key && ATTENTION.has(key)) return "border-amber-300 bg-amber-50 text-amber-900";
  if (key && DONE.has(key)) return "border-goodgreen-200 bg-goodgreen-50 text-goodgreen-800";
  return "border-slate-300 bg-white text-ink";
}

/**
 * A select that saves on change, for the processes table. While it saves it dims; a saved
 * value briefly outlines in green; a failure outlines in red and says so under the select.
 */
export function OperationalStatusSelect<T extends string>({ value, options, ariaLabel, onSave, toneKey }: {
  value: T | null; options: Record<T, string>; ariaLabel: string; onSave: (value: T) => Promise<void>; toneKey?: string | null;
}) {
  const [state, setState] = useState<"IDLE" | "SAVING" | "SAVED" | "ERROR">("IDLE");
  async function change(next: T) {
    setState("SAVING");
    try { await onSave(next); setState("SAVED"); window.setTimeout(() => setState("IDLE"), 1400); }
    catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") { setState("IDLE"); return; }
      setState("ERROR"); window.setTimeout(() => setState("IDLE"), 3000);
    }
  }
  const ring = state === "SAVED" ? "ring-2 ring-goodgreen-400" : state === "ERROR" ? "ring-2 ring-rose-400" : "";
  return (
    <div className="min-w-[136px]" onClick={(event) => event.stopPropagation()} onKeyDown={(event) => event.stopPropagation()}>
      <select aria-label={ariaLabel} value={value ?? ""} disabled={state === "SAVING"} onChange={(event) => void change(event.target.value as T)}
        className={`h-8 w-full rounded-md border px-2 text-[13px] font-medium outline-none transition-[box-shadow,opacity] focus-visible:ring-2 focus-visible:ring-goodgreen-400 disabled:cursor-wait disabled:opacity-60 ${toneFor(toneKey === undefined ? value : toneKey)} ${ring}`}>
        <option value="" disabled>Selecionar</option>
        {Object.entries(options).map(([key, label]) => <option key={key} value={key}>{String(label)}</option>)}
      </select>
      <span className="sr-only" aria-live="polite">{state === "SAVING" ? "Salvando" : state === "SAVED" ? "Salvo" : state === "ERROR" ? "Não salvo" : ""}</span>
      {state === "ERROR" && <span className="mt-1 block text-xs text-rose-700">Não salvo</span>}
    </div>
  );
}
