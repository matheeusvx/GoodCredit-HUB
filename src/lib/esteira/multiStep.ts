/**
 * Filtro de várias etapas ao mesmo tempo. A API aceita uma etapa por consulta, então cada etapa
 * escolhida é lida por inteiro (todas as páginas), as listas são juntadas na mesma ordem do
 * servidor e a paginação de 50 é feita aqui.
 */
import type { EsteiraCounts, EsteiraFilters, EsteiraItem, EsteiraListResponse, EsteiraStepCount } from "../../types/esteira";
import type { EsteiraClient } from "./client";
import { ESTEIRA_PAGE_SIZE } from "./contract";

const COUNT_KEYS: Array<keyof EsteiraCounts> = ["all", "overdue", "today", "upcoming", "week", "unscheduled"];

function time(value: string | null): number | null {
  return value ? Date.parse(value) : null;
}

function compareNullable<T extends string | number>(a: T | null, b: T | null, nullsFirst: boolean): number {
  if (a === b) return 0;
  if (a === null) return nullsFirst ? -1 : 1;
  if (b === null) return nullsFirst ? 1 : -1;
  return a < b ? -1 : 1;
}

/** Mesma ordem da função rauzee_queue. */
export function compareQueueItems(byIdle: boolean) {
  return (a: EsteiraItem, b: EsteiraItem) =>
    (byIdle ? compareNullable(time(a.source_updated_at), time(b.source_updated_at), false) : 0)
    || compareNullable(a.next_contact_on, b.next_contact_on, false)
    || compareNullable(time(a.last_contact_at), time(b.last_contact_at), true)
    || (a.work_item_id < b.work_item_id ? -1 : a.work_item_id > b.work_item_id ? 1 : 0);
}

async function readWholeStep(client: EsteiraClient, filters: EsteiraFilters, step: EsteiraStepCount, signal?: AbortSignal) {
  const scoped = { ...filters, stepId: step.id, stepName: step.name };
  const first = await client.list(scoped, 0, signal);
  const items = [...first.items];
  let next = first.nextCursor;
  while (next !== null) {
    const page = await client.list(scoped, next, signal);
    items.push(...page.items);
    next = page.nextCursor;
  }
  return { first, items };
}

export async function listAcrossSteps(
  client: EsteiraClient,
  filters: EsteiraFilters,
  steps: EsteiraStepCount[],
  cursor: number,
  signal?: AbortSignal
): Promise<EsteiraListResponse> {
  const withId = steps.filter((step) => step.id);
  const results = await Promise.all(withId.map((step) => readWholeStep(client, filters, step, signal)));
  if (!results.length) throw new Error("Nenhuma etapa válida selecionada.");
  const counts = Object.fromEntries(COUNT_KEYS.map((key) => [key, results.reduce((sum, result) => sum + result.first.counts[key], 0)])) as unknown as EsteiraCounts;
  const merged = results.flatMap((result) => result.items).sort(compareQueueItems(filters.sortIdle || filters.queue === "unscheduled"));
  const page = merged.slice(cursor, cursor + ESTEIRA_PAGE_SIZE);
  const base = results[0].first;
  return {
    ...base,
    items: page,
    counts,
    canManage: results.some((result) => result.first.canManage),
    canViewAll: results.some((result) => result.first.canViewAll),
    nextCursor: cursor + ESTEIRA_PAGE_SIZE < merged.length ? cursor + ESTEIRA_PAGE_SIZE : null
  };
}
