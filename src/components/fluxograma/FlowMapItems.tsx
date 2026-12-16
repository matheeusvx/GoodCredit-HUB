import { Check, Clock3, Hourglass } from "lucide-react";
import { memo } from "react";
import { AgentInfoButton, LinkChip } from "./FlowAssist";
import { AGENTS } from "./fluxogramaData";
import { nodeLabel } from "./fluxogramaFlow";
import type { UsefulLink } from "./fluxogramaLinks";
import type { Rect } from "./fluxogramaLayout";
import type { AgentBadge, ResolvedEdge, ResolvedNode } from "./fluxogramaTypes";
import { EDGE_KIND_LABEL, NODE_KIND_LABEL, edgeIcon, nodeKindIcon } from "./fluxogramaUi";

export type ZoomTier = "near" | "mid" | "far";
export type NodeStatus = "active" | "visited" | "waiting" | undefined;

/** Movimento pontual do item: entrada no mapa e passagem pelo trajeto recém-escolhido. */
export interface ItemMotion {
  /** Atraso da aparição de entrada, em ms. */
  enterDelay?: number;
  /** Papel no trajeto: origem, post-it no meio do caminho ou cartão de chegada. */
  trail?: "origin" | "pass" | "arrival";
  /** Muda a cada novo trajeto, para reiniciar a animação anterior. */
  trailNonce?: number;
}

function motionClass(motion?: ItemMotion): string {
  const enter = motion?.enterDelay !== undefined ? "flx-enter" : "";
  const trail =
    motion?.trail === "arrival" ? "flx-arrive" : motion?.trail === "origin" ? "flx-depart" : motion?.trail === "pass" ? "flx-pass" : "";
  return `${enter} ${trail}`;
}

export const FlowCard = memo(function FlowCard({
  node,
  rect,
  status,
  selected,
  flash,
  tier,
  badge,
  links,
  motion,
  onSelect,
  onFocusItem
}: {
  node: ResolvedNode;
  rect: Rect;
  status: NodeStatus;
  selected: boolean;
  flash: boolean;
  tier: ZoomTier;
  badge?: AgentBadge;
  links: UsefulLink[];
  motion?: ItemMotion;
  onSelect: (id: string) => void;
  onFocusItem: (id: string) => void;
}) {
  const Icon = nodeKindIcon(node);
  const isDecision = node.kind === "decisao";
  const isFinal = node.kind === "fim";
  const meta = node.deadline ?? node.system;
  const statusText =
    status === "active" ? "Etapa atual" : status === "waiting" ? "Aguardando" : status === "visited" ? "Concluída" : undefined;
  const showExtras = tier !== "far";
  // Até duas linhas de apoio: agente, atalhos e, se couber, prazo ou sistema.
  const showMeta = Boolean(meta) && showExtras && (badge ? 1 : 0) + (links.length ? 1 : 0) < 2;
  const agentName = badge ? AGENTS[badge.agent].name : "";

  return (
    <div
      key={motion?.trailNonce}
      data-flow-card={node.id}
      className={`flx-card group absolute rounded-xl bg-white shadow-panel transition-[box-shadow,border-color,transform] duration-200 ease-out hover:-translate-y-px hover:shadow-lift ${
        status === "active"
          ? "border-2 border-goodgreen-700"
          : isFinal
            ? "border-2 border-ink/70"
            : isDecision
              ? "border border-dashed border-ink-muted/60"
              : "border border-slate-200"
      } ${selected ? "ring-2 ring-goodgreen-400 ring-offset-2 ring-offset-canvas" : ""} ${flash ? "flx-flash" : ""} ${motionClass(motion)}`}
      style={{
        left: rect.x,
        top: rect.y,
        width: rect.w,
        height: rect.h,
        animationDelay: motion?.enterDelay !== undefined ? `${motion.enterDelay}ms` : undefined
      }}
    >
      {/* Ao selecionar: um anel verde se abre e some, marcando de onde vem o painel. */}
      {selected && <span aria-hidden="true" className="flx-select-ping pointer-events-none absolute -inset-[3px] rounded-[14px]" />}
      <button
        type="button"
        data-flow-node={node.id}
        onClick={() => onSelect(node.id)}
        onFocus={() => onFocusItem(node.id)}
        aria-pressed={selected}
        aria-label={`${NODE_KIND_LABEL[node.kind]} ${nodeLabel(node)}${statusText ? `. ${statusText}` : ""}${
          badge ? `. Agente de apoio: ${agentName}, ${badge.label}` : ""
        }${selected ? ". Em consulta no painel" : ""}`}
        className="absolute inset-0 rounded-[inherit] outline-none focus-visible:ring-4 focus-visible:ring-goodgreen-300/70"
      />
      <span className="pointer-events-none relative flex h-full flex-col text-left">
        <span className="flex items-center gap-1.5 px-3.5 pt-3 text-[11px] font-semibold leading-none text-ink-muted">
          {node.code && (
            <span className="rounded-md bg-slate-100 px-1.5 py-1 font-display tabular-nums text-ink-soft">{node.code}</span>
          )}
          <span className="inline-flex items-center gap-1">
            <Icon className={`h-3.5 w-3.5 ${isDecision ? "text-ink-soft" : "text-goodgreen-700"}`} aria-hidden="true" strokeWidth={2} />
            {tier === "far" ? null : NODE_KIND_LABEL[node.kind]}
          </span>
          <span className="ml-auto flex items-center gap-1">
            {status === "visited" && (
              <span className="grid h-4 w-4 place-items-center rounded-full bg-goodgreen-600 text-white" title="Concluída">
                <Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" />
              </span>
            )}
            {status === "waiting" && <Hourglass className="h-3.5 w-3.5 text-goodgreen-700" aria-hidden="true" />}
            {status === "active" && (
              <span className="rounded-full bg-goodgreen-700 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">Atual</span>
            )}
            {selected && status !== "active" && (
              <span className="rounded-full border border-goodgreen-300 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-goodgreen-800">
                Consulta
              </span>
            )}
          </span>
        </span>
        <span
          className={`mt-2 px-3.5 font-display font-semibold leading-[1.2] text-ink ${tier === "far" ? "line-clamp-3 text-[17px]" : "line-clamp-2 text-[13.5px]"}`}
        >
          {node.title}
        </span>
        {showExtras && (badge || links.length > 0 || showMeta) && (
          <span className="mt-auto flex flex-col gap-1.5 px-3.5 pb-3 pt-2">
            {badge && (
              <span className="flex min-w-0 items-center gap-1 text-[11px] leading-none">
                <span className="font-semibold text-goodgreen-900">{agentName}</span>
                <span className="pointer-events-auto inline-flex">
                  <AgentInfoButton agent={badge.agent} />
                </span>
                <span className="truncate text-ink-soft">· {badge.label}</span>
              </span>
            )}
            {links.length > 0 && (
              <span className="pointer-events-auto flex items-center gap-1" role="group" aria-label={`Consultas rápidas de ${node.title}`}>
                {links.map((link) => (
                  <LinkChip key={link.id} link={link} />
                ))}
              </span>
            )}
            {showMeta && (
              <span className="flex items-center gap-1 text-[11px] font-medium text-ink-muted">
                {node.deadline && <Clock3 className="h-3 w-3" aria-hidden="true" />}
                <span className="truncate">{meta}</span>
              </span>
            )}
          </span>
        )}
      </span>
    </div>
  );
});

export const FlowNote = memo(function FlowNote({
  edge,
  rect,
  sourceTitle,
  targetTitle,
  state,
  flash,
  tier,
  motion,
  onSelect,
  onFocusItem
}: {
  edge: ResolvedEdge;
  rect: Rect;
  sourceTitle: string;
  targetTitle: string;
  state: "selected" | "next" | "taken" | "related" | "idle";
  flash: boolean;
  tier: ZoomTier;
  motion?: ItemMotion;
  onSelect: (id: string) => void;
  onFocusItem: (id: string) => void;
}) {
  const Icon = edgeIcon(edge);
  const strong = state === "selected" || state === "next";
  return (
    <button
      key={motion?.trailNonce}
      type="button"
      data-flow-edge={edge.id}
      onClick={() => onSelect(edge.id)}
      onFocus={() => onFocusItem(edge.id)}
      aria-pressed={state === "selected"}
      aria-label={`Post-it: ${edge.label}. De ${sourceTitle} para ${targetTitle}. ${EDGE_KIND_LABEL[edge.kind]}.`}
      title={`${edge.label}\n${sourceTitle} → ${targetTitle}`}
      className={`group absolute rounded-[10px] outline-none focus-visible:ring-4 focus-visible:ring-goodgreen-300/80 ${flash ? "flx-flash" : ""} ${motionClass(motion)}`}
      style={{
        left: rect.x,
        top: rect.y,
        width: rect.w,
        height: rect.h,
        animationDelay: motion?.enterDelay !== undefined ? `${motion.enterDelay}ms` : undefined
      }}
    >
      <span
        className={`flx-note relative flex h-full w-full items-start gap-1.5 rounded-[10px] border px-2.5 py-2 text-left transition-[background-color,border-color,box-shadow,transform] duration-200 group-hover:-translate-y-px ${
          state === "selected"
            ? "border-goodgreen-700 bg-goodgreen-100 shadow-lift"
            : state === "next"
              ? "border-goodgreen-600 bg-goodgreen-50 shadow-panel"
              : state === "taken"
                ? "border-goodgreen-400 bg-goodgreen-50"
                : "border-goodgreen-200 bg-goodgreen-50 shadow-sm"
        } ${edge.kind === "correcao" ? "border-dashed" : ""}`}
      >
        <span aria-hidden="true" className="flx-note-fold" />
        <Icon
          className={`mt-px h-3.5 w-3.5 shrink-0 ${strong ? "text-goodgreen-800" : "text-goodgreen-700"}`}
          strokeWidth={2.25}
          aria-hidden="true"
        />
        <span className="min-w-0 flex-1 leading-tight text-goodgreen-900">
          <span
            className={`block font-semibold ${tier === "far" ? "truncate text-[15px]" : `text-[11.5px] ${edge.action && tier === "near" ? "truncate" : "line-clamp-2"}`}`}
          >
            {edge.condition}
          </span>
          {edge.action && tier === "near" && <span className="block truncate text-[11px] text-goodgreen-800/90">{edge.action}</span>}
        </span>
      </span>
    </button>
  );
});
