import { bearerToken,sendJson,type ApiRequest,type ApiResponse } from "../../_lib/http.js";
import { admin } from "../../_lib/rauzee.js";
import { authenticateSupabaseRequest } from "../../_lib/supabaseAdmin.js";
import { begin } from "../../_lib/rauzeeOAuth.js";

export default async function start(req:ApiRequest,res:ApiResponse) {
  if(req.method!=="POST") return sendJson(res,405,{error:"Use POST."});
  const token=bearerToken(req);
  if(!token) return sendJson(res,401,{error:"Sessão necessária."});
  try {
    const db=admin();
    const user=await authenticateSupabaseRequest(db,token);
    if(!user) return sendJson(res,401,{error:"Sessão inválida."});
    const m=await db.from("rauzee_members").select("supervisor").eq("user_id",user.id).single();
    if(!m.data?.supervisor) return sendJson(res,403,{error:"Apenas supervisores."});
    const {url,cookie}=await begin(user.id);
    res.setHeader("Set-Cookie","__Host-rauzee="+cookie+"; Max-Age=600; Path=/; Secure; HttpOnly; SameSite=Lax");
    sendJson(res,200,{url});
  } catch {sendJson(res,503,{error:"Conexão OAuth indisponível."});}
}
