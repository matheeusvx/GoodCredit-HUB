import { describe, expect, it } from "vitest";
import { HUB_VIEW_PATHS, resolveHubView } from "../../lib/hubNavigation";
import { SIDEBAR_MODULES } from "../Sidebar";
import {
  FLOW_EDGES,
  FLOW_NODES,
  FLOW_PHASES,
  NEW_PROPERTY_CHECKLIST,
  PROPERTY_CHECKLISTS,
  USED_PROPERTY_CHECKLIST
} from "./fluxogramaData";
import { CAIXA_ONLY_TERMS, DEFAULT_PROFILE, nodeChecklists, resolveFlow } from "./fluxogramaFlow";
import {
  EMPTY_JOURNEY,
  changeAnswer,
  journeyActions,
  replayJourney,
  takeAction,
  undoJourney,
  type JourneyState
} from "./fluxogramaJourney";
import { findLayoutIssues, getFlowLayout } from "./fluxogramaLayout";
import { normalizeSearch, searchFlow } from "./fluxogramaSearch";
import { INITIAL_STATE, fluxReducer, type FluxState } from "./fluxogramaState";
import type { CaseProfile } from "./fluxogramaTypes";

const caixa = resolveFlow("caixa");
const ALL_CHECKS = { "assessoria-paga": true, "boleto-engenharia-compensado": true };

/** Percorre uma sequência de [etapa, ligação ou ação]. */
function walk(steps: Array<[string, string]>, start: JourneyState = EMPTY_JOURNEY, checks: Record<string, boolean> = ALL_CHECKS) {
  let journey = start;
  for (const [node, choice] of steps) {
    const snapshot = replayJourney(journey);
    const actions = journeyActions(caixa, snapshot, node, checks);
    const action = actions.find((item) => item.id === choice || item.edges.includes(choice));
    if (!action) throw new Error(`Ação ${choice} indisponível em ${node}. Ativas: ${snapshot.active.join(", ")}`);
    if (action.disabled) throw new Error(`Ação ${choice} bloqueada em ${node}: ${action.reason}`);
    journey = takeAction(journey, action);
  }
  return journey;
}

const TO_ENGINEERING: Array<[string, string]> = [
  ["A", "A-B"],
  ["B", "B-D"],
  ["D", "D-E"],
  ["E", "E-G"],
  ["G", "G-H"],
  ["H", "H-I"],
  ["I", "I-J"]
];
const TO_LAUDO: Array<[string, string]> = [...TO_ENGINEERING, ["J", "J-K"], ["K", "K-L"], ["L", "L-M"], ["M", "M-N"]];
const TO_RESOLVED: Array<[string, string]> = [...TO_LAUDO, ["N", "N-O"], ["O", "O-P"], ["P", "P:paralelo"]];

describe("grafo aprovado", () => {
  it("tem 47 blocos, 64 ligações e quatro fases", () => {
    expect(FLOW_NODES).toHaveLength(47);
    expect(FLOW_EDGES).toHaveLength(64);
    expect(FLOW_PHASES.map((phase) => phase.title)).toEqual([
      "Entrada e crédito",
      "Assessoria e engenharia",
      "FGTS e jurídico",
      "Contrato e cartório"
    ]);
    expect(new Set(FLOW_NODES.map((node) => node.id)).size).toBe(47);
    expect(new Set(FLOW_EDGES.map((edge) => edge.id)).size).toBe(64);
  });

  it("liga apenas blocos existentes e todas as ligações têm post-it", () => {
    const ids = new Set(FLOW_NODES.map((node) => node.id));
    for (const bank of ["caixa", "outros"] as const) {
      for (const edge of resolveFlow(bank).edges) {
        expect(ids.has(edge.from), edge.id).toBe(true);
        expect(ids.has(edge.to), edge.id).toBe(true);
        expect(edge.label.trim().length, edge.id).toBeGreaterThan(2);
        expect(edge.label.split(" · ").length, edge.id).toBeLessThanOrEqual(2);
      }
    }
  });

  it("alcança todos os blocos a partir da recepção", () => {
    const seen = new Set(["A"]);
    const queue = ["A"];
    while (queue.length) {
      const id = queue.shift()!;
      for (const edge of caixa.outgoing.get(id) ?? []) {
        if (!seen.has(edge.to)) {
          seen.add(edge.to);
          queue.push(edge.to);
        }
      }
    }
    expect(seen.size).toBe(47);
  });

  it("mantém dois finais distintos sem saídas", () => {
    expect(caixa.outgoing.get("AM")).toEqual([]);
    expect(caixa.outgoing.get("DIS")).toEqual([]);
    expect(caixa.nodeById.get("AM")?.outcome).toBe("sucesso");
    expect(caixa.nodeById.get("DIS")?.outcome).toBe("distrato");
    const others = caixa.nodes.filter((node) => node.id !== "AM" && node.id !== "DIS");
    for (const node of others) expect(caixa.outgoing.get(node.id)?.length, node.id).toBeGreaterThan(0);
  });

  it("diferencia os seis tipos de passagem", () => {
    expect(new Set(FLOW_EDGES.map((edge) => edge.kind))).toEqual(
      new Set(["escolha", "sequencia", "paralelo", "encontro", "correcao", "encerramento"])
    );
  });

  it("segue a ordem SIOPI → formulários → ITI → SICTD", () => {
    const order = ["Z", "AA", "AB", "AC", "AD", "AE"];
    order.slice(1).forEach((id, index) => {
      const from = order[index];
      const reaches = (caixa.outgoing.get(from) ?? []).some((edge) => edge.to === id);
      expect(reaches, `${from} → ${id}`).toBe(true);
    });
    expect(caixa.nodeById.get("AC")?.title).toContain("SICTD");
    expect(caixa.nodeById.get("AB")?.title).toContain("ITI");
  });
});

describe("layout do mapa", () => {
  it("posiciona todos os blocos e ligações sem sobreposição", () => {
    const layout = getFlowLayout();
    expect(layout.nodes.size).toBe(47);
    expect(layout.edges.size).toBe(64);
    expect(findLayoutIssues(layout)).toEqual([]);
  });

  it("toda rota passa pelo próprio post-it", () => {
    for (const edge of getFlowLayout().edges.values()) {
      const passes = edge.points.slice(1).some((point, index) => {
        const a = edge.points[index];
        const minX = Math.min(a.x, point.x);
        const maxX = Math.max(a.x, point.x);
        const minY = Math.min(a.y, point.y);
        const maxY = Math.max(a.y, point.y);
        return edge.note.x >= minX && edge.note.x <= maxX && edge.note.y >= minY && edge.note.y <= maxY;
      });
      expect(passes, edge.id).toBe(true);
    }
  });
});

describe("perfis e checklists", () => {
  it("imóvel novo, em construção e empreendimento reutilizam a mesma lista; usado difere", () => {
    expect(PROPERTY_CHECKLISTS.novo).toBe(NEW_PROPERTY_CHECKLIST);
    expect(PROPERTY_CHECKLISTS.construcao).toBe(NEW_PROPERTY_CHECKLIST);
    expect(PROPERTY_CHECKLISTS.empreendimento).toBe(NEW_PROPERTY_CHECKLIST);
    expect(PROPERTY_CHECKLISTS.usado).toBe(USED_PROPERTY_CHECKLIST);

    const j = caixa.nodeById.get("J")!;
    const items = (imovel: CaseProfile["imovel"]) =>
      nodeChecklists(j, { ...DEFAULT_PROFILE, imovel }, "caixa")
        .find((group) => group.profileField === "imovel")!
        .items.map((item) => item.text);
    expect(items("construcao")).toEqual(items("novo"));
    expect(items("empreendimento")).toEqual(items("novo"));
    expect(items("usado")).not.toEqual(items("novo"));
  });

  it("CLT vê o extrato do FGTS obrigatório mesmo sem saque", () => {
    const groups = nodeChecklists(caixa.nodeById.get("B")!, { ...DEFAULT_PROFILE, renda: "clt" }, "caixa");
    const extrato = groups.flatMap((group) => group.items).find((item) => item.text === "Extrato do FGTS");
    expect(extrato?.required).toBe(true);
    expect(extrato?.hint).toContain("mesmo sem saque");
    expect(caixa.nodeById.get("T")!.alerts.join(" ")).toContain("mesmo sem saque");
    const autonomo = nodeChecklists(caixa.nodeById.get("B")!, { ...DEFAULT_PROFILE, renda: "autonomo" }, "caixa");
    expect(autonomo.some((group) => group.title === "Renda de autônomo PF")).toBe(true);
  });

  it("Registrato para todos os clientes e para vendedor com restrição, com CENPROT", () => {
    const buyer = nodeChecklists(caixa.nodeById.get("B")!, DEFAULT_PROFILE, "caixa").flatMap((group) => group.items);
    expect(buyer.find((item) => item.text === "Registrato")?.required).toBe(true);
    const seller = nodeChecklists(caixa.nodeById.get("J")!, { ...DEFAULT_PROFILE, vendedorComRestricao: true }, "caixa");
    const restriction = seller.find((group) => group.title === "Vendedor com restrição")!;
    expect(restriction.items.map((item) => item.text)).toEqual(
      expect.arrayContaining(["Registrato do vendedor", "Consulta ao CENPROT, se houver protesto"])
    );
  });

  it("não oferece pessoa jurídica em nenhum conteúdo", () => {
    const content = JSON.stringify({ FLOW_NODES, FLOW_EDGES, PROPERTY_CHECKLISTS, caixa: caixa.nodes, outros: resolveFlow("outros").nodes });
    expect(content).not.toMatch(/\bPJ\b|pessoa jur[ií]dica|CNPJ|empresa/i);
    expect(searchFlow("caixa", "PJ")).toEqual([]);
    expect(searchFlow("caixa", "pessoa juridica")).toEqual([]);
  });
});

describe("percurso guiado", () => {
  it("pagamento pendente da assessoria impede a engenharia; a consulta livre continua", () => {
    const journey = walk(TO_ENGINEERING.slice(0, 6));
    const snapshot = replayJourney(journey);
    expect(snapshot.active).toEqual(["I"]);
    const [blocked] = journeyActions(caixa, snapshot, "I", {}).filter((action) => action.id === "I-J");
    expect(blocked.disabled).toBe(true);
    expect(blocked.reason).toContain("pagamento da assessoria");
    expect(takeAction(journey, blocked)).toBe(journey);
    const released = journeyActions(caixa, snapshot, "I", { "assessoria-paga": true }).find((action) => action.id === "I-J");
    expect(released?.disabled).toBe(false);
    // O boleto de engenharia é um pagamento separado.
    const atK = replayJourney(walk([...TO_ENGINEERING, ["J", "J-K"]], EMPTY_JOURNEY, { "assessoria-paga": true }));
    expect(journeyActions(caixa, atK, "K", { "assessoria-paga": true }).find((action) => action.id === "K-L")?.disabled).toBe(true);
    // Consulta livre: a seleção de qualquer etapa no estado da tela não depende do percurso.
    const state = fluxReducer({ ...INITIAL_STATE, guided: true, journey }, { type: "select", selection: { kind: "node", id: "M" } });
    expect(state.selection).toEqual({ kind: "node", id: "M" });
    expect(state.journey).toBe(journey);
  });

  it("CLT sem saque chega à reserva sem CIWEB", () => {
    const journey = walk([...TO_RESOLVED, ["T", "T-Y"], ["SI", "SI:paralelo"]]);
    const snapshot = replayJourney(journey);
    expect(snapshot.active).toContain("Y");
    expect(snapshot.visited.has("X")).toBe(false);
    expect(snapshot.visited.has("U")).toBe(false);
    const next = walk([["Y", "Y-Z"]], journey);
    expect(replayJourney(next).active).toContain("Z");
  });

  it("com saque, SIOPI pronto sozinho não libera a reserva, nem o resgate sozinho", () => {
    const parallel = walk(TO_RESOLVED);
    expect(replayJourney(parallel).active.sort()).toEqual(["SI", "T"]);

    const onlySiopi = replayJourney(walk([["SI", "SI:paralelo"]], parallel));
    expect(onlySiopi.active).not.toContain("Y");
    expect(onlySiopi.waiting.find((join) => join.node === "Y")?.groups).toEqual([
      { label: "Resgate concluído ou dispensado", done: false },
      { label: "Proposta pronta", done: true }
    ]);

    const onlyFgts = replayJourney(walk([["T", "T-U"], ["U", "U-X"], ["X", "X-Y"]], parallel));
    expect(onlyFgts.active).not.toContain("Y");
    expect(onlyFgts.waiting.find((join) => join.node === "Y")?.groups[0].done).toBe(true);

    const both = replayJourney(walk([["T", "T-U"], ["U", "U-X"], ["X", "X-Y"], ["SI", "SI:paralelo"]], parallel));
    expect(both.active).toContain("Y");
    const bothReverse = replayJourney(walk([["SI", "SI:paralelo"], ["T", "T-U"], ["U", "U-X"], ["X", "X-Y"]], parallel));
    expect(bothReverse.active).toContain("Y");
  });

  it("problema técnico volta à vistoria pelo vendedor e pelo SIOPI", () => {
    const journey = walk([...TO_LAUDO, ["N", "N-V"], ["V", "V-W"], ["W", "W-M"]]);
    expect(replayJourney(journey).active).toEqual(["M"]);
  });

  it("defesa aceita e acordo seguem o curso normal; sem acordo encerra por distrato", () => {
    const defense: Array<[string, string]> = [...TO_LAUDO, ["N", "N-O"], ["O", "O-Q"]];
    expect(replayJourney(walk([...defense, ["Q", "Q-P"]])).active).toEqual(["P"]);
    expect(replayJourney(walk([...defense, ["Q", "Q-R"], ["R", "R-S"], ["S", "S-P"]])).active).toEqual(["P"]);
    const noDeal = replayJourney(walk([...defense, ["Q", "Q-R"], ["R", "R-S"], ["S", "S-DIS"]]));
    expect(noDeal.active).toEqual(["DIS"]);
    expect(noDeal.finished).toBe("distrato");
    expect(journeyActions(caixa, noDeal, "DIS", ALL_CHECKS)).toEqual([]);
    // Sem acordo não oferece retorno ao crédito.
    const atS = replayJourney(walk([...defense, ["Q", "Q-R"], ["R", "R-S"]]));
    expect(journeyActions(caixa, atS, "S", ALL_CHECKS).map((action) => action.targets[0]).sort()).toEqual(["DIS", "P"]);
  });

  it("reprovação sem reversão encerra; com reversão vai ao crédito e reanálise", () => {
    const rejected: Array<[string, string]> = [["A", "A-B"], ["B", "B-D"], ["D", "D-F"]];
    const closed = replayJourney(walk([...rejected, ["F", "F-DIS"]]));
    expect(closed.active).toEqual(["DIS"]);
    const reversal = replayJourney(walk([...rejected, ["F", "F-CR"]]));
    expect(reversal.active).toEqual(["CR"]);
    const resume = journeyActions(caixa, reversal, "CR", ALL_CHECKS).find((action) => action.targets[0] === "RET");
    expect(resume?.disabled).toBe(true);
    expect(replayJourney(walk([...rejected, ["F", "F-CR"], ["CR", "CR-B"]])).active).toEqual(["B"]);
  });

  it("retorno ao crédito guarda a origem e retoma o ponto correto", () => {
    const fromJ = walk([...TO_ENGINEERING, ["J", "J-IMP"], ["IMP", "IMP-CR"], ["CR", "CR-RET"]]);
    const atRet = replayJourney(fromJ);
    expect(atRet.creditOrigin).toBe("J");
    const [resume] = journeyActions(caixa, atRet, "RET", ALL_CHECKS);
    expect(resume.targets).toEqual(["J"]);
    expect(resume.edges).toEqual(["RET-J"]);
    expect(replayJourney(takeAction(fromJ, resume)).active).toEqual(["J"]);

    // Origem genérica: impedimento na vistoria volta à vistoria, não ao exemplo do mapa.
    const fromM = walk([...TO_LAUDO.slice(0, -1), ["M", "M:credito"], ["IMP", "IMP-CR"], ["CR", "CR-RET"]]);
    const [resumeM] = journeyActions(caixa, replayJourney(fromM), "RET", ALL_CHECKS);
    expect(resumeM.targets).toEqual(["M"]);
    expect(replayJourney(takeAction(fromM, resumeM)).active).toEqual(["M"]);
  });

  it("assinatura inválida, inconformidade e exigência cartorária seguem as correções aprovadas", () => {
    const toForms: Array<[string, string]> = [...TO_RESOLVED, ["T", "T-Y"], ["SI", "SI:paralelo"], ["Y", "Y-Z"], ["Z", "Z-AA"], ["AA", "AA-AB"]];
    expect(replayJourney(walk([...toForms, ["AB", "AB-AA"]])).active).toContain("AA");

    const toPending: Array<[string, string]> = [...toForms, ["AB", "AB-AC"], ["AC", "AC-AD"]];
    const waitingHub = replayJourney(walk(toPending));
    expect(waitingHub.active).not.toContain("AD");
    const atAD: Array<[string, string]> = [...toPending, ["HUB", "HUB-AD"]];
    expect(replayJourney(walk(atAD)).active).toEqual(["AD"]);

    const nonconforming = walk([...atAD, ["AD", "AD-AE"], ["AE", "AE-AF"], ["AF", "AF-COR"], ["COR", "COR-AD"]]);
    expect(replayJourney(nonconforming).active).toEqual(["AD"]);
    const resent = walk([["AD", "AD-AE"], ["AE", "AE-AF"], ["AF", "AF-AG"], ["AG", "AG-AH"], ["AH", "AH-AI"], ["AI", "AI-AJ"]], nonconforming);
    const requirement = walk([["AJ", "AJ-AK"], ["AK", "AK-AJ"]], resent);
    const snapshot = replayJourney(requirement);
    expect(snapshot.active).toEqual(["AJ"]);
    // Volta ao protocolo sem repetir o ITBI.
    expect(requirement.log.filter((entry) => entry.node === "AI")).toHaveLength(1);
    const done = replayJourney(walk([["AJ", "AJ-AL"], ["AL", "AL-AM"]], requirement));
    expect(done.finished).toBe("sucesso");
    expect(done.active).toEqual(["AM"]);
  });

  it("trocar uma resposta descarta só as decisões dependentes daquele ramo", () => {
    const withdrawal = walk([...TO_RESOLVED, ["SI", "SI:paralelo"], ["T", "T-U"], ["U", "U-X"]]);
    const before = replayJourney(withdrawal);
    expect(before.active.sort()).toEqual(["HUB", "X"]);
    const changed = changeAnswer(caixa, withdrawal, "T", "T-Y", ALL_CHECKS);
    const after = replayJourney(changed);
    expect(after.visited.has("U")).toBe(false);
    expect(after.active.sort()).toEqual(["HUB", "Y"]);
    // A frente do SIOPI permanece concluída.
    expect(changed.log.some((entry) => entry.node === "SI")).toBe(true);

    const undone = undoJourney(changed);
    expect(replayJourney(undone).active.sort()).toEqual(["HUB", "T"]);
  });

  it("reiniciar limpa percurso e marcações", () => {
    const state: FluxState = { ...INITIAL_STATE, journey: walk(TO_ENGINEERING), checks: ALL_CHECKS };
    const restarted = fluxReducer(state, { type: "restartJourney" });
    expect(restarted.journey.log).toEqual([]);
    expect(restarted.checks).toEqual({});
  });
});

describe("busca", () => {
  it("normaliza caixa, acentos, hífens e espaços", () => {
    expect(normalizeSearch("  Habite-se   CARTÓRIO ")).toBe("habite se cartorio");
  });

  it.each([
    ["cartorio", "AJ"],
    ["pro soluto", "R"],
    ["CENPROT", "A"],
    ["laudo prazo", "M"],
    ["habite se", "J"],
    ["empreendimento", "J"],
    ["registrato", "A"],
    ["siopi", "SI"],
    ["sictd", "AC"],
    ["iti", "AB"],
    ["vistoria", "M"]
  ])("“%s” encontra %s entre os primeiros resultados", (query, nodeId) => {
    // Atalhos de consulta têm teste próprio; a ordem aprovada vale para etapas e post-its.
    const results = searchFlow("caixa", query).filter((result) => result.type !== "link");
    expect(results.length).toBeGreaterThan(0);
    expect(results.slice(0, 4).map((result) => result.targetId)).toContain(nodeId);
  });

  it("prioriza títulos e siglas exatos", () => {
    expect(searchFlow("caixa", "ITBI")[0].targetId).toBe("AI");
    expect(searchFlow("caixa", "laudo prazo")[0].targetId).toBe("M");
    expect(searchFlow("caixa", "CCV")[0].targetId).toBe("G");
  });

  it("aceita termos parciais em qualquer ordem e encontra post-its", () => {
    const results = searchFlow("caixa", "prazo laud");
    expect(results[0].targetId).toBe("M");
    const note = searchFlow("caixa", "defesa aceita").find((result) => result.type === "nota");
    expect(note?.targetId).toBe("Q-P");
    expect(note?.snippet.marks.length).toBeGreaterThan(0);
  });

  it("termo inexistente retorna lista vazia", () => {
    expect(searchFlow("caixa", "xyzabc inexistente")).toEqual([]);
    expect(searchFlow("caixa", "   ")).toEqual([]);
  });

  it("destaca o trecho encontrado", () => {
    const [first] = searchFlow("caixa", "cartorio");
    const [start, end] = first.snippet.marks[0];
    expect(normalizeSearch(first.snippet.text.slice(start, end))).toBe("cartorio");
  });

  it("uma pesquisa não apaga o percurso, o perfil nem as marcações", () => {
    const state: FluxState = {
      ...INITIAL_STATE,
      guided: true,
      journey: walk(TO_ENGINEERING),
      checks: ALL_CHECKS,
      profile: { ...DEFAULT_PROFILE, imovel: "empreendimento" },
      selection: { kind: "node", id: "J" }
    };
    const searched = fluxReducer(state, { type: "searchSelect", kind: "node", id: "AJ", terms: ["cartorio"] });
    expect(searched.journey).toBe(state.journey);
    expect(searched.checks).toBe(state.checks);
    expect(searched.profile).toBe(state.profile);
    expect(searched.selection).toEqual({ kind: "node", id: "AJ" });
    const back = fluxReducer(searched, { type: "searchBack" });
    expect(back.selection).toEqual({ kind: "node", id: "J" });
    expect(back.journey).toBe(state.journey);
  });
});

describe("outros bancos", () => {
  const outros = resolveFlow("outros");
  const pattern = new RegExp(`\\b(${CAIXA_ONLY_TERMS.map((term) => term.replace(/ /g, "\\s")).join("|")})\\b`, "i");

  it("remove sistemas, prazos e procedimentos exclusivos da CAIXA", () => {
    const text = JSON.stringify({ nodes: outros.nodes, edges: outros.edges });
    expect(text).not.toMatch(pattern);
    expect(text).not.toMatch(/CAIXA/);
    expect(outros.nodeById.get("M")?.deadline).toBeUndefined();
    expect(outros.nodeById.get("AM")?.finalNote).toBeUndefined();
    expect(caixa.nodeById.get("AM")?.finalNote).toContain("cerca de 2 dias");
    // Mantém os objetivos comuns e a mesma estrutura.
    expect(outros.nodes).toHaveLength(47);
    expect(outros.edges).toHaveLength(64);
    expect(outros.nodeById.get("D")?.title).toBe("Analisar crédito");
  });

  it("também remove os termos da CAIXA dos resultados de busca", () => {
    for (const term of ["siopi", "ciweb", "sictd", "sicaq", "caixa aqui", "damp", "5 dias uteis"]) {
      expect(searchFlow("outros", term), term).toEqual([]);
      expect(searchFlow("caixa", term).length, term).toBeGreaterThan(0);
    }
    const results = searchFlow("outros", "proposta");
    expect(JSON.stringify(results)).not.toMatch(pattern);
  });
});

describe("integração com o Hub", () => {
  it("registra a rota /fluxograma junto à Esteira", () => {
    expect(HUB_VIEW_PATHS.fluxograma).toBe("/fluxograma");
    expect(resolveHubView("/fluxograma")).toBe("fluxograma");
    const index = SIDEBAR_MODULES.findIndex((module) => module.view === "fluxograma");
    expect(SIDEBAR_MODULES[index]).toMatchObject({ label: "Fluxograma", enabled: true });
    expect(SIDEBAR_MODULES[index - 1].view).toBe("esteira");
  });

  it("atalhos apontam para ferramentas existentes do Hub", () => {
    const views = new Set(Object.keys(HUB_VIEW_PATHS));
    for (const node of caixa.nodes) for (const view of node.shortcuts) expect(views.has(view), `${node.id} → ${view}`).toBe(true);
  });

  it("não incorpora arquivos de pesquisa nem referências visuais", () => {
    const sources = import.meta.glob("./*.{ts,tsx}", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
    expect(Object.keys(sources).length).toBeGreaterThan(5);
    for (const [file, source] of Object.entries(sources)) {
      if (file.endsWith(".test.ts")) continue;
      expect(source, file).not.toMatch(/\.(pdf|jpe?g|png)\b|fluxograma-referencias|docs\/|FLUXO DE CR/i);
      expect(source, file).not.toMatch(/from ["'](\.\.\/)+(fluxograma|docs|tmp)\//);
    }
    const publicFiles = Object.keys(import.meta.glob("/public/**/*"));
    expect(publicFiles.filter((file) => /fluxo|checklist|\.pdf$|\.jpe?g$/i.test(file))).toEqual([]);
  });
});
