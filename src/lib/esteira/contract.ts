import type {
  EsteiraActionKind,
  EsteiraDirectory,
  EsteiraEventInput,
  EsteiraFilters,
  EsteiraItem,
  EsteiraTransferInput
} from "../../types/esteira";
import { isCivilDate } from "./dates";

export const ESTEIRA_PAGE_SIZE = 50;
export const NOTE_MAX = 2000;
export const SHORT_TEXT_MAX = 250;
export const QUERY_TEXT_MAX = 150;

export const DEFAULT_FILTERS: EsteiraFilters = {
  queue: "all",
  owner: "all",
  stepId: null,
  stepName: null,
  tag: "",
  q: "",
  minIdle: "",
  sortIdle: false
};

/** Ordem operacional das etapas (a mesma da função rauzee_queue). */
export const STEP_ORDER = ["Prospecção", "Crédito", "Engenharia", "FGTS", "Jurídico", "Finalização"] as const;

export function stepDisplayName(name: string | null): string {
  if (!name) return "Etapa não informada";
  return name === "Finalização" ? "Finalização (Registro)" : name;
}

/**
 * Parâmetros de GET /api/rauzee/esteira. Opcionais vazios e a ordenação padrão são omitidos.
 * A busca por nome vai apenas na chamada à API, nunca no endereço da página.
 */
export function buildListParams(filters: EsteiraFilters, cursor = 0): URLSearchParams {
  const params = new URLSearchParams();
  params.set("type", "loan");
  if (filters.queue !== "all") params.set("queue", filters.queue);
  if (filters.owner && filters.owner !== "all") params.set("owner", filters.owner);
  if (filters.stepId) params.set("step", filters.stepId);
  const tag = filters.tag.trim().slice(0, QUERY_TEXT_MAX);
  if (tag) params.set("tag", tag);
  const q = filters.q.trim().slice(0, QUERY_TEXT_MAX);
  if (q) params.set("q", q);
  if (filters.minIdle) params.set("minIdleDays", filters.minIdle);
  if (filters.sortIdle) params.set("sort", "idle");
  if (cursor > 0) params.set("cursor", String(cursor));
  return params;
}

/** Filtros que restringem o conjunto (a fila e a ordenação não contam). */
export function countActiveFilters(filters: EsteiraFilters): number {
  return [
    filters.owner !== "all",
    Boolean(filters.stepId),
    Boolean(filters.tag.trim()),
    Boolean(filters.q.trim()),
    Boolean(filters.minIdle)
  ].filter(Boolean).length;
}

const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

/** Mesma regra de validEvent (api/_lib/rauzee.ts); o teste de contrato compara as duas. */
export function isValidEventInput(e: Record<string, unknown>): boolean {
  if (!e || typeof e.event_id !== "string" || !UUID.test(e.event_id) ||
    typeof e.work_item_id !== "string" || !UUID.test(e.work_item_id) ||
    typeof e.version !== "number" || !Number.isInteger(e.version) || e.version < 0 || e.version >= 2147483647 ||
    typeof e.kind !== "string") return false;
  const allowed = ["event_id", "work_item_id", "version", "kind", "note"];
  if (["schedule", "reschedule", "contact", "attempt"].includes(e.kind)) {
    if (!isCivilDate(e.next_date) && !(["contact", "attempt"].includes(e.kind) && e.next_date === null)) return false;
    allowed.push("next_date", "channel");
    if (e.next_date) allowed.push("contact_target", "next_action");
  } else if (e.kind === "transfer") {
    if (e.owner_user_id !== null && (typeof e.owner_user_id !== "string" || !UUID.test(e.owner_user_id))) return false;
    allowed.push("owner_user_id");
  } else if (e.kind !== "cancel") return false;
  return Object.keys(e).every((k) => allowed.includes(k)) &&
    ["note", "channel", "contact_target", "next_action"].every((k) => e[k] === undefined ||
      (typeof e[k] === "string" && (e[k] as string).length <= (k === "note" ? NOTE_MAX : SHORT_TEXT_MAX)));
}

export interface ActionDraft {
  kind: EsteiraActionKind;
  /** Data escolhida, ou null para concluir o lembrete (apenas contato/tentativa). */
  nextDate: string | null | undefined;
  note: string;
  channel: string;
  contactTarget: string;
  nextAction: string;
}

/**
 * Monta o corpo do POST somente com os campos que a ação aceita. Nunca inclui autor,
 * responsável, can_edit ou dados extras da linha. Opcionais vazios são omitidos.
 */
export function buildEventInput(
  item: Pick<EsteiraItem, "work_item_id" | "version">,
  draft: ActionDraft,
  eventId: string
): EsteiraEventInput {
  const event: EsteiraEventInput = {
    event_id: eventId,
    work_item_id: item.work_item_id,
    version: item.version,
    kind: draft.kind
  };
  const note = draft.note.trim();
  if (note) event.note = note.slice(0, NOTE_MAX);
  if (draft.kind === "cancel") return event;
  event.next_date = draft.nextDate ?? null;
  if (draft.kind === "contact" || draft.kind === "attempt") {
    const channel = draft.channel.trim();
    if (channel) event.channel = channel.slice(0, SHORT_TEXT_MAX);
  }
  if (event.next_date) {
    const nextAction = draft.nextAction.trim();
    const contactTarget = draft.contactTarget.trim();
    if (nextAction) event.next_action = nextAction.slice(0, SHORT_TEXT_MAX);
    if (contactTarget) event.contact_target = contactTarget.slice(0, SHORT_TEXT_MAX);
  }
  return event;
}

/** Corpo da transferência de responsável; ownerId nulo restaura a distribuição da etapa. */
export function buildTransferInput(
  item: Pick<EsteiraItem, "work_item_id" | "version">,
  ownerId: string | null,
  note: string,
  eventId: string
): EsteiraTransferInput {
  const text = note.trim().slice(0, NOTE_MAX);
  return {
    event_id: eventId,
    work_item_id: item.work_item_id,
    version: item.version,
    kind: "transfer",
    owner_user_id: ownerId,
    ...(text ? { note: text } : {})
  };
}

/** Quem pode receber o processo: todos com nome, menos quem já é o único responsável. */
export function transferTargets(
  ownerIds: string[],
  currentUserId: string | null,
  directory: EsteiraDirectory = {}
): Array<{ id: string; label: string }> {
  return Object.entries(directory)
    .filter(([id]) => !(ownerIds.length === 1 && ownerIds[0] === id))
    .map(([id, name]) => ({ id, label: id === currentUserId ? `${name} (você)` : name }))
    .sort((a, b) => a.label.localeCompare(b.label, "pt-BR"));
}

/** Erros do formulário antes do envio, nas mesmas regras do servidor. */
export function validateDraft(draft: ActionDraft, item: Pick<EsteiraItem, "next_contact_on">, today: string): string | null {
  if (draft.kind === "schedule" && item.next_contact_on) return "Este processo já tem retorno marcado. Use Reagendar.";
  if ((draft.kind === "reschedule" || draft.kind === "cancel") && !item.next_contact_on) {
    return "Este processo não tem retorno marcado.";
  }
  if (draft.kind === "cancel") return draft.note.length > NOTE_MAX ? `A observação aceita até ${NOTE_MAX} caracteres.` : null;
  if (draft.nextDate === undefined) {
    return draft.kind === "schedule" || draft.kind === "reschedule"
      ? "Escolha a data do retorno."
      : "Escolha se haverá novo retorno ou se o lembrete será concluído.";
  }
  if (draft.nextDate === null && (draft.kind === "schedule" || draft.kind === "reschedule")) return "Escolha a data do retorno.";
  if (draft.nextDate !== null) {
    if (!isCivilDate(draft.nextDate)) return "Informe uma data válida.";
    if (draft.nextDate < today) return "Não é possível marcar retorno em data passada.";
  }
  if (draft.note.length > NOTE_MAX) return `A observação aceita até ${NOTE_MAX} caracteres.`;
  for (const [value, label] of [[draft.channel, "O canal"], [draft.nextAction, "A próxima ação"], [draft.contactTarget, "O interlocutor"]] as const) {
    if (value.length > SHORT_TEXT_MAX) return `${label} aceita até ${SHORT_TEXT_MAX} caracteres.`;
  }
  return null;
}

export interface OwnerLabel {
  /** Texto curto para a tabela. */
  short: string;
  /** Lista completa para a ficha. */
  names: string[];
  unassigned: boolean;
  includesMe: boolean;
}

/**
 * Nomes de responsáveis pelo diretório da API, sem expor UUIDs. Quem não tem nome cadastrado
 * aparece com um rótulo genérico.
 */
export function describeOwners(ownerIds: string[], currentUserId: string | null, directory?: EsteiraDirectory): OwnerLabel {
  const includesMe = Boolean(currentUserId && ownerIds.includes(currentUserId));
  if (ownerIds.length === 0) return { short: "Sem responsável", names: [], unassigned: true, includesMe: false };
  const names = ownerIds.map((id) => {
    if (id === currentUserId) return "Você";
    return directory?.[id] ?? null;
  });
  if (names.every((name): name is string => name !== null)) {
    return { short: names.join(" e "), names, unassigned: false, includesMe };
  }
  const known = names.filter((name): name is string => name !== null);
  const unknown = names.length - known.length;
  if (known.length) {
    const rest = unknown === 1 ? "mais 1 responsável" : `mais ${unknown} responsáveis`;
    return { short: `${known.join(", ")} e ${rest}`, names: [...known, rest], unassigned: false, includesMe };
  }
  const label = ownerIds.length === 1 ? "Responsável da etapa" : `${ownerIds.length} responsáveis`;
  return { short: label, names: [label], unassigned: false, includesMe };
}

export function newEventId(): string {
  return crypto.randomUUID();
}
