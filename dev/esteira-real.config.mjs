// Tela local com a carteira real, somente leitura: só GET /api/rauzee/esteira chega à produção.
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const TARGET = "https://good-credit-hub.vercel.app";

const readOnly = {
  name: "esteira-somente-leitura",
  configureServer(server) {
    server.middlewares.use("/api", (req, res, next) => {
      const path = (req.originalUrl ?? "").split("?")[0];
      if (req.method === "GET" && path === "/api/rauzee/esteira") return next();
      res.statusCode = 403;
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ error: "Validação somente leitura: nada foi enviado à produção." }));
    });
  }
};

export default defineConfig({
  plugins: [readOnly, react()],
  server: {
    host: "localhost",
    port: 5175,
    strictPort: true,
    proxy: { "/api/rauzee/esteira": { target: TARGET, changeOrigin: true } }
  }
});
