import { describe, expect, it, vi } from "vitest";
import { inspectLoans, normalize, readPortfolio } from "./rauzeeClient.js";
import { validEvent, validQuery } from "./rauzee.js";
import esteira from "../rauzee/esteira.js";
import sync from "../rauzee/sync.js";

const url = "https://api.rauzee.com/api/integration/banker/leads";
const page = (id:number,next:string|null) => Response.json({data:[{id}],links:{next},meta:{total:2}});
const uuid="00000000-0000-4000-8000-000000000000";
describe("Rauzee",()=>{
  it("distingue pausa de encerramento e usa o mesmo telefone na simulação e na carga",async()=>{
    const data=[
      {id:1,lifecycle:"ACTIVE",is_paused:true,clients:[{mobilephone:"123",phone:"456",pivot:{primary:true}}]},
      {id:2,lifecycle:"ACTIVE",is_paused:false,clients:[{phone:"999"},{}]},
      {id:3,lifecycle:"COMPLETED",is_paused:true,clients:[]},
      {id:4,lifecycle:"CANCELED",is_paused:false,clients:[]}
    ];
    const get=async()=>Response.json({data,meta:{total:4},links:{next:null}});
    expect(await inspectLoans("demo",get)).toMatchObject({comTelefone:1,
      situacoes:{ACTIVE:1,PAUSED:1,COMPLETED:1,CANCELED:1,desconhecida:0}});
    const rows=await readPortfolio("loan","demo",get);
    expect(rows.map(r=>r.lifecycle)).toEqual(["PAUSED","ACTIVE","COMPLETED","CANCELED"]);
    expect(rows[0].phone).toBe("123");
    expect(rows[1].phone).toBeNull();
    expect(()=>normalize("loan",{id:5,lifecycle:"ACTIVE",is_paused:"false" as unknown as boolean})).toThrow("Situação");
  });
  it("usa o telefone do titular e nunca o de outro comprador",()=>{
    const record={id:7,lifecycle:"ACTIVE",clients:[
      {phone:"111"},{phone:"222",pivot:{primary:true}}
    ]};
    expect(normalize("loan",record).phone).toBe("222");
    expect(normalize("loan",{...record,clients:[{phone:"111"},{}]}).phone).toBeNull();
    expect(normalize("loan",{...record,clients:[],phone:"333"}).phone).toBe("333");
  });
  it("bloqueia uma carga vazia",async()=>{
    await expect(readPortfolio("loan","demo",async()=>Response.json({data:[]}))).rejects.toThrow("vazia");
  });
  it("conta processos sem ID em todas as páginas sem permitir importação",async()=>{
    const get = vi.fn(async (target: URL) => Response.json({
      data:[{formatted_step:"Crédito",clients:[{name:"Exemplo"}]}],
      links:{next:target.search ? null : "?page=2"}, meta:{total:2}
    }));
    expect(await inspectLoans("demo",get)).toMatchObject({
      total:2,comNome:2,semIdValido:2,idsDistintos:0,etapas:{"Crédito":2}
    });
    await expect(readPortfolio("loan","demo",get)).rejects.toThrow("ID externo");
  });
  it("conclui paginação antes de entregar o lote",async()=>{
    const get=vi.fn().mockResolvedValueOnce(page(1,"?page=2")).mockResolvedValueOnce(page(2,null));
    expect((await readPortfolio("lead","demo",get)).map(x=>x.source_id)).toEqual(["1","2"]);
    expect(get.mock.calls[1][0].href).toBe(url+"?page=2");
    expect(get.mock.calls[0][1].redirect).toBe("error");
  });
  it.each(["https://invalid.example/leads",url,url+"/1",null])("rejeita link ou total inválido %s",async next=>{
    const get=vi.fn().mockResolvedValueOnce(page(1,next));
    await expect(readPortfolio("lead","demo",get)).rejects.toThrow();
    expect(get).toHaveBeenCalledTimes(1);
  });
  it("não inventa ID e busca titular no detalhe",async()=>{
    expect(()=>normalize("loan",{})).toThrow();
    const get=vi.fn().mockResolvedValueOnce(Response.json({data:[{id:2,lifecycle:"ACTIVE"}]}))
      .mockResolvedValueOnce(Response.json({data:{id:2,clients:[{name:"A"},{name:"B",pivot:{primary:true}}]}}));
    expect((await readPortfolio("loan","demo",get))[0].client_name).toBe("B");
  });
  it("não deduz situação pela etapa nem pelo status da simulação",()=>{
    expect(()=>normalize("loan",{id:1,formatted_step:"Finalização"})).toThrow("Situação");
    expect(validQuery({type:"lead"})).toBe(false);
  });
  it("descarta dados pessoais sem uso",()=>{
    const person={id:3,name:"Teste",mobilephone:"123",cpf_cnpj:"privado"};
    const row=normalize("lead",{id:1,person});
    expect(row.phone).toBe("123");
    expect(JSON.stringify(row)).not.toContain("privado");
  });
  it("aceita transferência ou restauração explícita sem alterar o atendimento",()=>{
    const e={event_id:uuid,work_item_id:uuid,kind:"transfer",version:1};
    expect(validEvent({...e,owner_user_id:uuid,note:"Cobertura"})).toBe(true);
    expect(validEvent({...e,owner_user_id:null})).toBe(true);
    expect(validEvent(e)).toBe(false);
    for (const extra of [{actor_user_id:uuid},{owner_user_id:""},{next_date:null},{step_id:"11159"}])
      expect(validEvent({...e,owner_user_id:uuid,...extra})).toBe(false);
  });
  it("requer conclusão explícita, impede identidade forjada e data impossível",()=>{
    const e={event_id:uuid,work_item_id:uuid,kind:"attempt",version:0};
    expect(validEvent(e)).toBe(false);
    expect(validEvent({...e,kind:"assign",owner_user_id:uuid})).toBe(false);
    expect(validEvent({...e,next_date:null})).toBe(true);
    expect(validEvent({...e,next_date:"2027-02-29"})).toBe(false);
    expect(validEvent({...e,next_date:null,actor_user_id:uuid})).toBe(false);
    expect(validQuery({owner:"me",minIdleDays:"7",queue:"week"})).toBe(true);
    expect(validQuery({userId:uuid})).toBe(false);
  });
  it("bloqueia consultas sem sessão e sincronização por GET",async()=>{
    const res={status:vi.fn().mockReturnThis(),json:vi.fn(),setHeader:vi.fn()};
    await esteira({method:"GET",headers:{}},res);
    expect(res.status).toHaveBeenCalledWith(401);
    await sync({method:"GET",headers:{}},res);
    expect(res.status).toHaveBeenCalledWith(405);
  });
});
