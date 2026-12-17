import { useCallback, useEffect, useRef, useState } from "react";
import { validateRegistrationFinancialCase } from "../lib/registration/financial/validation";
import { RegistrationCaseConflictError, updateFinancialCase } from "../services/registrationFinancialService";
import type { RegistrationFinancialCase, RegistrationFinancialCaseInput } from "../types/registrationFinancial";

export type CaseSaveStatus = "IDLE" | "PENDING" | "SAVING" | "SAVED" | "ERROR" | "INVALID" | "CONFLICT";

const DELAY_MS = 700;
export const caseDraftKey = (id: string, userId: string | undefined) => `balancete-rascunho:${userId}:${id}`;

/**
 * Saves the case on its own, 700 ms after the last change, when the tab is hidden,
 * and when the screen calls flush() (leaving, or before a money action).
 * Each save sends the version it started from; a newer version elsewhere stops it (CONFLICT).
 * A failed save keeps a copy in this browser so nothing typed is lost.
 */
export function useRegistrationCaseAutosave({ caseId, draftKey, input, enabled, onSaved }: {
  caseId: string; draftKey: string; input: RegistrationFinancialCaseInput; enabled: boolean; onSaved: (record: RegistrationFinancialCase) => void;
}) {
  const [status, setStatus] = useState<CaseSaveStatus>("IDLE");
  const [message, setMessage] = useState("");
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const latest = useRef(input);
  latest.current = input;
  const savedSnapshot = useRef<string | null>(null);
  const version = useRef<string | null>(null);
  const inFlight = useRef<Promise<void> | null>(null);
  const timer = useRef<number | null>(null);
  const onSavedRef = useRef(onSaved);
  onSavedRef.current = onSaved;

  const isDirty = useCallback(() => savedSnapshot.current !== null && JSON.stringify(latest.current) !== savedSnapshot.current, []);

  /** Call after loading the case from the server: that copy is the saved one. */
  const reset = useCallback((saved: RegistrationFinancialCaseInput, updatedAt: string) => {
    savedSnapshot.current = JSON.stringify(saved);
    version.current = updatedAt;
    setStatus((current) => (current === "CONFLICT" ? current : "IDLE"));
    setMessage("");
  }, []);

  const save = useCallback(async (): Promise<void> => {
    if (inFlight.current) { await inFlight.current; if (!isDirty()) return; }
    if (!enabled || !version.current || !isDirty()) return;
    const snapshot = latest.current;
    const errors = validateRegistrationFinancialCase(snapshot);
    if (errors.length) { setStatus("INVALID"); setMessage(errors.join(" ")); return; }
    setStatus("SAVING");
    const run = (async () => {
      try {
        const record = await updateFinancialCase(caseId, snapshot, version.current!);
        version.current = record.updatedAt;
        savedSnapshot.current = JSON.stringify(snapshot);
        localStorage.removeItem(draftKey);
        setSavedAt(new Date());
        setMessage("");
        setStatus(isDirty() ? "PENDING" : "SAVED");
        onSavedRef.current(record);
      } catch (error) {
        localStorage.setItem(draftKey, JSON.stringify({ input: snapshot, at: new Date().toISOString() }));
        if (error instanceof RegistrationCaseConflictError) { setStatus("CONFLICT"); setMessage(error.message); }
        else { setStatus("ERROR"); setMessage(error instanceof Error ? error.message : "Não foi possível salvar."); }
      }
    })();
    inFlight.current = run;
    try { await run; } finally { inFlight.current = null; }
  }, [caseId, draftKey, enabled, isDirty]);

  /** Saves now whatever is waiting. Resolves once the server has it (or the save failed). */
  const flush = useCallback(async () => {
    if (timer.current) { window.clearTimeout(timer.current); timer.current = null; }
    if (inFlight.current) await inFlight.current;
    if (isDirty()) await save();
  }, [isDirty, save]);

  const statusRef = useRef(status);
  statusRef.current = status;
  // Runs on each change the person makes, not on status changes, so a failed save is not retried in a loop.
  useEffect(() => {
    if (!enabled || statusRef.current === "CONFLICT" || !isDirty()) return;
    setStatus((current) => (current === "SAVING" ? current : "PENDING"));
    timer.current = window.setTimeout(() => { timer.current = null; void save(); }, DELAY_MS);
    return () => { if (timer.current) window.clearTimeout(timer.current); };
  }, [input, enabled, isDirty, save]);

  useEffect(() => {
    const onHide = () => { if (document.visibilityState === "hidden") void flush(); };
    const onLeave = (event: BeforeUnloadEvent) => {
      if (!isDirty() && !inFlight.current) return;
      void flush();
      event.preventDefault();
      event.returnValue = "";
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("beforeunload", onLeave);
    return () => { document.removeEventListener("visibilitychange", onHide); window.removeEventListener("beforeunload", onLeave); };
  }, [flush, isDirty]);

  /** True when everything on screen is on the server. Read it after flush(), not from `status`. */
  const isClean = useCallback(() => !isDirty() && !inFlight.current, [isDirty]);

  return { status, message, savedAt, flush, reset, isClean, retry: save };
}
