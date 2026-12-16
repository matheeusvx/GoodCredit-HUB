import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { NotesStore, type NotesBackend, type NotesSnapshot } from "./fluxogramaNotes";

const EMPTY: NotesSnapshot = { availability: "signed-out", styleAvailable: true, notes: [] };
const noopSubscribe = () => () => undefined;

export function notesDraftKey(userId: string): string {
  return `flx-notes-drafts:${userId}`;
}

function sessionStore(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

/**
 * Um armazenamento por conta. Ao sair ou trocar de usuário, cancela gravações, descarta respostas
 * antigas e apaga os rascunhos da conta anterior. Ao voltar à aba, busca alterações de outros lugares.
 */
export function useFluxogramaNotes(source: { userId: string; backend: NotesBackend } | null): {
  store: NotesStore | null;
  snapshot: NotesSnapshot;
} {
  const [store, setStore] = useState<NotesStore | null>(null);
  const previousUser = useRef<string | null>(null);
  const userId = source?.userId ?? null;
  const backend = source?.backend ?? null;

  useEffect(() => {
    const storage = sessionStore();
    if (previousUser.current && previousUser.current !== userId) storage?.removeItem(notesDraftKey(previousUser.current));
    previousUser.current = userId;
    if (!userId || !backend) {
      setStore(null);
      return;
    }
    const next = new NotesStore(backend, { storage, storageKey: notesDraftKey(userId) });
    setStore(next);
    void next.load();
    const onVisible = () => {
      if (document.visibilityState === "visible") void next.refresh();
    };
    window.addEventListener("focus", onVisible);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("focus", onVisible);
      document.removeEventListener("visibilitychange", onVisible);
      next.dispose();
    };
  }, [backend, userId]);

  const snapshot = useSyncExternalStore(
    store?.subscribe ?? noopSubscribe,
    store?.getSnapshot ?? (() => EMPTY),
    () => EMPTY
  );
  return { store, snapshot: store ? snapshot : EMPTY };
}
