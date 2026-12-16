/**
 * Posições do mapa em grade e rotas ortogonais. Cada ligação passa obrigatoriamente pelo post-it:
 * porta de origem → nota → porta de destino. O espaço das notas é reservado entre colunas e linhas,
 * e os retornos longos usam corredores externos. Os testes conferem que nada se sobrepõe.
 */
import { FLOW_EDGES, FLOW_NODES, FLOW_PHASES } from "./fluxogramaData";
import type { PhaseId } from "./fluxogramaTypes";

/** Grade de desenho: as rotas abaixo são escritas nela. */
export const COL = 400;
export const ROW = 190;
/** Grade exibida: mais ar entre colunas e linhas, sem reescrever as rotas. */
export const SPACED_COL = 520;
export const SPACED_ROW = 270;
export const CARD_W = 228;
export const CARD_H = 148;
export const NOTE_W = 156;
export const NOTE_H = 52;
const STUB = 18;

export interface Point {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

type Side = "l" | "r" | "t" | "b";
type Port = Side | [Side, number];

interface EdgeRouteSpec {
  from: Port;
  to: Port;
  note: Point;
  before?: Point[];
  after?: Point[];
}

const g = (col: number, row: number): Point => ({ x: col * COL, y: row * ROW });

/**
 * Leva uma coordenada da grade de desenho para a grade exibida. Cada valor vira
 * "meia célula mais deslocamento": as meias células se afastam e o deslocamento fica igual.
 * Assim os post-its seguem no meio das ligações, as portas deslocadas (±82, ±32) seguem
 * alinhadas com as suas rotas e a ordem dos corredores não muda.
 */
function spread(value: number, base: number, spaced: number): number {
  const half = base / 2;
  const steps = Math.round(value / half);
  return steps * (spaced / 2) + (value - steps * half);
}

export function toWorld(point: Point): Point {
  return { x: spread(point.x, COL, SPACED_COL), y: spread(point.y, ROW, SPACED_ROW) };
}
const p = (x: number, y: number): Point => ({ x, y });

/** Coluna e linha de cada bloco. Fases em faixas, fluxo da esquerda para a direita. */
export const NODE_GRID: Record<string, [number, number]> = {
  // Fase 1
  C: [1, -1],
  A: [0, 0],
  B: [1, 0],
  D: [2, 0],
  E: [3, 0],
  IMP: [0, 1],
  CR: [1, 1],
  F: [2, 1],
  RET: [1, 2],
  // Fase 2
  G: [0, 6],
  H: [1, 6],
  I: [2, 6],
  J: [3, 6],
  K: [4, 6],
  L: [5, 6],
  M: [6, 6],
  N: [7, 6],
  O: [8, 6],
  P: [9, 6],
  JR: [3, 7],
  W: [6, 7],
  V: [7, 7],
  Q: [8, 7],
  R: [8, 8],
  S: [9, 8],
  DIS: [10, 8],
  // Fase 3
  SI: [2, 10],
  HUB: [7, 10],
  T: [0, 11],
  U: [1, 11],
  X: [2, 11],
  Y: [3, 11],
  Z: [4, 11],
  AA: [5, 11],
  AB: [6, 11],
  AC: [7, 11],
  AD: [8, 11],
  AE: [9, 11],
  AF: [10, 11],
  COR: [8, 12],
  // Fase 4
  AG: [0, 15],
  AH: [1, 15],
  AI: [2, 15],
  AJ: [3, 15],
  AL: [4, 15],
  AM: [5, 15],
  AK: [3, 16]
};

const straight = (col: number, row: number): EdgeRouteSpec => ({ from: "r", to: "l", note: g(col + 0.5, row) });
const down = (col: number, row: number): EdgeRouteSpec => ({ from: "b", to: "t", note: g(col, row + 0.5) });

/** Rotas por ligação, na grade de desenho (toWorld espaça na exibição). Corredores: y 540–700 e 1560–1710 entre fases, x −240 a −400 à esquerda, x 4000–4400 à direita. */
const EDGE_ROUTES: Record<string, EdgeRouteSpec> = {
  "A-B": straight(0, 0),
  "B-C": { from: ["t", -82], to: ["b", -82], note: p(318, -95) },
  "C-B": { from: ["b", 82], to: ["t", 82], note: p(482, -95) },
  "B-D": straight(1, 0),
  "D-E": straight(2, 0),
  "D-F": down(2, 0),
  "F-CR": { from: "l", to: "r", note: g(1.5, 1) },
  "CR-B": { from: "t", to: "b", note: g(1, 0.5) },
  "CR-RET": down(1, 1),
  "IMP-CR": straight(0, 1),
  "F-DIS": { from: "r", to: "t", note: g(2.5, 1), after: [p(4000, 190)] },
  "RET-J": { from: ["b", 82], to: ["t", -60], note: p(482, 475), after: [p(482, 700), p(1140, 700)] },
  "RET-AD": {
    from: ["b", -82],
    to: "t",
    note: p(318, 475),
    after: [p(318, 540), p(-360, 540), p(-360, 1640), p(3200, 1640)]
  },
  "E-G": { from: "r", to: "l", note: g(3.5, 0), after: [p(1400, 600), p(-240, 600), p(-240, 1140)] },
  "J-IMP": { from: ["t", 60], to: "l", note: p(1260, 1000), after: [p(1260, 650), p(-300, 650), p(-300, 190)] },
  "AD-IMP": {
    from: ["t", 82],
    to: "b",
    before: [p(3282, 1900)],
    note: p(3400, 1900),
    after: [p(3400, 1600), p(-400, 1600), p(-400, 380), p(0, 380)]
  },

  "G-H": straight(0, 6),
  "H-I": straight(1, 6),
  "I-J": straight(2, 6),
  "J-K": straight(3, 6),
  "K-L": straight(4, 6),
  "L-M": straight(5, 6),
  "M-N": straight(6, 6),
  "N-O": straight(7, 6),
  "O-P": straight(8, 6),
  "J-JR": { from: ["b", -82], to: ["t", -82], note: p(1118, 1235) },
  "JR-J": { from: ["t", 82], to: ["b", 82], note: p(1282, 1235) },
  "N-V": down(7, 6),
  "V-W": { from: "l", to: "r", note: g(6.5, 7) },
  "W-M": { from: "t", to: "b", note: g(6, 6.5) },
  "O-Q": down(8, 6),
  "Q-P": { from: "r", to: ["b", -70], note: g(8.5, 7), after: [p(3530, 1330)] },
  "Q-R": down(8, 7),
  "R-S": straight(8, 8),
  "S-P": { from: "t", to: "b", note: g(9, 7.5) },
  "S-DIS": straight(9, 8),
  "P-SI": { from: ["r", -32], to: "t", note: p(3800, 1108), after: [p(4300, 1108), p(4300, 1720), p(800, 1720)] },
  "P-T": {
    from: ["r", 32],
    to: "l",
    note: p(3800, 1172),
    after: [p(4260, 1172), p(4260, 1680), p(-240, 1680), p(-240, 2090)]
  },

  "SI-HUB": straight(2, 10),
  "SI-Y": { from: "b", to: "t", note: g(2, 10.5), after: [p(1200, 1995)] },
  "T-U": straight(0, 11),
  "U-X": straight(1, 11),
  "X-Y": straight(2, 11),
  "T-Y": { from: "b", to: "b", before: [p(0, 2280)], note: g(1.5, 12), after: [p(1200, 2280)] },
  "Y-Z": straight(3, 11),
  "Z-AA": straight(4, 11),
  "AA-AB": straight(5, 11),
  "AB-AA": { from: "b", to: "b", before: [p(2400, 2214)], note: p(2200, 2214), after: [p(2000, 2214)] },
  "AB-AC": straight(6, 11),
  "HUB-AD": { from: "r", to: ["t", -82], note: g(7.5, 10), after: [p(3118, 1900)] },
  "AC-AD": straight(7, 11),
  "AD-COR": { from: ["b", -82], to: ["t", -82], note: p(3118, 2185) },
  "COR-AD": { from: ["t", 82], to: ["b", 82], note: p(3282, 2185) },
  "AD-AE": straight(8, 11),
  "AE-AF": straight(9, 11),
  "AF-COR": { from: "b", to: "r", note: g(10, 11.5), after: [p(4000, 2280)] },
  "AF-AG": {
    from: "r",
    to: "l",
    note: g(10.5, 11),
    after: [p(4400, 2090), p(4400, 2540), p(-240, 2540), p(-240, 2850)]
  },

  "AG-AH": straight(0, 15),
  "AH-AI": straight(1, 15),
  "AI-AJ": straight(2, 15),
  "AJ-AK": { from: ["b", -82], to: ["t", -82], note: p(1118, 2945) },
  "AK-AJ": { from: ["t", 82], to: ["b", 82], note: p(1282, 2945) },
  "AJ-AL": straight(3, 15),
  "AL-AM": straight(4, 15)
};

export interface NodeLayout {
  id: string;
  center: Point;
  rect: Rect;
}

export interface EdgeLayout {
  id: string;
  from: string;
  to: string;
  points: Point[];
  path: string;
  note: Point;
  noteRect: Rect;
  start: Point;
  end: Point;
}

export interface PhaseLayout {
  id: PhaseId;
  title: string;
  order: number;
  rect: Rect;
}

export interface FlowLayout {
  nodes: Map<string, NodeLayout>;
  edges: Map<string, EdgeLayout>;
  phases: PhaseLayout[];
  bounds: Rect;
}

function nodeCenter(id: string): Point {
  const cell = NODE_GRID[id];
  if (!cell) throw new Error(`Bloco sem posição no mapa: ${id}`);
  return g(cell[0], cell[1]);
}

function cardRect(center: Point): Rect {
  return { x: center.x - CARD_W / 2, y: center.y - CARD_H / 2, w: CARD_W, h: CARD_H };
}

/** Porta calculada na grade de desenho e levada à exibida; o cartão mantém o tamanho real. */
function portPoints(base: Point, port: Port): { point: Point; stub: Point } {
  const [side, offset] = Array.isArray(port) ? port : [port, 0];
  const horizontal = side === "t" || side === "b";
  const shifted = toWorld(horizontal ? p(base.x + offset, base.y) : p(base.x, base.y + offset));
  const center = toWorld(base);
  const along = horizontal ? p(shifted.x, center.y) : p(center.x, shifted.y);
  switch (side) {
    case "l":
      return { point: p(center.x - CARD_W / 2, along.y), stub: p(center.x - CARD_W / 2 - STUB, along.y) };
    case "r":
      return { point: p(center.x + CARD_W / 2, along.y), stub: p(center.x + CARD_W / 2 + STUB, along.y) };
    case "t":
      return { point: p(along.x, center.y - CARD_H / 2), stub: p(along.x, center.y - CARD_H / 2 - STUB) };
    case "b":
      return { point: p(along.x, center.y + CARD_H / 2), stub: p(along.x, center.y + CARD_H / 2 + STUB) };
  }
}

/** Liga os pontos com trechos ortogonais. Fora do alinhamento, vira no próprio ponto. */
export function orthogonalize(points: Point[]): Point[] {
  const out: Point[] = [points[0]];
  for (let index = 1; index < points.length; index += 1) {
    const a = out[out.length - 1];
    const b = points[index];
    if (a.x !== b.x && a.y !== b.y) {
      const prev = out.length > 1 ? out[out.length - 2] : null;
      const cameHorizontal = prev ? prev.y === a.y : true;
      out.push(cameHorizontal ? p(a.x, b.y) : p(b.x, a.y));
    }
    out.push(b);
  }
  // Remove pontos repetidos e colineares.
  const cleaned: Point[] = [];
  for (const point of out) {
    const last = cleaned[cleaned.length - 1];
    if (last && last.x === point.x && last.y === point.y) continue;
    if (cleaned.length >= 2) {
      const a = cleaned[cleaned.length - 2];
      const b = cleaned[cleaned.length - 1];
      if ((a.x === b.x && b.x === point.x) || (a.y === b.y && b.y === point.y)) cleaned.pop();
    }
    cleaned.push(point);
  }
  return cleaned;
}

/** Caminho SVG com cantos arredondados. */
export function roundedPath(points: Point[], radius = 14): string {
  if (points.length < 2) return "";
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let index = 1; index < points.length - 1; index += 1) {
    const prev = points[index - 1];
    const corner = points[index];
    const next = points[index + 1];
    const inLength = Math.hypot(corner.x - prev.x, corner.y - prev.y);
    const outLength = Math.hypot(next.x - corner.x, next.y - corner.y);
    const r = Math.min(radius, inLength / 2, outLength / 2);
    const start = p(corner.x - ((corner.x - prev.x) / inLength) * r, corner.y - ((corner.y - prev.y) / inLength) * r);
    const end = p(corner.x + ((next.x - corner.x) / outLength) * r, corner.y + ((next.y - corner.y) / outLength) * r);
    d += ` L ${start.x} ${start.y} Q ${corner.x} ${corner.y} ${end.x} ${end.y}`;
  }
  const last = points[points.length - 1];
  return `${d} L ${last.x} ${last.y}`;
}

function rectUnion(rects: Rect[]): Rect {
  const minX = Math.min(...rects.map((rect) => rect.x));
  const minY = Math.min(...rects.map((rect) => rect.y));
  const maxX = Math.max(...rects.map((rect) => rect.x + rect.w));
  const maxY = Math.max(...rects.map((rect) => rect.y + rect.h));
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}

export function noteRectAt(center: Point): Rect {
  return { x: center.x - NOTE_W / 2, y: center.y - NOTE_H / 2, w: NOTE_W, h: NOTE_H };
}

let cachedLayout: FlowLayout | null = null;

export function getFlowLayout(): FlowLayout {
  if (cachedLayout) return cachedLayout;

  const nodes = new Map<string, NodeLayout>();
  for (const node of FLOW_NODES) {
    const center = toWorld(nodeCenter(node.id));
    nodes.set(node.id, { id: node.id, center, rect: cardRect(center) });
  }

  const edges = new Map<string, EdgeLayout>();
  for (const edge of FLOW_EDGES) {
    const spec = EDGE_ROUTES[edge.id];
    if (!spec) throw new Error(`Ligação sem rota no mapa: ${edge.id}`);
    const source = portPoints(nodeCenter(edge.from), spec.from);
    const target = portPoints(nodeCenter(edge.to), spec.to);
    const note = toWorld(spec.note);
    const points = orthogonalize([
      source.point,
      source.stub,
      ...(spec.before ?? []).map(toWorld),
      note,
      ...(spec.after ?? []).map(toWorld),
      target.stub,
      target.point
    ]);
    edges.set(edge.id, {
      id: edge.id,
      from: edge.from,
      to: edge.to,
      points,
      path: roundedPath(points),
      note,
      noteRect: noteRectAt(note),
      start: source.point,
      end: target.point
    });
  }

  const phases: PhaseLayout[] = FLOW_PHASES.map((phase) => {
    const ids = FLOW_NODES.filter((node) => node.phase === phase.id).map((node) => node.id);
    const rects = ids.map((id) => nodes.get(id)!.rect);
    const notes = FLOW_EDGES.filter((edge) => ids.includes(edge.from) && ids.includes(edge.to)).map(
      (edge) => edges.get(edge.id)!.noteRect
    );
    const box = rectUnion([...rects, ...notes]);
    const pad = 72;
    const header = 48;
    return {
      id: phase.id,
      title: phase.title,
      order: phase.order,
      rect: { x: box.x - pad, y: box.y - pad - header, w: box.w + pad * 2, h: box.h + pad * 2 + header }
    };
  });

  const routeRects = [...edges.values()].flatMap((edge) => edge.points.map((point) => ({ x: point.x, y: point.y, w: 0, h: 0 })));
  const content = rectUnion([...[...nodes.values()].map((node) => node.rect), ...phases.map((phase) => phase.rect), ...routeRects]);
  const margin = 80;
  cachedLayout = {
    nodes,
    edges,
    phases,
    bounds: { x: content.x - margin, y: content.y - margin, w: content.w + margin * 2, h: content.h + margin * 2 }
  };
  return cachedLayout;
}

/* ---------- Conferência geométrica (usada nos testes) ---------- */

export function rectsOverlap(a: Rect, b: Rect, gap = 0): boolean {
  return a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap;
}

export function segmentHitsRect(a: Point, b: Point, rect: Rect, inflate = 0): boolean {
  const r = { x: rect.x - inflate, y: rect.y - inflate, w: rect.w + inflate * 2, h: rect.h + inflate * 2 };
  if (a.y === b.y) {
    const [x1, x2] = a.x < b.x ? [a.x, b.x] : [b.x, a.x];
    return a.y > r.y && a.y < r.y + r.h && x2 > r.x && x1 < r.x + r.w;
  }
  const [y1, y2] = a.y < b.y ? [a.y, b.y] : [b.y, a.y];
  return a.x > r.x && a.x < r.x + r.w && y2 > r.y && y1 < r.y + r.h;
}

export interface LayoutIssue {
  kind: "nota-sobre-cartao" | "notas-sobrepostas" | "linha-cruza-cartao" | "linha-cruza-nota" | "linhas-sobrepostas";
  detail: string;
}

export function findLayoutIssues(layout: FlowLayout = getFlowLayout()): LayoutIssue[] {
  const issues: LayoutIssue[] = [];
  const nodes = [...layout.nodes.values()];
  const edges = [...layout.edges.values()];

  for (const edge of edges) {
    for (const node of nodes) {
      if (rectsOverlap(edge.noteRect, node.rect, 6)) issues.push({ kind: "nota-sobre-cartao", detail: `${edge.id} × ${node.id}` });
    }
  }
  for (let i = 0; i < edges.length; i += 1) {
    for (let j = i + 1; j < edges.length; j += 1) {
      if (rectsOverlap(edges[i].noteRect, edges[j].noteRect, 6)) {
        issues.push({ kind: "notas-sobrepostas", detail: `${edges[i].id} × ${edges[j].id}` });
      }
    }
  }

  for (const edge of edges) {
    const segments = edge.points.slice(1).map((point, index) => [edge.points[index], point] as const);
    // O primeiro e o último trecho são as saídas das portas.
    const inner = segments.slice(1, -1);
    for (const [a, b] of inner) {
      for (const node of nodes) {
        if (segmentHitsRect(a, b, node.rect, 4)) issues.push({ kind: "linha-cruza-cartao", detail: `${edge.id} × ${node.id}` });
      }
    }
    for (const [a, b] of segments) {
      for (const other of edges) {
        if (other.id === edge.id) continue;
        if (segmentHitsRect(a, b, other.noteRect, 4)) issues.push({ kind: "linha-cruza-nota", detail: `${edge.id} × nota ${other.id}` });
      }
    }
  }

  // Trechos colineares de ligações diferentes, exceto quando chegam à mesma porta.
  for (let i = 0; i < edges.length; i += 1) {
    for (let j = i + 1; j < edges.length; j += 1) {
      const a = edges[i];
      const b = edges[j];
      const sameEnd = a.end.x === b.end.x && a.end.y === b.end.y;
      const sameStart = a.start.x === b.start.x && a.start.y === b.start.y;
      if (sameEnd || sameStart) continue;
      for (let si = 1; si < a.points.length; si += 1) {
        for (let sj = 1; sj < b.points.length; sj += 1) {
          if (segmentsOverlap(a.points[si - 1], a.points[si], b.points[sj - 1], b.points[sj])) {
            issues.push({ kind: "linhas-sobrepostas", detail: `${a.id} × ${b.id}` });
          }
        }
      }
    }
  }
  return issues;
}

function segmentsOverlap(a1: Point, a2: Point, b1: Point, b2: Point): boolean {
  if (a1.y === a2.y && b1.y === b2.y && a1.y === b1.y) {
    const [ax1, ax2] = [Math.min(a1.x, a2.x), Math.max(a1.x, a2.x)];
    const [bx1, bx2] = [Math.min(b1.x, b2.x), Math.max(b1.x, b2.x)];
    return Math.min(ax2, bx2) - Math.max(ax1, bx1) > 1;
  }
  if (a1.x === a2.x && b1.x === b2.x && a1.x === b1.x) {
    const [ay1, ay2] = [Math.min(a1.y, a2.y), Math.max(a1.y, a2.y)];
    const [by1, by2] = [Math.min(b1.y, b2.y), Math.max(b1.y, b2.y)];
    return Math.min(ay2, by2) - Math.max(ay1, by1) > 1;
  }
  return false;
}
