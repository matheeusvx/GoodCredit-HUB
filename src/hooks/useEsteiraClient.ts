import { useMemo, useRef } from "react";
import { useAuth } from "../contexts/AuthContext";
import { createHttpEsteiraClient, type EsteiraClient } from "../lib/esteira/client";
import { supabase } from "../lib/supabase";

/** Cliente real da Esteira, sempre com o token da sessão atual. */
export function useEsteiraClient(): EsteiraClient {
  const { session } = useAuth();
  const sessionRef = useRef(session);
  sessionRef.current = session;
  return useMemo(() => createHttpEsteiraClient({
    getAccessToken: () => sessionRef.current?.access_token ?? null,
    refreshAccessToken: async () => {
      if (!supabase) return null;
      const { data } = await supabase.auth.refreshSession();
      return data.session?.access_token ?? null;
    }
  }), []);
}
