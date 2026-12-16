/**
 * Redesign das anotações pessoais: aparência por nota (campo `style`), compatibilidade com banco
 * sem a coluna nova, regras de posicionamento das ferramentas flutuantes e salvaguardas da interface.
 * Tudo simulado: não toca Supabase real.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import styleMigrationSql from "../../../supabase/migrations/202612160002_add_fluxograma_note_style.sql?raw";
import notesUiSource from "./FlowNotes.tsx?raw";
import pageSource from "./FluxogramaPage.tsx?raw";
import { createSupabaseNotesBackend, isMissingStyleColumn, mapNoteRow } from "../../services/fluxogramaNotesService";
import { placeFloating, resolveLook } from "./FlowNotes";
import {
  DEFAULT_TEXT_STYLE,
  NEW_NOTE_DEFAULTS,
  NotesStore,
  compactTextStyle,
  contrastRatio,
  sanitizeDraft,
  sanitizeTextStyle,
  type NoteDraft,
  type NoteRecord,
  type NotesBackend
} from "./fluxogramaNotes";

describe("anotações · estilo da escrita", () => {
  it("aceita só chaves e valores conhecidos, com padrão para o resto", () => {
    expect(sanitizeTextStyle(null)).toEqual(DEFAULT_TEXT_STYLE);
    expect(sanitizeTextStyle("bold")).toEqual(DEFAULT_TEXT_STYLE);
    const dirty = sanitizeTextStyle({
      paper: "#FFAA00",
      ink: "url(javascript:alert(1))",
      font: "Comic Sans",
      size: 99,
      bold: "true",
      italic: true,
      align: "justify",
      css: "position:fixed"
    });
    expect(dirty).toEqual({ ...DEFAULT_TEXT_STYLE, paper: "#ffaa00", size: 40, italic: true });
    expect(Object.keys(dirty).sort()).toEqual(["align", "bold", "font", "ink", "italic", "paper", "size"]);
    expect(sanitizeTextStyle({ size: 3 }).size).toBe(14);
    expect(sanitizeTextStyle({ paper: "#fff" }).paper).toBeNull();
  });

  it("grava só o que difere do padrão (objeto vazio = aparência padrão)", () => {
    expect(compactTextStyle(DEFAULT_TEXT_STYLE)).toEqual({});
    expect(compactTextStyle({ ...DEFAULT_TEXT_STYLE, font: "inter", bold: true })).toEqual({ font: "inter", bold: true });
  });

  it("nota nova: papel amarelo, 220 de largura, letra 23 centralizada", () => {
    expect(NEW_NOTE_DEFAULTS).toMatchObject({ width: 220, height: null, color: "amarelo", transparent: false });
    expect(NEW_NOTE_DEFAULTS.style).toMatchObject({ font: "manuscrita", size: 23, align: "center" });
  });

  it("rascunho antigo sem estilo vira estilo padrão", () => {
    const legacy = { text: "a", nodeId: null, x: 0, y: 0, collapsed: false, width: 208, height: null, color: "verde", transparent: true };
    expect(sanitizeDraft(legacy as Parameters<typeof sanitizeDraft>[0]).style).toEqual(DEFAULT_TEXT_STYLE);
  });

  it("calcula contraste WCAG e avisa combinações difíceis", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 0);
    expect(contrastRatio("#777777", "#777777")).toBe(1);
    const base = { color: "amarelo" as const, transparent: false, style: DEFAULT_TEXT_STYLE };
    expect(resolveLook(base).contrast).toBeGreaterThan(7);
    expect(resolveLook({ ...base, style: { ...DEFAULT_TEXT_STYLE, ink: "#fff1a8" } }).contrast).toBeLessThan(3);
    // Papel personalizado escuro: escrita automática clara.
    expect(resolveLook({ ...base, style: { ...DEFAULT_TEXT_STYLE, paper: "#1f2a44" } }).ink).toBe("#fbfaf6");
    // Transparente: contraste medido contra o fundo do mapa.
    expect(resolveLook({ ...base, transparent: true }).contrast).toBeGreaterThan(7);
  });
});

/* ---------- Banco sem a coluna nova ---------- */

class MemoryBackend implements NotesBackend {
  rows = new Map<string, NoteRecord>();
  saved: NoteDraft[] = [];
  constructor(private style = true) {}
  supportsStyle = () => this.style;
  async list() {
    return [...this.rows.values()];
  }
  async create(id: string, draft: NoteDraft) {
    const row = { id, ...draft, version: 1, createdAt: "t", updatedAt: "t" };
    this.rows.set(id, row);
    return row;
  }
  async update(id: string, expected: number, draft: NoteDraft) {
    this.saved.push(draft);
    const row = this.rows.get(id)!;
    const next = { ...row, ...draft, version: expected + 1 };
    this.rows.set(id, next);
    return next;
  }
  async get(id: string) {
    return this.rows.get(id) ?? null;
  }
  async remove(id: string) {
    this.rows.delete(id);
  }
}

describe("anotações · disponibilidade do estilo", () => {
  it("com a coluna: grava fonte, tamanho e alinhamento", async () => {
    const backend = new MemoryBackend(true);
    const store = new NotesStore(backend, { delay: 0, newId: () => "11111111-1111-4111-8111-111111111111" });
    await store.load();
    const id = store.create({ x: 0, y: 0 })!;
    store.edit(id, { style: { ...DEFAULT_TEXT_STYLE, font: "inter", align: "left" } }, { immediate: true });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(store.getSnapshot().styleAvailable).toBe(true);
    expect(store.getSnapshot().notes[0].draft.style).toMatchObject({ font: "inter", align: "left" });
  });

  it("sem a coluna: não finge salvar estilo, mas papel e tamanho continuam", async () => {
    const backend = new MemoryBackend(false);
    const store = new NotesStore(backend, { delay: 0, newId: () => "22222222-2222-4222-8222-222222222222" });
    await store.load();
    const id = store.create({ x: 0, y: 0 })!;
    store.edit(id, { color: "rosa", width: 300, style: { ...DEFAULT_TEXT_STYLE, bold: true } }, { immediate: true });
    const draft = store.getSnapshot().notes[0].draft;
    expect(store.getSnapshot().styleAvailable).toBe(false);
    expect(draft).toMatchObject({ color: "rosa", width: 300 });
    expect(draft.style.bold).toBe(false);
  });

  it("reconhece o erro de coluna ausente só quando é a coluna style", () => {
    expect(isMissingStyleColumn({ code: "42703", message: 'column fluxograma_notes.style does not exist' })).toBe(true);
    expect(isMissingStyleColumn({ code: "PGRST204", message: "Could not find the 'style' column of 'fluxograma_notes'" })).toBe(true);
    expect(isMissingStyleColumn({ code: "42703", message: "column fluxograma_notes.width does not exist" })).toBe(false);
    expect(isMissingStyleColumn({ code: "42501", message: "permission denied: style" })).toBe(false);
  });

  it("serviço: repete a leitura sem a coluna e passa a gravar só as colunas antigas", async () => {
    const selects: string[] = [];
    const updates: Array<Record<string, unknown>> = [];
    const row = {
      id: "a",
      body: "Oi",
      node_id: null,
      pos_x: 1,
      pos_y: 2,
      collapsed: false,
      width: 220,
      height: null,
      color: "amarelo",
      transparent: false,
      version: 1,
      created_at: "t",
      updated_at: "t"
    };
    const missing = { code: "42703", message: "column fluxograma_notes.style does not exist", details: "", hint: "" };
    // Construtor encadeável mínimo: responde como o PostgREST, sem rede.
    const client = {
      from() {
        let columns = "";
        const result = () =>
          Promise.resolve(columns.includes("style") ? { data: null, error: missing } : { data: [row], error: null });
        const builder: Record<string, unknown> = {
          select(value: string) {
            columns = value;
            selects.push(value);
            return builder;
          },
          update(values: Record<string, unknown>) {
            updates.push(values);
            return builder;
          },
          eq: () => builder,
          order: () => builder,
          limit: () => result(),
          maybeSingle: () => result().then((r) => ({ ...r, data: r.data ? r.data[0] : null }))
        };
        return builder;
      }
    } as unknown as SupabaseClient;
    const backend = createSupabaseNotesBackend(client, "u1");
    const list = await backend.list();
    expect(list[0].style).toEqual(DEFAULT_TEXT_STYLE);
    expect(selects).toHaveLength(2);
    expect(selects[1]).not.toContain("style");
    expect(backend.supportsStyle?.()).toBe(false);
    await backend.update("a", 1, { ...list[0] });
    expect(updates[0]).not.toHaveProperty("style");
  });

  it("linha com estilo inválido no banco é saneada na leitura", () => {
    const record = mapNoteRow({
      id: "a",
      body: "x",
      node_id: null,
      pos_x: 0,
      pos_y: 0,
      collapsed: false,
      width: 220,
      height: null,
      color: "amarelo",
      transparent: false,
      style: { font: "<script>", size: "40", paper: "#ABCDEF" },
      version: 1,
      created_at: "t",
      updated_at: "t"
    });
    expect(record.style).toEqual({ ...DEFAULT_TEXT_STYLE, paper: "#abcdef" });
  });
});

/* ---------- Migração ---------- */

describe("anotações · migração do estilo", () => {
  const sql = styleMigrationSql.toLowerCase();
  it("é aditiva, idempotente e validada no banco", () => {
    expect(sql).toContain("add column if not exists style jsonb not null default '{}'::jsonb");
    expect(sql).toContain("check (public.fluxograma_note_style_is_valid(style))");
    expect(sql).toContain("drop constraint if exists fluxograma_notes_style_valid");
    expect(sql).toContain("notify pgrst, 'reload schema'");
    expect(sql).not.toMatch(/drop\s+table|drop\s+column|truncate|delete\s+from|disable\s+row\s+level/);
  });
  it("limita chaves, cores, fontes, tamanho e alinhamento", () => {
    for (const fragment of ["paper", "ink", "font", "size", "bold", "italic", "align", "manuscrita", "inter", "^#[0-9a-f]{6}$", "left", "center", "right"]) {
      expect(sql).toContain(fragment);
    }
    expect(sql).toMatch(/between 14 and 40/);
    expect(sql).toContain("set search_path = public");
  });
});

/* ---------- Ferramentas flutuantes ---------- */

describe("anotações · posição da barra e da aparência", () => {
  const bounds = { left: 0, top: 0, right: 1000, bottom: 700 };
  const note = { left: 400, top: 300, right: 600, bottom: 500 };
  it("prefere acima, depois abaixo, depois ao lado, sem sair da área", () => {
    expect(placeFloating(note, { w: 200, h: 100 }, bounds)).toEqual({ left: 400, top: 190 });
    const nearTop = { ...note, top: 40, bottom: 240 };
    expect(placeFloating(nearTop, { w: 200, h: 100 }, bounds)).toEqual({ left: 400, top: 250 });
    const tall = { w: 320, h: 600 };
    expect(placeFloating({ left: 40, top: 50, right: 240, bottom: 250 }, tall, bounds)).toEqual({ left: 250, top: 50 });
  });
  it("sem espaço em volta devolve null (painel encaixado ou folha)", () => {
    expect(placeFloating({ left: 100, top: 100, right: 900, bottom: 600 }, { w: 320, h: 600 }, bounds)).toBeNull();
  });
});

/* ---------- Salvaguardas da interface ---------- */

describe("anotações · interface", () => {
  it("ferramentas em portal fixo, fora da camada com zoom", () => {
    expect(notesUiSource).toContain("createPortal(");
    expect(notesUiSource).toMatch(/className="fixed z-\[80\]/);
  });
  it("aparência fecha por X, Concluído, paleta, clique fora e Esc", () => {
    expect(notesUiSource).toContain('aria-label="Fechar aparência"');
    expect(notesUiSource).toContain("Concluído");
    expect(notesUiSource).toContain('document.addEventListener("pointerdown", onPointer, true)');
    expect(notesUiSource).toContain('event.key !== "Escape"');
    expect(notesUiSource).toContain("Restaurar aparência");
  });
  it("arraste cancela sem gravar e grava uma vez ao soltar", () => {
    expect(notesUiSource).toContain("onPointerCancel={cancelGesture}");
    expect(notesUiSource).toContain("onLostPointerCapture={cancelGesture}");
    expect(notesUiSource).toContain('window.addEventListener("blur", cancelGesture)');
    expect(notesUiSource).toMatch(/movedBy\(origin, dx, dy, scale\)/);
    expect(notesUiSource).toContain("{ immediate: true }");
  });
  it("escrita manuscrita só no conteúdo, com fonte local", () => {
    expect(notesUiSource).toContain('import "@fontsource/caveat/latin-500.css"');
    expect(notesUiSource).not.toMatch(/fonts\.googleapis|fonts\.gstatic/);
  });
  it("sem HTML do usuário e sem os avisos removidos", () => {
    expect(notesUiSource).not.toContain("dangerouslySetInnerHTML");
    expect(notesUiSource).not.toMatch(/Só você vê|Evite registrar/);
  });
  it("página usa uma única interação compartilhada e cria notas no tamanho novo", () => {
    expect(pageSource).toContain("useNoteInteraction()");
    expect(pageSource).toContain("NEW_NOTE_DEFAULTS.width");
    expect(pageSource).toContain("edit: true");
  });
});
