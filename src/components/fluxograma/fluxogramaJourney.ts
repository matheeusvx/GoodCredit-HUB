/**
 * Percurso guiado em memória. O andamento é um registro de passagens; o estado atual é obtido
 * reproduzindo esse registro. Assim, voltar, mudar uma resposta ou reiniciar descartam apenas as
 * passagens que dependem da alteração, preservando as frentes paralelas independentes.
 */
import { CREDIT_NODE, IMPEDIMENT_NODE, JOIN_RULES, RESUME_NODE, START_NODE } from "./fluxogramaData";
import { nodeLabel } from "./fluxogramaFlow";
import type { ResolvedFlow } from "./fluxogramaTypes";

export interface JourneyEntry {
  id: number;
  node: string;
  /** Ligações do mapa percorridas nesta passagem. Retomadas dinâmicas usam o prefixo `retomar:`. */
  edges: string[];
  targets: string[];
}

export interface JourneyState {
  log: JourneyEntry[];
  nextId: number;
}

export const EMPTY_JOURNEY: JourneyState = { log: [], nextId: 1 };

export interface JoinStatus {
  node: string;
  base?: string;
  groups: Array<{ label: string; done: boolean }>;
}

export interface JourneySnapshot {
  /** Etapas ativas: mais de uma quando há atividades paralelas. */
  active: string[];
  visited: Set<string>;
  takenEdges: Set<string>;
  /** Encontros com ao menos uma chegada e condições ainda pendentes. */
  waiting: JoinStatus[];
  /** Etapa a retomar depois do crédito. */
  creditOrigin: string | null;
  /** Passagens das quais cada passagem depende. */
  deps: Map<number, number[]>;
  /** Última passagem registrada em cada etapa. */
  lastEntryByNode: Map<string, JourneyEntry>;
  finished: "sucesso" | "distrato" | null;
}

export interface JourneyAction {
  id: string;
  node: string;
  label: string;
  edges: string[];
  targets: string[];
  disabled: boolean;
  reason?: string;
  kind: "ligacao" | "paralelo" | "credito" | "retomar";
}

const GENERIC_CREDIT_PHASES = new Set(["assessoria-engenharia", "fgts-juridico", "contrato-cartorio"]);

export function replayJourney(journey: JourneyState): JourneySnapshot {
  const active = new Map<string, number[]>([[START_NODE, []]]);
  const arrivals = new Map<string, Map<number, number>>();
  const visited = new Set<string>([START_NODE]);
  const takenEdges = new Set<string>();
  const deps = new Map<number, number[]>();
  const lastEntryByNode = new Map<string, JourneyEntry>();
  let creditOrigin: string | null = null;

  for (const entry of journey.log) {
    const consumed = active.get(entry.node);
    if (!consumed) continue;
    active.delete(entry.node);
    deps.set(entry.id, consumed);
    lastEntryByNode.set(entry.node, entry);

    entry.targets.forEach((target, index) => {
      const edgeId = entry.edges[index] ?? "";
      if (target === IMPEDIMENT_NODE) creditOrigin = entry.node;
      if (entry.node === "F" && target === CREDIT_NODE) creditOrigin = null;
      if (entry.node === RESUME_NODE || (entry.node === CREDIT_NODE && target !== "RET")) creditOrigin = null;
      if (!edgeId.startsWith("credito:") && !edgeId.startsWith("retomar:")) takenEdges.add(edgeId);
      visited.add(target);

      const rule = JOIN_RULES[target];
      const groupIndex = rule ? rule.groups.findIndex((group) => group.edges.includes(edgeId)) : -1;
      if (rule && groupIndex >= 0) {
        const received = arrivals.get(target) ?? new Map<number, number>();
        received.set(groupIndex, entry.id);
        arrivals.set(target, received);
        if (received.size === rule.groups.length) {
          active.set(target, [...received.values()]);
          arrivals.delete(target);
        }
      } else {
        active.set(target, [entry.id]);
      }
    });
  }

  const waiting: JoinStatus[] = [...arrivals.entries()].map(([node, received]) => ({
    node,
    base: JOIN_RULES[node].base,
    groups: JOIN_RULES[node].groups.map((group, index) => ({ label: group.label, done: received.has(index) }))
  }));

  const activeIds = [...active.keys()];
  const finished = activeIds.includes("AM") ? "sucesso" : activeIds.includes("DIS") ? "distrato" : null;
  return { active: activeIds, visited, takenEdges, waiting, creditOrigin, deps, lastEntryByNode, finished };
}

/** Ações disponíveis em uma etapa ativa do percurso. */
export function journeyActions(
  flow: ResolvedFlow,
  snapshot: JourneySnapshot,
  nodeId: string,
  checks: Record<string, boolean>
): JourneyAction[] {
  if (!snapshot.active.includes(nodeId)) return [];
  const node = flow.nodeById.get(nodeId);
  if (!node || node.kind === "fim") return [];
  const outgoing = flow.outgoing.get(nodeId) ?? [];

  if (node.kind === "paralelo") {
    const blocked = outgoing.find((edge) => edge.requires && !checks[edge.requires]);
    return [
      {
        id: `${nodeId}:paralelo`,
        node: nodeId,
        label: `Concluir e abrir ${outgoing.length} frentes em paralelo`,
        edges: outgoing.map((edge) => edge.id),
        targets: outgoing.map((edge) => edge.to),
        disabled: Boolean(blocked),
        kind: "paralelo"
      }
    ];
  }

  if (nodeId === RESUME_NODE) {
    const origin = snapshot.creditOrigin;
    if (!origin) return [];
    const staticEdge = outgoing.find((edge) => edge.to === origin);
    const originNode = flow.nodeById.get(origin);
    return [
      {
        id: `${nodeId}:retomar:${origin}`,
        node: nodeId,
        label: `Retomar ${originNode ? nodeLabel(originNode) : origin}`,
        edges: [staticEdge ? staticEdge.id : `retomar:${origin}`],
        targets: [origin],
        disabled: false,
        kind: "retomar"
      }
    ];
  }

  const actions: JourneyAction[] = outgoing.map((edge) => {
    const blocked = Boolean(edge.requires && !checks[edge.requires]);
    let disabled = blocked;
    let reason: string | undefined = blocked ? gateReason(edge.requires) : undefined;
    if (nodeId === CREDIT_NODE && edge.to === RESUME_NODE && !snapshot.creditOrigin) {
      disabled = true;
      reason = "Sem etapa de origem registrada. Depois de uma reprovação, indique a reanálise.";
    }
    return {
      id: edge.id,
      node: nodeId,
      label: edge.label,
      edges: [edge.id],
      targets: [edge.to],
      disabled,
      reason,
      kind: "ligacao"
    };
  });

  const hasCreditExit = outgoing.some((edge) => edge.to === IMPEDIMENT_NODE);
  if (!hasCreditExit && node.kind === "etapa" && GENERIC_CREDIT_PHASES.has(node.phase)) {
    actions.push({
      id: `${nodeId}:credito`,
      node: nodeId,
      label: "Impedimento sem solução específica · voltar ao crédito",
      edges: [`credito:${nodeId}`],
      targets: [IMPEDIMENT_NODE],
      disabled: false,
      kind: "credito"
    });
  }
  return actions;
}

function gateReason(gate: string | undefined): string {
  if (gate === "assessoria-paga") return "Confirme o pagamento da assessoria no checklist para iniciar a engenharia.";
  if (gate === "boleto-engenharia-compensado") return "Confirme a compensação do boleto de engenharia no checklist.";
  return "Confirme o item pendente no checklist.";
}

export function takeAction(journey: JourneyState, action: JourneyAction): JourneyState {
  if (action.disabled) return journey;
  const entry: JourneyEntry = { id: journey.nextId, node: action.node, edges: action.edges, targets: action.targets };
  return { log: [...journey.log, entry], nextId: journey.nextId + 1 };
}

/** Remove uma passagem e tudo o que depende dela. */
export function removeWithDependents(journey: JourneyState, entryId: number): JourneyState {
  const { deps } = replayJourney(journey);
  const removed = new Set<number>([entryId]);
  for (const entry of journey.log) {
    if (removed.has(entry.id)) continue;
    if ((deps.get(entry.id) ?? []).some((dep) => removed.has(dep))) removed.add(entry.id);
  }
  return { ...journey, log: journey.log.filter((entry) => !removed.has(entry.id)) };
}

/** Volta a última passagem. */
export function undoJourney(journey: JourneyState): JourneyState {
  const last = journey.log[journey.log.length - 1];
  return last ? removeWithDependents(journey, last.id) : journey;
}

/**
 * Troca a resposta dada em uma etapa já percorrida. Descarta só as passagens dependentes daquele
 * ramo e registra a nova escolha.
 */
export function changeAnswer(
  flow: ResolvedFlow,
  journey: JourneyState,
  nodeId: string,
  edgeId: string,
  checks: Record<string, boolean>
): JourneyState {
  const snapshot = replayJourney(journey);
  const entry = snapshot.lastEntryByNode.get(nodeId);
  if (!entry) return journey;
  const trimmed = removeWithDependents(journey, entry.id);
  const action = journeyActions(flow, replayJourney(trimmed), nodeId, checks).find((item) => item.edges.includes(edgeId));
  return action ? takeAction(trimmed, action) : trimmed;
}
