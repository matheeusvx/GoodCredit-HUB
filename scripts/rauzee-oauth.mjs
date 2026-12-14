// Dynamic registration only. The production callback and token exchange run in the Hub.
import { existsSync, writeFileSync } from "node:fs";

const file = ".env.rauzee.local";
const redirect = "https://good-credit-hub.vercel.app/api/rauzee/oauth/callback";
if (process.argv[2] !== "register" || existsSync(file) || process.env.RAUZEE_OAUTH_CLIENT_ID)
  throw Error("Use register apenas uma vez, sem registro existente.");
const response = await fetch("https://api.rauzee.com/oauth/register", {
  method:"POST",redirect:"error",signal:AbortSignal.timeout(20000),
  headers:{Accept:"application/json","Content-Type":"application/json"},
  body:JSON.stringify({
    client_name:"GoodCredit Hub",redirect_uris:[redirect],
    grant_types:["authorization_code","refresh_token"],response_types:["code"],
    token_endpoint_auth_method:"none",scope:"mcp:use"
  })
});
const data = await response.json();
if (!response.ok) {
  console.error("Registro recusado",response.status,
    data.error === "invalid_redirect_uri" ? "Domínio do callback não autorizado: "+redirect : "Consulte o suporte.");
  process.exitCode=1;
} else {
  if (!data.client_id || !/^[\w.-]+$/.test(data.client_id) || data.client_secret ||
      !data.redirect_uris?.includes(redirect))
    throw Error("Resposta incompatível com o cliente público solicitado. Conferir com a Rauzee antes de repetir.");
  writeFileSync(file,"RAUZEE_OAUTH_CLIENT_ID="+data.client_id+"\n",{flag:"wx",mode:0o600});
  console.log("Cliente público registrado. ID salvo em "+file);
}
