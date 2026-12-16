import { ArrowDown, ChevronDown } from "lucide-react";
import { forwardRef, useImperativeHandle, useState } from "react";
import { AgentInfoButton, LinkChip } from "./FlowAssist";
import { AGENTS, AGENT_BADGES, FLOW_PHASES } from "./fluxogramaData";
import { cardLinksForNode } from "./fluxogramaLinks";
import { nodeLabel } from "./fluxogramaFlow";
import { NodeDetails, nodeStatusText, type DetailsContext } from "./FlowDetails";
import { EDGE_KIND_LABEL, NODE_KIND_LABEL, edgeIcon, nodeKindIcon } from "./fluxogramaUi";

export interface MobileListHandle {
  reveal: (kind: "node" | "edge", id: string) => void;
}

function scrollToElement(id: string) {
  window.setTimeout(() => {
    const element = document.getElementById(id);
    if (!element) return;
    element.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    element.focus({ preventScroll: true });
  }, 40);
}

/** Lista vertical equivalente ao mapa, para telas pequenas: cartões com post-its intercalados. */
export const FluxogramaMobileList = forwardRef<MobileListHandle, { ctx: DetailsContext; highlightId: string | null }>(
  function FluxogramaMobileList({ ctx, highlightId }, ref) {
    const { flow, state, snapshot } = ctx;
    const [open, setOpen] = useState<Set<string>>(() => new Set());

    function openNode(id: string) {
      setOpen((current) => new Set(current).add(id));
      scrollToElement(`flx-m-${id}`);
    }

    useImperativeHandle(ref, () => ({
      reveal: (kind, id) => {
        if (kind === "node") openNode(id);
        else scrollToElement(`flx-m-edge-${id}`);
      }
    }));

    const mobileCtx: DetailsContext = { ...ctx, onShowNode: openNode, onShowEdge: (id) => scrollToElement(`flx-m-edge-${id}`) };

    return (
      <div className="space-y-6 px-4 pb-10 pt-4">
        {FLOW_PHASES.map((phase) => (
          <section key={phase.id} aria-labelledby={`flx-m-phase-${phase.id}`}>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-goodgreen-700">Fase {phase.order}</p>
            <h2 id={`flx-m-phase-${phase.id}`} className="font-display text-lg font-bold text-ink">
              {phase.title}
            </h2>
            <ol className="mt-3 space-y-2">
              {flow.nodes
                .filter((node) => node.phase === phase.id)
                .map((node) => {
                  const isOpen = open.has(node.id);
                  const Icon = nodeKindIcon(node);
                  const status = nodeStatusText(snapshot, state.guided, node.id);
                  const active = state.guided && snapshot.active.includes(node.id);
                  const badge = AGENT_BADGES[node.id];
                  const links = cardLinksForNode(node.id, state.bank);
                  return (
                    <li key={node.id}>
                      <div
                        className={`rounded-xl bg-white shadow-panel ${active ? "border-2 border-goodgreen-700" : node.kind === "decisao" ? "border border-dashed border-ink-muted/60" : node.kind === "fim" ? "border-2 border-ink/70" : "border border-slate-200"} ${
                          highlightId === node.id ? "flx-flash" : ""
                        }`}
                      >
                        <button
                          id={`flx-m-${node.id}`}
                          type="button"
                          aria-expanded={isOpen}
                          aria-controls={`flx-m-details-${node.id}`}
                          onClick={() =>
                            setOpen((current) => {
                              const next = new Set(current);
                              if (next.has(node.id)) next.delete(node.id);
                              else next.add(node.id);
                              return next;
                            })
                          }
                          className="flex w-full scroll-mt-28 items-start gap-2.5 rounded-xl px-3.5 py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-400"
                        >
                          <Icon className="mt-0.5 h-4 w-4 shrink-0 text-goodgreen-700" aria-hidden="true" />
                          <span className="min-w-0 flex-1">
                            <span className="block text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                              {NODE_KIND_LABEL[node.kind]}
                              {status ? ` · ${status}` : ""}
                            </span>
                            <span className="block font-display text-[15px] font-semibold leading-snug text-ink">{nodeLabel(node)}</span>
                            {(node.deadline || node.system) && <span className="block text-xs text-ink-muted">{node.deadline ?? node.system}</span>}
                          </span>
                          <ChevronDown className={`mt-1 h-4 w-4 shrink-0 text-ink-muted transition-transform ${isOpen ? "rotate-180" : ""}`} aria-hidden="true" />
                        </button>
                        {(badge || links.length > 0) && (
                          <div className="-mt-1 flex flex-wrap items-center gap-x-3 gap-y-2 px-3.5 pb-3 pl-10">
                            {badge && (
                              <span className="inline-flex min-w-0 items-center gap-1 text-xs">
                                <span className="font-semibold text-goodgreen-900">{AGENTS[badge.agent].name}</span>
                                <AgentInfoButton agent={badge.agent} />
                                <span className="text-ink-soft">· {badge.label}</span>
                              </span>
                            )}
                            {links.length > 0 && (
                              <span className="flex items-center gap-1.5" role="group" aria-label={`Consultas rápidas de ${node.title}`}>
                                {links.map((link) => (
                                  <LinkChip key={link.id} link={link} size="list" />
                                ))}
                              </span>
                            )}
                          </div>
                        )}
                        {isOpen && (
                          <div id={`flx-m-details-${node.id}`} className="border-t border-slate-100 pt-3">
                            <NodeDetails node={node} ctx={mobileCtx} />
                          </div>
                        )}
                      </div>
                      {(flow.outgoing.get(node.id) ?? []).length > 0 && (
                        <ul className="ml-5 mt-1.5 space-y-1.5 border-l-2 border-dotted border-goodgreen-200 py-1 pl-3">
                          {(flow.outgoing.get(node.id) ?? []).map((edge) => {
                            const EdgeIcon = edgeIcon(edge);
                            const target = flow.nodeById.get(edge.to)!;
                            const taken = snapshot.takenEdges.has(edge.id);
                            return (
                              <li key={edge.id}>
                                <button
                                  id={`flx-m-edge-${edge.id}`}
                                  type="button"
                                  onClick={() => openNode(edge.to)}
                                  aria-label={`Post-it: ${edge.label}. ${EDGE_KIND_LABEL[edge.kind]}. Ir para ${nodeLabel(target)}`}
                                  className={`relative flex w-full scroll-mt-28 items-start gap-2 rounded-lg border bg-goodgreen-50 px-3 py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-400 ${
                                    taken ? "border-goodgreen-500" : "border-goodgreen-200"
                                  } ${edge.kind === "correcao" ? "border-dashed" : ""} ${highlightId === edge.id ? "flx-flash" : ""}`}
                                >
                                  <span aria-hidden="true" className="flx-note-fold" />
                                  <EdgeIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-goodgreen-800" aria-hidden="true" />
                                  <span className="min-w-0">
                                    <span className="block text-sm font-semibold text-goodgreen-900">{edge.label}</span>
                                    <span className="flex items-center gap-1 text-xs text-goodgreen-800">
                                      <ArrowDown className="h-3 w-3" aria-hidden="true" />
                                      {nodeLabel(target)}
                                    </span>
                                  </span>
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </li>
                  );
                })}
            </ol>
          </section>
        ))}
      </div>
    );
  }
);
