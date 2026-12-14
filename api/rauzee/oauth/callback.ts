import { headerValue,sendJson,type ApiRequest,type ApiResponse } from "../../_lib/http.js";
import { admin } from "../../_lib/rauzee.js";
import { verify,exchange,seal,callback } from "../../_lib/rauzeeOAuth.js";

export default async function finish(req:ApiRequest,res:ApiResponse) {
  res.setHeader("Referrer-Policy","no-referrer");
  res.setHeader("Cache-Control","no-store");
  const {state,code}=req.query??{};
  const cookie=headerValue(req,"cookie")?.match(/(?:^|;\s*)__Host-rauzee=([\w-]+)/)?.[1];
  if(req.method!=="GET"||!cookie||typeof code!=="string"||!code||typeof state!=="string")
    return sendJson(res,400,{error:"Autorização incompleta."});
  try {
    const {user,verifier}=await verify(cookie,state);
    res.setHeader("Set-Cookie","__Host-rauzee=; Max-Age=0; Path=/; Secure; HttpOnly; SameSite=Lax");
    const db=admin();
    const m=await db.from("rauzee_members").select("supervisor").eq("user_id",user).single();
    if(!m.data?.supervisor) return sendJson(res,403,{error:"Apenas supervisores."});
    const tokens=await exchange({grant_type:"authorization_code",code,code_verifier:verifier,redirect_uri:callback});
    const saved=await db.from("rauzee_oauth").upsert({id:"banker",ciphertext:await seal("tokens",tokens),
      revision:crypto.randomUUID(),refreshing_until:"-infinity"});
    if(saved.error) throw Error();
    res.setHeader("Location","/?rauzee=connected");
    res.status(303).json({connected:true});
  } catch {sendJson(res,400,{error:"Não foi possível concluir. Reinicie a autorização."});}
}
