import {
  AUTONOMO_CHECKLIST,
  BUYER_CHECKLIST,
  CLT_CHECKLIST,
  FLOW_EDGES,
  FLOW_NODES,
  FLOW_PHASES,
  PRODUCT_CHECKLIST,
  PROPERTY_CHECKLISTS,
  SELLER_CHECKLIST,
  SELLER_RESTRICTION_CHECKLIST
} from "./fluxogramaData";
import type {
  BankId,
  CaseProfile,
  ChecklistGroup,
  ChecklistItem,
  ChecklistRef,
  FlowText,
  PhaseId,
  ResolvedEdge,
  ResolvedFlow,
  ResolvedNode
} from "./fluxogramaTypes";

export const BANK_LABELS: Record<BankId, string> = { caixa: "CAIXA", outros: "Outros bancos" };

export const DEFAULT_PROFILE: CaseProfile = {
  renda: "clt",
  produto: "mcmv",
  imovel: "usado",
  vendedorComRestricao: false
};

/** Texto conforme o banco. `null` quando a instrução é exclusiva da CAIXA e não há alternativa. */
export function resolveText(text: FlowText, bank: BankId): string | null {
  if (typeof text === "string") return text;
  if (bank === "caixa") return text.text;
  if (text.outros) return text.outros;
  return text.caixa ? null : text.text;
}

function resolveList(list: FlowText[] | undefined, bank: BankId): string[] {
  return (list ?? []).map((item) => resolveText(item, bank)).filter((item): item is string => Boolean(item));
}

export function splitLabel(label: string): { condition: string; action?: string } {
  const [condition, ...rest] = label.split(" · ");
  return { condition, action: rest.length ? rest.join(" · ") : undefined };
}

const flowCache = new Map<BankId, ResolvedFlow>();

export function resolveFlow(bank: BankId): ResolvedFlow {
  const cached = flowCache.get(bank);
  if (cached) return cached;

  const nodes: ResolvedNode[] = FLOW_NODES.map((node) => ({
    id: node.id,
    code: node.code,
    phase: node.phase,
    kind: node.kind,
    title: resolveText(node.title, bank) ?? "",
    objective: resolveText(node.objective, bank) ?? "",
    actions: resolveList(node.actions, bank),
    conditions: resolveList(node.conditions, bank),
    alerts: resolveList(node.alerts, bank),
    deadline: node.deadline ? resolveText(node.deadline, bank) ?? undefined : undefined,
    system: node.system ? resolveText(node.system, bank) ?? undefined : undefined,
    checklists: node.checklists ?? [],
    shortcuts: node.shortcuts ?? [],
    outcome: node.outcome,
    finalNote: node.finalNote ? resolveText(node.finalNote, bank) ?? undefined : undefined,
    keywords: (node.keywords ?? []).filter((keyword) => bank === "caixa" || !CAIXA_ONLY_TERMS.some((term) => keyword.toLowerCase().includes(term.toLowerCase())))
  }));

  const edges: ResolvedEdge[] = FLOW_EDGES.map((edge) => {
    const label = resolveText(edge.label, bank) ?? "";
    return { ...edge, label, ...splitLabel(label) };
  });

  const outgoing = new Map<string, ResolvedEdge[]>();
  const incoming = new Map<string, ResolvedEdge[]>();
  for (const node of nodes) {
    outgoing.set(node.id, []);
    incoming.set(node.id, []);
  }
  for (const edge of edges) {
    outgoing.get(edge.from)?.push(edge);
    incoming.get(edge.to)?.push(edge);
  }

  const flow: ResolvedFlow = {
    bank,
    nodes,
    edges,
    nodeById: new Map(nodes.map((node) => [node.id, node])),
    edgeById: new Map(edges.map((edge) => [edge.id, edge])),
    outgoing,
    incoming
  };
  flowCache.set(bank, flow);
  return flow;
}

/** Termos de sistemas e procedimentos exclusivos da CAIXA, usados nos testes e no filtro de sinônimos. */
export const CAIXA_ONLY_TERMS = ["SIOPI", "CIWEB", "SICTD", "SICAQ", "Caixa Aqui", "CCA", "DAMP", "ITI", "reserva", "5 dias úteis", "3 dias úteis"];

export function phaseTitle(phase: PhaseId): string {
  return FLOW_PHASES.find((item) => item.id === phase)?.title ?? "";
}

export function phaseOrder(phase: PhaseId): number {
  return FLOW_PHASES.find((item) => item.id === phase)?.order ?? 0;
}

export function nodeLabel(node: Pick<ResolvedNode, "code" | "title">): string {
  return node.code ? `${node.code} · ${node.title}` : node.title;
}

export interface ResolvedChecklistItem {
  key: string;
  text: string;
  required: boolean;
  hint?: string;
}

export interface ResolvedChecklistGroup {
  id: string;
  title: string;
  items: ResolvedChecklistItem[];
  /** Grupo que depende de uma escolha de perfil. */
  profileField?: keyof CaseProfile;
}

function resolveGroup(group: ChecklistGroup, bank: BankId, prefix: string): ResolvedChecklistGroup {
  return {
    id: group.id,
    title: group.title,
    items: group.items
      .map((item: ChecklistItem): ResolvedChecklistItem | null => {
        const text = resolveText(item.text, bank);
        if (!text) return null;
        return {
          // Marcações que liberam o percurso têm chave fixa; as demais são próprias da etapa.
          key: item.id.startsWith("assessoria-") || item.id.startsWith("boleto-") ? item.id : `${prefix}:${group.id}:${item.id}`,
          text,
          required: Boolean(item.required),
          hint: item.hint
        };
      })
      .filter((item): item is ResolvedChecklistItem => item !== null)
  };
}

function profileGroups(ref: ChecklistRef, profile: CaseProfile): ChecklistGroup[] {
  if (typeof ref !== "string") return [ref.gate];
  switch (ref) {
    case "comprador":
      return [BUYER_CHECKLIST];
    case "renda":
      return [profile.renda === "clt" ? CLT_CHECKLIST : AUTONOMO_CHECKLIST];
    case "produto":
      return [PRODUCT_CHECKLIST];
    case "vendedor":
      return [SELLER_CHECKLIST];
    case "vendedor-restricao":
      return profile.vendedorComRestricao ? [SELLER_RESTRICTION_CHECKLIST] : [];
    case "imovel":
      return [PROPERTY_CHECKLISTS[profile.imovel]];
  }
}

const PROFILE_FIELD: Partial<Record<string, keyof CaseProfile>> = {
  renda: "renda",
  produto: "produto",
  "vendedor-restricao": "vendedorComRestricao",
  imovel: "imovel"
};

/** Checklists do painel conforme o perfil do caso. Marcações usam chaves estáveis por etapa. */
export function nodeChecklists(node: ResolvedNode, profile: CaseProfile, bank: BankId): ResolvedChecklistGroup[] {
  const groups: ResolvedChecklistGroup[] = [];
  for (const ref of node.checklists) {
    for (const group of profileGroups(ref, profile)) {
      const field = typeof ref === "string" ? PROFILE_FIELD[ref] : undefined;
      groups.push({ ...resolveGroup(group, bank, node.id), profileField: field });
    }
  }
  return groups;
}

/** Todos os grupos possíveis da etapa, de qualquer perfil, para a busca. */
export function allNodeChecklists(node: ResolvedNode, bank: BankId): ResolvedChecklistGroup[] {
  const groups: ChecklistGroup[] = [];
  for (const ref of node.checklists) {
    if (typeof ref !== "string") groups.push(ref.gate);
    else if (ref === "renda") groups.push(CLT_CHECKLIST, AUTONOMO_CHECKLIST);
    else if (ref === "imovel") groups.push(PROPERTY_CHECKLISTS.usado, PROPERTY_CHECKLISTS.novo);
    else if (ref === "vendedor-restricao") groups.push(SELLER_RESTRICTION_CHECKLIST);
    else groups.push(...profileGroups(ref, DEFAULT_PROFILE));
  }
  return groups.map((group) => resolveGroup(group, bank, node.id));
}
