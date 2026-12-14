/// <reference path="../globals.d.ts" />
import { createSupabaseAdmin, authenticateSupabaseRequest } from "./supabaseAdmin.js";
import { bearerToken, sendJson, type ApiRequest, type ApiResponse } from "./http.js";

export function admin() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Supabase indisponível");
  return createSupabaseAdmin(url, key);
}

const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const validId = (v: unknown) => typeof v === "string" && uuid.test(v);
const validDate = (v: unknown) => typeof v === "string" && /^\d{4}-\d\d-\d\d$/.test(v)
  && Number.isFinite(Date.parse(v)) && new Date(v).toISOString().slice(0,10) === v;

type Fields = Record<string, unknown>;
export function validEvent(e: Fields) {
  if (!e || !validId(e.event_id) || !validId(e.work_item_id) ||
    typeof e.version !== "number" || !Number.isInteger(e.version) || e.version < 0 || e.version >= 2147483647 ||
    typeof e.kind !== "string") return false;
  const allowed = ["event_id","work_item_id","version","kind","note"];
  if (["schedule","reschedule","contact","attempt"].includes(e.kind)) {
    if (!validDate(e.next_date) && !(["contact","attempt"].includes(e.kind) && e.next_date === null)) return false;
    allowed.push("next_date","channel");
    if (e.next_date) allowed.push("contact_target","next_action");
  } else if (e.kind === "transfer") {
    if (e.owner_user_id !== null && !validId(e.owner_user_id)) return false;
    allowed.push("owner_user_id");
  } else if (e.kind !== "cancel") return false;
  return Object.keys(e).every(k => allowed.includes(k)) &&
    ["note","channel","contact_target","next_action"].every(k => e[k] === undefined ||
      (typeof e[k] === "string" && e[k].length <= (k === "note" ? 2000 : 250)));
}

export function validQuery(q: Fields) {
  return Object.entries(q).every(([k,v]) => {
    if (typeof v !== "string" || !v.trim() || v.length > 150) return false;
    switch (k) {
      case "queue": return ["all","overdue","today","upcoming","week","unscheduled"].includes(v);
      case "owner": return ["all","me","unassigned"].includes(v) || validId(v);
      case "work_item_id": return validId(v);
      case "type": return v === "loan";
      case "sort": return v === "idle";
      case "minIdleDays": return v === "unknown" || /^\d{1,4}$/.test(v);
      case "cursor": return /^\d{1,8}$/.test(v);
      default: return ["step","q","tag"].includes(k);
    }
  });
}

export function endpoint(method: "GET" | "POST") {
  return async (req: ApiRequest & { body?: Fields }, res: ApiResponse) => {
    if (req.method !== method) {
      res.setHeader("Allow",method);
      return sendJson(res,405,{ error:"Método não permitido." });
    }
    const token = bearerToken(req);
    if (!token) return sendJson(res,401,{error:"Sessão necessária."});
    const query = req.query ?? {};
    if (method === "GET" ? !validQuery(query) : !req.body || !validEvent(req.body) || Object.keys(query).length)
      return sendJson(res,400,{error:"Parâmetros inválidos."});
    try {
      const db = admin();
      const user = await authenticateSupabaseRequest(db,token);
      if (!user) return sendJson(res,401,{error:"Sessão inválida."});
      const {data,error} = method === "GET"
        ? await db.rpc("rauzee_queue",{p_user:user.id,p_query:query})
        : await db.rpc(req.body?.kind === "transfer" ? "rauzee_transfer" : "rauzee_event",
            {p_user:user.id,p_event:req.body});
      if (error || !data) throw new Error();
      const {status,...result} = data;
      if (method === "GET" && status === 200) {
        const members = await db.from("rauzee_members").select("user_id,display_name");
        if (members.error) throw members.error;
        result.directory = Object.fromEntries(members.data.filter(m => m.display_name?.trim())
          .map(m => [m.user_id,m.display_name]));
      }
      const errors: Record<number,string> = {
        403:"Acesso restrito.",404:"Registro indisponível.",409:"Conflito de edição. Atualize o registro.",
        422:"Verifique a data, a ação e o responsável."
      };
      sendJson(res,status,status === 200 ? result : {error:errors[status]});
    } catch {
      sendJson(res,503,{error:"Esteira indisponível."});
    }
  };
}
