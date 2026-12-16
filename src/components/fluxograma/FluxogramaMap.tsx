import { Crosshair, Maximize2, Minus, Plus } from "lucide-react";
import {
  Fragment,
  forwardRef,
  memo,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode
} from "react";
import { FlowCard, FlowNote, type ItemMotion, type NodeStatus, type ZoomTier } from "./FlowMapItems";
import { AGENT_BADGES } from "./fluxogramaData";
import { getFlowLayout, type Rect } from "./fluxogramaLayout";
import { cardLinksForNode } from "./fluxogramaLinks";
import type { Selection } from "./fluxogramaState";
import type { ResolvedFlow } from "./fluxogramaTypes";
import { prefersReducedMotion } from "./fluxogramaUi";

export interface Viewport {
  x: number;
  y: number;
  s: number;
}

export interface FluxogramaMapHandle {
  fit: () => void;
  focusRect: (rect: Rect, options?: { minScale?: number; maxScale?: number; keepScale?: boolean }) => void;
  focusNode: (id: string, options?: { keepScale?: boolean }) => void;
  focusEdge: (id: string) => void;
  zoomBy: (factor: number) => void;
  getViewport: () => Viewport;
  setViewport: (viewport: Viewport) => void;
  /** Enquadra origem e chegada de um trajeto sem perder o contexto da bifurcação. */
  focusTrail: (origin: string, targets: string[]) => void;
  /** Centro da área visível em coordenadas do mapa. */
  visibleCenter: () => { x: number; y: number };
}

/** Trajeto recém-escolhido no percurso: origem → linha → post-it → seta → chegada. */
export interface TrailMotion {
  origin: string;
  edges: string[];
  targets: string[];
  nonce: number;
}

const MIN_SCALE = 0.1;
const MAX_SCALE = 1.6;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

function tierFor(scale: number): ZoomTier {
  if (scale < 0.5) return "far";
  if (scale < 0.7) return "mid";
  return "near";
}

interface MapProps {
  flow: ResolvedFlow;
  selection: Selection;
  nodeStatus: Map<string, NodeStatus>;
  takenEdges: Set<string>;
  nextEdges: Set<string>;
  flash: { kind: "node" | "edge"; id: string; nonce: number } | null;
  /** Largura coberta pelo painel à direita, para manter o ponto selecionado visível. */
  rightInset: number;
  onSelect: (selection: Selection) => void;
  overlay?: ReactNode;
  /** Controles extras na barra do mapa, como "+ Anotação". */
  toolbar?: ReactNode;
  /** Camada pessoal desenhada na mesma transformação do mapa. */
  renderLayer?: (viewport: Viewport) => ReactNode;
  trail: TrailMotion | null;
  /** Aparição breve dos blocos visíveis, só na primeira abertura do mapa. */
  animateEntrance: boolean;
  onEntranceDone: () => void;
}

const layout = getFlowLayout();

export const FluxogramaMap = forwardRef<FluxogramaMapHandle, MapProps>(function FluxogramaMap(
  { flow, selection, nodeStatus, takenEdges, nextEdges, flash, rightInset, onSelect, overlay, toolbar, renderLayer, trail, animateEntrance, onEntranceDone },
  ref
) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [viewport, setViewportState] = useState<Viewport>({ x: 0, y: 0, s: 1 });
  const [animating, setAnimating] = useState(false);
  const viewportRef = useRef(viewport);
  viewportRef.current = viewport;
  const sizeRef = useRef(size);
  sizeRef.current = size;
  const insetRef = useRef(rightInset);
  insetRef.current = rightInset;
  const initialized = useRef(false);
  const [entrance, setEntrance] = useState<Map<string, number> | null>(null);
  const animTimer = useRef<number | null>(null);
  /** Enquadramento pedido antes de a área ter tamanho (ex.: ao trocar da visão geral para o mapa). */
  const pending = useRef<(() => void) | null>(null);

  const applyViewport = useCallback((next: Viewport, animate: boolean) => {
    const s = clamp(next.s, MIN_SCALE, MAX_SCALE);
    if (animTimer.current !== null) window.clearTimeout(animTimer.current);
    const shouldAnimate = animate && !prefersReducedMotion();
    setAnimating(shouldAnimate);
    if (shouldAnimate) animTimer.current = window.setTimeout(() => setAnimating(false), 480);
    setViewportState({ x: next.x, y: next.y, s });
  }, []);

  useEffect(() => () => {
    if (animTimer.current !== null) window.clearTimeout(animTimer.current);
  }, []);

  const focusRect = useCallback(
    (rect: Rect, options: { minScale?: number; maxScale?: number; keepScale?: boolean; animate?: boolean } = {}) => {
      const { w, h } = sizeRef.current;
      if (!w || !h) {
        pending.current = () => focusRect(rect, { ...options, animate: false });
        return;
      }
      const visibleW = Math.max(240, w - insetRef.current);
      const current = viewportRef.current.s;
      let s = current;
      if (!options.keepScale) {
        const fitScale = Math.min((visibleW - 80) / rect.w, (h - 120) / rect.h);
        s = clamp(Math.max(options.minScale ?? MIN_SCALE, Math.min(fitScale, 1, options.maxScale ?? 1)), MIN_SCALE, MAX_SCALE);
      }
      const cx = rect.x + rect.w / 2;
      const cy = rect.y + rect.h / 2;
      applyViewport({ x: visibleW / 2 - cx * s, y: h / 2 - cy * s, s }, options.animate ?? true);
    },
    [applyViewport]
  );

  const fit = useCallback(() => focusRect(layout.bounds, { minScale: MIN_SCALE }), [focusRect]);

  const focusNode = useCallback(
    (id: string, options: { keepScale?: boolean } = {}) => {
      const node = layout.nodes.get(id);
      if (!node) return;
      const s = viewportRef.current.s;
      // Garante leitura confortável sem ampliar demais.
      const keep = options.keepScale ?? (s >= 0.7 && s <= 1.2);
      focusRect({ x: node.rect.x - 40, y: node.rect.y - 40, w: node.rect.w + 80, h: node.rect.h + 80 }, { keepScale: keep, minScale: 0.85 });
    },
    [focusRect]
  );

  const focusEdge = useCallback(
    (id: string) => {
      const edge = layout.edges.get(id);
      if (!edge) return;
      const keep = viewportRef.current.s >= 0.7 && viewportRef.current.s <= 1.2;
      focusRect({ x: edge.noteRect.x - 60, y: edge.noteRect.y - 60, w: edge.noteRect.w + 120, h: edge.noteRect.h + 120 }, { keepScale: keep, minScale: 0.85 });
    },
    [focusRect]
  );

  const zoomAround = useCallback(
    (factor: number, point?: { x: number; y: number }, animate = false) => {
      const { w, h } = sizeRef.current;
      const current = viewportRef.current;
      const s = clamp(current.s * factor, MIN_SCALE, MAX_SCALE);
      const px = point?.x ?? (w - insetRef.current) / 2;
      const py = point?.y ?? h / 2;
      const wx = (px - current.x) / current.s;
      const wy = (py - current.y) / current.s;
      applyViewport({ x: px - wx * s, y: py - wy * s, s }, animate);
    },
    [applyViewport]
  );

  useImperativeHandle(
    ref,
    () => ({
      fit,
      focusRect,
      focusNode,
      focusEdge,
      zoomBy: (factor: number) => zoomAround(factor, undefined, true),
      getViewport: () => viewportRef.current,
      setViewport: (next: Viewport) => applyViewport(next, true),
      focusTrail: (origin: string, targets: string[]) => {
        const rects = [origin, ...targets].map((id) => layout.nodes.get(id)?.rect).filter((rect): rect is Rect => Boolean(rect));
        if (!rects.length) return;
        const x = Math.min(...rects.map((rect) => rect.x)) - 60;
        const y = Math.min(...rects.map((rect) => rect.y)) - 60;
        const union = {
          x,
          y,
          w: Math.max(...rects.map((rect) => rect.x + rect.w)) + 60 - x,
          h: Math.max(...rects.map((rect) => rect.y + rect.h)) + 60 - y
        };
        const { w, h } = sizeRef.current;
        const current = viewportRef.current;
        const visibleW = w - insetRef.current;
        const left = union.x * current.s + current.x;
        const top = union.y * current.s + current.y;
        const fits = left >= 0 && top >= 0 && left + union.w * current.s <= visibleW && top + union.h * current.s <= h;
        if (fits) return;
        // Mantém a escala atual quando possível; afasta só o necessário para ver a bifurcação.
        focusRect(union, { maxScale: current.s, minScale: Math.min(current.s, 0.55) });
      },
      visibleCenter: () => {
        const { w, h } = sizeRef.current;
        const current = viewportRef.current;
        return { x: ((w - insetRef.current) / 2 - current.x) / current.s, y: (h / 2 - current.y) / current.s };
      }
    }),
    [applyViewport, fit, focusEdge, focusNode, focusRect, zoomAround]
  );

  // Tamanho da área visível.
  useLayoutEffect(() => {
    const element = containerRef.current;
    if (!element) return;
    const measure = () => setSize({ w: element.clientWidth, h: element.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // Enquadramento inicial: primeira fase legível, sem miniatura do mapa inteiro.
  useLayoutEffect(() => {
    if (initialized.current || !size.w || !size.h) return;
    initialized.current = true;
    if (pending.current) {
      const run = pending.current;
      pending.current = null;
      run();
      return;
    }
    const first = layout.phases[0].rect;
    const s = clamp(Math.min((size.w - 64) / first.w, (size.h - 64) / first.h), 0.78, 1);
    const initial = { x: 32 - first.x * s, y: 24 - first.y * s, s };
    applyViewport(initial, false);
    if (animateEntrance && !prefersReducedMotion()) setEntrance(entranceDelays(initial, size));
    else if (animateEntrance) onEntranceDone();
  }, [animateEntrance, applyViewport, onEntranceDone, size]);

  // A entrada acontece uma vez: depois os blocos ficam estáveis ao digitar, arrastar ou salvar.
  useEffect(() => {
    if (!entrance) return;
    const timer = window.setTimeout(() => {
      setEntrance(null);
      onEntranceDone();
    }, 900);
    return () => window.clearTimeout(timer);
  }, [entrance, onEntranceDone]);

  // Roda: desloca; Ctrl/⌘ + roda ou pinça do trackpad: zoom.
  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const box = element.getBoundingClientRect();
      if (event.ctrlKey || event.metaKey) {
        zoomAround(Math.exp(-event.deltaY * 0.0025), { x: event.clientX - box.left, y: event.clientY - box.top });
      } else {
        const current = viewportRef.current;
        applyViewport({ ...current, x: current.x - event.deltaX, y: current.y - event.deltaY }, false);
      }
    };
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, [applyViewport, zoomAround]);

  // Arrastar o fundo ou os cartões sem confundir um gesto com um clique.
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const drag = useRef<{ x: number; y: number; vx: number; vy: number; moved: boolean } | null>(null);
  const pinch = useRef<{ distance: number; s: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const suppressClick = useRef(false);

  useEffect(() => {
    const reset = () => {
      pointers.current.clear();
      drag.current = null;
      pinch.current = null;
      setDragging(false);
    };
    window.addEventListener("blur", reset);
    return () => window.removeEventListener("blur", reset);
  }, []);

  function onPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    const target = event.target as Element;
    if (target.closest("a, input, select, textarea, [contenteditable], [data-map-overlay], [data-flx-note]")) return;
    const button = target.closest("button");
    if (button && !button.matches("[data-flow-node], [data-flow-edge]")) return;
    if (event.button !== 0 && event.pointerType === "mouse") return;
    if (pointers.current.size >= 2) return;
    event.preventDefault();
    if (!button) event.currentTarget.focus({ preventScroll: true });
    const textSelection = window.getSelection();
    if (textSelection?.containsNode(event.currentTarget, true)) textSelection.removeAllRanges();
    (button ?? event.currentTarget).setPointerCapture(event.pointerId);
    suppressClick.current = pointers.current.size > 0;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinch.current = { distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), s: viewportRef.current.s };
      drag.current = null;
      return;
    }
    drag.current = { x: event.clientX, y: event.clientY, vx: viewportRef.current.x, vy: viewportRef.current.y, moved: false };
  }

  function onPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (!pointers.current.has(event.pointerId)) return;
    if (event.pointerType === "mouse" && !(event.buttons & 1)) {
      onPointerUp(event);
      return;
    }
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pinch.current && pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      const distance = Math.hypot(a.x - b.x, a.y - b.y);
      const box = containerRef.current!.getBoundingClientRect();
      const target = pinch.current.s * (distance / pinch.current.distance);
      zoomAround(target / viewportRef.current.s, { x: (a.x + b.x) / 2 - box.left, y: (a.y + b.y) / 2 - box.top });
      return;
    }
    const current = drag.current;
    if (!current) return;
    const dx = event.clientX - current.x;
    const dy = event.clientY - current.y;
    if (!current.moved) {
      if (Math.hypot(dx, dy) < 4) return;
      current.moved = true;
      suppressClick.current = true;
      setDragging(true);
    }
    applyViewport({ s: viewportRef.current.s, x: current.vx + dx, y: current.vy + dy }, false);
  }

  function onPointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    if (!pointers.current.delete(event.pointerId)) return;
    pinch.current = null;
    const [remaining] = pointers.current.values();
    drag.current = remaining
      ? { ...remaining, vx: viewportRef.current.x, vy: viewportRef.current.y, moved: false }
      : null;
    if (!remaining) setDragging(false);
  }

  // Teclado: setas deslocam, + e − aproximam, 0 ajusta à tela.
  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget) return;
    const step = event.shiftKey ? 240 : 80;
    const current = viewportRef.current;
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [step, 0],
      ArrowRight: [-step, 0],
      ArrowUp: [0, step],
      ArrowDown: [0, -step]
    };
    if (moves[event.key]) {
      event.preventDefault();
      applyViewport({ ...current, x: current.x + moves[event.key][0], y: current.y + moves[event.key][1] }, true);
    } else if (event.key === "+" || event.key === "=") {
      event.preventDefault();
      zoomAround(1.2, undefined, true);
    } else if (event.key === "-" || event.key === "_") {
      event.preventDefault();
      zoomAround(1 / 1.2, undefined, true);
    } else if (event.key === "0") {
      event.preventDefault();
      fit();
    }
  }

  // Ao navegar com Tab, traz o item focado para a área visível.
  const ensureVisible = useCallback(
    (rect: Rect) => {
      const { w, h } = sizeRef.current;
      const current = viewportRef.current;
      const left = rect.x * current.s + current.x;
      const top = rect.y * current.s + current.y;
      const right = left + rect.w * current.s;
      const bottom = top + rect.h * current.s;
      const visibleW = w - insetRef.current;
      if (left >= 16 && top >= 16 && right <= visibleW - 16 && bottom <= h - 16) return;
      focusRect(rect, { keepScale: true });
    },
    [focusRect]
  );

  // Ao abrir o painel ou mudar a seleção, mantém o ponto selecionado fora da área coberta.
  useEffect(() => {
    if (!initialized.current || !selection) return;
    const rect = selection.kind === "node" ? layout.nodes.get(selection.id)?.rect : layout.edges.get(selection.id)?.noteRect;
    if (rect) ensureVisible(rect);
  }, [ensureVisible, rightInset, selection]);

  const onFocusNode = useCallback((id: string) => {
    const node = layout.nodes.get(id);
    if (node) ensureVisible(node.rect);
  }, [ensureVisible]);
  const onFocusEdge = useCallback((id: string) => {
    const edge = layout.edges.get(id);
    if (edge) ensureVisible(edge.noteRect);
  }, [ensureVisible]);
  const onSelectNode = useCallback((id: string) => onSelect({ kind: "node", id }), [onSelect]);
  const onSelectEdge = useCallback((id: string) => onSelect({ kind: "edge", id }), [onSelect]);

  const tier = tierFor(viewport.s);
  let gridSize = 22 * viewport.s;
  while (gridSize < 11) gridSize *= 2;

  return (
    <div
      ref={containerRef}
      role="application"
      aria-roledescription="mapa navegável"
      aria-label="Mapa do fluxograma. Arraste a área livre ou use as setas para mover; + e − para zoom; 0 para ajustar à tela."
      tabIndex={0}
      onKeyDown={onKeyDown}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onLostPointerCapture={onPointerUp}
      onClickCapture={(event) => {
        if (suppressClick.current && event.detail > 0 && (event.target as Element).closest("[data-flow-node], [data-flow-edge]")) {
          event.preventDefault();
          event.stopPropagation();
        }
      }}
      onScroll={(event) => {
        // O foco em um item escondido rola a área "overflow-hidden"; o deslocamento é feito pela transformação.
        event.currentTarget.scrollLeft = 0;
        event.currentTarget.scrollTop = 0;
      }}
      className={`flx-canvas relative h-full w-full overflow-clip outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-goodgreen-400 ${
        dragging ? "cursor-grabbing" : "cursor-grab"
      }`}
      style={{ backgroundSize: `${gridSize}px ${gridSize}px`, backgroundPosition: `${viewport.x}px ${viewport.y}px` }}
    >
      <div
        className="absolute left-0 top-0 origin-top-left"
        style={{
          transform: `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.s})`,
          transition: animating ? "transform 460ms cubic-bezier(0.22, 1, 0.36, 1)" : "none"
        }}
      >
        <MapContent
          flow={flow}
          selection={selection}
          nodeStatus={nodeStatus}
          takenEdges={takenEdges}
          nextEdges={nextEdges}
          flash={flash}
          tier={tier}
          onSelectNode={onSelectNode}
          onSelectEdge={onSelectEdge}
          onFocusNode={onFocusNode}
          onFocusEdge={onFocusEdge}
          entrance={entrance}
          trail={trail}
        />
        {renderLayer?.(viewport)}
      </div>

      <div
        data-map-overlay
        className="pointer-events-none absolute bottom-4 left-4 z-10 flex flex-wrap items-center gap-2 [&>*]:pointer-events-auto"
        style={{ right: rightInset + 16 }}
        role="group"
        aria-label="Controles do mapa"
      >
        <div className="flex items-center rounded-xl border border-slate-200 bg-white p-1 shadow-panel">
          <MapButton label="Afastar" onClick={() => zoomAround(1 / 1.25, undefined, true)}>
            <Minus className="h-4 w-4" />
          </MapButton>
          <span className="w-12 text-center text-xs font-semibold tabular-nums text-ink-soft" aria-live="polite">
            {Math.round(viewport.s * 100)}%
          </span>
          <MapButton label="Aproximar" onClick={() => zoomAround(1.25, undefined, true)}>
            <Plus className="h-4 w-4" />
          </MapButton>
        </div>
        <div className="flex items-center rounded-xl border border-slate-200 bg-white p-1 shadow-panel">
          <MapButton label="Ajustar à tela" onClick={fit}>
            <Maximize2 className="h-4 w-4" />
          </MapButton>
          <MapButton
            label="Recentralizar no item selecionado"
            onClick={() => {
              if (selection?.kind === "node") focusNode(selection.id, { keepScale: false });
              else if (selection?.kind === "edge") focusEdge(selection.id);
              else focusNode("A", { keepScale: false });
            }}
          >
            <Crosshair className="h-4 w-4" />
          </MapButton>
        </div>
        {toolbar}
      </div>

      {overlay}
    </div>
  );
});

function MapButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="grid h-8 w-8 place-items-center rounded-lg text-ink-soft transition-colors hover:bg-slate-100 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-400"
    >
      {children}
    </button>
  );
}

interface ContentProps {
  flow: ResolvedFlow;
  selection: Selection;
  nodeStatus: Map<string, NodeStatus>;
  takenEdges: Set<string>;
  nextEdges: Set<string>;
  flash: MapProps["flash"];
  tier: ZoomTier;
  onSelectNode: (id: string) => void;
  onSelectEdge: (id: string) => void;
  onFocusNode: (id: string) => void;
  onFocusEdge: (id: string) => void;
  entrance: Map<string, number> | null;
  trail: TrailMotion | null;
}

/** Atrasos de entrada só para os blocos visíveis, da esquerda para a direita. */
function entranceDelays(viewport: Viewport, size: { w: number; h: number }): Map<string, number> {
  const visible = (rect: Rect) => {
    const left = rect.x * viewport.s + viewport.x;
    const top = rect.y * viewport.s + viewport.y;
    return left + rect.w * viewport.s > 0 && top + rect.h * viewport.s > 0 && left < size.w && top < size.h;
  };
  const nodes = [...layout.nodes.entries()]
    .filter(([, item]) => visible(item.rect))
    .sort(([, a], [, b]) => a.rect.x - b.rect.x || a.rect.y - b.rect.y);
  const delays = new Map<string, number>();
  nodes.forEach(([id], index) => delays.set(id, Math.min(index * 32, 300)));
  for (const [id, edge] of layout.edges) {
    if (!visible(edge.noteRect)) continue;
    const from = delays.get(id.split("-")[0]);
    delays.set(`edge:${id}`, Math.min((from ?? 120) + 60, 360));
  }
  return delays;
}

const MapContent = memo(function MapContent({
  flow,
  selection,
  nodeStatus,
  takenEdges,
  nextEdges,
  flash,
  tier,
  onSelectNode,
  onSelectEdge,
  onFocusNode,
  onFocusEdge,
  entrance,
  trail
}: ContentProps) {
  const bounds = layout.bounds;
  const selectedNode = selection?.kind === "node" ? selection.id : null;
  const selectedEdge = selection?.kind === "edge" ? selection.id : null;

  const edgeState = useMemo(() => {
    const states = new Map<string, "selected" | "next" | "taken" | "related" | "idle">();
    for (const edge of flow.edges) {
      if (edge.id === selectedEdge) states.set(edge.id, "selected");
      else if (nextEdges.has(edge.id)) states.set(edge.id, "next");
      else if (takenEdges.has(edge.id)) states.set(edge.id, "taken");
      else if (selectedNode && (edge.from === selectedNode || edge.to === selectedNode)) states.set(edge.id, "related");
      else states.set(edge.id, "idle");
    }
    return states;
  }, [flow.edges, nextEdges, selectedEdge, selectedNode, takenEdges]);

  // Ordem de desenho: linhas neutras atrás, destacadas na frente.
  const orderedEdges = useMemo(() => {
    const weight = { idle: 0, related: 1, taken: 2, next: 3, selected: 4 } as const;
    return [...flow.edges].sort((a, b) => weight[edgeState.get(a.id)!] - weight[edgeState.get(b.id)!]);
  }, [edgeState, flow.edges]);

  return (
    <>
      {layout.phases.map((phase) => (
        <div
          key={phase.id}
          aria-hidden="true"
          className="pointer-events-none absolute rounded-[28px] border border-slate-200/80 bg-white/45"
          style={{ left: phase.rect.x, top: phase.rect.y, width: phase.rect.w, height: phase.rect.h }}
        >
          <div className="absolute left-6 top-4 flex items-baseline gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-goodgreen-700">Fase {phase.order}</span>
            <span className={`font-display font-bold text-ink ${tier === "far" ? "text-[64px] leading-none" : "text-[17px]"}`}>{phase.title}</span>
          </div>
        </div>
      ))}

      <svg
        aria-hidden="true"
        className="pointer-events-none absolute overflow-visible"
        style={{ left: bounds.x, top: bounds.y, width: bounds.w, height: bounds.h }}
        viewBox={`${bounds.x} ${bounds.y} ${bounds.w} ${bounds.h}`}
      >
        <defs>
          {[
            ["idle", "#8794a1"],
            ["soft", "#2f9461"],
            ["strong", "#186440"]
          ].map(([id, color]) => (
            <marker key={id} id={`flx-arrow-${id}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" fill={color} />
            </marker>
          ))}
        </defs>
        {orderedEdges.map((edge) => {
          const route = layout.edges.get(edge.id)!;
          const state = edgeState.get(edge.id)!;
          const stroke =
            state === "selected" ? "#186440" : state === "next" || state === "taken" ? "#1f7c4e" : state === "related" ? "#4fa877" : "#9aa6b2";
          const width = state === "selected" ? 3.2 : state === "next" ? 2.4 : state === "taken" ? 2.2 : state === "related" ? 2 : 1.6;
          const marker = state === "selected" ? "strong" : state === "idle" ? "idle" : "soft";
          const dash = edge.example ? "2 6" : edge.kind === "correcao" ? "7 6" : undefined;
          const filledPort = state !== "idle";
          return (
            <g key={edge.id}>
              <path d={route.path} fill="none" stroke={stroke} strokeWidth={width} strokeDasharray={dash} strokeLinecap="round" strokeLinejoin="round" markerEnd={`url(#flx-arrow-${marker})`} />
              <circle cx={route.start.x} cy={route.start.y} r={4.5} fill={filledPort ? stroke : "#ffffff"} stroke={stroke} strokeWidth={1.8} />
            </g>
          );
        })}
        {trail?.edges.map((id) => {
          const route = layout.edges.get(id);
          if (!route) return null;
          return (
            <path
              key={`trail-${trail.nonce}-${id}`}
              d={route.path}
              pathLength={1}
              fill="none"
              stroke="#0d3a26"
              strokeWidth={4.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              className="flx-trail"
            />
          );
        })}
        {selectedEdge && (
          <path
            key={`draw-${selectedEdge}`}
            d={layout.edges.get(selectedEdge)!.path}
            pathLength={1}
            fill="none"
            stroke="#0d3a26"
            strokeWidth={4}
            strokeLinecap="round"
            strokeLinejoin="round"
            className="flx-draw"
            opacity={0.55}
          />
        )}
      </svg>

      {/* Ordem de tabulação: cada cartão seguido dos post-its que saem dele. */}
      {flow.nodes.map((node) => (
        <Fragment key={node.id}>
          <FlowCard
            node={node}
            rect={layout.nodes.get(node.id)!.rect}
            status={nodeStatus.get(node.id)}
            selected={selectedNode === node.id}
            flash={flash?.kind === "node" && flash.id === node.id}
            tier={tier}
            badge={AGENT_BADGES[node.id]}
            links={cardLinksForNode(node.id, flow.bank)}
            motion={nodeMotion(node.id, entrance, trail)}
            onSelect={onSelectNode}
            onFocusItem={onFocusNode}
          />
          {(flow.outgoing.get(node.id) ?? []).map((edge) => (
            <FlowNote
              key={edge.id}
              edge={edge}
              rect={layout.edges.get(edge.id)!.noteRect}
              sourceTitle={node.title}
              targetTitle={flow.nodeById.get(edge.to)!.title}
              state={edgeState.get(edge.id)!}
              flash={flash?.kind === "edge" && flash.id === edge.id}
              tier={tier}
              motion={edgeMotion(edge.id, entrance, trail)}
              onSelect={onSelectEdge}
              onFocusItem={onFocusEdge}
            />
          ))}
        </Fragment>
      ))}
    </>
  );
});

function nodeMotion(id: string, entrance: Map<string, number> | null, trail: TrailMotion | null): ItemMotion | undefined {
  const enterDelay = entrance?.get(id);
  const role = trail ? (trail.targets.includes(id) ? "arrival" : trail.origin === id ? "origin" : undefined) : undefined;
  if (enterDelay === undefined && !role) return undefined;
  return { enterDelay, trail: role, trailNonce: role ? trail?.nonce : undefined };
}

function edgeMotion(id: string, entrance: Map<string, number> | null, trail: TrailMotion | null): ItemMotion | undefined {
  const enterDelay = entrance?.get(`edge:${id}`);
  const pass = trail?.edges.includes(id);
  if (enterDelay === undefined && !pass) return undefined;
  return { enterDelay, trail: pass ? "pass" : undefined, trailNonce: pass ? trail?.nonce : undefined };
}
