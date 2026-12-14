import { resource } from "./rauzeeOAuth.js";

const stages=["Prospecção","Crédito","Engenharia","FGTS","Jurídico","Finalização"];
const searches:Record<string,string[]>={
  "Prospecção":"j z b f p v g c h t q da de do an es ma os el ra re al".split(" "),
  "Crédito":["j","z","b","f","p"]
};
type Query = { lifecycle:string; step?:string; search?:string };
export async function connectMcp(token:string,request=fetch) {
  let seq=0,session="",protocol="2025-06-18";
  async function call(method:string,params:object) {
    const notice=method==="notifications/initialized";
    const id=notice?undefined:++seq;
    const res=await request(resource,{method:"POST",redirect:"error",signal:AbortSignal.timeout(15000),
      headers:{Authorization:"Bearer "+token,Accept:"application/json, text/event-stream",
        "Content-Type":"application/json",...(session?{"Mcp-Session-Id":session}:{}),
        ...(method==="initialize"?{}:{"MCP-Protocol-Version":protocol})},
      body:JSON.stringify({jsonrpc:"2.0",id,method,params})});
    if(!res.ok) throw Error("MCP indisponível");
    if(notice) return;
    session=res.headers.get("mcp-session-id")??session;
    const text=(await res.text()).trim();
    const messages=text.startsWith("{")?[text]:text.split("\n").filter(l=>l.startsWith("data:")).map(l=>l.slice(5));
    const reply=messages.map(l=>JSON.parse(l)).find(r=>r.id===id);
    if(!reply?.result||reply.result.isError) throw Error("Erro MCP");
    return reply.result;
  }
  const init=await call("initialize",{protocolVersion:protocol,capabilities:{},clientInfo:{name:"GoodCredit Hub",version:"1.0"}});
  protocol=init.protocolVersion;
  await call("notifications/initialized",{});
  const {tools}=await call("tools/list",{});
  const matches=tools.filter((t:{name:string})=>/(^|[-_])list[-_]loans$/.test(t.name));
  if(matches.length!==1) throw Error("Listagem indisponível");
  return async (q:Query):Promise<string>=>{
    const result=await call("tools/call",{name:matches[0].name,arguments:{...q,limit:50}});
    return result.content.map((v:{text:string})=>v.text).join("\n");
  };
}

// Read-only reconciliation. A search partition is not an exhaustive cursor.
export async function auditLoans(list:(q:Query)=>Promise<string>,expected:Record<string,number>) {
  const records=new Map<string,{step:string;status:string}>();
  const totals:Record<string,number>={};
  const activeByStep:Record<string,number>={};
  let truncated=false;
  async function collect(q:Query) {
    const text=await list(q);
    const rows=[...text.matchAll(/^- [^\n#]*#(\d+)\s*\| Etapa: ([^|\n]+)/gm)];
    if(!rows.length&&!text.trim().startsWith("Nenhum")) throw Error("Formato de resposta desconhecido");
    for(const [,id,label] of rows) {
      const step=label.trim();
      if(!stages.includes(step)||(q.step&&q.step!==step)) throw Error("Etapa divergente");
      const previous=records.get(id);
      if(previous && (previous.status!==q.lifecycle||previous.step!==step)) throw Error("Carteira alterada");
      if(previous) continue;
      records.set(id,{step,status:q.lifecycle});
      totals[step]=(totals[step]??0)+1;
      if(q.lifecycle==="ACTIVE") activeByStep[step]=(activeByStep[step]??0)+1;
    }
    return rows.length>=50;
  }
  for(const lifecycle of ["COMPLETED","CANCELED","PAUSED"]) {
    if(await collect({lifecycle})) truncated=true;
  }
  for(const step of stages) {
    const q={lifecycle:"ACTIVE",step};
    if(await collect(q)) {
      truncated=true;
      for(const search of searches[step]??[]) {
        if(totals[step]===expected[step]) break;
        await collect({...q,search});
      }
    }
  }
  const countsMatch=[...new Set([...Object.keys(expected),...Object.keys(totals)])]
    .every(k=>(expected[k]??0)===(totals[k]??0));
  const counts=Object.fromEntries(["ACTIVE","COMPLETED","CANCELED","PAUSED"]
    .map(s=>[s,[...records.values()].filter(r=>r.status===s).length]));
  return {counts,activeByStep,distinct:records.size,countsMatch,truncated};
}
