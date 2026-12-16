import {
  ArrowRight,
  Check,
  CircleDot,
  CircleSlash,
  Columns2,
  Diamond,
  Flag,
  Merge,
  Split,
  Undo2,
  X,
  type LucideIcon
} from "lucide-react";
import { Fragment, type ReactNode } from "react";
import { highlightRanges } from "./fluxogramaSearch";
import type { EdgeKind, NodeKind, ResolvedEdge, ResolvedNode } from "./fluxogramaTypes";

export const NODE_KIND_LABEL: Record<NodeKind, string> = {
  etapa: "Etapa",
  decisao: "Decisão",
  paralelo: "Atividades paralelas",
  encontro: "Encontro",
  fim: "Final"
};

export const EDGE_KIND_LABEL: Record<EdgeKind, string> = {
  escolha: "Escolha",
  sequencia: "Sequência",
  paralelo: "Atividade paralela",
  encontro: "Encontro",
  correcao: "Correção ou retorno",
  encerramento: "Encerramento"
};

export const EDGE_KIND_HELP: Record<EdgeKind, string> = {
  escolha: "Abre somente o caminho da resposta escolhida.",
  sequencia: "Próximo passo depois de concluir a etapa.",
  paralelo: "Começa junto com outra frente. As duas podem andar ao mesmo tempo.",
  encontro: "Chega a um ponto que aguarda todas as frentes antes de seguir.",
  correcao: "Volta a uma etapa anterior para corrigir e conferir de novo.",
  encerramento: "Termina o processo. Não há próxima etapa."
};

const EDGE_ICON: Record<EdgeKind, LucideIcon> = {
  escolha: Split,
  sequencia: ArrowRight,
  paralelo: Columns2,
  encontro: Merge,
  correcao: Undo2,
  encerramento: Flag
};

export function nodeKindIcon(node: Pick<ResolvedNode, "kind" | "outcome">): LucideIcon {
  if (node.kind === "decisao") return Diamond;
  if (node.kind === "paralelo") return Columns2;
  if (node.kind === "encontro") return Merge;
  if (node.kind === "fim") return node.outcome === "distrato" ? CircleSlash : Flag;
  return CircleDot;
}

/** Ícone da nota: Sim e Não ganham forma própria, além do texto. */
export function edgeIcon(edge: Pick<ResolvedEdge, "kind" | "condition">): LucideIcon {
  const condition = edge.condition.toLowerCase();
  if (/^(sim|conforme|aprovado|defesa aceita)\b/.test(condition)) return Check;
  if (/^(não|inconforme|reprovado)\b/.test(condition)) return X;
  return EDGE_ICON[edge.kind];
}

/** Texto com os termos da busca destacados. */
export function Highlight({ text, terms }: { text: string; terms?: string[] }): ReactNode {
  if (!terms?.length) return text;
  const marks = highlightRanges(text, terms);
  if (!marks.length) return text;
  const parts: ReactNode[] = [];
  let cursor = 0;
  marks.forEach(([start, end], index) => {
    if (start > cursor) parts.push(<Fragment key={`t${index}`}>{text.slice(cursor, start)}</Fragment>);
    parts.push(
      <mark key={`m${index}`} className="rounded-sm bg-goodgreen-200/80 px-0.5 text-goodgreen-900">
        {text.slice(start, end)}
      </mark>
    );
    cursor = end;
  });
  if (cursor < text.length) parts.push(<Fragment key="rest">{text.slice(cursor)}</Fragment>);
  return <>{parts}</>;
}

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
