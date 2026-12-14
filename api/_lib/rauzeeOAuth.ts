import type { SupabaseClient } from "@supabase/supabase-js";
export const issuer = "https://api.rauzee.com";
export const resource = issuer+"/mcp/banker";
export const callback = "https://good-credit-hub.vercel.app/api/rauzee/oauth/callback";
const enc = new TextEncoder();
const base64 = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replaceAll("+","-").replaceAll("/","_").replace(/=+$/,"");
const random = () => base64(crypto.getRandomValues(new Uint8Array(32)));
export function config() {
  const id = process.env.RAUZEE_OAUTH_CLIENT_ID?.trim();
  const key = process.env.RAUZEE_OAUTH_KEY?.trim();
  if (!id || !key || !/^[a-f0-9]{64}$/i.test(key)) throw Error("OAuth não configurado");
  return {id,key};
}
async function cryptoKey() {
  const bytes = Uint8Array.from(config().key.match(/../g)!,s=>parseInt(s,16));
  return crypto.subtle.importKey("raw",bytes,"AES-GCM",false,["encrypt","decrypt"]);
}
type Purpose = "state" | "tokens";
const aad = (purpose: Purpose) => enc.encode([config().id,callback,purpose].join("|"));
export async function seal(purpose: Purpose, value: unknown) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:aad(purpose)},
    await cryptoKey(),enc.encode(JSON.stringify(value)));
  return base64(new Uint8Array([...iv,...new Uint8Array(data)]));
}
export async function open(purpose: Purpose, value: string) {
  const bytes = Uint8Array.from(atob(value.replaceAll("-","+").replaceAll("_","/")),c=>c.charCodeAt(0));
  const data = await crypto.subtle.decrypt({name:"AES-GCM",iv:bytes.slice(0,12),additionalData:aad(purpose)},
    await cryptoKey(),bytes.slice(12));
  return JSON.parse(new TextDecoder().decode(data));
}
export async function begin(user:string) {
  const state=random(), verifier=random();
  const challenge=base64(new Uint8Array(await crypto.subtle.digest("SHA-256",enc.encode(verifier))));
  const params=new URLSearchParams({client_id:config().id,redirect_uri:callback,response_type:"code",
    scope:"mcp:use",resource,state,code_challenge_method:"S256",code_challenge:challenge});
  return {url:issuer+"/oauth/authorize?"+params, cookie:await seal("state",{state,user,verifier,until:Date.now()+600000})};
}
export async function verify(cookie:string,state:string) {
  const data=await open("state",cookie);
  if (!state || data.state!==state || !(data.until>Date.now())) throw Error("Estado inválido");
  return data as {user:string;verifier:string};
}
export async function exchange(args:Record<string,string>) {
  const res=await fetch(issuer+"/oauth/token",{method:"POST",redirect:"error",signal:AbortSignal.timeout(15000),
    headers:{Accept:"application/json","Content-Type":"application/x-www-form-urlencoded"},
    body:new URLSearchParams({client_id:config().id,resource,...args})});
  if (!res.ok) throw Error("Falha OAuth");
  const data=await res.json();
  if (!data.access_token || data.token_type?.toLowerCase()!=="bearer" ||
      (data.scope && !data.scope.split(" ").includes("mcp:use"))) throw Error("Resposta OAuth inválida");
  return {token:data.access_token as string,refresh:data.refresh_token??args.refresh_token,
    expires:Date.now()+Number(data.expires_in??3600)*1000};
}
export async function tokenForAudit(db:SupabaseClient):Promise<string> {
  const {data,error}=await db.from("rauzee_oauth").select("ciphertext,revision").eq("id","banker").single();
  if (error) throw Error("Conexão indisponível");
  const stored=await open("tokens",data.ciphertext);
  if (stored.expires>Date.now()+90000) return stored.token;
  if (!stored.refresh) throw Error("Reautorize");
  const table=()=>db.from("rauzee_oauth");
  const lock=await table().update({refreshing_until:new Date(Date.now()+45000).toISOString()})
    .eq("id","banker").eq("revision",data.revision).lt("refreshing_until",new Date().toISOString()).select("id").single();
  if(lock.error) throw Error("Renovação em andamento");
  const next=await exchange({grant_type:"refresh_token",refresh_token:stored.refresh});
  const saved=await table().update({ciphertext:await seal("tokens",next),revision:crypto.randomUUID(),
    refreshing_until:"-infinity"}).eq("id","banker").eq("revision",data.revision).select("id").single();
  if(saved.error) throw Error("Falha ao salvar renovação");
  return next.token;
}
