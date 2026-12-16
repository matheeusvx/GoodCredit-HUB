import type { HubView } from "../Sidebar";

export type BankId = "caixa" | "outros";

export type PhaseId = "entrada-credito" | "assessoria-engenharia" | "fgts-juridico" | "contrato-cartorio";

/** Forma do bloco no mapa. */
export type NodeKind = "etapa" | "decisao" | "paralelo" | "encontro" | "fim";

/** Tipo de passagem de uma ligação. */
export type EdgeKind = "escolha" | "sequencia" | "paralelo" | "encontro" | "correcao" | "encerramento";

/**
 * Texto com variação por banco. `caixa: true` marca instruções exclusivas da CAIXA. Em outros
 * bancos o item usa `outros` quando existe e some quando não existe.
 */
export type FlowText = string | { text: string; caixa?: true; outros?: string };

export type IncomeProfile = "clt" | "autonomo";
export type ProductProfile = "mcmv" | "sbpe";
export type PropertyType = "usado" | "novo" | "construcao" | "empreendimento";

export interface CaseProfile {
  renda: IncomeProfile;
  produto: ProductProfile;
  imovel: PropertyType;
  vendedorComRestricao: boolean;
}

export interface ChecklistItem {
  id: string;
  text: FlowText;
  /** Exigência destacada no painel, como o extrato do FGTS para CLT. */
  required?: boolean;
  hint?: string;
}

export interface ChecklistGroup {
  id: string;
  title: string;
  items: ChecklistItem[];
}

/** Grupo de checklist resolvido pelo perfil, ou fixo. */
export type ChecklistRef =
  | "comprador"
  | "renda"
  | "produto"
  | "vendedor"
  | "vendedor-restricao"
  | "imovel"
  | { gate: ChecklistGroup };

export interface FlowNode {
  id: string;
  code?: string;
  phase: PhaseId;
  kind: NodeKind;
  title: FlowText;
  objective: FlowText;
  actions?: FlowText[];
  conditions?: FlowText[];
  alerts?: FlowText[];
  deadline?: FlowText;
  system?: FlowText;
  checklists?: ChecklistRef[];
  shortcuts?: HubView[];
  outcome?: "sucesso" | "distrato";
  /** Orientação exibida apenas dentro do cartão final. */
  finalNote?: FlowText;
  /** Sinônimos curados para a busca. */
  keywords?: string[];
}

export interface FlowEdge {
  id: string;
  from: string;
  to: string;
  /** Texto do post-it: condição · ação. */
  label: FlowText;
  kind: EdgeKind;
  /** Marcação que precisa estar confirmada para seguir no percurso guiado. */
  requires?: string;
  /** Ligação ilustrativa de um retorno dinâmico. */
  example?: boolean;
}

/** Agentes de IA de apoio, usados fora do Hub. Não são fonte oficial de restrição ou aprovação. */
export type AgentId = "goodinho" | "bob";

export interface AgentInfo {
  id: AgentId;
  name: string;
  /** Texto exato da dica ⓘ. */
  about: string;
}

/** Orientação de uso de um agente em um ponto do fluxo. Não cria decisão no percurso. */
export interface AgentTask {
  id: string;
  agent: AgentId;
  /** Tarefa curta, como aparece no mapa. */
  task: string;
  /** Orientação completa do painel: qual agente usar e para quê. */
  guidance: string;
  /** Etapas em que a tarefa é feita. */
  nodes?: string[];
  /** Ligações em que a tarefa começa, como a defesa de valor em O → Q. */
  edges?: string[];
  /** Etapas que só recebem um lembrete da tarefa, sem selo no cartão. */
  reminderNodes?: string[];
  /** Sinônimos para a busca. */
  keywords?: string[];
}

/** Selo do agente no cartão: um por superfície, com as tarefas agrupadas. */
export interface AgentBadge {
  agent: AgentId;
  label: string;
}

export interface FlowPhase {
  id: PhaseId;
  order: number;
  title: string;
  summary: string;
}

export interface ResolvedNode {
  id: string;
  code?: string;
  phase: PhaseId;
  kind: NodeKind;
  title: string;
  objective: string;
  actions: string[];
  conditions: string[];
  alerts: string[];
  deadline?: string;
  system?: string;
  checklists: ChecklistRef[];
  shortcuts: HubView[];
  outcome?: "sucesso" | "distrato";
  finalNote?: string;
  keywords: string[];
}

export interface ResolvedEdge {
  id: string;
  from: string;
  to: string;
  label: string;
  condition: string;
  action?: string;
  kind: EdgeKind;
  requires?: string;
  example?: boolean;
}

export interface ResolvedFlow {
  bank: BankId;
  nodes: ResolvedNode[];
  edges: ResolvedEdge[];
  nodeById: Map<string, ResolvedNode>;
  edgeById: Map<string, ResolvedEdge>;
  outgoing: Map<string, ResolvedEdge[]>;
  incoming: Map<string, ResolvedEdge[]>;
}
