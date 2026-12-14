/// <reference path="../globals.d.ts" />
import { admin } from "../_lib/rauzee.js";
import { inspectLoans, readPortfolio } from "../_lib/rauzeeClient.js";
import { bearerToken, sendJson, type ApiRequest, type ApiResponse } from "../_lib/http.js";

// Supabase Cron issues short-lived single-use tickets. The manual secret never goes to pg_net.
async function consumeTicket(value:string) {
  if (!/^gc1\.[0-9a-f]{64}$/.test(value)) return false;
  const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value));
  const hash=Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,"0")).join("");
  const {data,error}=await admin().from("rauzee_cron_tickets").delete()
    .eq("ticket_hash",hash).gt("expires_at",new Date().toISOString()).select("ticket_hash").maybeSingle();
  return !error && data?.ticket_hash===hash;
}

export default async function handler(req: ApiRequest,res: ApiResponse) {
  if (req.method !== "POST") {
    res.setHeader("Allow","POST");
    return sendJson(res,405,{error:"Método não permitido."});
  }
  const secret = process.env.RAUZEE_SYNC_SECRET?.trim();
  const token = process.env.RAUZEE_API_TOKEN?.trim();
  const supplied=bearerToken(req);
  if (!supplied) return sendJson(res,401,{error:"Não autorizado."});
  try {
    if ((!secret || supplied!==secret) && !(await consumeTicket(supplied)))
      return sendJson(res,401,{error:"Não autorizado."});
  } catch {return sendJson(res,503,{error:"Autenticação do agendador indisponível."});}
  if (!token) return sendJson(res,503,{error:"Integração não configurada."});
  const type = req.query?.type ?? "loan";
  if (type !== "loan") return sendJson(res,400,{error:"A esteira aceita somente processos."});
  const dryRun = req.query?.dryRun === "1";
  if (req.query?.dryRun !== undefined && !dryRun)
    return sendJson(res,400,{error:"Use dryRun=1 para simular."});
  if (!dryRun && process.env.RAUZEE_LOANS_ENABLED !== "true")
    return sendJson(res,409,{error:"Valide os IDs e as situações antes de habilitar."});
  const args = {p_type:type,p_started:new Date().toISOString()};
  try {
    if (dryRun) {
      const summary = await inspectLoans(token);
      return sendJson(res,200,{type,dryRun,...summary});
    }
    const db = admin();
    try {
      const rows = await readPortfolio(type,token);
      const {data,error} = await db.rpc("rauzee_import",{...args,p_rows:rows});
      if (error) throw new Error();
      sendJson(res,data ? 200 : 409,{type,imported:data ? rows.length : 0});
    } catch {
      await db.rpc("rauzee_import",{...args,p_rows:null});
      throw new Error();
    }
  } catch {
    sendJson(res,503,{error:"Falha na sincronização. Confira a conexão e o contrato da Rauzee."});
  }
}
