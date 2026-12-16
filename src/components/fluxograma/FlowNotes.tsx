/**
 * Minhas anotações: notas pessoais no mapa, no painel da etapa e na lista. Só o próprio usuário vê (RLS).
 * Os post-its de conexão continuam oficiais e não editáveis; estas notas ficam em camada própria.
 */
import {
  ChevronDown,
  ChevronUp,
  Crosshair,
  GripVertical,
  Link2Off,
  NotebookPen,
  Palette,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  MoveDiagonal2,
  X
} from "lucide-react";
import {
  Fragment,
  memo,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode
} from "react";
import {
  NOTE_COLORS,
  NOTE_MAX_LENGTH,
  NOTE_MIN_HEIGHT,
  formatEdited,
  movedBy,
  resizedBy,
  type NoteColor,
  type NoteDraft,
  noteWorldPosition,
  notePreview,
  searchNotes,
  type NoteEntry,
  type NoteRect,
  type NotesSnapshot,
  type NotesStore
} from "./fluxogramaNotes";

/* ---------- Aparência ---------- */

interface ColorTokens {
  label: string;
  /** Fundo do corpo e da barra superior. */
  bg: string;
  bar: string;
  border: string;
  accent: string;
}

export const NOTE_COLOR_TOKENS: Record<NoteColor, ColorTokens> = {
  verde: { label: "Verde", bg: "#f4fbf7", bar: "#e3f3ea", border: "#9fd1b4", accent: "#1f7c4e" },
  amarelo: { label: "Amarelo", bg: "#fffbeb", bar: "#fdf1c4", border: "#ecd27a", accent: "#a87f05" },
  azul: { label: "Azul", bg: "#f2f7fc", bar: "#e0ecf7", border: "#a9c7e2", accent: "#386f98" },
  rosa: { label: "Rosa", bg: "#fdf3f6", bar: "#fbe1e9", border: "#eeb1c3", accent: "#b93b63" },
  lilas: { label: "Lilás", bg: "#f7f4fd", bar: "#ebe4fa", border: "#c7b7ee", accent: "#6d4fc0" },
  cinza: { label: "Cinza", bg: "#f7f8f9", bar: "#eceff2", border: "#c9d0d6", accent: "#56626d" }
};

/** Cores da nota como variáveis CSS; com fundo transparente, só a borda e a faixa lateral ficam. */
export function noteStyleVars(draft: Pick<NoteDraft, "color" | "transparent">): CSSProperties {
  const tokens = NOTE_COLOR_TOKENS[draft.color] ?? NOTE_COLOR_TOKENS.verde;
  return {
    "--flx-note-bg": draft.transparent ? "transparent" : tokens.bg,
    "--flx-note-bar": draft.transparent ? "transparent" : tokens.bar,
    "--flx-note-border": tokens.border,
    "--flx-note-accent": tokens.accent
  } as CSSProperties;
}

const SIZE_PRESETS: Array<{ label: string; width: number }> = [
  { label: "P", width: 176 },
  { label: "M", width: 208 },
  { label: "G", width: 288 },
  { label: "GG", width: 384 }
];

function NoteAppearance({
  entry,
  store,
  showSize,
  onClose
}: {
  entry: NoteEntry;
  store: NotesStore;
  showSize: boolean;
  onClose: () => void;
}) {
  const { draft } = entry;
  const set = (patch: Partial<NoteDraft>) => store.edit(entry.id, patch, { immediate: true });
  const firstRef = useRef<HTMLButtonElement>(null);
  useEffect(() => firstRef.current?.focus({ preventScroll: true }), []);
  return (
    <div
      className="flx-pop mt-2 space-y-2.5 rounded-lg bg-white px-2.5 py-2.5 text-xs text-ink ring-1 ring-slate-200"
      role="group"
      aria-label="Aparência da nota"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.stopPropagation();
          onClose();
        }
      }}
    >
      <div>
        <p className="mb-1.5 font-semibold text-ink-soft">Cor</p>
        <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Cor da nota">
          {NOTE_COLORS.map((color, index) => {
            const tokens = NOTE_COLOR_TOKENS[color];
            const checked = draft.color === color;
            return (
              <button
                key={color}
                ref={index === 0 ? firstRef : undefined}
                type="button"
                role="radio"
                aria-checked={checked}
                aria-label={tokens.label}
                title={tokens.label}
                onClick={() => set({ color })}
                className={`relative h-6 w-6 rounded-full border-2 transition-transform before:absolute before:-inset-1 before:content-[''] hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-400 focus-visible:ring-offset-1 ${
                  checked ? "scale-110 ring-2 ring-offset-1" : ""
                }`}
                style={{ background: tokens.bar, borderColor: tokens.accent, ...(checked ? { ["--tw-ring-color" as string]: tokens.accent } : {}) }}
              />
            );
          })}
        </div>
      </div>
      <label className="flex cursor-pointer items-center justify-between gap-2 font-semibold text-ink-soft">
        Fundo transparente
        <input
          type="checkbox"
          checked={draft.transparent}
          onChange={(event) => set({ transparent: event.target.checked })}
          className="h-4 w-4 accent-goodgreen-700"
        />
      </label>
      {showSize && (
        <div>
          <p className="mb-1.5 font-semibold text-ink-soft">Tamanho</p>
          <div className="flex flex-wrap items-center gap-1.5">
            {SIZE_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                aria-pressed={draft.width === preset.width}
                aria-label={`Largura ${preset.label}`}
                onClick={() => set({ width: preset.width })}
                className="h-7 min-w-8 rounded-md border border-slate-200 px-2 font-semibold text-ink-soft hover:border-goodgreen-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-300 aria-pressed:border-goodgreen-600 aria-pressed:bg-goodgreen-50 aria-pressed:text-goodgreen-900"
              >
                {preset.label}
              </button>
            ))}
            {draft.height !== null && (
              <button
                type="button"
                onClick={() => set({ height: null })}
                className="h-7 rounded-md px-2 font-semibold text-goodgreen-800 underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-300"
              >
                Altura automática
              </button>
            )}
          </div>
          <p className="mt-1.5 text-[11px] text-ink-muted">Ou arraste o canto inferior direito da nota.</p>
        </div>
      )}
    </div>
  );
}

export interface NotesUi {
  store: NotesStore | null;
  snapshot: NotesSnapshot;
  nodeTitle: (id: string) => string | undefined;
  /** Retângulo do cartão no mapa; indefinido se a etapa não estiver no mapa. */
  cardRect: (id: string) => NoteRect | undefined;
  onCreateForNode: (nodeId: string) => void;
  onCreateFree: () => void;
  /** Leva até a nota: no mapa, enquadra; no celular, rola até o editor. */
  onLocate: (id: string) => void;
  onUnlink: (id: string) => void;
  focusRequest: { id: string; nonce: number } | null;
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

/* ---------- Estado de gravação ---------- */

function SaveState({ entry, store }: { entry: NoteEntry; store: NotesStore }) {
  let content: ReactNode;
  if (entry.status === "saved") content = <span className="text-ink-muted">Salvo</span>;
  else if (entry.status === "pending" || entry.status === "saving") content = <span className="text-ink-muted">Salvando…</span>;
  else if (entry.status === "deleting") content = <span className="text-ink-muted">Excluindo…</span>;
  else if (entry.status === "error")
    content = (
      <span className="text-goodgreen-900">
        {entry.error ?? "Não foi possível salvar"} ·{" "}
        <button
          type="button"
          onClick={() => store.retry(entry.id)}
          className="font-semibold underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-300"
        >
          tentar novamente
        </button>
      </span>
    );
  else content = null;
  return (
    <span className="text-[11px] font-medium" role="status" aria-live="polite">
      {content}
    </span>
  );
}

function ConflictBox({ entry, store }: { entry: NoteEntry; store: NotesStore }) {
  if (entry.status !== "conflict") return null;
  const deleted = !entry.conflict?.server;
  return (
    <div className="mt-2 rounded-lg bg-slate-50 px-2.5 py-2 text-xs text-ink-soft ring-1 ring-slate-200" role="alert">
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

function DeleteConfirm({ onConfirm, onCancel }: { onConfirm: () => void; onCancel: () => void }) {
  const confirmRef = useRef<HTMLButtonElement>(null);
  useEffect(() => confirmRef.current?.focus(), []);
  return (
    <div
      className="flx-pop mt-2 rounded-lg bg-white px-2.5 py-2 text-xs text-ink ring-1 ring-slate-300"
      role="alertdialog"
      aria-label="Confirmar exclusão da nota"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.stopPropagation();
          onCancel();
        }
      }}
    >
      <p className="font-semibold">Excluir esta nota? Não dá para desfazer.</p>
      <div className="mt-1.5 flex gap-1.5">
        <button
          ref={confirmRef}
          type="button"
          onClick={onConfirm}
          className="rounded-md bg-ink px-2 py-1 font-semibold text-white hover:bg-ink/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-300"
        >
          Excluir
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-md border border-slate-200 bg-white px-2 py-1 font-semibold text-ink-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-300"
        >
          Cancelar
        </button>
      </div>
    </div>
  );
}

function IconButton({
  label,
  onClick,
  children,
  pressed
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
  pressed?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      onClick={onClick}
      className="relative grid h-6 w-6 shrink-0 place-items-center rounded-md text-ink-muted transition-colors before:absolute before:-inset-1 before:content-[''] hover:bg-slate-100 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-400"
    >
      {children}
    </button>
  );
}

/** Campo de texto simples, multilinha, que cresce com o conteúdo. */
function NoteTextarea({
  entry,
  store,
  autoFocus,
  labelId,
  fill
}: {
  entry: NoteEntry;
  store: NotesStore;
  autoFocus?: boolean;
  labelId: string;
  /** Altura definida pelo usuário: o campo ocupa o espaço e rola por dentro. */
  fill?: boolean;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    if (fill) {
      element.style.height = "";
      return;
    }
    element.style.height = "auto";
    element.style.height = `${Math.min(element.scrollHeight, 220)}px`;
  }, [entry.draft.text, fill]);
  useEffect(() => {
    if (autoFocus) ref.current?.focus({ preventScroll: true });
  }, [autoFocus]);
  return (
    <textarea
      ref={ref}
      aria-labelledby={labelId}
      value={entry.draft.text}
      maxLength={NOTE_MAX_LENGTH}
      rows={2}
      placeholder="Escreva um lembrete para você"
      readOnly={entry.status === "deleting"}
      onChange={(event) => store.edit(entry.id, { text: event.target.value })}
      onBlur={() => store.flush(entry.id)}
      onKeyDown={(event) => event.stopPropagation()}
      className={`block w-full resize-none rounded-md border-0 bg-transparent px-0 py-0.5 text-[13px] leading-snug text-ink placeholder:text-ink-muted/80 focus:outline-none focus:ring-0 ${
        fill ? "min-h-0 flex-1 overflow-y-auto" : ""
      }`}
    />
  );
}

/* ---------- Nota no mapa ---------- */

const MapNote = memo(function MapNote({
  entry,
  store,
  position,
  scale,
  nodeTitle,
  autoFocus
}: {
  entry: NoteEntry;
  store: NotesStore;
  position: { x: number; y: number };
  scale: number;
  nodeTitle?: string;
  autoFocus: boolean;
}) {
  const labelId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<{ dx: number; dy: number } | null>(null);
  const [resize, setResize] = useState<{ width: number; height: number } | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [styling, setStyling] = useState(false);
  const start = useRef<{ x: number; y: number; pointer: number } | null>(null);
  const resizeStart = useRef<{ x: number; y: number; pointer: number; width: number; height: number } | null>(null);
  const { draft } = entry;
  const collapsed = draft.collapsed;
  const transparent = draft.transparent;

  function onHandleDown(event: ReactPointerEvent<HTMLButtonElement>) {
    event.stopPropagation();
    if (event.button !== 0 && event.pointerType === "mouse") return;
    event.currentTarget.setPointerCapture(event.pointerId);
    start.current = { x: event.clientX, y: event.clientY, pointer: event.pointerId };
    setDrag({ dx: 0, dy: 0 });
  }
  function onHandleMove(event: ReactPointerEvent<HTMLButtonElement>) {
    if (!start.current || start.current.pointer !== event.pointerId) return;
    setDrag({ dx: event.clientX - start.current.x, dy: event.clientY - start.current.y });
  }
  function onHandleUp(event: ReactPointerEvent<HTMLButtonElement>) {
    if (!start.current || start.current.pointer !== event.pointerId) return;
    const dx = event.clientX - start.current.x;
    const dy = event.clientY - start.current.y;
    start.current = null;
    setDrag(null);
    // Grava uma vez, ao soltar, na escala atual do mapa.
    if (Math.abs(dx) + Math.abs(dy) > 1) store.edit(entry.id, movedBy(draft, dx, dy, scale), { immediate: true });
  }
  function onHandleKey(event: ReactKeyboardEvent<HTMLButtonElement>) {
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

  /** Altura atual em unidades do mapa: a definida ou a medida na tela. */
  function currentHeight() {
    if (draft.height !== null) return draft.height;
    const measured = rootRef.current?.getBoundingClientRect().height ?? NOTE_MIN_HEIGHT * scale;
    return Math.max(NOTE_MIN_HEIGHT, measured / scale);
  }
  function onResizeDown(event: ReactPointerEvent<HTMLButtonElement>) {
    event.stopPropagation();
    if (event.button !== 0 && event.pointerType === "mouse") return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const height = currentHeight();
    resizeStart.current = { x: event.clientX, y: event.clientY, pointer: event.pointerId, width: draft.width, height };
    setResize({ width: draft.width, height });
  }
  function onResizeMove(event: ReactPointerEvent<HTMLButtonElement>) {
    const origin = resizeStart.current;
    if (!origin || origin.pointer !== event.pointerId) return;
    const next = resizedBy(origin, event.clientX - origin.x, event.clientY - origin.y, scale);
    setResize({ width: next.width, height: next.height ?? origin.height });
  }
  function onResizeUp(event: ReactPointerEvent<HTMLButtonElement>) {
    const origin = resizeStart.current;
    if (!origin || origin.pointer !== event.pointerId) return;
    const next = resizedBy(origin, event.clientX - origin.x, event.clientY - origin.y, scale);
    resizeStart.current = null;
    setResize(null);
    // Grava uma vez, ao soltar.
    if (next.width !== draft.width || next.height !== draft.height) store.edit(entry.id, next, { immediate: true });
  }
  function onResizeKey(event: ReactKeyboardEvent<HTMLButtonElement>) {
    const step = event.shiftKey ? 40 : 8;
    const deltas: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step]
    };
    const delta = deltas[event.key];
    if (!delta) return;
    event.preventDefault();
    event.stopPropagation();
    const next = resizedBy({ width: draft.width, height: currentHeight() }, delta[0], delta[1], 1);
    store.edit(entry.id, delta[1] === 0 ? { width: next.width } : next);
  }

  const offsetX = drag ? drag.dx / scale : 0;
  const offsetY = drag ? drag.dy / scale : 0;
  const width = resize?.width ?? draft.width;
  const fixedHeight = collapsed ? null : resize?.height ?? draft.height;

  return (
    <div
      ref={rootRef}
      data-flx-note={entry.id}
      role="group"
      aria-labelledby={labelId}
      className={`flx-pop absolute flex flex-col rounded-xl border border-l-4 text-left ${transparent ? "" : "shadow-lift"} ${
        drag || resize ? "opacity-95 ring-2 ring-goodgreen-300" : ""
      } ${drag ? "cursor-grabbing" : ""}`}
      style={{
        ...noteStyleVars(draft),
        background: "var(--flx-note-bg)",
        borderColor: "var(--flx-note-border)",
        borderLeftColor: "var(--flx-note-accent)",
        left: position.x + offsetX,
        top: position.y + offsetY,
        width,
        height: fixedHeight ?? undefined,
        zIndex: drag || resize ? 6 : 5
      }}
      onPointerDown={(event) => event.stopPropagation()}
    >
      <div
        className={`flex shrink-0 items-center gap-1 rounded-tr-[10px] px-1.5 py-1 ${transparent ? "" : "border-b border-black/5"}`}
        style={{ background: "var(--flx-note-bar)" }}
      >
        <button
          type="button"
          aria-label="Mover nota. Use as setas do teclado para mover."
          title="Arraste para mover"
          onPointerDown={onHandleDown}
          onPointerMove={onHandleMove}
          onPointerUp={onHandleUp}
          onPointerCancel={onHandleUp}
          onKeyDown={onHandleKey}
          onBlur={() => store.flush(entry.id)}
          className="relative grid h-6 w-5 shrink-0 cursor-grab touch-none place-items-center rounded-md text-ink-muted before:absolute before:-inset-1 before:content-[''] hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-400"
        >
          <GripVertical className="h-4 w-4" aria-hidden="true" />
        </button>
        <Pencil className="h-3.5 w-3.5 shrink-0" style={{ color: "var(--flx-note-accent)" }} aria-hidden="true" />
        <span id={labelId} className="min-w-0 flex-1 truncate text-[11px] font-semibold text-ink">
          Minha nota{nodeTitle ? ` · ${nodeTitle}` : ""}
        </span>
        <IconButton label="Aparência da nota" pressed={styling} onClick={() => setStyling((value) => !value)}>
          <Palette className="h-3.5 w-3.5" />
        </IconButton>
        <IconButton label={collapsed ? "Expandir nota" : "Recolher nota"} onClick={() => store.edit(entry.id, { collapsed: !collapsed }, { immediate: true })}>
          {collapsed ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
        </IconButton>
        <IconButton label="Excluir nota" onClick={() => setConfirming(true)}>
          <Trash2 className="h-3.5 w-3.5" />
        </IconButton>
      </div>
      <div className={`flex min-h-0 flex-1 flex-col px-2.5 pb-2 pt-1.5 ${fixedHeight !== null ? "overflow-hidden" : ""}`}>
        {collapsed ? (
          <p className="truncate text-[12px] text-ink-soft">{notePreview(draft.text, 60)}</p>
        ) : (
          <NoteTextarea entry={entry} store={store} autoFocus={autoFocus} labelId={labelId} fill={fixedHeight !== null} />
        )}
        <div className="mt-1 flex shrink-0 items-center pr-4">
          <SaveState entry={entry} store={store} />
        </div>
        {styling && <NoteAppearance entry={entry} store={store} showSize onClose={() => setStyling(false)} />}
        <ConflictBox entry={entry} store={store} />
        {confirming && (
          <DeleteConfirm
            onConfirm={() => {
              setConfirming(false);
              store.remove(entry.id);
            }}
            onCancel={() => setConfirming(false)}
          />
        )}
      </div>
      {!collapsed && (
        <button
          type="button"
          aria-label="Redimensionar nota. Use as setas do teclado para mudar largura e altura."
          title="Arraste para redimensionar"
          onPointerDown={onResizeDown}
          onPointerMove={onResizeMove}
          onPointerUp={onResizeUp}
          onPointerCancel={onResizeUp}
          onKeyDown={onResizeKey}
          onBlur={() => store.flush(entry.id)}
          className="absolute -bottom-px -right-px grid h-5 w-5 cursor-nwse-resize touch-none place-items-center rounded-br-xl text-ink-muted/70 before:absolute before:-inset-1.5 before:content-[''] hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-400"
        >
          <MoveDiagonal2 className="h-3 w-3" aria-hidden="true" />
        </button>
      )}
    </div>
  );
});

/** Camada das notas, na mesma transformação de zoom e deslocamento do mapa. */
export function MapNotesLayer({ ui, scale, hidden }: { ui: NotesUi; scale: number; hidden: boolean }) {
  const { store, snapshot } = ui;
  const [autoFocusId, setAutoFocusId] = useState<string | null>(null);
  useEffect(() => {
    if (ui.focusRequest) setAutoFocusId(ui.focusRequest.id);
  }, [ui.focusRequest]);
  useEffect(() => {
    if (!ui.focusRequest) return;
    // Nota já existente: leva o foco ao campo depois do enquadramento.
    const timer = window.setTimeout(() => {
      const note = document.querySelector<HTMLElement>(`[data-flx-note="${ui.focusRequest!.id}"]`);
      // Texto primeiro; nota recolhida recebe o foco na alça de mover.
      (note?.querySelector<HTMLElement>("textarea") ?? note?.querySelector<HTMLElement>("button"))?.focus({ preventScroll: true });
    }, 60);
    return () => window.clearTimeout(timer);
  }, [ui.focusRequest]);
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
            store={store}
            position={position}
            scale={scale}
            nodeTitle={entry.draft.nodeId ? ui.nodeTitle(entry.draft.nodeId) : undefined}
            autoFocus={autoFocusId === entry.id}
          />
        );
      })}
    </>
  );
}

/* ---------- Editor em linha (celular e listas) ---------- */

function InlineNote({ entry, ui, autoFocus }: { entry: NoteEntry; ui: NotesUi; autoFocus?: boolean }) {
  const store = ui.store!;
  const labelId = useId();
  const [confirming, setConfirming] = useState(false);
  const [styling, setStyling] = useState(false);
  const missingNode = entry.draft.nodeId && !ui.cardRect(entry.draft.nodeId);
  return (
    <li
      id={`flx-note-${entry.id}`}
      className={`scroll-mt-28 rounded-xl border border-l-4 px-3 py-2 ${entry.draft.transparent ? "" : "shadow-sm"}`}
      style={{
        ...noteStyleVars(entry.draft),
        background: "var(--flx-note-bg)",
        borderColor: "var(--flx-note-border)",
        borderLeftColor: "var(--flx-note-accent)"
      }}
    >
      <div className="flex items-center gap-1.5">
        <Pencil className="h-3.5 w-3.5 shrink-0" style={{ color: "var(--flx-note-accent)" }} aria-hidden="true" />
        <span id={labelId} className="min-w-0 flex-1 truncate text-xs font-semibold text-ink">
          Minha nota{entry.draft.nodeId ? ` · ${ui.nodeTitle(entry.draft.nodeId) ?? "etapa indisponível"}` : " · livre"}
        </span>
        <IconButton label="Aparência da nota" pressed={styling} onClick={() => setStyling((value) => !value)}>
          <Palette className="h-3.5 w-3.5" />
        </IconButton>
        <IconButton label="Excluir nota" onClick={() => setConfirming(true)}>
          <Trash2 className="h-3.5 w-3.5" />
        </IconButton>
      </div>
      <div className="mt-1">
        <NoteTextarea entry={entry} store={store} autoFocus={autoFocus} labelId={labelId} />
      </div>
      <div className="mt-1">
        <SaveState entry={entry} store={store} />
      </div>
      {styling && <NoteAppearance entry={entry} store={store} showSize={false} onClose={() => setStyling(false)} />}
      {missingNode && (
        <button
          type="button"
          onClick={() => ui.onUnlink(entry.id)}
          className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-goodgreen-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-300"
        >
          <Link2Off className="h-3.5 w-3.5" aria-hidden="true" /> Desvincular da etapa
        </button>
      )}
      <ConflictBox entry={entry} store={store} />
      {confirming && (
        <DeleteConfirm
          onConfirm={() => {
            setConfirming(false);
            store.remove(entry.id);
          }}
          onCancel={() => setConfirming(false)}
        />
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
          <ul className="space-y-2">
            {notes.map((entry) => (
              <InlineNote key={entry.id} entry={entry} ui={ui} autoFocus={ui.focusRequest?.id === entry.id} />
            ))}
          </ul>
        ) : (
          <p className="text-xs text-ink-muted">Nenhuma anotação nesta etapa.</p>
        )
      ) : notes.length ? (
        <ul className="space-y-1.5">
          {notes.map((entry) => (
            <li key={entry.id}>
              <button
                type="button"
                onClick={() => ui.onLocate(entry.id)}
                className="flex w-full items-start gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-left text-sm transition-colors hover:border-goodgreen-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-300"
              >
                <Pencil className="mt-0.5 h-3.5 w-3.5 shrink-0 text-goodgreen-700" aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-ink">{notePreview(entry.draft.text)}</span>
                  <span className="block text-xs text-ink-muted">Localizar no mapa · {formatEdited(entry.editedAt)}</span>
                </span>
              </button>
            </li>
          ))}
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
    <div className="flex h-full min-h-0 flex-col" onKeyDown={(event) => {
      if (event.key === "Escape" && onClose) {
        event.stopPropagation();
        onClose();
      }
    }}>
      <div className="flex items-start justify-between gap-2 px-4 pb-2 pt-3">
        <div>
          <h2 className="flex items-center gap-1.5 font-display text-base font-bold text-ink">
            <NotebookPen className="h-4 w-4 text-goodgreen-700" aria-hidden="true" />
            Minhas anotações
            <span className="rounded-full bg-goodgreen-100 px-1.5 py-0.5 text-xs font-semibold tabular-nums text-goodgreen-800">
              {snapshot.notes.length}
            </span>
          </h2>
        </div>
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
              <ul className="space-y-2">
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
                  return (
                    <li key={hit.id} className="rounded-xl border border-slate-200 bg-white">
                      <button
                        type="button"
                        disabled={Boolean(missing)}
                        onClick={() => ui.onLocate(hit.id)}
                        className="flex w-full items-start gap-2 rounded-xl px-3 py-2 text-left transition-colors hover:bg-goodgreen-50/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-300 disabled:cursor-default disabled:hover:bg-transparent"
                      >
                        <Pencil className="mt-0.5 h-3.5 w-3.5 shrink-0 text-goodgreen-700" aria-hidden="true" />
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
