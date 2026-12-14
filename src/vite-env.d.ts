/// <reference types="vite/client" />

declare module "*.sql?raw" {
  const content: string;
  export default content;
}

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
  /** Somente em desenvolvimento: ativa a demonstração da Esteira com dados fictícios. */
  readonly VITE_RAUZEE_DEMO?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
