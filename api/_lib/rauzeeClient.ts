type Source = "lead" | "loan";
const base = "https://api.rauzee.com/api/integration/banker/";
const str = (v: unknown) => typeof v === "string" && v.trim() ? v.trim() : null;
function id(v: unknown) {
  if (typeof v === "number" && Number.isSafeInteger(v) && v > 0) return String(v);
  if (typeof v === "string" && /^[1-9]\d*$/.test(v)) return v;
  throw new Error("ID externo ausente ou inválido");
}
type Client = { name?: string; phone?: string; mobilephone?: string; pivot?: { primary?: boolean } };
type Row = {
  is_paused?: boolean;
  phone?: string;
  lifecycle?: string;
  id?: unknown; title?: string; created_at?: string; updated_at?: string;
  clients?: Client[]; tags?: {name?: string; label?: string}[];
  person?: {id?: number; name?: string; mobilephone?: string; phone?: string};
  kanban_step?: {id?: number; name?: string; kanban?: {id?: number;name?: string}};
  office_step_id?: number; formatted_step?: string; pendencies_count?: number;
  counts?: {pendencies?: number};
};

function loanState(r: Row) {
  if (r.lifecycle === "COMPLETED" || r.lifecycle === "CANCELED") return r.lifecycle;
  if (r.lifecycle === "PAUSED") return "PAUSED";
  if (r.lifecycle !== "ACTIVE" || (r.is_paused !== undefined && typeof r.is_paused !== "boolean"))
    throw new Error("Situação do processo ausente ou inválida");
  return r.is_paused ? "PAUSED" : "ACTIVE";
}

function titular(r:Row) {
  const primary = r.clients?.filter(c => c.pivot?.primary === true) ?? [];
  return primary.length === 1 ? primary[0] : r.clients?.length === 1 ? r.clients[0] : null;
}

function loanPhone(r:Row) {
  const client = titular(r);
  return str(client?.mobilephone) ?? str(client?.phone) ?? str(r.phone);
}

export function normalize(type: Source, r: Row) {
  const lead = type === "lead";
  const source_id = id(r.id);
  const client = titular(r);
  const clients = client ? [client] : r.clients;
  const step = lead ? r.kanban_step : null;
  const person = lead ? r.person : null;
  return {
    source_id, lifecycle:lead ? null : loanState(r),
    client_name:lead ? str(person?.name) ?? str(r.title) :
      clients?.map(c => str(c.name)).filter(Boolean).join(" / ") || null,
    phone:lead ? str(person?.mobilephone) ?? str(person?.phone)
      : loanPhone(r),
    person_id:person?.id == null ? null : id(person.id),
    step_id:(lead ? step?.id : r.office_step_id)?.toString() ?? null,
    step_name:str(lead ? step?.name : r.formatted_step),
    kanban_id:step?.kanban?.id?.toString() ?? null, kanban_name:str(step?.kanban?.name),
    tags:r.tags?.map(t => str(lead ? t.name : t.label)).filter(Boolean) ?? null,
    pendency_count:(lead ? r.counts?.pendencies : r.pendencies_count) ?? null,
    source_created_at:str(r.created_at), source_updated_at:str(r.updated_at)
  };
}

async function* portfolioRows(type: Source, token: string, request = fetch) {
  const start = new URL(base + type + "s");
  let url = start;
  const seen = new Set<string>();
  let count = 0;
  let total: number | undefined;
  const signal = AbortSignal.timeout(45000);
  async function get(target: URL) {
    for (let attempt=0; ; attempt++) {
      const res = await request(target,{signal,redirect:"error",headers:{
        Authorization:"Bearer "+token, Accept:"application/json"
      }});
      if (res.ok) return res.json();
      if (attempt >= 2 || (res.status !== 429 && res.status < 500)) throw new Error("Falha REST");
      await new Promise(resolve => setTimeout(resolve,500 * 2**attempt));
    }
  }
  while (true) {
    if (url.origin !== start.origin || url.pathname !== start.pathname || url.username || url.password ||
      seen.has(url.href) || seen.size >= 500) throw new Error("Paginação inválida");
    seen.add(url.href);
    const page = await get(url);
    if (!Array.isArray(page.data)) throw new Error("Envelope inválido");
    if (type === "lead" && (!Number.isSafeInteger(page.meta?.total) || !page.links || !("next" in page.links)))
      throw new Error("Paginação ausente");
    total ??= page.meta?.total;
    if (page.meta?.total !== total) throw new Error("Total alterado");
    for (const row of page.data) {
      count++;
      yield {row, detail: async (key: string) => (await get(new URL(start.href+"/"+key))).data};
    }
    if (page.links?.next == null) break;
    url = new URL(page.links.next,url);
  }
  if (total !== undefined && count !== total) throw new Error("Carteira incompleta");
}

export async function inspectLoans(token: string, request = fetch) {
  const steps = new Map<string,number>();
  const ids = new Set<string>();
  const situacoes = {ACTIVE:0, COMPLETED:0, CANCELED:0, PAUSED:0, desconhecida:0};
  let total = 0, comNome = 0, comData = 0, comBancario = 0, semIdValido = 0, comTelefone = 0;
  for await (const {row} of portfolioRows("loan",token,request)) {
    total++;
    try { situacoes[loanState(row)]++; } catch { situacoes.desconhecida++; }
    try { ids.add(id(row.id)); } catch { semIdValido++; }
    if (row.clients?.some((c: Client) => str(c.name))) comNome++;
    if (Number.isFinite(Date.parse(row.updated_at))) comData++;
    if (str(row.simulation?.banker?.name)) comBancario++;
    if (loanPhone(row)) comTelefone++;
    const step = str(row.formatted_step) ?? "Sem etapa";
    steps.set(step,(steps.get(step) ?? 0)+1);
  }
  return {total,comNome,comData,comBancario,comTelefone,semIdValido,idsDistintos:ids.size,
    situacoes, etapas:Object.fromEntries(steps)};
}

export async function readPortfolio(type: Source, token: string, request = fetch) {
  const items = new Map<string,ReturnType<typeof normalize>>();
  for await (const {row,detail} of portfolioRows(type,token,request)) {
    const key = id(row.id);
    if (items.has(key)) throw new Error("Registro duplicado");
    let record = row;
    if (type === "loan" && !Array.isArray(row.clients)) {
      const extra = await detail(key);
      if (id(extra.id) !== key || !Array.isArray(extra.clients)) throw new Error("Detalhe inválido");
      record = {...row,...extra};
    }
    items.set(key,normalize(type,record));
  }
  if (type==="loan" && !items.size) throw new Error("Carteira vazia. Confira a autorização.");
  return [...items.values()];
}
