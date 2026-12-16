import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import migrationSql from "../../../supabase/migrations/202612150001_create_fluxograma_notes.sql?raw";
import serviceSource from "../../services/fluxogramaNotesService.ts?raw";
import assistSource from "./FlowAssist.tsx?raw";
import notesUiSource from "./FlowNotes.tsx?raw";
import stateSource from "./fluxogramaState.ts?raw";
import { isMissingTable, mapNoteRow } from "../../services/fluxogramaNotesService";
import {
  AGENTS,
  AGENT_BADGES,
  AGENT_TASKS,
  CHATGPT_URL,
  FLOW_EDGES,
  agentTasksForEdge,
  agentTasksForNode
} from "./fluxogramaData";
import { resolveFlow } from "./fluxogramaFlow";
import { journeyActions, replayJourney, EMPTY_JOURNEY } from "./fluxogramaJourney";
import { CARD_H, findLayoutIssues, getFlowLayout } from "./fluxogramaLayout";
import { USEFUL_LINKS, cardLinksForNode, linksForBank, linksForNode } from "./fluxogramaLinks";
import {
  NoteAlreadyExistsError,
  NotesStore,
  NotesUnavailableError,
  DEFAULT_NOTE_STYLE,
  DEFAULT_TEXT_STYLE,
  NOTE_COLORS,
  clampCoord,
  movedBy,
  resizedBy,
  sanitizeDraft,
  noteWorldPosition,
  sanitizeNoteText,
  screenToWorld,
  searchNotes,
  type NoteDraft,
  type NoteRecord,
  type NotesBackend
} from "./fluxogramaNotes";
import { searchFlow } from "./fluxogramaSearch";
import { INITIAL_STATE, fluxReducer } from "./fluxogramaState";

const nodeTasks = (id: string) => agentTasksForNode(id).tasks.map((task) => `${task.agent}:${task.task}`);

describe("Goodinho e Bob nas etapas corretas", () => {
  it("orienta cada ponto da tabela aprovada", () => {
    expect(nodeTasks("A")).toEqual(["goodinho:Conferir cadastro", "goodinho:Consultar restrições"]);
    expect(nodeTasks("B")).toEqual(["goodinho:Conferir cadastro"]);
    expect(nodeTasks("C")).toEqual(["goodinho:Consultar restrições"]);
    expect(nodeTasks("J")).toEqual(["goodinho:Conferir cadastro e matrícula"]);
    expect(nodeTasks("JR")).toEqual(["goodinho:Consultar restrições"]);
    expect(nodeTasks("M")).toEqual(["goodinho:Resumir laudo"]);
    expect(nodeTasks("Q")).toEqual(["bob:Preparar defesa do laudo"]);
    expect(nodeTasks("AG")).toEqual(["goodinho:Preencher minuta", "goodinho:Preencher kit de assinatura"]);
    expect(agentTasksForNode("AH").reminders.map((task) => task.task)).toEqual(["Preencher kit de assinatura"]);
  });

  it("cada orientação diz qual agente usar e para quê", () => {
    for (const task of AGENT_TASKS) {
      expect(task.guidance).toContain(AGENTS[task.agent].name);
      expect(task.task.length).toBeGreaterThan(5);
    }
  });

  it("a defesa com Bob começa na saída de valor insuficiente e não entra na correção técnica", () => {
    expect(agentTasksForEdge("O-Q").map((task) => task.agent)).toEqual(["bob"]);
    const bob = AGENT_TASKS.filter((task) => task.agent === "bob");
    expect(bob.flatMap((task) => task.nodes ?? [])).toEqual(["Q"]);
    for (const id of ["N", "V", "W"]) expect(agentTasksForNode(id).tasks).toEqual([]);
    for (const id of ["N-V", "V-W", "W-M", "N-O"]) expect(agentTasksForEdge(id)).toEqual([]);
    // O → Q continua a mesma escolha.
    expect(FLOW_EDGES.find((edge) => edge.id === "O-Q")).toMatchObject({ from: "O", to: "Q", kind: "escolha" });
  });

  it("um selo por cartão, com A e AG agrupados", () => {
    expect(Object.keys(AGENT_BADGES).sort()).toEqual(["A", "AG", "B", "C", "J", "JR", "M", "Q"]);
    expect(AGENT_BADGES.A).toEqual({ agent: "goodinho", label: "Cadastro e restrições" });
    expect(AGENT_BADGES.AG.agent).toBe("goodinho");
    expect(AGENT_BADGES.AH).toBeUndefined();
    expect(AGENT_BADGES.Q.agent).toBe("bob");
  });

  it("textos exatos da dica e acesso geral ao ChatGPT, sem GPT inventado", () => {
    expect(AGENTS.goodinho.about).toBe("O Goodinho é um agente de IA disponível dentro do ChatGPT. Abra o ChatGPT e procure o Goodinho.");
    expect(AGENTS.bob.about).toBe("O Bob é um agente de IA disponível dentro do ChatGPT. Abra o ChatGPT e procure o Bob.");
    expect(CHATGPT_URL).toBe("https://chatgpt.com/");
    expect(assistSource).not.toMatch(/chatgpt\.com\/g\//);
    expect(assistSource).toContain("Sobre o ${info.name}");
  });

  it("não cria decisão obrigatória no percurso", () => {
    expect(FLOW_EDGES).toHaveLength(64);
    const flow = resolveFlow("caixa");
    const actions = journeyActions(flow, replayJourney(EMPTY_JOURNEY), "A", {});
    expect(actions.map((action) => action.targets)).toEqual([["B"]]);
  });

  it.each([
    ["Goodinho", "A"],
    ["minuta", "AG"],
    ["kit", "AG"],
    ["resumo do laudo", "M"],
    ["Bob", "Q"],
    ["defesa", "Q"]
  ])("a lupa encontra “%s” em %s", (query, nodeId) => {
    const results = searchFlow("caixa", query).slice(0, 3).map((result) => result.targetId);
    expect(results).toContain(nodeId);
  });

  it("o cartão comporta agente e atalhos sem sobreposição no mapa", () => {
    expect(CARD_H).toBeGreaterThanOrEqual(112);
    expect(findLayoutIssues(getFlowLayout())).toEqual([]);
  });
});

describe("links de consulta", () => {
  const allowedHosts = [
    "www.bcb.gov.br",
    "www.gov.br",
    "www.cenprotnacional.org.br",
    "www.caixa.gov.br",
    "validar.iti.gov.br",
    "chatgpt.com"
  ];

  it("usa só destinos públicos aprovados, em HTTPS e sem parâmetros", () => {
    for (const link of USEFUL_LINKS) {
      const url = new URL(link.url);
      expect(url.protocol).toBe("https:");
      expect(allowedHosts).toContain(url.host);
      expect(url.search).toBe("");
      expect(url.hash).toBe("");
      expect(link.keywords.length).toBeGreaterThan(0);
    }
  });

  it("liga cada atalho às etapas da tabela", () => {
    const nodes = Object.fromEntries(USEFUL_LINKS.map((link) => [link.id, link.nodes]));
    expect(nodes).toEqual({
      registrato: ["A", "B", "C", "JR"],
      scr: ["A", "B", "C", "D", "JR"],
      meubc: ["A", "C", "JR"],
      cpf: ["A", "B", "J"],
      cenprot: ["C", "J", "JR"],
      cadin: ["C", "JR"],
      fgts: ["B", "U"],
      "govbr-assinatura": ["H", "AA"],
      "iti-validar": ["AB"]
    });
  });

  it("prioriza Registrato e SCR no cartão de A, B, C e JR", () => {
    for (const id of ["A", "B", "C", "JR"]) {
      expect(cardLinksForNode(id, "caixa").map((link) => link.short)).toEqual(["Registrato", "SCR"]);
    }
  });

  it("traz a ressalva do SCR e não rotula o Registrato como lista de negativados", () => {
    const scr = USEFUL_LINKS.find((link) => link.id === "scr")!;
    expect(scr.note?.text).toBe("Um registro no SCR, por si só, não indica impedimento de crédito.");
    expect(scr.note?.sourceUrl).toBe("https://www.bcb.gov.br/estabilidadefinanceira/scr");
    expect(JSON.stringify(USEFUL_LINKS)).not.toMatch(/negativad/i);
    expect(USEFUL_LINKS.find((link) => link.id === "cadin")?.guide).toBe(true);
  });

  it("respeita o filtro de banco", () => {
    expect(linksForBank("outros").map((link) => link.id)).not.toContain("iti-validar");
    expect(linksForNode("AB", "outros")).toEqual([]);
    expect(cardLinksForNode("AB", "outros")).toEqual([]);
    expect(searchFlow("outros", "VALIDAR ITI").filter((result) => result.type === "link")).toEqual([]);
  });

  it("abre em nova aba com rel seguro e sem pedir senha", () => {
    const anchors = assistSource.match(/<a\b[\s\S]*?>/g) ?? [];
    expect(anchors.length).toBeGreaterThanOrEqual(4);
    for (const anchor of anchors) {
      expect(anchor).toContain('target="_blank"');
      expect(anchor).toContain('rel="noopener noreferrer"');
    }
    expect(assistSource).toContain("Nunca peça senha ou código de acesso");
    expect(assistSource).toContain("navigator.clipboard.writeText(link.url)");
  });

  it.each([
    ["BACEN", "Banco Central"],
    ["Banco Central", "Banco Central"],
    ["SCR", "Banco Central"],
    ["CENPROT", "CENPROT Nacional"],
    ["CPF", "Receita Federal"],
    ["CADIN", "PGFN"],
    ["ITI", "ITI"]
  ])("a lupa encontra “%s” e mostra a instituição", (query, institution) => {
    const link = searchFlow("caixa", query).find((result) => result.type === "link");
    expect(link).toBeDefined();
    expect(link!.context).toContain(institution);
    expect(searchFlow("caixa", query)[0].type).toBe("link");
  });
});

/* ---------- Minhas anotações ---------- */

class FakeBackend implements NotesBackend {
  rows = new Map<string, NoteRecord>();
  calls: string[] = [];
  /** Pausa a próxima chamada até `release`. */
  gate: Array<() => void> = [];
  hold = false;
  failNext: Error | null = null;
  missing = false;
  clock = 0;

  private async wait() {
    if (this.hold) await new Promise<void>((resolve) => this.gate.push(resolve));
    if (this.missing) throw new NotesUnavailableError();
    if (this.failNext) {
      const error = this.failNext;
      this.failNext = null;
      throw error;
    }
  }
  release() {
    this.gate.shift()?.();
  }
  private stamp() {
    this.clock += 1;
    return new Date(Date.UTC(2026, 11, 15, 12, 0, this.clock)).toISOString();
  }
  async list() {
    this.calls.push("list");
    await this.wait();
    return [...this.rows.values()];
  }
  async create(id: string, draft: NoteDraft) {
    this.calls.push(`create:${draft.text}`);
    await this.wait();
    if (this.rows.has(id)) throw new NoteAlreadyExistsError();
    const now = this.stamp();
    const row = { id, ...draft, version: 1, createdAt: now, updatedAt: now };
    this.rows.set(id, row);
    return row;
  }
  async update(id: string, expected: number, draft: NoteDraft) {
    this.calls.push(`update:${draft.text}@${expected}`);
    await this.wait();
    const row = this.rows.get(id);
    if (!row || row.version !== expected) return null;
    const next = { ...row, ...draft, version: row.version + 1, updatedAt: this.stamp() };
    this.rows.set(id, next);
    return next;
  }
  async get(id: string) {
    this.calls.push("get");
    return this.rows.get(id) ?? null;
  }
  async remove(id: string) {
    this.calls.push("remove");
    await this.wait();
    this.rows.delete(id);
  }
}

class MemoryStorage {
  data = new Map<string, string>();
  getItem(key: string) {
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.data.set(key, value);
  }
  removeItem(key: string) {
    this.data.delete(key);
  }
}

let ids = 0;
const newId = () => `00000000-0000-4000-8000-${String(++ids).padStart(12, "0")}`;
const flush = async () => {
  for (let index = 0; index < 8; index += 1) await Promise.resolve();
};

describe("anotações · armazenamento", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  async function ready(backend = new FakeBackend(), storage = new MemoryStorage()) {
    const store = new NotesStore(backend, { delay: 700, storage, storageKey: "drafts:u1", newId });
    await store.load();
    return { store, backend, storage };
  }

  it("cria na hora, grava texto após a pausa e só então mostra Salvo", async () => {
    const { store, backend } = await ready();
    const id = store.create({ nodeId: "B", x: 232, y: -10 })!;
    await flush();
    expect(backend.calls).toContain("create:");
    store.edit(id, { text: "Lem" });
    store.edit(id, { text: "Lembrar" });
    store.edit(id, { text: "Lembrar do extrato" });
    expect(store.getSnapshot().notes[0].status).toBe("pending");
    await vi.advanceTimersByTimeAsync(699);
    expect(backend.calls.filter((call) => call.startsWith("update"))).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(1);
    await flush();
    expect(backend.calls.filter((call) => call.startsWith("update"))).toEqual(["update:Lembrar do extrato@1"]);
    expect(store.getSnapshot().notes[0]).toMatchObject({ status: "saved", server: { version: 2, text: "Lembrar do extrato" } });
  });

  it("mantém uma gravação por vez: respostas não chegam fora de ordem", async () => {
    const { store, backend } = await ready();
    const id = store.create({ x: 0, y: 0 })!;
    await flush();
    backend.hold = true;
    store.edit(id, { text: "primeira" }, { immediate: true });
    await vi.advanceTimersByTimeAsync(0);
    store.edit(id, { text: "segunda" }, { immediate: true });
    await vi.advanceTimersByTimeAsync(0);
    expect(store.getSnapshot().notes[0].status).toBe("saving");
    backend.release();
    await flush();
    await vi.advanceTimersByTimeAsync(0);
    backend.release();
    await flush();
    expect(backend.calls.filter((call) => call.startsWith("update"))).toEqual(["update:primeira@1", "update:segunda@2"]);
    expect(backend.rows.get(id)?.text).toBe("segunda");
    expect(store.getSnapshot().notes[0].status).toBe("saved");
    vi.useRealTimers();
  });

  it("não sobrescreve em silêncio uma nota mudada em outra aba", async () => {
    const { store, backend } = await ready();
    const id = store.create({ x: 0, y: 0, text: "minha" })!;
    await flush();
    // Outra aba grava antes.
    await backend.update(id, 1, { text: "da outra aba", nodeId: null, x: 0, y: 0, collapsed: false, ...DEFAULT_NOTE_STYLE, style: DEFAULT_TEXT_STYLE });
    store.edit(id, { text: "minha editada" }, { immediate: true });
    await vi.advanceTimersByTimeAsync(0);
    await flush();
    const entry = store.getSnapshot().notes[0];
    expect(entry.status).toBe("conflict");
    expect(entry.conflict?.server?.text).toBe("da outra aba");
    expect(backend.rows.get(id)?.text).toBe("da outra aba");

    store.resolveConflict(id, "mine");
    await flush();
    expect(backend.rows.get(id)?.text).toBe("minha editada");
    expect(store.getSnapshot().notes[0].status).toBe("saved");
    vi.useRealTimers();
  });

  it("pode adotar a versão salva em vez da local", async () => {
    const { store, backend } = await ready();
    const id = store.create({ x: 0, y: 0, text: "a" })!;
    await flush();
    await backend.update(id, 1, { text: "b", nodeId: null, x: 0, y: 0, collapsed: false, ...DEFAULT_NOTE_STYLE, style: DEFAULT_TEXT_STYLE });
    store.edit(id, { text: "c" }, { immediate: true });
    await vi.advanceTimersByTimeAsync(0);
    await flush();
    store.resolveConflict(id, "theirs");
    expect(store.getSnapshot().notes[0]).toMatchObject({ status: "saved", draft: { text: "b" } });
  });

  it("exclui depois que a criação pendente termina", async () => {
    const { store, backend } = await ready();
    backend.hold = true;
    const id = store.create({ x: 0, y: 0 })!;
    await flush();
    store.remove(id);
    expect(store.getSnapshot().notes[0].status).toBe("deleting");
    backend.release();
    await flush();
    backend.release();
    await flush();
    expect(backend.calls).toEqual(["list", "create:", "remove"]);
    expect(backend.rows.size).toBe(0);
    expect(store.getSnapshot().notes).toEqual([]);
  });

  it("exclui com gravação agendada sem gravar o texto", async () => {
    const { store, backend } = await ready();
    const id = store.create({ x: 0, y: 0 })!;
    await flush();
    store.edit(id, { text: "rascunho" });
    store.remove(id);
    await vi.advanceTimersByTimeAsync(1000);
    await flush();
    expect(backend.calls.some((call) => call.startsWith("update"))).toBe(false);
    expect(backend.rows.size).toBe(0);
  });

  it("guarda o rascunho na sessão diante de falha e permite tentar de novo", async () => {
    const { store, backend, storage } = await ready();
    const id = store.create({ x: 0, y: 0 })!;
    await flush();
    backend.failNext = new Error("rede");
    store.edit(id, { text: "não perder" }, { immediate: true });
    await vi.advanceTimersByTimeAsync(0);
    await flush();
    expect(store.getSnapshot().notes[0]).toMatchObject({ status: "error", error: "Não foi possível salvar" });
    expect(storage.getItem("drafts:u1")).toContain("não perder");

    // Recarregar a tela recupera o rascunho.
    const reloaded = new NotesStore(backend, { storage, storageKey: "drafts:u1", newId });
    await reloaded.load();
    expect(reloaded.getSnapshot().notes[0]).toMatchObject({ status: "error", draft: { text: "não perder" } });
    reloaded.retry(id);
    await flush();
    expect(backend.rows.get(id)?.text).toBe("não perder");
    expect(storage.getItem("drafts:u1")).toBeNull();
  });

  it("recria com segurança quando a criação chegou ao servidor mas a resposta se perdeu", async () => {
    const { store, backend } = await ready();
    backend.failNext = new Error("rede");
    const id = store.create({ x: 0, y: 0, text: "x" })!;
    await flush();
    expect(store.getSnapshot().notes[0].status).toBe("error");
    // Simula a linha criada apesar da falha.
    backend.rows.set(id, { id, text: "x", nodeId: null, x: 0, y: 0, collapsed: false, ...DEFAULT_NOTE_STYLE, style: DEFAULT_TEXT_STYLE, version: 1, createdAt: "", updatedAt: "" });
    store.edit(id, { text: "x2" }, { immediate: true });
    await vi.advanceTimersByTimeAsync(0);
    await flush();
    expect(backend.rows.size).toBe(1);
    expect(backend.rows.get(id)?.text).toBe("x2");
  });

  it("logout descarta respostas antigas e apaga rascunhos da conta", async () => {
    const { store, backend, storage } = await ready();
    const id = store.create({ x: 0, y: 0 })!;
    await flush();
    backend.failNext = new Error("rede");
    store.edit(id, { text: "segredo" }, { immediate: true });
    await vi.advanceTimersByTimeAsync(0);
    await flush();
    backend.hold = true;
    store.edit(id, { text: "segredo 2" }, { immediate: true });
    await vi.advanceTimersByTimeAsync(0);
    const listener = vi.fn();
    store.subscribe(listener);
    store.dispose({ clearDrafts: true });
    backend.release();
    await flush();
    expect(listener).not.toHaveBeenCalled();
    expect(store.getSnapshot().notes.length).toBeGreaterThanOrEqual(0);
    expect(storage.getItem("drafts:u1")).toBeNull();
    expect(store.canWrite).toBe(false);
  });

  it("migração pendente: explica a indisponibilidade e não cria notas", async () => {
    const backend = new FakeBackend();
    backend.missing = true;
    const store = new NotesStore(backend, { newId });
    await store.load();
    expect(store.getSnapshot().availability).toBe("unavailable");
    expect(store.create({ x: 0, y: 0 })).toBeNull();
  });

  it("sem conta: não há armazenamento", () => {
    const store = new NotesStore(null);
    expect(store.getSnapshot().availability).toBe("signed-out");
    expect(store.create({ x: 0, y: 0 })).toBeNull();
  });

  it("traz notas de outra aba ao voltar, sem tocar em edição pendente", async () => {
    const { store, backend } = await ready();
    const id = store.create({ x: 0, y: 0, text: "um" })!;
    await flush();
    await backend.create("outra", { text: "de outro dispositivo", nodeId: "AG", x: 10, y: 10, collapsed: false, ...DEFAULT_NOTE_STYLE, style: DEFAULT_TEXT_STYLE });
    await backend.update(id, 1, { text: "um, revisto", nodeId: null, x: 0, y: 0, collapsed: false, ...DEFAULT_NOTE_STYLE, style: DEFAULT_TEXT_STYLE });
    await store.refresh();
    const texts = store.getSnapshot().notes.map((entry) => entry.draft.text).sort();
    expect(texts).toEqual(["de outro dispositivo", "um, revisto"]);
  });
});

describe("anotações · posição, texto e privacidade", () => {
  it("texto simples, sem caracteres de controle e com limite", () => {
    expect(sanitizeNoteText("a\r\nb\u0000c\u0007")).toBe("a\nbc");
    expect(sanitizeNoteText("x".repeat(3000))).toHaveLength(2000);
    expect(sanitizeNoteText("<b>texto</b>")).toBe("<b>texto</b>");
    expect(notesUiSource).not.toMatch(/dangerouslySetInnerHTML/);
    // Pedido do usuário: sem os avisos "Só você vê" e "Evite registrar" nas notas.
    expect(notesUiSource).not.toMatch(/Só você vê|Evite registrar/);
  });

  it("valida coordenadas", () => {
    expect(clampCoord(Number.NaN)).toBe(0);
    expect(clampCoord(99999)).toBe(20000);
    expect(clampCoord(-12.6)).toBe(-13);
  });

  it("tamanho, cor e fundo transparente: limites e padrão para notas antigas", () => {
    const old = sanitizeDraft({ text: "antiga", x: 0, y: 0 });
    expect(old).toMatchObject({ width: 208, height: null, color: "verde", transparent: false });
    expect(sanitizeDraft({ text: "", x: 0, y: 0, width: 20, height: 5000, color: "roxo" as never })).toMatchObject({
      width: 160,
      height: 640,
      color: "verde"
    });
    expect(NOTE_COLORS).toEqual(["verde", "amarelo", "azul", "rosa", "lilas", "cinza"]);
    expect(resizedBy({ width: 208, height: 120 }, 40, 20, 0.5)).toEqual({ width: 288, height: 160 });
    expect(resizedBy({ width: 208, height: 120 }, -400, -400, 1)).toEqual({ width: 160, height: 96 });
  });

  it("aparência grava na hora e entra no controle de versão", async () => {
    vi.useFakeTimers();
    const backend = new FakeBackend();
    const store = new NotesStore(backend, { delay: 700 });
    await store.load();
    const id = store.create({ x: 0, y: 0 })!;
    await vi.runAllTimersAsync();
    store.edit(id, { color: "amarelo", transparent: true }, { immediate: true });
    await vi.runAllTimersAsync();
    store.edit(id, { width: 300, height: 180 }, { immediate: true });
    await vi.runAllTimersAsync();
    const saved = backend.rows.get(id)!;
    expect(saved).toMatchObject({ color: "amarelo", transparent: true, width: 300, height: 180, version: 3 });
    expect(store.getSnapshot().notes[0].status).toBe("saved");
    vi.useRealTimers();
  });

  it("converte arraste e tela pela escala do mapa", () => {
    expect(movedBy({ x: 100, y: 50 }, 40, -20, 0.5)).toEqual({ x: 180, y: 10 });
    expect(screenToWorld({ x: 300, y: 200 }, { x: 100, y: 50, s: 0.5 })).toEqual({ x: 400, y: 300 });
  });

  it("nota de etapa acompanha o cartão; etapa fora do mapa fica só na lista", () => {
    const layout = getFlowLayout();
    const rect = (id: string) => layout.nodes.get(id)?.rect;
    const card = rect("AG")!;
    expect(noteWorldPosition({ nodeId: "AG", x: 232, y: -10 }, rect)).toEqual({ x: card.x + 232, y: card.y - 10 });
    expect(noteWorldPosition({ nodeId: null, x: 5, y: 6 }, rect)).toEqual({ x: 5, y: 6 });
    expect(noteWorldPosition({ nodeId: "ZZ", x: 0, y: 0 }, rect)).toBeNull();
  });

  it("busca privada só nas notas, fora do índice geral", () => {
    const notes = [
      { id: "1", draft: { text: "Ligar para a imobiliária", nodeId: "Q", x: 0, y: 0, collapsed: false, ...DEFAULT_NOTE_STYLE, style: DEFAULT_TEXT_STYLE } },
      { id: "2", draft: { text: "Conferir boleto", nodeId: null, x: 0, y: 0, collapsed: false, ...DEFAULT_NOTE_STYLE, style: DEFAULT_TEXT_STYLE } }
    ];
    const hits = searchNotes(notes, "imobiliaria", (id) => (id === "Q" ? "Defesa aceita?" : undefined));
    expect(hits.map((hit) => hit.id)).toEqual(["1"]);
    expect(hits[0].marks.length).toBeGreaterThan(0);
    expect(searchNotes(notes, "defesa", () => "Defesa aceita?").map((hit) => hit.id)).toEqual(["1"]);
    expect(searchFlow("caixa", "Ligar para a imobiliária")).toEqual([]);
  });

  it("notas ficam fora do estado do percurso", () => {
    expect(Object.keys(INITIAL_STATE)).not.toContain("notes");
    expect(stateSource).not.toMatch(/fluxogramaNotes|NotesStore/);
    const restarted = fluxReducer({ ...INITIAL_STATE, guided: true }, { type: "restartJourney" });
    expect(Object.keys(restarted)).toEqual(Object.keys(INITIAL_STATE));
  });
});

describe("anotações · migração e acesso", () => {
  const sql = migrationSql.replace(/\s+/g, " ").toLowerCase();

  it("cria só a tabela própria, com RLS e sem acesso anônimo", () => {
    expect(sql).toContain("create table if not exists public.fluxograma_notes");
    expect(sql.match(/create table/g)).toHaveLength(1);
    expect(sql.match(/alter table ([a-z_.]+)/g)).toEqual(["alter table public.fluxograma_notes"]);
    expect(sql).toContain("alter table public.fluxograma_notes enable row level security");
    expect(sql).toContain("revoke all on table public.fluxograma_notes from anon");
    expect(sql).toContain("grant select, insert, update, delete on table public.fluxograma_notes to authenticated");
    expect(sql).not.toMatch(/to anon|to public|service_role/);
  });

  it("SELECT, UPDATE e DELETE exigem o dono; INSERT e UPDATE validam com WITH CHECK", () => {
    expect(sql).toMatch(/for select to authenticated using \(user_id = auth\.uid\(\)\)/);
    expect(sql).toMatch(/for insert to authenticated with check \(user_id = auth\.uid\(\)\)/);
    expect(sql).toMatch(/for update to authenticated using \(user_id = auth\.uid\(\)\) with check \(user_id = auth\.uid\(\)\)/);
    expect(sql).toMatch(/for delete to authenticated using \(user_id = auth\.uid\(\)\)/);
  });

  it("impede troca de dono, controla versão e valida conteúdo e coordenadas", () => {
    expect(sql).toContain("if new.user_id is distinct from old.user_id then");
    expect(sql).toContain("new.version = old.version + 1");
    expect(sql).toContain("check (char_length(body) <= 2000)");
    expect(sql).toContain("check (pos_x between -20000 and 20000)");
    expect(sql).toContain("check (node_id is null or node_id ~ '^[a-z]{1,4}$')");
    expect(sql).toContain("on public.fluxograma_notes (user_id, updated_at desc)");
    expect(sql).toContain("check (width between 160 and 480)");
    expect(sql).toContain("check (height is null or height between 96 and 640)");
    expect(sql).toContain("check (color in ('verde', 'amarelo', 'azul', 'rosa', 'lilas', 'cinza'))");
    expect(sql).toContain("transparent boolean not null default false");
  });

  it("o cliente usa a sessão do Hub, filtra pelo dono e controla a versão", () => {
    expect(serviceSource).not.toMatch(/service_role|SERVICE_ROLE/i);
    expect(serviceSource.match(/\.eq\("user_id", userId\)/g)?.length).toBeGreaterThanOrEqual(4);
    expect(serviceSource).toContain('.eq("version", expectedVersion)');
    expect(serviceSource).not.toMatch(/console\./);
  });

  it("reconhece a migração pendente sem expor a mensagem do banco", () => {
    expect(isMissingTable({ code: "42P01", message: "" })).toBe(true);
    expect(isMissingTable({ code: "PGRST205", message: "Could not find the table 'public.fluxograma_notes'" })).toBe(true);
    expect(isMissingTable({ code: "23505", message: "duplicate" })).toBe(false);
    expect(
      mapNoteRow({
        id: "1",
        body: "a",
        node_id: null,
        pos_x: 1.5,
        pos_y: 2,
        collapsed: false,
        width: 9999,
        height: null,
        color: "laranja",
        transparent: true,
        version: 3,
        created_at: "c",
        updated_at: "u"
      })
    ).toEqual({
      id: "1",
      text: "a",
      nodeId: null,
      x: 1.5,
      y: 2,
      collapsed: false,
      width: 480,
      height: null,
      color: "verde",
      transparent: true,
      style: DEFAULT_TEXT_STYLE,
      version: 3,
      createdAt: "c",
      updatedAt: "u"
    });
  });
});
