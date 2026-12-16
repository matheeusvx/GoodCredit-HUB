/**
 * Minhas anotações: lembretes pessoais no mapa, gravados por conta. Ficam isolados do estado do
 * percurso (fluxogramaState.ts): reiniciar, trocar perfil ou banco não toca nas notas.
 *
 * O armazenamento grava após uma pausa na digitação, mantém uma gravação por nota de cada vez (as
 * respostas não chegam fora de ordem), controla concorrência pela versão do registro e nunca
 * sobrescreve em silêncio uma nota alterada em outra aba ou dispositivo.
 */
import { highlightRanges, normalizeSearch } from "./fluxogramaSearch";

export const NOTE_MAX_LENGTH = 2000;
export const NOTE_WIDTH = 208;
export const NOTE_COORD_LIMIT = 20000;
export const NOTE_SAVE_DELAY = 700;
export const NOTE_MIN_WIDTH = 160;
export const NOTE_MAX_WIDTH = 480;
export const NOTE_MIN_HEIGHT = 96;
export const NOTE_MAX_HEIGHT = 640;

/** Cores da nota. Só identificadores: as cores reais ficam na interface. */
export const NOTE_COLORS = ["verde", "amarelo", "azul", "rosa", "lilas", "cinza"] as const;
export type NoteColor = (typeof NOTE_COLORS)[number];

export interface NoteStyle {
  width: number;
  /** Nulo: a nota cresce com o texto. */
  height: number | null;
  color: NoteColor;
  /** Fundo transparente: só borda e texto sobre o mapa. */
  transparent: boolean;
}

export const DEFAULT_NOTE_STYLE: NoteStyle = { width: NOTE_WIDTH, height: null, color: "verde", transparent: false };

/* ---------- Escrita ---------- */

export const NOTE_FONTS = ["manuscrita", "inter"] as const;
export type NoteFont = (typeof NOTE_FONTS)[number];
export const NOTE_ALIGNS = ["left", "center", "right"] as const;
export type NoteAlign = (typeof NOTE_ALIGNS)[number];
export const NOTE_MIN_FONT_SIZE = 14;
export const NOTE_MAX_FONT_SIZE = 40;

/**
 * Estilo da nota inteira, gravado em `style` (jsonb) com chaves fixas. Cores só em "#rrggbb".
 * Nunca CSS, URL ou HTML: a interface monta o estilo a partir destes valores.
 */
export interface NoteTextStyle {
  /** Cor livre do papel. Nula: usa a cor da paleta (`color`). */
  paper: string | null;
  /** Cor da escrita. Nula: tom escuro padrão do papel. */
  ink: string | null;
  font: NoteFont;
  size: number;
  bold: boolean;
  italic: boolean;
  align: NoteAlign;
}

export const DEFAULT_TEXT_STYLE: NoteTextStyle = {
  paper: null,
  ink: null,
  font: "manuscrita",
  size: 23,
  bold: false,
  italic: false,
  align: "center"
};

/** Nota nova: papel amarelo suave, quase quadrado. Notas antigas mantêm cor, tamanho e transparência. */
export const NEW_NOTE_DEFAULTS: NoteStyle & { style: NoteTextStyle } = {
  width: 220,
  height: null,
  color: "amarelo",
  transparent: false,
  style: DEFAULT_TEXT_STYLE
};

const HEX = /^#[0-9a-f]{6}$/;

export function sanitizeHex(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const lower = value.trim().toLowerCase();
  return HEX.test(lower) ? lower : null;
}

export function sanitizeTextStyle(value: unknown): NoteTextStyle {
  const raw = value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
  const size = typeof raw.size === "number" && Number.isFinite(raw.size) ? Math.round(raw.size) : DEFAULT_TEXT_STYLE.size;
  return {
    paper: sanitizeHex(raw.paper),
    ink: sanitizeHex(raw.ink),
    font: (NOTE_FONTS as readonly unknown[]).includes(raw.font) ? (raw.font as NoteFont) : DEFAULT_TEXT_STYLE.font,
    size: Math.min(NOTE_MAX_FONT_SIZE, Math.max(NOTE_MIN_FONT_SIZE, size)),
    bold: raw.bold === true,
    italic: raw.italic === true,
    align: (NOTE_ALIGNS as readonly unknown[]).includes(raw.align) ? (raw.align as NoteAlign) : DEFAULT_TEXT_STYLE.align
  };
}

/** Só as chaves diferentes do padrão, para o campo jsonb. Objeto vazio = aparência padrão. */
export function compactTextStyle(style: NoteTextStyle): Partial<NoteTextStyle> {
  const clean = sanitizeTextStyle(style);
  const out: Partial<NoteTextStyle> = {};
  (Object.keys(DEFAULT_TEXT_STYLE) as Array<keyof NoteTextStyle>).forEach((key) => {
    if (clean[key] !== DEFAULT_TEXT_STYLE[key]) (out as Record<string, unknown>)[key] = clean[key];
  });
  return out;
}

export const textStylesEqual = (a: NoteTextStyle, b: NoteTextStyle) =>
  (Object.keys(DEFAULT_TEXT_STYLE) as Array<keyof NoteTextStyle>).every((key) => a[key] === b[key]);

/* ---------- Contraste ---------- */

function luminance(hex: string): number {
  const channel = (index: number) => {
    const value = parseInt(hex.slice(index, index + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

/** Razão de contraste WCAG entre duas cores "#rrggbb". */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

export interface NoteRecord {
  id: string;
  text: string;
  /** Etapa vinculada. Nulo para nota livre. */
  nodeId: string | null;
  /** Nota livre: coordenadas do mapa. Nota de etapa: deslocamento relativo ao cartão. */
  x: number;
  y: number;
  collapsed: boolean;
  width: number;
  height: number | null;
  color: NoteColor;
  transparent: boolean;
  style: NoteTextStyle;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export type NoteDraft = Pick<NoteRecord, "text" | "nodeId" | "x" | "y" | "collapsed" | "style"> & NoteStyle;

export interface NotesBackend {
  list(): Promise<NoteRecord[]>;
  create(id: string, draft: NoteDraft): Promise<NoteRecord>;
  /** Grava só se a versão ainda for a esperada. `null`: alterada ou excluída em outro lugar. */
  update(id: string, expectedVersion: number, draft: NoteDraft): Promise<NoteRecord | null>;
  get(id: string): Promise<NoteRecord | null>;
  remove(id: string): Promise<void>;
  /**
   * Falso quando o banco ainda não tem a coluna `style` (migração pendente). A escrita e a cor
   * livre ficam indisponíveis; o resto das notas segue funcionando.
   */
  supportsStyle?(): boolean;
}

/** A tabela ainda não existe no ambiente (migração pendente). */
export class NotesUnavailableError extends Error {
  constructor() {
    super("As anotações ainda não estão disponíveis neste ambiente.");
    this.name = "NotesUnavailableError";
  }
}

/** A nota já existe no servidor (nova tentativa de criação após falha de rede). */
export class NoteAlreadyExistsError extends Error {
  constructor() {
    super("A nota já foi criada.");
    this.name = "NoteAlreadyExistsError";
  }
}

/** Texto simples: sem caracteres de controle, quebras normalizadas e limite de tamanho. */
export function sanitizeNoteText(text: string): string {
  return text
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .slice(0, NOTE_MAX_LENGTH);
}

export function clampCoord(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(Math.min(NOTE_COORD_LIMIT, Math.max(-NOTE_COORD_LIMIT, value)));
}

const clampSize = (value: number, min: number, max: number) => Math.round(Math.min(max, Math.max(min, value)));

export function clampNoteWidth(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? clampSize(value, NOTE_MIN_WIDTH, NOTE_MAX_WIDTH) : NOTE_WIDTH;
}

export function clampNoteHeight(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? clampSize(value, NOTE_MIN_HEIGHT, NOTE_MAX_HEIGHT) : null;
}

export function isNoteColor(value: unknown): value is NoteColor {
  return typeof value === "string" && (NOTE_COLORS as readonly string[]).includes(value);
}

/** Aceita rascunhos antigos (sem tamanho e cor) e completa com o padrão. */
export function sanitizeDraft(draft: Partial<NoteDraft> & Pick<NoteDraft, "text" | "x" | "y">): NoteDraft {
  return {
    text: sanitizeNoteText(draft.text),
    nodeId: draft.nodeId && /^[A-Z]{1,4}$/.test(draft.nodeId) ? draft.nodeId : null,
    x: clampCoord(draft.x),
    y: clampCoord(draft.y),
    collapsed: Boolean(draft.collapsed),
    width: clampNoteWidth(draft.width),
    height: clampNoteHeight(draft.height),
    color: isNoteColor(draft.color) ? draft.color : DEFAULT_NOTE_STYLE.color,
    transparent: Boolean(draft.transparent),
    style: sanitizeTextStyle(draft.style)
  };
}

/** Novo tamanho após puxar o canto `dx, dy` pixels de tela na escala atual. */
export function resizedBy(size: { width: number; height: number }, dx: number, dy: number, scale: number) {
  return { width: clampNoteWidth(size.width + dx / scale), height: clampNoteHeight(size.height + dy / scale) };
}

/* ---------- Posição no mapa ---------- */

export interface NoteRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Deslocamento padrão de uma nota nova de etapa: ao lado direito do cartão. */
export function defaultLinkedOffset(cardWidth: number): { x: number; y: number } {
  return { x: cardWidth + 12, y: -10 };
}

/** Posição da nota em coordenadas do mapa. `null` quando a etapa vinculada não está no mapa. */
export function noteWorldPosition(
  note: Pick<NoteDraft, "nodeId" | "x" | "y">,
  cardRect: (id: string) => NoteRect | undefined
): { x: number; y: number } | null {
  if (!note.nodeId) return { x: note.x, y: note.y };
  const rect = cardRect(note.nodeId);
  if (!rect) return null;
  return { x: rect.x + note.x, y: rect.y + note.y };
}

/** Converte um ponto da tela em coordenadas do mapa, desfazendo zoom e deslocamento. */
export function screenToWorld(point: { x: number; y: number }, viewport: { x: number; y: number; s: number }) {
  return { x: (point.x - viewport.x) / viewport.s, y: (point.y - viewport.y) / viewport.s };
}

/** Novo deslocamento após arrastar `dx, dy` pixels de tela na escala atual. */
export function movedBy(note: Pick<NoteDraft, "x" | "y">, dx: number, dy: number, scale: number) {
  return { x: clampCoord(note.x + dx / scale), y: clampCoord(note.y + dy / scale) };
}

/* ---------- Lista e busca privada ---------- */

export function notePreview(text: string, limit = 90): string {
  const line = text.trim().replace(/\s+/g, " ");
  if (!line) return "Nota sem texto";
  return line.length > limit ? `${line.slice(0, limit - 1)}…` : line;
}

export interface NoteSearchHit {
  id: string;
  snippet: string;
  marks: Array<[number, number]>;
}

/** Busca só nas notas do próprio usuário. Não usa nem alimenta o índice geral do Fluxograma. */
export function searchNotes(
  notes: Array<{ id: string; draft: NoteDraft }>,
  query: string,
  nodeTitle: (id: string) => string | undefined
): NoteSearchHit[] {
  const terms = normalizeSearch(query).split(" ").filter(Boolean);
  return notes.flatMap((note) => {
    const snippet = notePreview(note.draft.text, 140);
    if (!terms.length) return [{ id: note.id, snippet, marks: [] }];
    const haystack = normalizeSearch(`${note.draft.text} ${note.draft.nodeId ? nodeTitle(note.draft.nodeId) ?? "" : ""}`);
    if (!terms.every((term) => haystack.includes(term))) return [];
    return [{ id: note.id, snippet, marks: highlightRanges(snippet, terms) }];
  });
}

export function formatEdited(iso: string, now = Date.now()): string {
  const time = new Date(iso).getTime();
  if (!Number.isFinite(time)) return "";
  const minutes = Math.round((now - time) / 60000);
  if (minutes < 1) return "agora";
  if (minutes < 60) return `há ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `há ${hours} h`;
  return new Date(time).toLocaleDateString("pt-BR");
}

/* ---------- Armazenamento ---------- */

export type SaveStatus = "saved" | "pending" | "saving" | "error" | "conflict" | "deleting";

export interface NoteEntry {
  id: string;
  draft: NoteDraft;
  /** Última versão confirmada pelo servidor. Nula enquanto a nota não foi criada. */
  server: NoteRecord | null;
  status: SaveStatus;
  /** Mensagem do último erro, sem o texto da nota. */
  error?: string;
  /** Versão atual do servidor quando outra aba ou dispositivo mudou a nota. Nula se foi excluída. */
  conflict?: { server: NoteRecord | null };
  deleteFailed?: boolean;
  /** Última alteração, local ou confirmada. */
  editedAt: string;
}

export type NotesAvailability = "signed-out" | "loading" | "ready" | "unavailable" | "error";

export interface NotesSnapshot {
  availability: NotesAvailability;
  /** Falso enquanto o banco não aceita o estilo da escrita. */
  styleAvailable: boolean;
  notes: NoteEntry[];
}

interface Internal extends NoteEntry {
  rev: number;
  inflight: boolean;
  again: boolean;
  pendingDelete: boolean;
  timer: ReturnType<typeof setTimeout> | null;
}

export interface NotesStoreOptions {
  delay?: number;
  /** Rascunhos não salvos, só na sessão do navegador e da conta atual. */
  storage?: Pick<Storage, "getItem" | "setItem" | "removeItem"> | null;
  storageKey?: string;
  now?: () => number;
  newId?: () => string;
}

const draftsEqual = (a: NoteDraft, b: NoteDraft) =>
  a.text === b.text &&
  a.nodeId === b.nodeId &&
  a.x === b.x &&
  a.y === b.y &&
  a.collapsed === b.collapsed &&
  a.width === b.width &&
  a.height === b.height &&
  a.color === b.color &&
  a.transparent === b.transparent &&
  textStylesEqual(a.style, b.style);

const toDraft = (record: NoteRecord): NoteDraft => sanitizeDraft(record);

export class NotesStore {
  private entries = new Map<string, Internal>();
  private listeners = new Set<() => void>();
  private availability: NotesAvailability;
  private snapshot: NotesSnapshot;
  private disposed = false;
  private readonly delay: number;
  private readonly now: () => number;
  private readonly newId: () => string;

  constructor(
    private readonly backend: NotesBackend | null,
    private readonly options: NotesStoreOptions = {}
  ) {
    this.delay = options.delay ?? NOTE_SAVE_DELAY;
    this.now = options.now ?? Date.now;
    this.newId = options.newId ?? (() => crypto.randomUUID());
    this.availability = backend ? "loading" : "signed-out";
    this.snapshot = { availability: this.availability, styleAvailable: true, notes: [] };
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getSnapshot = () => this.snapshot;

  private emit() {
    if (this.disposed) return;
    const notes = [...this.entries.values()]
      .map(({ id, draft, server, status, error, conflict, deleteFailed, editedAt }) => ({
        id,
        draft,
        server,
        status,
        error,
        conflict,
        deleteFailed,
        editedAt
      }))
      .sort((a, b) => b.editedAt.localeCompare(a.editedAt));
    this.snapshot = { availability: this.availability, styleAvailable: this.styleAvailable, notes };
    this.listeners.forEach((listener) => listener());
  }

  private stamp() {
    return new Date(this.now()).toISOString();
  }

  get styleAvailable() {
    return this.backend?.supportsStyle?.() ?? true;
  }

  get canWrite() {
    return Boolean(this.backend) && this.availability === "ready" && !this.disposed;
  }

  async load(): Promise<void> {
    if (!this.backend) return;
    this.availability = "loading";
    this.emit();
    try {
      const records = await this.backend.list();
      if (this.disposed) return;
      for (const record of records) this.adopt(record);
      this.availability = "ready";
      this.restoreDrafts();
    } catch (error) {
      if (this.disposed) return;
      this.availability = error instanceof NotesUnavailableError ? "unavailable" : "error";
    }
    this.emit();
  }

  /** Traz alterações feitas em outra aba ou dispositivo, sem tocar em notas com edição pendente. */
  async refresh(): Promise<void> {
    if (!this.backend || this.availability !== "ready") return;
    let records: NoteRecord[];
    try {
      records = await this.backend.list();
    } catch {
      return;
    }
    if (this.disposed) return;
    const seen = new Set(records.map((record) => record.id));
    for (const record of records) {
      const entry = this.entries.get(record.id);
      if (!entry) this.adopt(record);
      else if (entry.status === "saved" && !entry.inflight && record.version !== entry.server?.version) {
        entry.server = record;
        entry.draft = toDraft(record);
        entry.editedAt = record.updatedAt;
      }
    }
    for (const entry of [...this.entries.values()]) {
      if (entry.server && !seen.has(entry.id) && entry.status === "saved" && !entry.inflight) this.entries.delete(entry.id);
    }
    this.emit();
  }

  private adopt(record: NoteRecord) {
    this.entries.set(record.id, {
      id: record.id,
      draft: toDraft(record),
      server: record,
      status: "saved",
      editedAt: record.updatedAt,
      rev: 0,
      inflight: false,
      again: false,
      pendingDelete: false,
      timer: null
    });
  }

  /** Cria a nota e grava de imediato, para guardar posição e vínculo. Devolve o id. */
  create(draft: Partial<NoteDraft> & Pick<NoteDraft, "x" | "y">): string | null {
    if (!this.canWrite) return null;
    const id = this.newId();
    this.entries.set(id, {
      id,
      draft: sanitizeDraft({ text: "", nodeId: null, collapsed: false, ...NEW_NOTE_DEFAULTS, ...draft }),
      server: null,
      status: "pending",
      editedAt: this.stamp(),
      rev: 1,
      inflight: false,
      again: false,
      pendingDelete: false,
      timer: null
    });
    this.emit();
    void this.send(id);
    return id;
  }

  /** Altera o rascunho. Texto grava após a pausa; posição, vínculo e recolher gravam na hora. */
  edit(id: string, patch: Partial<NoteDraft>, options: { immediate?: boolean } = {}) {
    const entry = this.entries.get(id);
    if (!entry || entry.status === "deleting" || this.disposed) return;
    // Sem a coluna de estilo no banco, a escrita não muda: nada de prévia que não será salva.
    const allowed = this.styleAvailable ? patch : { ...patch, style: entry.draft.style };
    const next = sanitizeDraft({ ...entry.draft, ...allowed });
    if (draftsEqual(next, entry.draft)) return;
    entry.draft = next;
    entry.rev += 1;
    entry.editedAt = this.stamp();
    if (entry.status !== "conflict") entry.status = entry.inflight ? "saving" : "pending";
    this.emit();
    if (entry.status === "conflict") {
      this.persistDrafts();
      return;
    }
    this.schedule(entry, options.immediate ? 0 : this.delay);
  }

  /** Grava agora, por exemplo ao terminar de arrastar ou ao sair do campo. */
  flush(id: string) {
    const entry = this.entries.get(id);
    if (!entry || entry.status !== "pending") return;
    this.schedule(entry, 0);
  }

  retry(id: string) {
    const entry = this.entries.get(id);
    if (!entry || entry.status !== "error") return;
    if (entry.deleteFailed) {
      this.remove(id);
      return;
    }
    entry.status = "pending";
    entry.error = undefined;
    this.emit();
    void this.send(id);
  }

  remove(id: string) {
    const entry = this.entries.get(id);
    if (!entry || this.disposed) return;
    this.clearTimer(entry);
    entry.status = "deleting";
    entry.deleteFailed = false;
    entry.error = undefined;
    this.emit();
    if (entry.inflight) {
      entry.pendingDelete = true;
      return;
    }
    void this.doRemove(entry);
  }

  /** Conflito: "theirs" adota a versão salva; "mine" grava a versão local por escolha explícita. */
  resolveConflict(id: string, choice: "mine" | "theirs") {
    const entry = this.entries.get(id);
    if (!entry || entry.status !== "conflict" || !entry.conflict) return;
    const server = entry.conflict.server;
    entry.conflict = undefined;
    if (choice === "theirs") {
      if (!server) {
        this.entries.delete(id);
      } else {
        entry.server = server;
        entry.draft = toDraft(server);
        entry.status = "saved";
        entry.editedAt = server.updatedAt;
      }
      this.forgetDraft(id);
      this.emit();
      return;
    }
    entry.server = server;
    entry.status = "pending";
    entry.rev += 1;
    this.emit();
    void this.send(id);
  }

  /** Sessão encerrada ou troca de conta: cancela gravações e descarta respostas antigas. */
  dispose(options: { clearDrafts?: boolean } = {}) {
    this.disposed = true;
    for (const entry of this.entries.values()) this.clearTimer(entry);
    this.entries.clear();
    if (options.clearDrafts && this.options.storageKey) this.options.storage?.removeItem(this.options.storageKey);
    this.listeners.clear();
  }

  private clearTimer(entry: Internal) {
    if (entry.timer !== null) clearTimeout(entry.timer);
    entry.timer = null;
  }

  private schedule(entry: Internal, delay: number) {
    this.clearTimer(entry);
    entry.timer = setTimeout(() => {
      entry.timer = null;
      void this.send(entry.id);
    }, delay);
  }

  private async send(id: string): Promise<void> {
    const entry = this.entries.get(id);
    if (!entry || !this.backend || this.disposed) return;
    if (entry.status === "conflict" || entry.status === "deleting") return;
    if (entry.inflight) {
      entry.again = true;
      return;
    }
    const isCreate = entry.server === null;
    if (!isCreate && draftsEqual(entry.draft, toDraft(entry.server!))) {
      entry.status = "saved";
      this.forgetDraft(id);
      this.emit();
      return;
    }
    this.clearTimer(entry);
    entry.inflight = true;
    entry.again = false;
    entry.status = "saving";
    const sentRev = entry.rev;
    const draft = entry.draft;
    this.emit();
    try {
      let record: NoteRecord | null;
      if (isCreate) {
        try {
          record = await this.backend.create(id, draft);
        } catch (error) {
          if (!(error instanceof NoteAlreadyExistsError)) throw error;
          // A criação anterior chegou ao servidor: segue como atualização da mesma nota.
          const existing = await this.backend.get(id);
          record = existing ? await this.backend.update(id, existing.version, draft) : null;
        }
      } else {
        record = await this.backend.update(id, entry.server!.version, draft);
      }
      if (this.disposed || this.entries.get(id) !== entry) return;
      if (!record) {
        const current = isCreate ? null : await this.backend.get(id);
        if (this.disposed || this.entries.get(id) !== entry) return;
        entry.status = "conflict";
        entry.conflict = { server: current };
        this.persistDrafts();
        return;
      }
      entry.server = record;
      entry.error = undefined;
      if (entry.rev === sentRev) {
        entry.status = "saved";
        entry.editedAt = record.updatedAt;
        this.forgetDraft(id);
      } else {
        entry.status = "pending";
        entry.again = true;
      }
    } catch (error) {
      if (this.disposed || this.entries.get(id) !== entry) return;
      entry.status = "error";
      entry.error = error instanceof NotesUnavailableError ? error.message : "Não foi possível salvar";
      this.persistDrafts();
    } finally {
      if (!this.disposed && this.entries.get(id) === entry) {
        entry.inflight = false;
        if (entry.pendingDelete) {
          entry.pendingDelete = false;
          void this.doRemove(entry);
        } else if (entry.again && entry.status === "pending") {
          entry.again = false;
          this.schedule(entry, 0);
        }
        this.emit();
      }
    }
  }

  private async doRemove(entry: Internal): Promise<void> {
    if (!this.backend) return;
    if (!entry.server) {
      this.entries.delete(entry.id);
      this.forgetDraft(entry.id);
      this.emit();
      return;
    }
    try {
      await this.backend.remove(entry.id);
      if (this.disposed) return;
      this.entries.delete(entry.id);
      this.forgetDraft(entry.id);
    } catch {
      if (this.disposed || this.entries.get(entry.id) !== entry) return;
      entry.status = "error";
      entry.deleteFailed = true;
      entry.error = "Não foi possível excluir";
    }
    this.emit();
  }

  /* Rascunhos de sessão: só o que ainda não foi salvo, para não perder texto após uma falha. */

  private readDrafts(): Record<string, { draft: NoteDraft; base: number | null; editedAt: string }> {
    const { storage, storageKey } = this.options;
    if (!storage || !storageKey) return {};
    try {
      const value = JSON.parse(storage.getItem(storageKey) ?? "{}");
      return value && typeof value === "object" ? value : {};
    } catch {
      return {};
    }
  }

  private persistDrafts() {
    const { storage, storageKey } = this.options;
    if (!storage || !storageKey || this.disposed) return;
    const drafts: Record<string, { draft: NoteDraft; base: number | null; editedAt: string }> = {};
    for (const entry of this.entries.values()) {
      if (entry.status === "saved" || entry.status === "deleting") continue;
      drafts[entry.id] = { draft: entry.draft, base: entry.server?.version ?? null, editedAt: entry.editedAt };
    }
    try {
      if (Object.keys(drafts).length) storage.setItem(storageKey, JSON.stringify(drafts));
      else storage.removeItem(storageKey);
    } catch {
      // Sem espaço na sessão: a nota continua na tela com o aviso de erro.
    }
  }

  private forgetDraft(id: string) {
    const { storage, storageKey } = this.options;
    if (!storage || !storageKey) return;
    const drafts = this.readDrafts();
    if (!(id in drafts)) return;
    delete drafts[id];
    try {
      if (Object.keys(drafts).length) storage.setItem(storageKey, JSON.stringify(drafts));
      else storage.removeItem(storageKey);
    } catch {
      // Ignora: o rascunho antigo some com a sessão.
    }
  }

  /** Ao entrar de novo, recupera rascunhos que não chegaram a ser salvos e pede nova tentativa. */
  private restoreDrafts() {
    const drafts = this.readDrafts();
    for (const [id, saved] of Object.entries(drafts)) {
      if (!saved?.draft) continue;
      const draft = sanitizeDraft(saved.draft);
      const entry = this.entries.get(id);
      if (entry) {
        if (draftsEqual(entry.draft, draft)) continue;
        entry.draft = draft;
        entry.rev += 1;
        entry.editedAt = saved.editedAt;
        // Se a nota mudou em outro lugar depois do rascunho, o usuário decide.
        if (saved.base !== null && entry.server && saved.base !== entry.server.version) {
          entry.status = "conflict";
          entry.conflict = { server: entry.server };
        } else {
          entry.status = "error";
          entry.error = "Rascunho recuperado, ainda não salvo";
        }
      } else if (saved.base === null) {
        this.entries.set(id, {
          id,
          draft,
          server: null,
          status: "error",
          error: "Rascunho recuperado, ainda não salvo",
          editedAt: saved.editedAt,
          rev: 1,
          inflight: false,
          again: false,
          pendingDelete: false,
          timer: null
        });
      }
    }
  }
}
