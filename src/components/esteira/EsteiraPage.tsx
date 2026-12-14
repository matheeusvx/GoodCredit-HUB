import { useCallback, useEffect, useMemo, useRef, useState, type ComponentType } from "react";
import { buildLoginPath, replaceAppPath } from "../../auth/authNavigation";
import { useAuth } from "../../contexts/AuthContext";
import { createHttpEsteiraClient } from "../../lib/esteira/client";
import { supabase } from "../../lib/supabase";
import { EsteiraWorkspace } from "./EsteiraWorkspace";
import { ListSkeleton } from "./WorkItemList";

const PAGE_TITLE = "Esteira de Atendimento · GoodCredit Hub";

/** Rota protegida /esteira. O modo real é o padrão; a demonstração existe só em desenvolvimento. */
export function EsteiraPage() {
  useEffect(() => {
    const previous = document.title;
    document.title = PAGE_TITLE;
    return () => {
      document.title = previous;
    };
  }, []);

  // Substituído por `false` na compilação de produção: o ramo e a importação dinâmica saem do pacote.
  if (import.meta.env.DEV && import.meta.env.VITE_RAUZEE_DEMO === "true") return <DemoLoader />;
  return <LiveEsteira />;
}

function LiveEsteira() {
  const { session, user, signOut } = useAuth();
  const sessionRef = useRef(session);
  sessionRef.current = session;

  const client = useMemo(() => createHttpEsteiraClient({
    getAccessToken: () => sessionRef.current?.access_token ?? null,
    refreshAccessToken: async () => {
      if (!supabase) return null;
      const { data } = await supabase.auth.refreshSession();
      return data.session?.access_token ?? null;
    }
  }), []);

  const handleSessionExpired = useCallback(async () => {
    await signOut();
    replaceAppPath(buildLoginPath("/esteira", "session-expired"));
  }, [signOut]);

  return <EsteiraWorkspace client={client} currentUserId={user?.id ?? null} onSessionExpired={() => void handleSessionExpired()} />;
}

function DemoLoader() {
  const [Demo, setDemo] = useState<ComponentType | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!(import.meta.env.DEV && import.meta.env.VITE_RAUZEE_DEMO === "true")) return;
    let active = true;
    import("./demo/EsteiraDemo")
      .then((module) => active && setDemo(() => module.default))
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
    };
  }, []);
  if (failed) return <p className="p-6 text-sm text-rose-700">Não foi possível carregar a demonstração.</p>;
  if (!Demo) return <ListSkeleton />;
  return <Demo />;
}
