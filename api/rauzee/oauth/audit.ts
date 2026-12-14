import { bearerToken,sendJson,type ApiRequest,type ApiResponse } from "../../_lib/http.js";
import { admin } from "../../_lib/rauzee.js";
import { tokenForAudit } from "../../_lib/rauzeeOAuth.js";
import { inspectLoans } from "../../_lib/rauzeeClient.js";
import { auditLoans,connectMcp } from "../../_lib/rauzeeMcp.js";

export default async function audit(req:ApiRequest,res:ApiResponse) {
  if(req.method!=="POST") return sendJson(res,405,{error:"Use POST."});
  const secret=process.env.RAUZEE_SYNC_SECRET?.trim();
  if(!secret||bearerToken(req)!==secret) return sendJson(res,401,{error:"Não autorizado."});
  const apiToken=process.env.RAUZEE_API_TOKEN;
  if(!apiToken) return sendJson(res,503,{error:"REST não configurado."});
  try {
    const snapshot=await inspectLoans(apiToken);
    const list=await connectMcp(await tokenForAudit(admin()));
    const result=await auditLoans(list,snapshot.etapas);
    sendJson(res,200,{...result,restTotal:snapshot.total,imported:0});
  } catch {sendJson(res,503,{error:"Conferência incompleta. Nenhum processo importado."});}
}
