import {afterEach,expect,it,vi} from "vitest";
import sync from "../rauzee/sync.js";

const {ticket,db}=vi.hoisted(()=>{
  const ticket={delete:vi.fn().mockReturnThis(),eq:vi.fn().mockReturnThis(),
    gt:vi.fn().mockReturnThis(),select:vi.fn().mockReturnThis(),maybeSingle:vi.fn()};
  return {ticket,db:{from:vi.fn(()=>ticket),rpc:vi.fn()}};
});
vi.mock("./rauzee.js",()=>({admin:()=>db}));
afterEach(()=>{vi.clearAllMocks();vi.unstubAllEnvs();vi.unstubAllGlobals();});
async function run(token:string,dry=false){
  vi.stubEnv("RAUZEE_API_TOKEN","demo");
  vi.stubEnv("RAUZEE_SYNC_SECRET","manual");
  const res={status:vi.fn().mockReturnThis(),json:vi.fn(),setHeader:vi.fn()};
  await sync({method:"POST",headers:{authorization:"Bearer "+token},query:dry?{dryRun:"1"}:{}},res);
  return res.status.mock.calls[0][0];
}
it("consome apenas o hash de um ticket válido e recusa a reutilização",async()=>{
  vi.stubEnv("RAUZEE_LOANS_ENABLED","false");
  const token="gc1."+"a".repeat(64);
  ticket.maybeSingle.mockImplementationOnce(()=>({data:{ticket_hash:ticket.eq.mock.calls[0][1]}}))
    .mockResolvedValueOnce({data:null});
  expect(await run(token)).toBe(409);
  expect(ticket.eq.mock.calls[0][1]).toMatch(/^[a-f0-9]{64}$/);
  expect(ticket.gt.mock.calls[0][0]).toBe("expires_at");
  expect(await run(token)).toBe(401);
  expect(db.rpc).not.toHaveBeenCalled();
});
it("simula sem persistir e preserva o segredo manual",async()=>{
  vi.stubEnv("RAUZEE_LOANS_ENABLED","false");
  vi.stubGlobal("fetch",vi.fn(async()=>Response.json({data:[{}]})));
  expect(await run("invalid")).toBe(401);
  expect(await run("manual",true)).toBe(200);
  expect(db.rpc).not.toHaveBeenCalled();
});
it("não importa lote sem identificador mesmo com a chave ligada",async()=>{
  vi.stubEnv("RAUZEE_LOANS_ENABLED","true");
  vi.stubGlobal("fetch",vi.fn(async()=>Response.json({data:[{}]})));
  expect(await run("manual")).toBe(503);
  expect(db.rpc).toHaveBeenCalledExactlyOnceWith("rauzee_import",expect.objectContaining({p_rows:null}));
});
