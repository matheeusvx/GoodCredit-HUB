/**
 * Cenário isolado da Esteira para validação visual quando não é possível autenticar no ambiente
 * de teste. Só funciona no servidor de desenvolvimento com VITE_RAUZEE_DEMO=true; não renderiza os
 * demais módulos do Hub nem cria acesso a dados reais. A compilação de produção não inclui este arquivo.
 */
import React, { useEffect, useState, type ComponentType } from "react";
import ReactDOM from "react-dom/client";
import { Sidebar } from "../components/Sidebar";
import { AuthProvider } from "../contexts/AuthContext";
import "../styles.css";

function Sandbox() {
  const [Demo, setDemo] = useState<ComponentType | null>(null);
  useEffect(() => {
    if (!(import.meta.env.DEV && import.meta.env.VITE_RAUZEE_DEMO === "true")) return;
    void import("../components/esteira/demo/EsteiraDemo").then((module) => setDemo(() => module.default));
  }, []);
  if (!(import.meta.env.DEV && import.meta.env.VITE_RAUZEE_DEMO === "true")) {
    return <p style={{ padding: 24 }}>Disponível somente no servidor de desenvolvimento em modo de demonstração.</p>;
  }
  return (
    <div className="min-h-screen bg-canvas text-ink">
      <Sidebar activeView="esteira" onNavigate={() => undefined} />
      <div className="lg:pl-72">
        <div className="view-enter">{Demo ? <Demo /> : null}</div>
      </div>
    </div>
  );
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <AuthProvider>
      <Sandbox />
    </AuthProvider>
  </React.StrictMode>
);
