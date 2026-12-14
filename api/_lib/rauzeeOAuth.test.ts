import { afterEach,expect,it,vi } from "vitest";
import { begin,callback,exchange,open,seal,verify } from "./rauzeeOAuth.js";
import { auditLoans,connectMcp } from "./rauzeeMcp.js";
import start from "../rauzee/oauth/start.js";
import finish from "../rauzee/oauth/callback.js";
import audit from "../rauzee/oauth/audit.js";

afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();});
function configure(){
  vi.stubEnv("RAUZEE_OAUTH_CLIENT_ID","test");
  vi.stubEnv("RAUZEE_OAUTH_KEY","12".repeat(32));
}
it("verifica estado, expiração e PKCE S256 sem expor o verificador na URL",async()=>{
  configure();
  const flow=await begin("user");
  const q=new URL(flow.url).searchParams;
  const {verifier}=await verify(flow.cookie,q.get("state")!);
  expect(q.get("redirect_uri")).toBe(callback);
  expect(q.get("code_challenge")).toBe(Buffer.from(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(verifier))).toString("base64url"));
  expect(flow.url).not.toContain(verifier);
  await expect(verify(flow.cookie,"other")).rejects.toThrow();
  await expect(verify(await seal("state",{until:0,state:"old"}),"old")).rejects.toThrow();
  await expect(open("tokens",flow.cookie)).rejects.toThrow();
});
it("mantém o refresh anterior se o provedor não rotacionar",async()=>{
  vi.stubGlobal("fetch",vi.fn(async()=>Response.json({token_type:"Bearer",access_token:"access",expires_in:3600})));
  configure();
  const t=await exchange({grant_type:"refresh_token",refresh_token:"previous"});
  expect(t.refresh).toBe("previous");
  expect(await open("tokens",await seal("tokens",t))).toEqual(t);
});
it("rejeita início e auditoria sem autenticação e retorno sem cookie",async()=>{
  const res={status:vi.fn().mockReturnThis(),json:vi.fn(),setHeader:vi.fn()};
  for(const handler of [start,audit]) {
    await handler({method:"POST",headers:{}},res);
    expect(res.status).toHaveBeenLastCalledWith(401);
  }
  await finish({method:"GET",headers:{},query:{code:"invalid",state:"test"}},res);
  expect(res.status).toHaveBeenLastCalledWith(400);
});
it("restringe chamadas MCP à ferramenta de listagem e transporta a sessão",async()=>{
  const request=vi.fn(async (_url,opts)=>{
    const {id,method,params}=JSON.parse(opts.body);
    if(method==="initialize")return Response.json({id,result:{protocolVersion:"2025-06-18"}},{headers:{"Mcp-Session-Id":"test"}});
    expect(opts.headers["Mcp-Session-Id"]).toBe("test");
    if(method==="notifications/initialized")return new Response(null,{status:202});
    if(method==="tools/list")return Response.json({id,result:{tools:[{name:"create_loan"},{name:"list_loans"}]}});
    expect(params.name).toBe("list_loans");
    return new Response("data: "+JSON.stringify({id,result:{content:[{text:"Nenhum processo"}]}})+"\n\n");
  });
  const list=await connectMcp("demo",request);
  expect(await list({lifecycle:"ACTIVE"})).toBe("Nenhum processo");
});
const row=(id:number,step:string)=>"- Processo #"+id+" | Etapa: "+step+" | Clientes: teste";
it("deduplica buscas e confere a carteira de referência sem importar",async()=>{
  const active={"Prospecção":107,"Crédito":53,"Engenharia":34,"FGTS":5,"Jurídico":37,"Finalização":46};
  const rest={...active,"Prospecção":110,"Crédito":56,"Finalização":58};
  let id=0;
  const sample=Object.fromEntries(Object.entries(active).map(([key,n])=>[key,Array.from({length:n},()=>row(++id,key))]));
  const report=await auditLoans(async({lifecycle,step,search})=>{
    if(lifecycle==="PAUSED")return "Nenhum processo";
    if(lifecycle==="COMPLETED")return Array.from({length:11},(_,i)=>row(301+i,"Finalização")).join("\n");
    if(lifecycle==="CANCELED")return ["Finalização",...Array(3).fill("Prospecção"),...Array(3).fill("Crédito")].map((s,i)=>row(401+i,s)).join("\n");
    const offset=search==="j"?40:search?80:0;
    return sample[step!].slice(offset,offset+50).join("\n")||"Nenhum processo";
  },rest);
  expect(report).toMatchObject({countsMatch:true,truncated:true,distinct:300,counts:{ACTIVE:282,COMPLETED:11,CANCELED:7,PAUSED:0},activeByStep:active});
});
it("recusa IDs que mudam de situação e sinaliza contagens insuficientes",async()=>{
  await expect(auditLoans(async()=>row(11,"Crédito"),{})).rejects.toThrow("Carteira alterada");
  expect((await auditLoans(async()=>"Nenhum processo",{"Crédito":1})).countsMatch).toBe(false);
});
