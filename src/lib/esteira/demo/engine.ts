/**
 * Simulador em memória da Esteira. Reproduz as regras de rauzee_queue, rauzee_event e dos gatilhos
 * de responsáveis (migrações 202612140003 e 202612140006) para homologar o front-end sem o Rauzee.
 * Não grava no Supabase, não chama o Rauzee e não usa localStorage.
 */
import type {
  EsteiraCounts,
  EsteiraEvent,
  EsteiraEventPayload,
  EsteiraItem,
  EsteiraItemQueue,
  EsteiraStepCount
} from "../../../types/esteira";
import { addDays, civilDateOf, diffDays, todayInSaoPaulo } from "../dates";
import { isValidEventInput, STEP_ORDER } from "../contract";

export interface DemoMember {
  supervisor: boolean;
  viewAll: boolean;
}

export interface DemoRow extends EsteiraItem {
  lifecycle: "ACTIVE" | "COMPLETED" | "CANCELED" | "PAUSED";
  synced_at: string;
}

export interface DemoSync {
  started_at: string;
  succeeded_at: string | null;
  failed: boolean;
}

export interface DemoSeed {
  members: Map<string, DemoMember>;
  stepOwners: Map<string, { name: string; owners: string[] }>;
  items: DemoRow[];
  events: EsteiraEvent[];
  sync: DemoSync | null;
}

export type EngineResult = { status: number } & Record<string, unknown>;

const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

/** Mesma validação de validQuery no servidor. */
export function isValidQuery(query: Record<string, string>): boolean {
  return Object.entries(query).every(([key, value]) => {
    if (typeof value !== "string" || !value.trim() || value.length > 150) return false;
    switch (key) {
      case "queue": return ["all", "overdue", "today", "upcoming", "week", "unscheduled"].includes(value);
      case "owner": return ["all", "me", "unassigned"].includes(value) || UUID.test(value);
      case "work_item_id": return UUID.test(value);
      case "type": return value === "loan";
      case "sort": return value === "idle";
      case "minIdleDays": return value === "unknown" || /^\d{1,4}$/.test(value);
      case "cursor": return /^\d{1,8}$/.test(value);
      default: return ["step", "q", "tag"].includes(key);
    }
  });
}

function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.keys(value as Record<string, unknown>).sort()
      .map((key) => `${JSON.stringify(key)}:${canonical((value as Record<string, unknown>)[key])}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

const time = (value: string | null) => (value ? Date.parse(value) : null);

function compareNullable(a: number | string | null, b: number | string | null, nullsFirst: boolean): number {
  if (a === null && b === null) return 0;
  if (a === null) return nullsFirst ? -1 : 1;
  if (b === null) return nullsFirst ? 1 : -1;
  return a < b ? -1 : a > b ? 1 : 0;
}

const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

export class DemoEngine {
  private members: Map<string, DemoMember>;
  private stepOwners: Map<string, { name: string; owners: string[] }>;
  private items: Map<string, DemoRow>;
  private events: EsteiraEvent[];
  private sync: DemoSync | null;
  private readonly initialSync: DemoSync | null;
  private readonly clock: () => Date;
  private lastInstant = 0;

  constructor(seed: DemoSeed, clock: () => Date = () => new Date()) {
    this.members = seed.members;
    this.stepOwners = seed.stepOwners;
    this.items = new Map(seed.items.map((item) => [item.work_item_id, item]));
    this.events = seed.events;
    this.sync = seed.sync;
    this.initialSync = seed.sync;
    this.clock = clock;
    for (const item of this.items.values()) this.route(item, null);
  }

  today(): string {
    return todayInSaoPaulo(this.clock());
  }

  /** Instantes estritamente crescentes, como clock_timestamp(). */
  private nowIso(): string {
    const next = Math.max(this.clock().getTime(), this.lastInstant + 1);
    this.lastInstant = next;
    return new Date(next).toISOString();
  }

  /** rauzee_route_item: responsável manual ou da etapa, só para processos ativos. Mudar de etapa remove o manual. */
  private route(item: DemoRow, previous: DemoRow | null): void {
    const config = item.lifecycle === "ACTIVE" && item.step_id ? this.stepOwners.get(item.step_id) : undefined;
    if (["COMPLETED", "CANCELED"].includes(item.lifecycle) || (previous && item.step_id !== previous.step_id)) item.manual_owner_id = null;
    item.owner_user_ids = item.lifecycle === "ACTIVE" && item.manual_owner_id ? [item.manual_owner_id] : config ? [...config.owners] : [];
    item.owner_user_id = item.owner_user_ids.length === 1 ? item.owner_user_ids[0] : null;
    if (previous && (item.step_id !== previous.step_id
      || canonical(item.owner_user_ids) !== canonical(previous.owner_user_ids)
      || (item.manual_owner_id ?? null) !== (previous.manual_owner_id ?? null)
      || item.lifecycle !== previous.lifecycle)) {
      item.version = previous.version + 1;
    }
  }

  private visibleRows(user: string, member: DemoMember) {
    const canViewAll = member.supervisor || member.viewAll;
    return [...this.items.values()].filter((item) => item.source_type === "loan" && item.lifecycle === "ACTIVE"
      && (canViewAll || item.owner_user_ids.includes(user)));
  }

  queue(user: string, query: Record<string, string>): EngineResult {
    if (!isValidQuery(query)) return { status: 400 };
    const member = this.members.get(user);
    if (!member) return { status: 403 };
    const canManage = member.supervisor;
    const canViewAll = member.supervisor || member.viewAll;
    const today = this.today();
    const skip = Number(query.cursor ?? 0);

    if (query.work_item_id) {
      const item = this.items.get(query.work_item_id);
      if (!item || item.lifecycle !== "ACTIVE" || !(canViewAll || item.owner_user_ids.includes(user))) return { status: 404 };
      const events = this.events
        .filter((event) => event.work_item_id === item.work_item_id)
        .sort((a, b) => compareNullable(time(b.occurred_at), time(a.occurred_at), false) || a.event_id.localeCompare(b.event_id))
        .slice(skip, skip + 50);
      return { status: 200, item: clone(item), canEdit: canManage || item.owner_user_ids.includes(user), events: clone(events) };
    }

    const selected = query.queue ?? "all";
    const scope = query.owner ?? "all";
    const minIdle = query.minIdleDays;
    const succeededAt = this.sync?.succeeded_at ?? null;
    const base = (this.sync ? this.visibleRows(user, member) : []).map((item) => {
      const idle = item.source_updated_at ? diffDays(civilDateOf(item.source_updated_at)!, today) : null;
      const sinceContact = item.last_contact_at ? diffDays(civilDateOf(item.last_contact_at)!, today) : null;
      const queue: EsteiraItemQueue = item.next_contact_on === null ? "unscheduled"
        : item.next_contact_on < today ? "overdue" : item.next_contact_on === today ? "today" : "upcoming";
      return {
        ...clone(item),
        can_edit: canManage || item.owner_user_ids.includes(user),
        missing_from_latest: succeededAt === null ? null : Date.parse(item.synced_at) < Date.parse(succeededAt),
        idle_days: idle,
        days_since_contact: sinceContact,
        queue
      };
    }).filter((item) =>
      (scope === "all" || (scope === "me" && item.owner_user_ids.includes(user))
        || (scope === "unassigned" && item.owner_user_ids.length === 0) || item.owner_user_ids.includes(scope))
      && (!("type" in query) || item.source_type === query.type)
      && (!("step" in query) || item.step_id === query.step)
      && (!("tag" in query) || (item.tags ?? []).includes(query.tag))
      && (!("q" in query) || (item.client_name !== null && item.client_name.toLowerCase().includes(query.q.toLowerCase())))
      && (!minIdle || (minIdle === "unknown" ? item.source_updated_at === null
        : item.idle_days !== null && item.idle_days >= Number(minIdle)))
    );

    const weekStart = addDays(today, 1);
    const weekEnd = addDays(today, 7);
    const inWeek = (item: EsteiraItem) => item.next_contact_on !== null && item.next_contact_on >= weekStart && item.next_contact_on <= weekEnd;
    const byIdle = query.sort === "idle" || selected === "unscheduled";
    const page = base
      .filter((item) => selected === "all" || item.queue === selected || (selected === "week" && inWeek(item)))
      .sort((a, b) =>
        (byIdle ? compareNullable(time(a.source_updated_at), time(b.source_updated_at), false) : 0)
        || compareNullable(a.next_contact_on, b.next_contact_on, false)
        || compareNullable(time(a.last_contact_at), time(b.last_contact_at), true)
        || (a.work_item_id < b.work_item_id ? -1 : a.work_item_id > b.work_item_id ? 1 : 0))
      .slice(skip, skip + 51);

    const counts: EsteiraCounts = {
      all: base.length,
      today: base.filter((item) => item.queue === "today").length,
      overdue: base.filter((item) => item.queue === "overdue").length,
      upcoming: base.filter((item) => item.queue === "upcoming").length,
      week: base.filter(inWeek).length,
      unscheduled: base.filter((item) => item.queue === "unscheduled").length
    };
    const steps: EsteiraStepCount[] = STEP_ORDER.map((label) => {
      const rows = base.filter((item) => item.step_name === label);
      const ids = rows.map((item) => item.step_id).filter((id): id is string => Boolean(id)).sort();
      return { name: label, id: ids[0] ?? null, count: rows.length };
    });
    return {
      status: 200,
      today,
      canManage,
      canViewAll,
      items: page.slice(0, 50),
      nextCursor: page.length > 50 ? skip + 50 : null,
      counts,
      steps,
      sync: this.sync ? { loan: { lastSuccessfulSyncAt: this.sync.succeeded_at, failed: this.sync.failed } } : {}
    };
  }

  event(user: string, body: Record<string, unknown>): EngineResult {
    if (!isValidEventInput(body)) return { status: 400 };
    if (body.kind === "transfer") return this.transfer(user, body);
    const member = this.members.get(user);
    if (!member) return { status: 403 };
    const item = this.items.get(String(body.work_item_id));
    if (!item || item.lifecycle !== "ACTIVE" || !(member.supervisor || item.owner_user_ids.includes(user))) return { status: 404 };
    const prior = this.events.find((event) => event.event_id === body.event_id);
    if (prior) {
      if (prior.actor_user_id === user && canonical(prior.payload) === canonical(body)) {
        return { status: 200, item: clone(item), replayed: true };
      }
      return { status: 409 };
    }
    if (item.version !== body.version) return { status: 409 };
    const action = body.kind as string;
    const due = (body.next_date as string | null | undefined) ?? null;
    if ((action === "schedule" && item.next_contact_on !== null)
      || ((action === "cancel" || action === "reschedule") && item.next_contact_on === null)
      || ((action === "schedule" || action === "reschedule") && due === null)
      || (due !== null && due < this.today())) return { status: 422 };
    const occurredAt = this.nowIso();
    this.events.push({
      event_id: String(body.event_id),
      work_item_id: item.work_item_id,
      actor_user_id: user,
      occurred_at: occurredAt,
      previous_date: item.next_contact_on,
      previous_owner: item.owner_user_id,
      payload: clone(body) as EsteiraEventPayload
    });
    item.version += 1;
    item.next_contact_on = due;
    item.next_action = due !== null ? (body.next_action as string | undefined) ?? null : null;
    item.contact_target = due !== null ? (body.contact_target as string | undefined) ?? null : null;
    if (action === "attempt" || action === "contact") item.last_attempt_at = occurredAt;
    if (action === "contact") item.last_contact_at = occurredAt;
    return { status: 200, item: clone(item), replayed: false };
  }

  /** rauzee_transfer: devolve apenas o recibo, porque quem envia pode perder o acesso. */
  private transfer(user: string, body: Record<string, unknown>): EngineResult {
    const member = this.members.get(user);
    if (!member) return { status: 403 };
    const prior = this.events.find((event) => event.event_id === body.event_id);
    if (prior) {
      const { previous_owners, owner_user_ids, next_date, from_step, to_step, ...sent } = prior.payload;
      return prior.actor_user_id === user && canonical(sent) === canonical(body) ? { status: 200, replayed: true } : { status: 409 };
    }
    const item = this.items.get(String(body.work_item_id));
    if (!item || item.lifecycle !== "ACTIVE" || !(member.supervisor || item.owner_user_ids.includes(user))) return { status: 404 };
    if (item.version !== body.version) return { status: 409 };
    const target = body.owner_user_id as string | null;
    if (target === null
      ? !item.manual_owner_id || !this.stepOwners.get(item.step_id ?? "")?.owners.length
      : !this.members.has(target) || canonical(item.owner_user_ids) === canonical([target])) return { status: 422 };
    const previous = clone(item);
    item.manual_owner_id = target;
    this.route(item, previous);
    this.events.push({
      event_id: String(body.event_id),
      work_item_id: item.work_item_id,
      actor_user_id: user,
      occurred_at: this.nowIso(),
      previous_date: previous.next_contact_on,
      previous_owner: previous.owner_user_id,
      payload: {
        ...(clone(body) as EsteiraEventPayload),
        previous_owners: previous.owner_user_ids,
        owner_user_ids: [...item.owner_user_ids],
        next_date: item.next_contact_on,
        from_step: previous.step_name,
        to_step: item.step_name
      }
    });
    return { status: 200, replayed: false };
  }

  /** Carga do Rauzee em que o processo mudou de etapa: rauzee_route_item + rauzee_log_handoff. */
  moveStep(workItemId: string, stepId: string, stepName: string): DemoRow | null {
    const item = this.items.get(workItemId);
    if (!item) return null;
    const previous = clone(item);
    const now = this.nowIso();
    item.step_id = stepId;
    item.step_name = stepName;
    item.source_updated_at = now;
    item.synced_at = this.sync?.succeeded_at ?? now;
    this.route(item, previous);
    if (item.step_id !== previous.step_id || canonical(item.owner_user_ids) !== canonical(previous.owner_user_ids)) {
      this.events.push({
        event_id: crypto.randomUUID(),
        work_item_id: item.work_item_id,
        actor_user_id: null,
        occurred_at: this.nowIso(),
        previous_date: previous.next_contact_on,
        previous_owner: previous.owner_user_id,
        payload: {
          kind: "handoff",
          from_step: previous.step_name,
          to_step: item.step_name,
          previous_owners: previous.owner_user_ids,
          owner_user_ids: item.owner_user_ids,
          next_date: item.next_contact_on,
          lifecycle: item.lifecycle
        }
      });
    }
    return clone(item);
  }

  /** Alterna o estado da última carga sem mudar os registros (cenários da demonstração). */
  setSyncState(state: "ok" | "failed" | "pending"): void {
    if (state === "pending") {
      this.sync = null;
      return;
    }
    const base = this.initialSync ?? { started_at: this.nowIso(), succeeded_at: this.nowIso(), failed: false };
    this.sync = { ...base, failed: state === "failed" };
  }

  /** Leitura direta para o painel da demonstração. */
  peek(workItemId: string): DemoRow | null {
    const item = this.items.get(workItemId);
    return item ? clone(item) : null;
  }

  eventCount(workItemId: string): number {
    return this.events.filter((event) => event.work_item_id === workItemId).length;
  }
}
