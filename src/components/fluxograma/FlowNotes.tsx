/**
 * Minhas anotações: post-its pessoais no mapa, no painel da etapa e na lista. Só o próprio usuário vê (RLS).
 * Os post-its de conexão continuam oficiais e não editáveis; estas notas ficam em camada própria.
 *
 * Interação no estilo de quadro branco: um clique seleciona, arrastar move pela nota inteira, clique
 * duplo (ou Enter) escreve, cantos redimensionam. Barra e aparência ficam num portal fixo, fora da
 * nota e da camada com zoom, para nunca serem recortadas. Só uma nota fica ativa por vez.
 */
import "@fontsource/caveat/latin-500.css";
import "@fontsource/caveat/latin-700.css";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Check,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Italic,
  Link2Off,
  Minus,
  NotebookPen,
  Palette,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  TriangleAlert,
  X
} from "lucide-react";
import {
  Fragment,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type RefObject
} from "react";
import { createPortal } from "react-dom";
import {
  DEFAULT_TEXT_STYLE,
  NEW_NOTE_DEFAULTS,
  NOTE_COLORS,
  NOTE_MAX_FONT_SIZE,
  NOTE_MAX_HEIGHT,
  NOTE_MAX_LENGTH,
  NOTE_MAX_WIDTH,
  NOTE_MIN_FONT_SIZE,
  NOTE_MIN_HEIGHT,
  NOTE_MIN_WIDTH,
  contrastRatio,
  formatEdited,
  movedBy,
  noteWorldPosition,
  notePreview,
  resizedBy,
  searchNotes,
  type NoteAlign,
  type NoteColor,
  type NoteDraft,
  type NoteEntry,
  type NoteRect,
  type NoteTextStyle,
  type NotesSnapshot,
  type NotesStore
} from "./fluxogramaNotes";

/* ---------- Estado de interação (uma nota ativa por vez) ---------- */

export interface NoteInteractionState {
  selectedId: string | null;
  editingId: string | null;
  appearanceId: string | null;
  confirmId: string | null;
}

export interface NoteInteraction extends NoteInteractionState {
  select: (id: string | null) => void;
  startEdit: (id: string) => void;
  stopEdit: () => void;
  /** Abre a aparência de uma nota e fecha a de qualquer outra. `null` fecha. */
  setAppearance: (id: string | null) => void;
  setConfirm: (id: string | null) => void;
  clear: () => void;
}

const IDLE: NoteInteractionState = { selectedId: null, editingId: null, appearanceId: null, confirmId: null };

export function useNoteInteraction(): NoteInteraction {
  const [state, setState] = useState<NoteInteractionState>(IDLE);
  const select = useCallback(
    (id: string | null) =>
      setState((prev) =>
        prev.selectedId === id ? prev : { selectedId: id, editingId: null, appearanceId: null, confirmId: null }
      ),
    []
  );
  const startEdit = useCallback(
    (id: string) => setState({ selectedId: id, editingId: id, appearanceId: null, confirmId: null }),
    []
  );
  const stopEdit = useCallback(() => setState((prev) => ({ ...prev, editingId: null })), []);
  const setAppearance = useCallback(
    (id: string | null) =>
      setState((prev) =>
        id ? { selectedId: id, editingId: null, appearanceId: id, confirmId: null } : { ...prev, appearanceId: null }
      ),
    []
  );
  const setConfirm = useCallback(
    (id: string | null) => setState((prev) => (id ? { ...prev, selectedId: id, confirmId: id } : { ...prev, confirmId: null })),
    []
  );
  const clear = useCallback(() => setState(IDLE), []);
  return useMemo(
    () => ({ ...state, select, startEdit, stopEdit, setAppearance, setConfirm, clear }),
    [state, select, startEdit, stopEdit, setAppearance, setConfirm, clear]
  );
}

export interface NotesUi {
  store: NotesStore | null;
  snapshot: NotesSnapshot;
  nodeTitle: (id: string) => string | undefined;
  nodeCode?: (id: string) => string | undefined;
  /** Retângulo do cartão no mapa; indefinido se a etapa não estiver no mapa. */
  cardRect: (id: string) => NoteRect | undefined;
  onCreateForNode: (nodeId: string) => void;
  onCreateFree: () => void;
  /** Leva até a nota: no mapa, enquadra; no celular, rola até o editor. */
  onLocate: (id: string) => void;
  onUnlink: (id: string) => void;
  /** Desliza o mapa, sem mudar o zoom, para a nota e uma ferramenta de `extraWidth` px caberem juntas. */
  onReveal?: (id: string, extraWidth: number) => void;
  /** `edit`: nota recém-criada, abre já escrevendo. */
  focusRequest: { id: string; nonce: number; edit?: boolean } | null;
  interaction: NoteInteraction;
  mode: "map" | "inline";
}

export function availabilityMessage(snapshot: NotesSnapshot): string | null {
  switch (snapshot.availability) {
    case "signed-out":
      return "Entre com sua conta para criar e ver suas anotações.";
    case "loading":
      return "Carregando suas anotações…";
    case "unavailable":
      return "As anotações ainda não estão disponíveis neste ambiente. O restante do mapa funciona normalmente.";
    case "error":
      return "Não foi possível carregar suas anotações agora. O restante do mapa funciona normalmente.";
    default:
      return null;
  }
}

/* ---------- Papel e escrita ---------- */

interface PaperTokens {
  label: string;
  paper: string;
  glue: string;
  ink: string;
}

/** Papéis adesivos. Os identificadores são os mesmos da versão anterior (coluna `color`). */
export const NOTE_PAPERS: Record<NoteColor, PaperTokens> = {
  amarelo: { label: "Amarelo", paper: "#fff1a8", glue: "#f6e489", ink: "#3a3115" },
  verde: { label: "Verde", paper: "#d9f1c8", glue: "#c5e6b0", ink: "#22361e" },
  azul: { label: "Azul", paper: "#d3e7f9", glue: "#bcd8f2", ink: "#1d3146" },
  rosa: { label: "Rosa", paper: "#fbd6e2", glue: "#f3bfd0", ink: "#4a2130" },
  lilas: { label: "Lilás", paper: "#e5dcf8", glue: "#d4c6f1", ink: "#2e2447" },
  cinza: { label: "Cinza", paper: "#eaedf0", glue: "#dadfe4", ink: "#2a3036" }
};

const INK_PRESETS: Array<{ label: string; value: string | null }> = [
  { label: "Automática", value: null },
  { label: "Grafite", value: "#2b2a26" },
  { label: "Azul caneta", value: "#1f4fa3" },
  { label: "Vermelho", value: "#b3261e" },
  { label: "Verde", value: "#1d6b3a" }
];

/** Fundo do mapa, usado no contraste de notas transparentes. */
const MAP_BACKGROUND = "#f3f5f4";
const HAND_FONT = "'Caveat', 'Segoe Print', 'Bradley Hand', cursive";
const READ_FONT = "Inter, ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif";

function isDark(hex: string) {
  return contrastRatio(hex, "#000000") < 7;
}

export interface ResolvedLook {
  paper: string;
  glue: string;
  ink: string;
  transparent: boolean;
  /** Contraste entre escrita e o que fica atrás dela. */
  contrast: number;
}

export function resolveLook(draft: Pick<NoteDraft, "color" | "transparent" | "style">): ResolvedLook {
  const tokens = NOTE_PAPERS[draft.color] ?? NOTE_PAPERS.amarelo;
  const paper = draft.style.paper ?? tokens.paper;
  const glue = draft.style.paper ? `color-mix(in srgb, ${draft.style.paper} 88%, #000)` : tokens.glue;
  const behind = draft.transparent ? MAP_BACKGROUND : paper;
  const autoInk = draft.style.paper ? (isDark(draft.style.paper) ? "#fbfaf6" : "#2b2a26") : tokens.ink;
  const ink = draft.style.ink ?? (draft.transparent ? "#2b2a26" : autoInk);
  return { paper, glue, ink, transparent: draft.transparent, contrast: contrastRatio(ink, behind) };
}

export function textStyleCss(style: NoteTextStyle, ink: string): CSSProperties {
  const hand = style.font === "manuscrita";
  return {
    color: ink,
    fontFamily: hand ? HAND_FONT : READ_FONT,
    fontSize: style.size,
    fontWeight: style.bold ? 700 : hand ? 500 : 400,
    fontStyle: style.italic ? "italic" : "normal",
    textAlign: style.align,
    lineHeight: hand ? 1.18 : 1.35
  };
}

/** Altura mínima automática: papel quase quadrado. */
const autoMinHeight = (width: number) => Math.round(width * 0.95);

/* ---------- Estado de gravação ---------- */

/** Gravar é silencioso; só falhas e conflitos aparecem, sempre fora da área recortada do papel. */
function NoteAlerts({ entry, store }: { entry: NoteEntry; store: NotesStore }) {
  if (entry.status === "error") {
    return (
      <div className="flx-pop mt-2 rounded-lg bg-white px-2.5 py-2 text-xs text-ink shadow-panel ring-1 ring-rose-200" role="alert">
        <span className="font-semibold text-rose-800">{entry.error ?? "Não foi possível salvar"}</span>
        {" · "}
        <button
          type="button"
          onClick={() => store.retry(entry.id)}
          className="font-semibold text-goodgreen-800 underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-300"
        >
          tentar novamente
        </button>
      </div>
    );
  }
  if (entry.status !== "conflict") return null;
  const deleted = !entry.conflict?.server;
  return (
    <div className="flx-pop mt-2 rounded-lg bg-white px-2.5 py-2 text-xs text-ink-soft shadow-panel ring-1 ring-slate-200" role="alert">
      <p className="font-semibold text-ink">
        {deleted ? "Esta nota foi excluída em outra aba ou dispositivo." : "Esta nota mudou em outra aba ou dispositivo."}
      </p>
      {!deleted && entry.conflict?.server && (
        <p className="mt-1 line-clamp-3 whitespace-pre-wrap">Versão salva: {notePreview(entry.conflict.server.text, 140)}</p>
      )}
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => store.resolveConflict(entry.id, "mine")}
          className="rounded-md bg-goodgreen-700 px-2 py-1 font-semibold text-white hover:bg-goodgreen-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-300"
        >
          {deleted ? "Recriar com meu texto" : "Manter a minha"}
        </button>
        <button
          type="button"
          onClick={() => store.resolveConflict(entry.id, "theirs")}
          className="rounded-md border border-slate-200 bg-white px-2 py-1 font-semibold text-ink-soft hover:border-goodgreen-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-300"
        >
          {deleted ? "Descartar" : "Usar a versão salva"}
        </button>
      </div>
    </div>
  );
}

/* ---------- Campo de texto ---------- */

/**
 * Textarea que cresce com o conteúdo sem medir em JavaScript: uma réplica invisível com o mesmo
 * texto, fonte e largura ocupa a mesma célula da grade. Acompanha troca de largura, tamanho,
 * fonte e o carregamento tardio da fonte manuscrita.
 */
function NoteTextarea({
  entry,
  store,
  labelId,
  autoFocus,
  textCss
}: {
  entry: NoteEntry;
  store: NotesStore;
  labelId: string;
  autoFocus?: boolean;
  textCss: CSSProperties;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (!autoFocus) return;
    const element = ref.current;
    if (!element) return;
    element.focus({ preventScroll: true });
    const end = element.value.length;
    element.setSelectionRange(end, end);
  }, [autoFocus]);
  const shared = "col-start-1 row-start-1 whitespace-pre-wrap break-words";
  return (
    <div className="grid w-full" style={textCss}>
      <div aria-hidden="true" className={`${shared} invisible`}>
        {entry.draft.text + "\n"}
      </div>
      <textarea
        ref={ref}
        aria-labelledby={labelId}
        value={entry.draft.text}
        maxLength={NOTE_MAX_LENGTH}
        placeholder="Escreva um lembrete"
        readOnly={entry.status === "deleting"}
        onChange={(event) => store.edit(entry.id, { text: event.target.value })}
        onBlur={() => store.flush(entry.id)}
        onKeyDown={(event) => event.stopPropagation()}
        spellCheck
        className={`${shared} m-0 block h-full w-full resize-none overflow-hidden border-0 bg-transparent p-0 placeholder:opacity-45 focus:outline-none focus:ring-0`}
        style={{ font: "inherit", color: "inherit", textAlign: "inherit", lineHeight: "inherit", letterSpacing: "inherit" }}
      />
    </div>
  );
}

/* ---------- Posição da barra e da aparência ---------- */

interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Área útil do mapa na tela: sem o painel lateral aberto e com margem. */
function mapBounds(from: Element | null): Box {
  const margin = 8;
  const canvas = from?.closest(".flx-canvas")?.getBoundingClientRect();
  const box = canvas
    ? { left: canvas.left, top: canvas.top, right: canvas.right, bottom: canvas.bottom }
    : { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight };
  const aside = document.querySelector('aside[aria-label="Detalhes da seleção"]')?.getBoundingClientRect();
  if (aside && aside.width > 0 && aside.left > box.left + 200) box.right = Math.min(box.right, aside.left);
  return { left: box.left + margin, top: box.top + margin, right: box.right - margin, bottom: box.bottom - margin };
}

type Placement = { left: number; top: number } | null;

/** Acima da nota, depois abaixo, depois ao lado. `null`: não cabe; usar a folha inferior. */
export function placeFloating(note: Box, size: { w: number; h: number }, bounds: Box, gap = 10): Placement {
  const clampX = (x: number) => Math.min(Math.max(x, bounds.left), Math.max(bounds.left, bounds.right - size.w));
  const clampY = (y: number) => Math.min(Math.max(y, bounds.top), Math.max(bounds.top, bounds.bottom - size.h));
  const centerX = clampX((note.left + note.right) / 2 - size.w / 2);
  const fitsWidth = size.w <= bounds.right - bounds.left;
  const fitsHeight = size.h <= bounds.bottom - bounds.top;
  if (fitsWidth && note.top - gap - size.h >= bounds.top) return { left: centerX, top: note.top - gap - size.h };
  if (fitsWidth && note.bottom + gap + size.h <= bounds.bottom) return { left: centerX, top: note.bottom + gap };
  if (fitsHeight && note.right + gap + size.w <= bounds.right) return { left: note.right + gap, top: clampY(note.top) };
  if (fitsHeight && note.left - gap - size.w >= bounds.left) return { left: note.left - gap - size.w, top: clampY(note.top) };
  return null;
}

const SHEET_QUERY = "(max-width: 639px)";
const PANEL_WIDTH = 320;
const PANEL_MAX_HEIGHT = 560;
const PANEL_MIN_HEIGHT = 280;

/* ---------- Aparência ---------- */

function NumberField({
  label,
  value,
  min,
  max,
  onCommit,
  disabled,
  suffix
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onCommit: (value: number) => void;
  disabled?: boolean;
  suffix?: string;
}) {
  const id = useId();
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  const commit = () => {
    const parsed = Number(text);
    if (!Number.isFinite(parsed)) return setText(String(value));
    const next = Math.round(Math.min(max, Math.max(min, parsed)));
    setText(String(next));
    if (next !== value) onCommit(next);
  };
  return (
    <label htmlFor={id} className="flex items-center gap-1.5 text-xs text-ink-soft">
      <span>{label}</span>
      <input
        id={id}
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        value={text}
        disabled={disabled}
        onChange={(event) => setText(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            commit();
          }
        }}
        className="h-8 w-[4.5rem] rounded-md border border-slate-200 bg-white px-2 text-sm tabular-nums text-ink focus:border-goodgreen-400 focus:outline-none focus:ring-2 focus:ring-goodgreen-200 disabled:bg-slate-50 disabled:text-ink-muted"
      />
      {suffix && <span className="text-ink-muted">{suffix}</span>}
    </label>
  );
}

function Swatch({
  color,
  label,
  checked,
  onSelect,
  ring,
  disabled
}: {
  color: string;
  label: string;
  checked: boolean;
  onSelect: () => void;
  ring?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onSelect}
      className="relative grid h-7 w-7 place-items-center rounded-full transition-transform before:absolute before:-inset-1 before:content-[''] hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:scale-100"
      style={{ background: color, boxShadow: `inset 0 0 0 1px ${ring ?? "rgba(12,26,38,0.18)"}` }}
    >
      {checked && <Check className="h-3.5 w-3.5" style={{ color: isDark(color) ? "#fff" : "#0c1a26" }} aria-hidden="true" />}
    </button>
  );
}

function ToggleButton({
  label,
  pressed,
  onClick,
  children,
  disabled
}: {
  label: string;
  pressed: boolean;
  onClick: () => void;
  children: ReactNode;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
      className="grid h-8 w-8 place-items-center rounded-md border border-slate-200 bg-white text-ink-soft transition-colors hover:border-goodgreen-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-300 disabled:cursor-not-allowed disabled:opacity-45 aria-pressed:border-goodgreen-600 aria-pressed:bg-goodgreen-50 aria-pressed:text-goodgreen-900"
    >
      {children}
    </button>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h4 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">{title}</h4>
      {children}
    </section>
  );
}

const ALIGN_ICONS: Record<NoteAlign, typeof AlignLeft> = { left: AlignLeft, center: AlignCenter, right: AlignRight };
const ALIGN_LABELS: Record<NoteAlign, string> = { left: "Alinhar à esquerda", center: "Centralizar", right: "Alinhar à direita" };

function AppearancePanel({
  entry,
  store,
  styleAvailable,
  showSize,
  onClose,
  measureHeight
}: {
  entry: NoteEntry;
  store: NotesStore;
  styleAvailable: boolean;
  showSize: boolean;
  onClose: (restoreFocus: boolean) => void;
  /** Altura atual da nota em unidades do mapa, para passar de automática a manual. */
  measureHeight?: () => number;
}) {
  const { draft } = entry;
  const look = resolveLook(draft);
  // Prévia imediata; a gravação segue a pausa de digitação para não gravar a cada movimento.
  const set = (patch: Partial<NoteDraft>) => store.edit(entry.id, patch);
  const setStyle = (patch: Partial<NoteTextStyle>) => set({ style: { ...draft.style, ...patch } });
  const titleId = useId();
  const unavailable = !styleAvailable;
  const lowContrast = look.contrast < 3;

  return (
    <div className="flex max-h-full min-h-0 flex-col" role="dialog" aria-labelledby={titleId}>
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-100 px-4 py-2.5">
        <h3 id={titleId} className="font-display text-sm font-bold text-ink">
          Aparência
        </h3>
        <button
          type="button"
          aria-label="Fechar aparência"
          onClick={() => onClose(true)}
          className="grid h-8 w-8 place-items-center rounded-lg text-ink-muted hover:bg-slate-100 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-300"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-3">
        <Section title="Papel">
          <div className="flex flex-wrap items-center gap-2" role="radiogroup" aria-label="Cor do papel">
            {NOTE_COLORS.map((color) => (
              <Swatch
                key={color}
                color={NOTE_PAPERS[color].paper}
                label={NOTE_PAPERS[color].label}
                checked={!draft.style.paper && draft.color === color}
                onSelect={() => set({ color, style: { ...draft.style, paper: null } })}
              />
            ))}
            <label
              className={`relative grid h-7 w-7 place-items-center overflow-hidden rounded-full ring-1 ring-slate-300 ${
                unavailable ? "cursor-not-allowed opacity-40" : "cursor-pointer"
              } ${draft.style.paper ? "ring-2 ring-goodgreen-600 ring-offset-1" : ""}`}
              style={{ background: draft.style.paper ?? "conic-gradient(#fff1a8, #fbd6e2, #e5dcf8, #d3e7f9, #d9f1c8, #fff1a8)" }}
              title="Cor personalizada do papel"
            >
              <span className="sr-only">Cor personalizada do papel</span>
              <input
                type="color"
                disabled={unavailable}
                value={draft.style.paper ?? look.paper}
                onChange={(event) => setStyle({ paper: event.target.value })}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
              />
            </label>
          </div>
          <label className="flex cursor-pointer items-center justify-between gap-3 text-sm text-ink">
            Fundo transparente
            <input
              type="checkbox"
              checked={draft.transparent}
              onChange={(event) => set({ transparent: event.target.checked })}
              className="h-4 w-4 accent-goodgreen-700"
            />
          </label>
        </Section>

        <Section title="Escrita">
          <div className="flex flex-wrap items-center gap-2" role="radiogroup" aria-label="Cor da escrita">
            {INK_PRESETS.map((preset) => (
              <Swatch
                key={preset.label}
                color={preset.value ?? look.paper}
                label={preset.value ? preset.label : "Escrita automática"}
                checked={draft.style.ink === preset.value}
                disabled={unavailable}
                onSelect={() => setStyle({ ink: preset.value })}
                ring={preset.value ? undefined : "rgba(12,26,38,0.35)"}
              />
            ))}
            <label
              className={`relative grid h-7 w-7 place-items-center overflow-hidden rounded-full ring-1 ring-slate-300 ${
                unavailable ? "cursor-not-allowed opacity-40" : "cursor-pointer"
              }`}
              style={{ background: "conic-gradient(#b3261e, #1f4fa3, #1d6b3a, #2b2a26, #b3261e)" }}
              title="Cor personalizada da escrita"
            >
              <span className="sr-only">Cor personalizada da escrita</span>
              <input
                type="color"
                disabled={unavailable}
                value={look.ink.startsWith("#") ? look.ink : "#2b2a26"}
                onChange={(event) => setStyle({ ink: event.target.value })}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1" role="radiogroup" aria-label="Fonte">
            {(
              [
                ["manuscrita", "Manuscrita", HAND_FONT, 19],
                ["inter", "Leitura", READ_FONT, 13]
              ] as const
            ).map(([value, label, family, size]) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={draft.style.font === value}
                disabled={unavailable}
                onClick={() => setStyle({ font: value })}
                className="h-8 rounded-md text-ink-soft transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-300 disabled:cursor-not-allowed disabled:opacity-45 aria-checked:bg-white aria-checked:text-ink aria-checked:shadow-sm"
                style={{ fontFamily: family, fontSize: size, fontWeight: value === "manuscrita" ? 600 : 500 }}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-1">
            <div className="flex items-center rounded-md border border-slate-200 bg-white" role="group" aria-label="Tamanho da letra">
              <button
                type="button"
                aria-label="Diminuir letra"
                disabled={unavailable || draft.style.size <= NOTE_MIN_FONT_SIZE}
                onClick={() => setStyle({ size: draft.style.size - 1 })}
                className="grid h-8 w-7 place-items-center text-ink-soft hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-300 disabled:opacity-40"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="min-w-[2rem] text-center text-sm tabular-nums text-ink" aria-live="polite">
                {draft.style.size}
              </span>
              <button
                type="button"
                aria-label="Aumentar letra"
                disabled={unavailable || draft.style.size >= NOTE_MAX_FONT_SIZE}
                onClick={() => setStyle({ size: draft.style.size + 1 })}
                className="grid h-8 w-7 place-items-center text-ink-soft hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-300 disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
            <ToggleButton label="Negrito" pressed={draft.style.bold} disabled={unavailable} onClick={() => setStyle({ bold: !draft.style.bold })}>
              <Bold className="h-4 w-4" />
            </ToggleButton>
            <ToggleButton label="Itálico" pressed={draft.style.italic} disabled={unavailable} onClick={() => setStyle({ italic: !draft.style.italic })}>
              <Italic className="h-4 w-4" />
            </ToggleButton>
            {(["left", "center", "right"] as const).map((align) => {
              const Icon = ALIGN_ICONS[align];
              return (
                <ToggleButton
                  key={align}
                  label={ALIGN_LABELS[align]}
                  pressed={draft.style.align === align}
                  disabled={unavailable}
                  onClick={() => setStyle({ align })}
                >
                  <Icon className="h-4 w-4" />
                </ToggleButton>
              );
            })}
          </div>
          {unavailable && (
            <p className="rounded-lg bg-slate-50 px-2.5 py-2 text-xs text-ink-soft ring-1 ring-slate-200">
              Fonte, cor da escrita e cor personalizada ficam disponíveis depois da atualização do banco de dados. Papel,
              transparência e tamanho já funcionam.
            </p>
          )}
        </Section>

        {showSize && (
          <Section title="Tamanho da nota">
            <div className="flex flex-wrap items-center gap-3">
              <NumberField
                label="Largura"
                value={draft.width}
                min={NOTE_MIN_WIDTH}
                max={NOTE_MAX_WIDTH}
                suffix="px"
                onCommit={(width) => set({ width })}
              />
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex cursor-pointer items-center gap-2 text-sm text-ink">
                <input
                  type="checkbox"
                  checked={draft.height === null}
                  onChange={(event) =>
                    set({ height: event.target.checked ? null : Math.round(measureHeight?.() ?? autoMinHeight(draft.width)) })
                  }
                  className="h-4 w-4 accent-goodgreen-700"
                />
                Altura automática
              </label>
              {draft.height !== null && (
                <NumberField
                  label="Altura"
                  value={draft.height}
                  min={NOTE_MIN_HEIGHT}
                  max={NOTE_MAX_HEIGHT}
                  suffix="px"
                  onCommit={(height) => set({ height })}
                />
              )}
            </div>
            <p className="text-[11px] text-ink-muted">Também dá para puxar os cantos da nota selecionada.</p>
          </Section>
        )}

        {lowContrast && (
          <p className="flex items-start gap-1.5 rounded-lg bg-amber-50 px-2.5 py-2 text-xs text-amber-900 ring-1 ring-amber-200" role="status">
            <TriangleAlert className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Escrita e fundo com pouco contraste. A nota pode ficar difícil de ler.
          </p>
        )}
      </div>
      <div className="flex shrink-0 items-center justify-between gap-2 border-t border-slate-100 px-4 py-2.5">
        <button
          type="button"
          onClick={() =>
            set({
              color: NEW_NOTE_DEFAULTS.color,
              transparent: NEW_NOTE_DEFAULTS.transparent,
              ...(showSize ? { width: NEW_NOTE_DEFAULTS.width, height: NEW_NOTE_DEFAULTS.height } : {}),
              style: unavailable ? draft.style : DEFAULT_TEXT_STYLE
            })
          }
          className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-xs font-semibold text-ink-soft hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-300"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> Restaurar aparência
        </button>
        <button
          type="button"
          onClick={() => onClose(true)}
          className="rounded-lg bg-goodgreen-700 px-3 py-1.5 text-sm font-semibold text-white hover:bg-goodgreen-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-300 focus-visible:ring-offset-1"
        >
          Concluído
        </button>
      </div>
    </div>
  );
}

/* ---------- Barra flutuante e confirmação ---------- */

function BarButton({
  label,
  onClick,
  children,
  pressed,
  expanded,
  buttonRef,
  danger
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
  pressed?: boolean;
  expanded?: boolean;
  buttonRef?: RefObject<HTMLButtonElement | null>;
  danger?: boolean;
}) {
  return (
    <button
      ref={buttonRef}
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      aria-expanded={expanded}
      onClick={onClick}
      className={`grid h-8 w-8 place-items-center rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-400 ${
        pressed || expanded ? "bg-goodgreen-50 text-goodgreen-800" : danger ? "text-ink-soft hover:bg-rose-50 hover:text-rose-700" : "text-ink-soft hover:bg-slate-100 hover:text-ink"
      }`}
    >
      {children}
    </button>
  );
}

function DeleteConfirm({ onConfirm, onCancel }: { onConfirm: () => void; onCancel: () => void }) {
  const confirmRef = useRef<HTMLButtonElement>(null);
  useEffect(() => confirmRef.current?.focus({ preventScroll: true }), []);
  return (
    <div className="px-3 py-2.5 text-xs text-ink" role="alertdialog" aria-label="Confirmar exclusão da nota">
      <p className="font-semibold">Excluir esta nota? Não dá para desfazer.</p>
      <div className="mt-2 flex gap-1.5">
        <button
          ref={confirmRef}
          type="button"
          onClick={onConfirm}
          className="rounded-md bg-ink px-2.5 py-1 font-semibold text-white hover:bg-ink/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-300"
        >
          Excluir
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-md border border-slate-200 bg-white px-2.5 py-1 font-semibold text-ink-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-300"
        >
          Cancelar
        </button>
      </div>
    </div>
  );
}

/**
 * Barra da nota ativa (e a aparência aberta) num portal fixo, posicionados pelo retângulo
 * visível da nota a cada quadro. Sem espaço ao redor, a aparência vira folha inferior.
 */
function NoteFloatingUi({
  entry,
  ui,
  anchor,
  paletteRef,
  measureHeight
}: {
  entry: NoteEntry;
  ui: NotesUi;
  anchor: RefObject<HTMLElement | null>;
  paletteRef: RefObject<HTMLButtonElement | null>;
  measureHeight: () => number;
}) {
  const store = ui.store!;
  const { interaction } = ui;
  const barRef = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<{
    unit: Placement;
    bar: Placement;
    dock: { left: number; top: number; height: number } | null;
    sheet: boolean;
    hidden: boolean;
    panelHeight: number;
  }>({
    unit: null,
    bar: null,
    dock: null,
    sheet: false,
    hidden: true,
    panelHeight: PANEL_MAX_HEIGHT
  });
  const appearanceOpen = interaction.appearanceId === entry.id;
  const confirming = interaction.confirmId === entry.id;
  const editing = interaction.editingId === entry.id;
  const collapsed = entry.draft.collapsed;

  useLayoutEffect(() => {
    let frame = 0;
    const tick = () => {
      const note = anchor.current?.getBoundingClientRect();
      const bar = barRef.current;
      if (note && bar) {
        const bounds = mapBounds(anchor.current);
        const visible = note.right > bounds.left && note.left < bounds.right && note.bottom > bounds.top && note.top < bounds.bottom;
        const barSize = { w: bar.offsetWidth, h: bar.offsetHeight };
        // Altura do painel: até o máximo, limitada à área do mapa (rola por dentro). Não depende do
        // lugar escolhido, para não alternar entre lado e folha a cada quadro.
        const panelHeight = Math.max(
          PANEL_MIN_HEIGHT,
          Math.min(PANEL_MAX_HEIGHT, bounds.bottom - bounds.top - barSize.h - 6)
        );
        const narrow = window.matchMedia(SHEET_QUERY).matches;
        const unitPlace =
          appearanceOpen && !narrow ? placeFloating(note, { w: PANEL_WIDTH, h: barSize.h + 6 + panelHeight }, bounds) : null;
        // Sem espaço ao lado da nota (painel da etapa aberto, tela baixa): painel encaixado na lateral
        // do mapa, por cima do painel da etapa, do lado que não cobre a nota. Folha inferior só no celular.
        let dock: { left: number; top: number; height: number } | null = null;
        if (appearanceOpen && !narrow && !unitPlace) {
          const canvas = anchor.current?.closest(".flx-canvas")?.getBoundingClientRect() ?? new DOMRect(0, 0, innerWidth, innerHeight);
          const top = canvas.top + 8;
          const height = Math.min(canvas.height - 16, PANEL_MAX_HEIGHT + 80);
          const right = canvas.right - 8 - PANEL_WIDTH;
          const coversNote = note.right > right && note.left < right + PANEL_WIDTH;
          dock = { left: coversNote ? canvas.left + 8 : right, top, height };
        }
        const next = {
          unit: unitPlace,
          bar: placeFloating(note, barSize, bounds) ?? { left: bounds.left, top: bounds.top },
          dock,
          sheet: appearanceOpen && narrow,
          hidden: !visible,
          panelHeight
        };
        setPlace((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
      }
      frame = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [anchor, appearanceOpen]);

  const closeAppearance = (restoreFocus: boolean) => {
    store.flush(entry.id);
    interaction.setAppearance(null);
    if (restoreFocus) requestAnimationFrame(() => paletteRef.current?.focus({ preventScroll: true }));
  };

  // Ao abrir a aparência, desliza o mapa para a nota e o painel caberem juntos; se não houver
  // largura para os dois, só traz a nota para a vista (o painel encaixa na lateral).
  useEffect(() => {
    if (!appearanceOpen || window.matchMedia(SHEET_QUERY).matches) return;
    const note = anchor.current?.getBoundingClientRect();
    const bounds = mapBounds(anchor.current);
    const fits = note && bounds.right - bounds.left >= note.width + PANEL_WIDTH + 48;
    ui.onReveal?.(entry.id, fits ? PANEL_WIDTH + 16 : 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appearanceOpen, entry.id]);

  const bar = (
    <div className="flex items-center gap-0.5 rounded-xl border border-slate-200 bg-white p-1 shadow-lift" role="toolbar" aria-label="Ferramentas da nota">
      {editing ? (
        <BarButton label="Concluir escrita" onClick={() => interaction.stopEdit()}>
          <Check className="h-4 w-4" />
        </BarButton>
      ) : (
        <BarButton label="Escrever na nota" onClick={() => interaction.startEdit(entry.id)}>
          <Pencil className="h-4 w-4" />
        </BarButton>
      )}
      <BarButton
        label="Aparência da nota"
        buttonRef={paletteRef}
        expanded={appearanceOpen}
        onClick={() => (appearanceOpen ? closeAppearance(false) : interaction.setAppearance(entry.id))}
      >
        <Palette className="h-4 w-4" />
      </BarButton>
      <BarButton
        label={collapsed ? "Expandir nota" : "Recolher nota"}
        onClick={() => store.edit(entry.id, { collapsed: !collapsed }, { immediate: true })}
      >
        {collapsed ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
      </BarButton>
      <span className="mx-0.5 h-5 w-px bg-slate-200" aria-hidden="true" />
      <BarButton label="Excluir nota" danger pressed={confirming} onClick={() => interaction.setConfirm(confirming ? null : entry.id)}>
        <Trash2 className="h-4 w-4" />
      </BarButton>
    </div>
  );

  const confirm = confirming && (
    <div className="mt-1.5 rounded-xl border border-slate-200 bg-white shadow-lift">
      <DeleteConfirm
        onConfirm={() => {
          interaction.clear();
          store.remove(entry.id);
        }}
        onCancel={() => interaction.setConfirm(null)}
      />
    </div>
  );

  const panel = appearanceOpen && (
    <AppearancePanel
      entry={entry}
      store={store}
      styleAvailable={ui.snapshot.styleAvailable}
      showSize
      onClose={closeAppearance}
      measureHeight={measureHeight}
    />
  );

  // Com a aparência ao lado da nota, barra e painel formam um bloco; encaixado ou em folha, a barra fica na nota.
  const inUnit = appearanceOpen && Boolean(place.unit);
  const anchorPlace = inUnit ? place.unit : place.bar;
  const keep = (event: { stopPropagation: () => void }) => event.stopPropagation();
  return createPortal(
    <div data-note-ui={entry.id} onPointerDown={keep} onKeyDown={keep} onDoubleClick={keep} onWheel={keep}>
      <div
        className="fixed z-[80] flex flex-col items-center"
        style={{
          left: anchorPlace?.left ?? -9999,
          top: anchorPlace?.top ?? -9999,
          width: inUnit ? PANEL_WIDTH : undefined,
          visibility: place.hidden || !anchorPlace ? "hidden" : "visible"
        }}
      >
        <div ref={barRef} className="flex w-max flex-col items-center">
          {bar}
          {confirm}
        </div>
        {inUnit && (
          <div
            className="flx-pop mt-1.5 flex w-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lift"
            style={{ maxHeight: place.panelHeight }}
          >
            {panel}
          </div>
        )}
      </div>
      {place.dock && (
        <div
          className="flx-pop fixed z-[85] flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lift"
          style={{ left: place.dock.left, top: place.dock.top, width: PANEL_WIDTH, maxHeight: place.dock.height }}
        >
          {panel}
        </div>
      )}
      {place.sheet && (
        <div className="flx-panel-in fixed inset-x-2 bottom-2 z-[85] mx-auto flex max-h-[min(72vh,600px)] max-w-[440px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lift">
          {panel}
        </div>
      )}
    </div>,
    document.body
  );
}

/* ---------- Nota no mapa ---------- */

const MOVE_THRESHOLD = 5;
const TIP_KEY = "flx-notes-tip-dismissed";

type Corner = "nw" | "ne" | "sw" | "se";

interface Gesture {
  kind: "move" | "resize";
  pointer: number;
  x: number;
  y: number;
  moved: boolean;
  corner?: Corner;
  origin: { x: number; y: number; width: number; height: number };
  target: Element;
}

function MapNote({
  entry,
  ui,
  position,
  scale,
  showTip,
  onDismissTip
}: {
  entry: NoteEntry;
  ui: NotesUi;
  position: { x: number; y: number };
  scale: number;
  showTip: boolean;
  onDismissTip: () => void;
}) {
  const store = ui.store!;
  const { interaction } = ui;
  const labelId = useId();
  const hintId = useId();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const paperRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const paletteRef = useRef<HTMLButtonElement>(null);
  const gesture = useRef<Gesture | null>(null);
  const [preview, setPreview] = useState<{ x: number; y: number; width: number; height: number | null } | null>(null);
  const { draft } = entry;
  const selected = interaction.selectedId === entry.id;
  const editing = interaction.editingId === entry.id;
  const collapsed = draft.collapsed;
  const look = resolveLook(draft);
  const textCss = textStyleCss(draft.style, look.ink);
  const nodeTitle = draft.nodeId ? ui.nodeTitle(draft.nodeId) : undefined;

  const measureHeight = useCallback(() => {
    const height = paperRef.current?.getBoundingClientRect().height ?? 0;
    return Math.max(NOTE_MIN_HEIGHT, Math.min(NOTE_MAX_HEIGHT, height / scale || autoMinHeight(draft.width)));
  }, [scale, draft.width]);

  /** Cancela o gesto em curso: volta ao lugar anterior e não grava nada. */
  const cancelGesture = useCallback(() => {
    const current = gesture.current;
    if (!current) return;
    gesture.current = null;
    if (current.target.hasPointerCapture?.(current.pointer)) current.target.releasePointerCapture(current.pointer);
    setPreview(null);
  }, []);

  useEffect(() => {
    window.addEventListener("blur", cancelGesture);
    return () => {
      window.removeEventListener("blur", cancelGesture);
      gesture.current = null;
    };
  }, [cancelGesture]);

  // Esc durante um arraste cancela o gesto antes de qualquer outra camada.
  useEffect(() => {
    if (!preview) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !gesture.current) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      cancelGesture();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [preview, cancelGesture]);

  // Roda do mouse rola a nota longa em vez de aproximar o mapa.
  useEffect(() => {
    const element = contentRef.current;
    if (!element) return;
    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey) return;
      const canScroll = element.scrollHeight > element.clientHeight + 1;
      if (!canScroll) return;
      const atTop = element.scrollTop <= 0 && event.deltaY < 0;
      const atBottom = element.scrollTop + element.clientHeight >= element.scrollHeight - 1 && event.deltaY > 0;
      if (!atTop && !atBottom) event.stopPropagation();
    };
    element.addEventListener("wheel", onWheel);
    return () => element.removeEventListener("wheel", onWheel);
  }, []);

  function begin(event: ReactPointerEvent<HTMLElement>, kind: Gesture["kind"], corner?: Corner) {
    const target = event.currentTarget;
    target.setPointerCapture(event.pointerId);
    gesture.current = {
      kind,
      pointer: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      moved: false,
      corner,
      origin: { x: draft.x, y: draft.y, width: draft.width, height: draft.height ?? measureHeight() },
      target
    };
  }

  function onPaperPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    event.stopPropagation();
    if (event.button !== 0 && event.pointerType === "mouse") return;
    const target = event.target as Element;
    // Em escrita, arrastar no texto seleciona texto; a faixa de cola continua movendo.
    if (editing && !target.closest("[data-note-glue]")) return;
    event.preventDefault();
    paperRef.current?.focus({ preventScroll: true });
    begin(event, "move");
  }

  function onCornerPointerDown(event: ReactPointerEvent<HTMLSpanElement>, corner: Corner) {
    event.stopPropagation();
    if (event.button !== 0 && event.pointerType === "mouse") return;
    event.preventDefault();
    begin(event, "resize", corner);
  }

  function nextGeometry(current: Gesture, dx: number, dy: number) {
    const { origin } = current;
    if (current.kind === "move") {
      const moved = movedBy(origin, dx, dy, scale);
      return { x: moved.x, y: moved.y, width: origin.width, height: draft.height };
    }
    const west = current.corner === "nw" || current.corner === "sw";
    const north = current.corner === "nw" || current.corner === "ne";
    const size = resizedBy({ width: origin.width, height: origin.height }, west ? -dx : dx, north ? -dy : dy, scale);
    const height = size.height ?? origin.height;
    return {
      width: size.width,
      height,
      x: Math.round(west ? origin.x + (origin.width - size.width) : origin.x),
      y: Math.round(north ? origin.y + (origin.height - height) : origin.y)
    };
  }

  function onPointerMove(event: ReactPointerEvent<HTMLElement>) {
    const current = gesture.current;
    if (!current || current.pointer !== event.pointerId) return;
    if (event.pointerType === "mouse" && !(event.buttons & 1)) return finish(event);
    const dx = event.clientX - current.x;
    const dy = event.clientY - current.y;
    if (!current.moved) {
      if (Math.hypot(dx, dy) < MOVE_THRESHOLD) return;
      current.moved = true;
      if (current.kind === "move") onDismissTip();
    }
    setPreview(nextGeometry(current, dx, dy));
  }

  function finish(event: ReactPointerEvent<HTMLElement>) {
    const current = gesture.current;
    if (!current || current.pointer !== event.pointerId) return;
    gesture.current = null;
    if (current.target.hasPointerCapture?.(event.pointerId)) current.target.releasePointerCapture(event.pointerId);
    setPreview(null);
    if (!current.moved) {
      // Um clique, sem arraste: seleciona (e não alterna a escrita).
      if (current.kind === "move" && !editing) interaction.select(entry.id);
      return;
    }
    const next = nextGeometry(current, event.clientX - current.x, event.clientY - current.y);
    // Uma gravação por gesto, ao soltar.
    store.edit(
      entry.id,
      current.kind === "move" ? { x: next.x, y: next.y } : { x: next.x, y: next.y, width: next.width, height: next.height },
      { immediate: true }
    );
    interaction.select(entry.id);
  }

  function onPaperKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget) return;
    if (event.key === "Enter") {
      event.preventDefault();
      event.stopPropagation();
      interaction.startEdit(entry.id);
      return;
    }
    const step = event.shiftKey ? 40 : 8;
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step]
    };
    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    event.stopPropagation();
    store.edit(entry.id, { x: draft.x + move[0], y: draft.y + move[1] });
  }

  const left = preview ? position.x + (preview.x - draft.x) : position.x;
  const top = preview ? position.y + (preview.y - draft.y) : position.y;
  const width = preview?.width ?? draft.width;
  const fixedHeight = collapsed ? null : preview?.height ?? draft.height;
  const minHeight = collapsed || fixedHeight !== null ? undefined : autoMinHeight(width);
  const dragging = Boolean(preview);
  const handle = Math.max(8, 11 / scale);

  return (
    <div
      ref={wrapperRef}
      data-flx-note={entry.id}
      className="absolute"
      style={{ left, top, width, zIndex: selected || dragging ? 8 : 5 }}
      onPointerDown={(event) => event.stopPropagation()}
    >
      <div
        ref={paperRef}
        role="group"
        tabIndex={0}
        aria-roledescription="nota pessoal"
        aria-labelledby={labelId}
        aria-describedby={hintId}
        onPointerDown={onPaperPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={finish}
        onPointerCancel={cancelGesture}
        onLostPointerCapture={cancelGesture}
        onDoubleClick={(event) => {
          if ((event.target as Element).closest("textarea")) return;
          interaction.startEdit(entry.id);
        }}
        onKeyDown={onPaperKeyDown}
        className={`flx-note-paper group/note relative flex flex-col overflow-hidden rounded-[3px] ${
          look.transparent ? "flx-note-paper--clear" : ""
        } ${selected ? "flx-note-paper--selected" : ""} ${editing ? "flx-note-paper--editing" : ""} ${
          dragging ? "cursor-grabbing" : editing ? "" : "cursor-grab"
        }`}
        style={
          {
            "--flx-paper": look.paper,
            "--flx-glue": look.glue,
            "--flx-ink": look.ink,
            height: fixedHeight ?? undefined,
            minHeight,
            // Altura automática cresce com o texto até o limite; depois rola por dentro.
            maxHeight: collapsed ? undefined : NOTE_MAX_HEIGHT
          } as CSSProperties
        }
      >
        <span id={labelId} className="sr-only">
          {`Minha nota${nodeTitle ? `, vinculada a ${nodeTitle}` : ""}: ${notePreview(draft.text, 80)}`}
        </span>
        <span id={hintId} className="sr-only">
          Enter para escrever. Setas movem a nota. Esc sai da escrita e da seleção.
        </span>
        <div data-note-glue className={`flx-note-glue shrink-0 ${editing ? "cursor-grab" : ""}`} aria-hidden="true" />
        <div
          ref={contentRef}
          className="flx-note-scroll flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-4 pb-4 pt-2"
        >
          {collapsed ? (
            <p className="truncate" style={{ ...textCss, fontSize: Math.min(textCss.fontSize as number, 20) }}>
              {notePreview(draft.text, 60)}
            </p>
          ) : editing ? (
            <div className="my-auto w-full">
              <NoteTextarea entry={entry} store={store} labelId={labelId} autoFocus textCss={textCss} />
            </div>
          ) : (
            <div className="my-auto w-full whitespace-pre-wrap break-words" style={textCss}>
              {draft.text || <span className="opacity-45">Clique duas vezes para escrever</span>}
            </div>
          )}
        </div>
      </div>

      {selected && !collapsed && !editing &&
        (["nw", "ne", "sw", "se"] as const).map((corner) => (
          <span
            key={corner}
            data-note-handle
            aria-hidden="true"
            onPointerDown={(event) => onCornerPointerDown(event, corner)}
            onPointerMove={onPointerMove}
            onPointerUp={finish}
            onPointerCancel={cancelGesture}
            onLostPointerCapture={cancelGesture}
            className="flx-note-handle absolute touch-none"
            style={{
              width: handle,
              height: handle,
              left: corner.endsWith("w") ? -handle / 2 : undefined,
              right: corner.endsWith("e") ? -handle / 2 : undefined,
              top: corner.startsWith("n") ? -handle / 2 : undefined,
              bottom: corner.startsWith("s") ? -handle / 2 : undefined,
              cursor: corner === "nw" || corner === "se" ? "nwse-resize" : "nesw-resize",
              borderWidth: Math.max(1, 1.5 / scale)
            }}
          />
        ))}

      <div className="absolute left-0 top-full w-full min-w-[220px]" style={{ transform: `scale(${1 / scale})`, transformOrigin: "top left" }}>
        <NoteAlerts entry={entry} store={store} />
        {showTip && editing && (
          <div className="flx-pop mt-2 inline-flex items-center gap-2 rounded-lg bg-ink px-2.5 py-1.5 text-xs text-white shadow-lift">
            Arraste para mover · clique duas vezes para escrever
            <button
              type="button"
              aria-label="Dispensar dica"
              onClick={onDismissTip}
              className="grid h-5 w-5 place-items-center rounded text-white/80 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      {selected && !dragging && (
        <NoteFloatingUi entry={entry} ui={ui} anchor={paperRef} paletteRef={paletteRef} measureHeight={measureHeight} />
      )}
    </div>
  );
}

/**
 * Fecha camadas da nota ativa: clique ou toque fora (fase de captura) e Esc, uma camada por vez:
 * confirmação, aparência, escrita, seleção. Não fecha o painel da etapa junto.
 */
function useNoteDismiss(ui: NotesUi) {
  const { interaction } = ui;
  const active = interaction.selectedId ?? interaction.appearanceId ?? interaction.editingId;
  useEffect(() => {
    if (!active) return;
    const inside = (target: EventTarget | null, selector: string) => target instanceof Element && Boolean(target.closest(selector));
    const onPointer = (event: PointerEvent) => {
      const id = active;
      const onNote = inside(event.target, `[data-flx-note="${id}"]`);
      const onUi = inside(event.target, `[data-note-ui="${id}"]`);
      if (onUi) return;
      if (onNote) {
        // Clique no próprio papel com a aparência aberta: fecha a aparência e segue na nota.
        if (interaction.appearanceId === id) {
          ui.store?.flush(id);
          interaction.setAppearance(null);
        }
        return;
      }
      if (interaction.editingId) ui.store?.flush(interaction.editingId);
      interaction.clear();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      const id = active;
      const focusPaper = () =>
        requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-flx-note="${id}"] [role="group"]`)?.focus({ preventScroll: true }));
      if (interaction.confirmId) interaction.setConfirm(null);
      else if (interaction.appearanceId) {
        ui.store?.flush(interaction.appearanceId);
        interaction.setAppearance(null);
        requestAnimationFrame(() =>
          document.querySelector<HTMLElement>(`[data-note-ui="${id}"] [aria-label="Aparência da nota"]`)?.focus({ preventScroll: true })
        );
      } else if (interaction.editingId) {
        ui.store?.flush(interaction.editingId);
        interaction.stopEdit();
        focusPaper();
      } else interaction.select(null);
      event.preventDefault();
      event.stopPropagation();
    };
    // Esc no document: o cancelamento de um arraste (na window) sempre vem antes.
    document.addEventListener("pointerdown", onPointer, true);
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("pointerdown", onPointer, true);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [active, interaction, ui.store]);
}

/** Camada das notas, na mesma transformação de zoom e deslocamento do mapa. */
export function MapNotesLayer({ ui, scale, hidden }: { ui: NotesUi; scale: number; hidden: boolean }) {
  const { store, snapshot, interaction } = ui;
  const [tipDismissed, setTipDismissed] = useState(() => {
    try {
      return localStorage.getItem(TIP_KEY) === "1";
    } catch {
      return false;
    }
  });
  const dismissTip = useCallback(() => {
    setTipDismissed(true);
    try {
      localStorage.setItem(TIP_KEY, "1");
    } catch {
      // Sem armazenamento local: a dica só volta na próxima visita.
    }
  }, []);

  useNoteDismiss(ui);

  // Nota criada agora abre escrevendo; nota localizada fica selecionada com foco no papel.
  useEffect(() => {
    const request = ui.focusRequest;
    if (!request) return;
    if (request.edit) interaction.startEdit(request.id);
    else interaction.select(request.id);
    const timer = window.setTimeout(() => {
      if (request.edit) return;
      document.querySelector<HTMLElement>(`[data-flx-note="${request.id}"] [role="group"]`)?.focus({ preventScroll: true });
    }, 60);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ui.focusRequest]);

  // Nota ativa excluída, ocultada ou fora do mapa: sem barra órfã.
  const ids = useMemo(() => new Set(snapshot.notes.map((entry) => entry.id)), [snapshot.notes]);
  useEffect(() => {
    const active = interaction.selectedId;
    if (!active) return;
    if (hidden || !ids.has(active)) interaction.clear();
  }, [hidden, ids, interaction]);
  useEffect(() => () => interaction.clear(), [interaction.clear]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!store || hidden) return null;
  return (
    <>
      {snapshot.notes.map((entry) => {
        const position = noteWorldPosition(entry.draft, ui.cardRect);
        if (!position) return null;
        return (
          <MapNote
            key={entry.id}
            entry={entry}
            ui={ui}
            position={position}
            scale={scale}
            showTip={!tipDismissed && ui.focusRequest?.edit === true && ui.focusRequest.id === entry.id}
            onDismissTip={dismissTip}
          />
        );
      })}
    </>
  );
}

/* ---------- Editor em linha (celular e listas) ---------- */

function InlineNote({ entry, ui, autoFocus }: { entry: NoteEntry; ui: NotesUi; autoFocus?: boolean }) {
  const store = ui.store!;
  const { interaction } = ui;
  const labelId = useId();
  const paletteRef = useRef<HTMLButtonElement>(null);
  const missingNode = entry.draft.nodeId && !ui.cardRect(entry.draft.nodeId);
  const look = resolveLook(entry.draft);
  const textCss = textStyleCss(entry.draft.style, look.ink);
  const appearanceOpen = interaction.appearanceId === entry.id;
  const confirming = interaction.confirmId === entry.id;
  const title = entry.draft.nodeId ? ui.nodeTitle(entry.draft.nodeId) ?? "etapa indisponível" : "livre";

  const closeAppearance = (restoreFocus: boolean) => {
    store.flush(entry.id);
    interaction.setAppearance(null);
    if (restoreFocus) requestAnimationFrame(() => paletteRef.current?.focus({ preventScroll: true }));
  };

  // Esc e toque fora fecham a folha de aparência (uma camada por vez).
  useEffect(() => {
    if (!appearanceOpen && !confirming) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      if (confirming) interaction.setConfirm(null);
      else closeAppearance(true);
    };
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Element | null;
      if (target?.closest(`[data-note-ui="${entry.id}"], #flx-note-${entry.id}`)) return;
      if (appearanceOpen) closeAppearance(false);
      if (confirming) interaction.setConfirm(null);
    };
    window.addEventListener("keydown", onKey, true);
    document.addEventListener("pointerdown", onPointer, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      document.removeEventListener("pointerdown", onPointer, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appearanceOpen, confirming, entry.id]);

  return (
    <li
      id={`flx-note-${entry.id}`}
      className={`flx-note-paper relative scroll-mt-28 overflow-hidden rounded-[3px] ${look.transparent ? "flx-note-paper--clear" : ""}`}
      style={{ "--flx-paper": look.paper, "--flx-glue": look.glue, "--flx-ink": look.ink } as CSSProperties}
    >
      <div className="flx-note-glue flex items-center justify-between gap-1.5 px-2.5 font-sans" style={{ height: "auto", color: look.ink }}>
        <span id={labelId} className="min-w-0 truncate py-1 text-[11px] font-semibold opacity-70">
          {title}
        </span>
        <span className="flex shrink-0 items-center">
          <button
            ref={paletteRef}
            type="button"
            aria-label="Aparência da nota"
            aria-expanded={appearanceOpen}
            onClick={() => (appearanceOpen ? closeAppearance(false) : interaction.setAppearance(entry.id))}
            className="grid h-8 w-8 place-items-center rounded-md opacity-75 hover:bg-black/5 hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-400"
          >
            <Palette className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Excluir nota"
            onClick={() => interaction.setConfirm(confirming ? null : entry.id)}
            className="grid h-8 w-8 place-items-center rounded-md opacity-75 hover:bg-black/5 hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-400"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </span>
      </div>
      <div className="px-3.5 pb-2.5 pt-2">
        <NoteTextarea entry={entry} store={store} labelId={labelId} autoFocus={autoFocus} textCss={textCss} />
      </div>
      {confirming && (
        <div className="border-t border-black/5 bg-white" data-note-ui={entry.id}>
          <DeleteConfirm
            onConfirm={() => {
              interaction.clear();
              store.remove(entry.id);
            }}
            onCancel={() => interaction.setConfirm(null)}
          />
        </div>
      )}
      <div className="bg-white px-2 empty:hidden">
        <NoteAlerts entry={entry} store={store} />
      </div>
      {missingNode && (
        <button
          type="button"
          onClick={() => ui.onUnlink(entry.id)}
          className="mx-3 mb-2 inline-flex items-center gap-1 font-sans text-xs font-semibold text-goodgreen-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-300"
        >
          <Link2Off className="h-3.5 w-3.5" aria-hidden="true" /> Desvincular da etapa
        </button>
      )}
      {appearanceOpen &&
        createPortal(
          <div
            data-note-ui={entry.id}
            onKeyDown={(event) => event.stopPropagation()}
            className="flx-panel-in fixed inset-x-2 bottom-2 z-[85] mx-auto flex max-h-[min(72vh,600px)] max-w-[440px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lift"
          >
            <AppearancePanel entry={entry} store={store} styleAvailable={ui.snapshot.styleAvailable} showSize={false} onClose={closeAppearance} />
          </div>,
          document.body
        )}
    </li>
  );
}

/* ---------- Seção da etapa no painel ---------- */

export function NodeNotesSection({ nodeId, ui }: { nodeId: string; ui: NotesUi }) {
  const notes = ui.snapshot.notes.filter((entry) => entry.draft.nodeId === nodeId);
  const message = availabilityMessage(ui.snapshot);
  const canWrite = ui.snapshot.availability === "ready";
  return (
    <section className="border-t border-slate-100 px-5 py-4" aria-label="Minhas anotações nesta etapa">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">Minhas anotações</h3>
        <button
          type="button"
          disabled={!canWrite}
          onClick={() => ui.onCreateForNode(nodeId)}
          className="inline-flex items-center gap-1 rounded-lg border border-goodgreen-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-goodgreen-800 transition-colors hover:bg-goodgreen-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-300 disabled:cursor-not-allowed disabled:border-slate-200 disabled:text-ink-muted"
        >
          <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Anotar nesta etapa
        </button>
      </div>
      {message ? (
        <p className="text-xs text-ink-muted">{message}</p>
      ) : ui.mode === "inline" ? (
        notes.length ? (
          <ul className="space-y-2.5">
            {notes.map((entry) => (
              <InlineNote key={entry.id} entry={entry} ui={ui} autoFocus={ui.focusRequest?.id === entry.id} />
            ))}
          </ul>
        ) : (
          <p className="text-xs text-ink-muted">Nenhuma anotação nesta etapa.</p>
        )
      ) : notes.length ? (
        <ul className="space-y-1.5">
          {notes.map((entry) => {
            const look = resolveLook(entry.draft);
            return (
              <li key={entry.id}>
                <button
                  type="button"
                  onClick={() => ui.onLocate(entry.id)}
                  className="flex w-full items-start gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-left text-sm transition-colors hover:border-goodgreen-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-300"
                >
                  <span className="mt-0.5 h-3.5 w-3.5 shrink-0 rounded-[2px] ring-1 ring-black/10" style={{ background: look.paper }} aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-ink">{notePreview(entry.draft.text)}</span>
                    <span className="block text-xs text-ink-muted">Localizar no mapa · {formatEdited(entry.editedAt)}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-xs text-ink-muted">Nenhuma anotação nesta etapa.</p>
      )}
    </section>
  );
}

/* ---------- Lista "Minhas anotações" ---------- */

function Marked({ text, marks }: { text: string; marks: Array<[number, number]> }) {
  if (!marks.length) return <>{text}</>;
  const parts: ReactNode[] = [];
  let cursor = 0;
  marks.forEach(([a, b], index) => {
    if (a > cursor) parts.push(<Fragment key={`t${index}`}>{text.slice(cursor, a)}</Fragment>);
    parts.push(
      <mark key={`m${index}`} className="rounded-sm bg-goodgreen-200/80 px-0.5 text-goodgreen-900">
        {text.slice(a, b)}
      </mark>
    );
    cursor = b;
  });
  if (cursor < text.length) parts.push(<Fragment key="rest">{text.slice(cursor)}</Fragment>);
  return <>{parts}</>;
}

export function NotesListPanel({ ui, onClose }: { ui: NotesUi; onClose?: () => void }) {
  const [query, setQuery] = useState("");
  const searchId = useId();
  const { snapshot } = ui;
  const hits = useMemo(() => searchNotes(snapshot.notes, query, ui.nodeTitle), [query, snapshot.notes, ui.nodeTitle]);
  const byId = new Map(snapshot.notes.map((entry) => [entry.id, entry]));
  const message = availabilityMessage(snapshot);
  const canWrite = snapshot.availability === "ready";

  return (
    <div
      className="flex h-full min-h-0 flex-col"
      onKeyDown={(event) => {
        if (event.key === "Escape" && onClose && !ui.interaction.appearanceId && !ui.interaction.confirmId) {
          event.stopPropagation();
          onClose();
        }
      }}
    >
      <div className="flex items-start justify-between gap-2 px-4 pb-2 pt-3">
        <h2 className="flex items-center gap-1.5 font-display text-base font-bold text-ink">
          <NotebookPen className="h-4 w-4 text-goodgreen-700" aria-hidden="true" />
          Minhas anotações
          <span className="rounded-full bg-goodgreen-100 px-1.5 py-0.5 text-xs font-semibold tabular-nums text-goodgreen-800">
            {snapshot.notes.length}
          </span>
        </h2>
        {onClose && (
          <button
            type="button"
            aria-label="Fechar minhas anotações"
            onClick={onClose}
            className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-ink-muted hover:bg-slate-100 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-300"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
      {message ? (
        <p className="px-4 pb-4 text-sm text-ink-soft">{message}</p>
      ) : (
        <>
          <div className="flex items-center gap-2 px-4 pb-2">
            <label htmlFor={searchId} className="sr-only">
              Buscar nas minhas anotações
            </label>
            <span className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" aria-hidden="true" />
              <input
                id={searchId}
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Buscar nas minhas notas"
                autoComplete="off"
                className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-8 pr-2 text-sm text-ink focus:border-goodgreen-400 focus:outline-none focus:ring-2 focus:ring-goodgreen-200"
              />
            </span>
            <button
              type="button"
              disabled={!canWrite}
              onClick={ui.onCreateFree}
              className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg bg-goodgreen-700 px-2.5 text-sm font-semibold text-white hover:bg-goodgreen-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-300 focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              <Plus className="h-4 w-4" aria-hidden="true" /> Nota livre
            </button>
          </div>
          <p className="sr-only" aria-live="polite">
            {query ? `${hits.length} ${hits.length === 1 ? "nota encontrada" : "notas encontradas"}` : ""}
          </p>
          <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
            {snapshot.notes.length === 0 ? (
              <p className="rounded-xl bg-slate-50 px-3 py-3 text-sm text-ink-soft ring-1 ring-slate-200">
                Nenhuma anotação ainda. Use “Anotar nesta etapa” no painel ou “+ Anotação” no mapa.
              </p>
            ) : hits.length === 0 ? (
              <p className="text-sm text-ink-soft">Nenhuma nota com este termo.</p>
            ) : ui.mode === "inline" ? (
              <ul className="space-y-2.5">
                {hits.map((hit) => {
                  const entry = byId.get(hit.id)!;
                  return <InlineNote key={hit.id} entry={entry} ui={ui} autoFocus={ui.focusRequest?.id === hit.id} />;
                })}
              </ul>
            ) : (
              <ul className="space-y-1.5">
                {hits.map((hit) => {
                  const entry = byId.get(hit.id)!;
                  const nodeId = entry.draft.nodeId;
                  const missing = nodeId && !ui.cardRect(nodeId);
                  const look = resolveLook(entry.draft);
                  return (
                    <li key={hit.id} className="rounded-xl border border-slate-200 bg-white">
                      <button
                        type="button"
                        disabled={Boolean(missing)}
                        onClick={() => ui.onLocate(hit.id)}
                        className="flex w-full items-start gap-2 rounded-xl px-3 py-2 text-left transition-colors hover:bg-goodgreen-50/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-300 disabled:cursor-default disabled:hover:bg-transparent"
                      >
                        <span className="mt-1 h-3.5 w-3.5 shrink-0 rounded-[2px] ring-1 ring-black/10" style={{ background: look.paper }} aria-hidden="true" />
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm text-ink">
                            <Marked text={hit.snippet} marks={hit.marks} />
                          </span>
                          <span className="mt-0.5 block text-xs text-ink-muted">
                            {nodeId ? ui.nodeTitle(nodeId) ?? "Etapa indisponível no mapa" : "Nota livre"} · {formatEdited(entry.editedAt)}
                            {entry.status === "error" || entry.status === "conflict" ? " · não salva" : ""}
                          </span>
                        </span>
                        {!missing && <Crosshair className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden="true" />}
                      </button>
                      {missing && (
                        <button
                          type="button"
                          onClick={() => ui.onUnlink(hit.id)}
                          className="mx-3 mb-2 inline-flex items-center gap-1 text-xs font-semibold text-goodgreen-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-300"
                        >
                          <Link2Off className="h-3.5 w-3.5" aria-hidden="true" /> Desvincular e mostrar no mapa
                        </button>
                      )}
                      {entry.status === "error" && (
                        <button
                          type="button"
                          onClick={() => ui.store?.retry(entry.id)}
                          className="mx-3 mb-2 inline-flex items-center gap-1 text-xs font-semibold text-goodgreen-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-300"
                        >
                          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> Tentar salvar novamente
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  );
}
