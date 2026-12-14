/**
 * Contrato da Esteira de Atendimento, espelhando GET /api/rauzee/esteira e POST /api/rauzee/retornos
 * (funções rauzee_queue e rauzee_event, migração 202612140003). Valores nulos não significam zero.
 */

export type EsteiraQueue = "all" | "overdue" | "today" | "upcoming" | "week" | "unscheduled";
export type EsteiraItemQueue = "overdue" | "today" | "upcoming" | "unscheduled";
export type EsteiraMinIdle = "" | "2" | "7" | "15" | "30" | "unknown";

/** Linha de rauzee_items. A lista acrescenta os campos calculados opcionais abaixo. */
export interface EsteiraItem {
  work_item_id: string;
  source_type: "loan";
  source_id: string;
  lifecycle?: string | null;
  client_name: string | null;
  phone: string | null;
  person_id?: string | null;
  step_id: string | null;
  step_name: string | null;
  tags: string[] | null;
  pendency_count: number | null;
  owner_user_id: string | null;
  owner_user_ids: string[];
  /** Preenchido quando o responsável foi escolhido manualmente no Hub; nulo segue a etapa. */
  manual_owner_id?: string | null;
  next_contact_on: string | null;
  next_action: string | null;
  contact_target: string | null;
  source_created_at: string | null;
  source_updated_at: string | null;
  synced_at?: string | null;
  last_contact_at: string | null;
  last_attempt_at: string | null;
  version: number;
  queue?: EsteiraItemQueue;
  can_edit?: boolean;
  missing_from_latest?: boolean | null;
  idle_days?: number | null;
  days_since_contact?: number | null;
}

export interface EsteiraCounts {
  all: number;
  overdue: number;
  today: number;
  upcoming: number;
  week: number;
  unscheduled: number;
}

export interface EsteiraStepCount {
  name: string;
  id: string | null;
  count: number;
}

export interface EsteiraSyncState {
  lastSuccessfulSyncAt: string | null;
  failed: boolean;
}

export interface EsteiraListResponse {
  items: EsteiraItem[];
  counts: EsteiraCounts;
  steps: EsteiraStepCount[];
  today: string;
  nextCursor: number | null;
  canManage: boolean;
  canViewAll: boolean;
  sync: { loan?: EsteiraSyncState };
  directory?: EsteiraDirectory;
}

export type EsteiraActionKind = "schedule" | "reschedule" | "cancel" | "contact" | "attempt";
export type EsteiraEventKind = EsteiraActionKind | "handoff" | "transfer";

export interface EsteiraEventPayload {
  kind: EsteiraEventKind | string;
  next_date?: string | null;
  note?: string;
  channel?: string;
  contact_target?: string;
  next_action?: string;
  from_step?: string | null;
  to_step?: string | null;
  previous_owners?: string[];
  owner_user_ids?: string[];
  lifecycle?: string | null;
  [key: string]: unknown;
}

export interface EsteiraEvent {
  event_id: string;
  work_item_id: string;
  actor_user_id: string | null;
  occurred_at: string;
  previous_date: string | null;
  previous_owner: string | null;
  payload: EsteiraEventPayload;
}

export interface EsteiraDetailResponse {
  item: EsteiraItem;
  canEdit: boolean;
  events: EsteiraEvent[];
  directory?: EsteiraDirectory;
}

/** Corpo aceito por POST /api/rauzee/retornos (validEvent). */
export interface EsteiraEventInput {
  event_id: string;
  work_item_id: string;
  version: number;
  kind: EsteiraActionKind;
  next_date?: string | null;
  note?: string;
  channel?: string;
  contact_target?: string;
  next_action?: string;
}

/** Transferência de responsável no Hub. owner_user_id nulo restaura a distribuição da etapa. */
export interface EsteiraTransferInput {
  event_id: string;
  work_item_id: string;
  version: number;
  kind: "transfer";
  owner_user_id: string | null;
  note?: string;
}

/** A transferência não devolve o item: quem enviou pode ter perdido o acesso. */
export interface EsteiraTransferResponse {
  replayed: boolean;
}

export interface EsteiraSubmitResponse {
  item: EsteiraItem;
  replayed: boolean;
}

export interface EsteiraFilters {
  queue: EsteiraQueue;
  owner: string;
  stepId: string | null;
  stepName: string | null;
  tag: string;
  q: string;
  minIdle: EsteiraMinIdle;
  sortIdle: boolean;
}

/** UUID para nome dos integrantes com display_name preenchido. */
export type EsteiraDirectory = Record<string, string>;
