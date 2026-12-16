import { ArrowRight, ChevronDown, Map as MapIcon } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { FLOW_PHASES } from "./fluxogramaData";
import { nodeLabel } from "./fluxogramaFlow";
import type { JourneySnapshot } from "./fluxogramaJourney";
import type { PhaseId, ResolvedFlow } from "./fluxogramaTypes";
import { NODE_KIND_LABEL, nodeKindIcon } from "./fluxogramaUi";

const MIN_CARD = 300;
const GAP = 16;

/** Visão geral agrupada por fase. Cada fase pode ser expandida; um item abre o mapa no ponto. */
export function FluxogramaOverview({
  flow,
  snapshot,
  guided,
  onOpenNode,
  onOpenPhase
}: {
  flow: ResolvedFlow;
  snapshot: JourneySnapshot;
  guided: boolean;
  onOpenNode: (id: string) => void;
  onOpenPhase: (phase: PhaseId) => void;
}) {
  const [expanded, setExpanded] = useState<Set<PhaseId>>(() => new Set());
  // Colunas pela largura real da área (zoom do navegador, menu lateral, painel): 4, 2 ou 1, nunca uma
  // fileira desequilibrada, e cada cartão com pelo menos MIN_CARD de largura.
  const listRef = useRef<HTMLOListElement>(null);
  const [columns, setColumns] = useState(4);
  useLayoutEffect(() => {
    const element = listRef.current;
    if (!element) return;
    const measure = () => {
      const width = element.clientWidth;
      const fits = (count: number) => width >= count * MIN_CARD + (count - 1) * GAP;
      setColumns(fits(4) ? 4 : fits(2) ? 2 : 1);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // Entrada encadeada só ao abrir a visão geral.
  const [intro, setIntro] = useState(true);
  useEffect(() => {
    const timer = window.setTimeout(() => setIntro(false), 1200);
    return () => window.clearTimeout(timer);
  }, []);

  function toggle(phase: PhaseId) {
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(phase)) next.delete(phase);
      else next.add(phase);
      return next;
    });
  }

  return (
    <div className="flx-fade-in h-full overflow-y-auto bg-canvas px-4 py-6 sm:px-6 xl:px-8">
      <ol
        ref={listRef}
        className="grid gap-4"
        style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
        aria-label="Fases do processo"
      >
        {FLOW_PHASES.map((phase, index) => {
          const nodes = flow.nodes.filter((node) => node.phase === phase.id);
          const numbered = nodes.filter((node) => node.code);
          const decisions = nodes.filter((node) => node.kind === "decisao").length;
          const isOpen = expanded.has(phase.id);
          const shown = isOpen ? nodes : numbered.slice(0, 5);
          const ids = new Set(nodes.map((node) => node.id));
          const exits = flow.edges.filter((edge) => ids.has(edge.from) && !ids.has(edge.to) && edge.kind !== "correcao" && edge.kind !== "encerramento" && edge.to !== "IMP");
          const listId = `fase-${phase.id}`;
          const activeHere = guided ? snapshot.active.filter((id) => ids.has(id)) : [];
          return (
            <li
              key={phase.id}
              // Subgrade: cabeçalho, etapas, ações e passagem ocupam as mesmas linhas em todos os cartões da fileira.
              className="flx-overview-card row-span-4 grid min-w-0 grid-cols-[minmax(0,1fr)] grid-rows-subgrid gap-0 rounded-2xl border border-slate-200 bg-white shadow-panel"
              style={{ "--flx-delay": `${index * 70}ms` } as CSSProperties}
            >
              <div className="flex flex-col px-5 pt-5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-goodgreen-700">Fase {phase.order}</p>
                <h2 className="mt-1 font-display text-lg font-bold text-ink">{phase.title}</h2>
                <p className="mt-1 text-sm text-ink-soft">{phase.summary}</p>
                <p className="mt-auto pt-2 text-xs font-medium text-ink-muted">
                  {nodes.length} blocos · {decisions} {decisions === 1 ? "decisão" : "decisões"}
                  {activeHere.length > 0 && <span className="ml-1 font-semibold text-goodgreen-800">· percurso nesta fase</span>}
                </p>
              </div>
              <ul id={listId} className="space-y-0.5 px-3 pb-2 pt-3">
                {shown.map((node, nodeIndex) => {
                  const Icon = nodeKindIcon(node);
                  const active = guided && snapshot.active.includes(node.id);
                  return (
                    <li
                      key={node.id}
                      className="flx-rise"
                      style={
                        {
                          // Na entrada, as etapas seguem o cartão da fase; depois (ver mais), entram na hora.
                          "--flx-delay": intro ? `${index * 70 + 160}ms` : "0ms",
                          "--flx-i": intro ? Math.min(nodeIndex, 8) : 0
                        } as CSSProperties
                      }
                    >
                      <button
                        type="button"
                        onClick={() => onOpenNode(node.id)}
                        className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm transition hover:bg-goodgreen-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-300 ${
                          active ? "bg-goodgreen-50 font-semibold text-goodgreen-900 ring-1 ring-goodgreen-300" : "text-ink"
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5 shrink-0 text-goodgreen-700" aria-hidden="true" />
                        <span className="min-w-0 flex-1 truncate" title={nodeLabel(node)}>
                          {nodeLabel(node)}
                        </span>
                        <span className="sr-only">{NODE_KIND_LABEL[node.kind]}</span>
                        {active && <span className="text-[10px] font-bold uppercase tracking-wide text-goodgreen-700">Atual</span>}
                      </button>
                    </li>
                  );
                })}
              </ul>
              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 border-t border-slate-100 px-5 py-3">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={listId}
                  onClick={() => toggle(phase.id)}
                  className="-ml-2 inline-flex h-9 items-center gap-1 whitespace-nowrap rounded-lg px-2 text-sm font-semibold text-goodgreen-800 hover:bg-goodgreen-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-300"
                >
                  <ChevronDown className={`h-4 w-4 transition-transform ${isOpen ? "rotate-180" : ""}`} aria-hidden="true" />
                  {isOpen ? "Recolher fase" : `Expandir fase (${nodes.length})`}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenPhase(phase.id)}
                  className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 px-2.5 text-sm font-semibold text-ink-soft hover:border-goodgreen-300 hover:text-goodgreen-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-300"
                >
                  <MapIcon className="h-4 w-4" aria-hidden="true" /> Ver no mapa
                </button>
              </div>
              {index < FLOW_PHASES.length - 1 && exits.length > 0 ? (
                <div className="border-t border-dashed border-slate-200 px-5 pb-4 pt-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">Passagem para a fase {phase.order + 1}</p>
                  <ul className="mt-2 space-y-1.5">
                    {exits
                      .filter((edge) => flow.nodeById.get(edge.to)?.phase === FLOW_PHASES[index + 1].id)
                      .map((edge) => (
                        <li
                          key={edge.id}
                          className="relative grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 rounded-lg border border-goodgreen-200 bg-goodgreen-50 py-2 pl-2.5 pr-4 text-xs leading-snug text-goodgreen-900"
                        >
                          <span aria-hidden="true" className="flx-note-fold" />
                          <span className="font-semibold">{edge.label}</span>
                          <ArrowRight className="h-3 w-3 text-goodgreen-700" aria-hidden="true" />
                          <span className="font-medium text-goodgreen-800">{flow.nodeById.get(edge.to)!.title}</span>
                        </li>
                      ))}
                  </ul>
                </div>
              ) : (
                <div aria-hidden="true" />
              )}
            </li>
          );
        })}
      </ol>

      <section className="mt-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-panel" aria-label="Finais do processo">
        <h2 className="font-display text-base font-bold text-ink">Dois finais distintos</h2>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {["AM", "DIS"].map((id) => {
            const node = flow.nodeById.get(id)!;
            const Icon = nodeKindIcon(node);
            return (
              <button
                key={id}
                type="button"
                onClick={() => onOpenNode(id)}
                className="flex items-start gap-2.5 rounded-xl border-2 border-ink/70 px-4 py-3 text-left transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-300"
              >
                <Icon className="mt-0.5 h-4 w-4 shrink-0 text-ink" aria-hidden="true" />
                <span>
                  <span className="block text-sm font-semibold text-ink">{nodeLabel(node)}</span>
                  <span className="block text-xs text-ink-soft">{node.objective}</span>
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
