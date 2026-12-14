import { describe, expect, it, vi } from "vitest";
import type { EsteiraFilters, EsteiraListResponse } from "../../types/esteira";
import { createHttpEsteiraClient, EsteiraApiError } from "./client";
import {
  buildEventInput,
  buildListParams,
  DEFAULT_FILTERS,
  describeOwners,
  isValidEventInput,
  validateDraft,
  type ActionDraft
} from "./contract";
import { addDays, civilDateOf, dateShortcuts, describeDue, diffDays, formatCivilDate, formatInstant } from "./dates";
import { createDemoController } from "./demo/demoClient";
import { DemoEngine, isValidQuery } from "./demo/engine";
import { createDemoSeed } from "./demo/fixtures";
import { demoProfileByName } from "./demo/profiles";

// Validação real do servidor (api/_lib/rauzee.ts), carregada sem entrar na checagem de tipos do front-end.
const BACKEND_MODULE = "../../../api/_lib/rauzee";
const { validEvent } = await import(/* @vite-ignore */ BACKEND_MODULE) as { validEvent: (event: Record<string, unknown>) => boolean };

// 14/12/2026, 10h em Brasília.
const NOW = new Date("2026-12-14T13:00:00Z");
const clock = () => NOW;
const id = (name: string) => demoProfileByName(name).id;
const filters = (patch: Partial<EsteiraFilters> = {}): EsteiraFilters => ({ ...DEFAULT_FILTERS, ...patch });
const params = (patch: Partial<EsteiraFilters> = {}, cursor = 0) => Object.fromEntries(buildListParams(filters(patch), cursor));

function engine() {
  return new DemoEngine(createDemoSeed({ now: NOW }), clock);
}

function list(e: DemoEngine, user: string, patch: Partial<EsteiraFilters> = {}, cursor = 0) {
  const result = e.queue(user, params(patch, cursor));
  expect(result.status).toBe(200);
  return result as unknown as EsteiraListResponse & { status: number };
}

function collect(e: DemoEngine, user: string, patch: Partial<EsteiraFilters> = {}) {
  const all = [];
  let cursor: number | null = 0;
  while (cursor !== null) {
    const page = list(e, user, patch, cursor);
    all.push(...page.items);
    cursor = page.nextCursor;
  }
  return all;
}

describe("datas civis de São Paulo", () => {
  it("calcula atalhos em dias corridos a partir de hoje", () => {
    const shortcuts = dateShortcuts("2026-12-14");
    expect(shortcuts.map((s) => s.date)).toEqual(["2026-12-14", "2026-12-15", "2026-12-16", "2026-12-21"]);
  });

  it("vira o mês e o ano corretamente", () => {
    expect(addDays("2026-11-29", 2)).toBe("2026-12-01");
    expect(addDays("2026-12-28", 7)).toBe("2027-01-04");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(diffDays("2026-12-30", "2027-01-02")).toBe(3);
  });

  it("marca como atrasado um retorno de 13/12 quando hoje é 14/12", () => {
    expect(describeDue("2026-12-13", "2026-12-14")).toEqual({ tone: "overdue", label: "Atrasado há 1 dia", date: "2026-12-13" });
    expect(describeDue("2026-12-14", "2026-12-14").tone).toBe("today");
    expect(describeDue("2026-12-21", "2026-12-14").label).toBe("Em 7 dias");
    expect(describeDue(null, "2026-12-14").label).toBe("Sem retorno marcado");
  });

  it("não exibe o dia anterior ao formatar AAAA-MM-DD", () => {
    expect(formatCivilDate("2026-12-16")).toBe("16/12/2026");
    expect(formatCivilDate("2027-01-01")).toBe("01/01/2027");
  });

  it("converte instantes para a data e o horário de Brasília", () => {
    expect(civilDateOf("2026-12-15T02:30:00Z")).toBe("2026-12-14");
    expect(formatInstant("2026-12-14T12:05:00Z")).toBe("14/12/2026 às 09:05");
  });
});

describe("contrato do Hub", () => {
  it("omite opcionais vazios e a ordenação padrão", () => {
    expect(buildListParams(DEFAULT_FILTERS).toString()).toBe("type=loan");
    expect(buildListParams(filters({ queue: "week", owner: "me", stepId: "11163", tag: "MCMV", q: "  ana ", minIdle: "7", sortIdle: true }), 50).toString())
      .toBe("type=loan&queue=week&owner=me&step=11163&tag=MCMV&q=ana&minIdleDays=7&sort=idle&cursor=50");
  });

  it("monta eventos aceitos pela mesma validação do servidor", () => {
    const item = { work_item_id: "10000000-0000-4000-8000-000000000001", version: 3 };
    const base: ActionDraft = { kind: "reschedule", nextDate: "2026-12-16", note: "", channel: "", contactTarget: "Cliente", nextAction: "Confirmar documentos" };
    const eventId = "20000000-0000-4000-8000-000000000004";
    const cases: ActionDraft[] = [
      base,
      { ...base, kind: "schedule", contactTarget: "", nextAction: "" },
      { ...base, kind: "attempt", nextDate: null, channel: "Telefone", note: "Sem resposta" },
      { ...base, kind: "contact", nextDate: "2026-12-21", channel: "WhatsApp" },
      { ...base, kind: "cancel", note: "Cliente pediu para aguardar" }
    ];
    for (const draft of cases) {
      const event = buildEventInput(item, draft, eventId);
      expect(isValidEventInput(event as unknown as Record<string, unknown>)).toBe(true);
      expect(validEvent(event as unknown as Record<string, unknown>)).toBe(true);
      expect(event).not.toHaveProperty("actor_user_id");
      expect(event).not.toHaveProperty("owner_user_id");
    }
    const attempt = buildEventInput(item, cases[2], eventId);
    expect(attempt).toEqual({ event_id: eventId, work_item_id: item.work_item_id, version: 3, kind: "attempt", next_date: null, channel: "Telefone", note: "Sem resposta" });
    expect(buildEventInput(item, cases[4], eventId)).toEqual({ event_id: eventId, work_item_id: item.work_item_id, version: 3, kind: "cancel", note: "Cliente pediu para aguardar" });
  });

  it("a validação local concorda com validEvent em casos inválidos", () => {
    const bad = [
      { event_id: "x", work_item_id: "10000000-0000-4000-8000-000000000001", version: 1, kind: "cancel" },
      { event_id: "20000000-0000-4000-8000-000000000004", work_item_id: "10000000-0000-4000-8000-000000000001", version: 1, kind: "schedule" },
      { event_id: "20000000-0000-4000-8000-000000000004", work_item_id: "10000000-0000-4000-8000-000000000001", version: 1, kind: "attempt", next_date: null, next_action: "x" },
      { event_id: "20000000-0000-4000-8000-000000000004", work_item_id: "10000000-0000-4000-8000-000000000001", version: 1, kind: "cancel", owner_user_id: "x" },
      { event_id: "20000000-0000-4000-8000-000000000004", work_item_id: "10000000-0000-4000-8000-000000000001", version: 1, kind: "contact", next_date: "2026-02-30" }
    ];
    for (const event of bad) {
      expect(isValidEventInput(event)).toBe(false);
      expect(validEvent(event)).toBe(false);
    }
  });

  it("exige escolha explícita e recusa datas passadas", () => {
    const item = { next_contact_on: "2026-12-10" };
    const draft: ActionDraft = { kind: "attempt", nextDate: undefined, note: "", channel: "", contactTarget: "", nextAction: "" };
    expect(validateDraft(draft, item, "2026-12-14")).toMatch(/novo retorno ou se o lembrete/);
    expect(validateDraft({ ...draft, nextDate: "2026-12-13" }, item, "2026-12-14")).toMatch(/data passada/);
    expect(validateDraft({ ...draft, nextDate: null }, item, "2026-12-14")).toBeNull();
    expect(validateDraft({ ...draft, kind: "schedule", nextDate: "2026-12-15" }, item, "2026-12-14")).toMatch(/Reagendar/);
  });

  it("nunca exibe UUID como nome de responsável", () => {
    const a = "d0000000-0000-4000-8000-000000000001";
    const b = "d0000000-0000-4000-8000-000000000002";
    expect(describeOwners([], a).short).toBe("Sem responsável");
    expect(describeOwners([a], a).short).toBe("Você");
    expect(describeOwners([b], a).short).toBe("Responsável da etapa");
    expect(describeOwners([a, b], a).short).toBe("Você e mais 1 responsável");
    expect(describeOwners([a, b], null).short).toBe("2 responsáveis");
    expect(describeOwners([a, b], a, { [b]: "Augusto" }).short).toBe("Você e Augusto");
  });
});

describe("adaptador HTTP", () => {
  it("usa Bearer da sessão, mesma origem e repete após renovar a sessão", async () => {
    const response = { items: [], counts: { all: 0, overdue: 0, today: 0, upcoming: 0, week: 0, unscheduled: 0 }, steps: [], today: "2026-12-14", nextCursor: null, canManage: false, canViewAll: false, sync: {} };
    const fetchImpl = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: "Sessão inválida." }), { status: 401 }))
      .mockResolvedValueOnce(new Response(JSON.stringify(response), { status: 200 }));
    let token = "token-antigo";
    const client = createHttpEsteiraClient({
      getAccessToken: () => token,
      refreshAccessToken: async () => (token = "token-novo"),
      fetchImpl
    });
    await client.list(filters({ queue: "today" }), 0);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    const [url, init] = fetchImpl.mock.calls[1] as [string, RequestInit];
    expect(url).toBe("/api/rauzee/esteira?type=loan&queue=today");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer token-novo");
  });

  it("diferencia erros HTTP de falhas incertas", async () => {
    const client = createHttpEsteiraClient({
      getAccessToken: () => "t",
      fetchImpl: vi.fn()
        .mockResolvedValueOnce(new Response(JSON.stringify({ error: "Conflito de edição. Atualize o registro." }), { status: 409 }))
        .mockRejectedValueOnce(new TypeError("Failed to fetch"))
    });
    const event = { event_id: "20000000-0000-4000-8000-000000000004", work_item_id: "10000000-0000-4000-8000-000000000001", version: 1, kind: "cancel" as const };
    await expect(client.submit(event)).rejects.toMatchObject({ status: 409, uncertain: false });
    const failure = await client.submit(event).catch((error: EsteiraApiError) => error);
    expect(failure).toBeInstanceOf(EsteiraApiError);
    expect((failure as EsteiraApiError).uncertain).toBe(true);
  });
});

describe("simulador da esteira", () => {
  it("aplica a distribuição por etapa e o isolamento de acesso", () => {
    const e = engine();
    const supervisor = list(e, id("Matheus"));
    expect(supervisor.counts.all).toBe(282);
    expect(supervisor.steps.map((s) => [s.name, s.id, s.count])).toEqual([
      ["Prospecção", "11158", 107], ["Crédito", "11159", 53], ["Engenharia", "11161", 34],
      ["FGTS", "11162", 5], ["Jurídico", "11163", 37], ["Finalização", "11164", 46]
    ]);
    expect(list(e, id("Maria Elisa")).counts.all).toBe(282);
    const ana = list(e, id("Ana"));
    expect(ana.counts.all).toBe(282);
    expect(ana.canViewAll).toBe(true);
    expect(ana.canManage).toBe(false);
    expect(ana.items.every((item) => item.can_edit === false)).toBe(true);
    expect(list(e, id("Emanuel")).counts.all).toBe(53);
    expect(list(e, id("Larissa")).counts.all).toBe(76);
    expect(list(e, id("Augusto")).counts.all).toBe(37);
    expect(list(e, id("Tailainy")).counts.all).toBe(107);
    expect(list(e, id("Juliana")).counts.all).toBe(46);
    const ids = collect(e, id("Matheus")).map((item) => item.work_item_id);
    expect(ids).toHaveLength(282);
    expect(new Set(ids).size).toBe(282);
    const juridico = collect(e, id("Matheus"), { stepId: "11163" });
    expect(juridico).toHaveLength(37);
    expect(juridico.every((item) => item.owner_user_ids.length === 2 && item.owner_user_id === null)).toBe(true);
  });

  it("separa filas exclusivas, sem somar contagens sobrepostas", () => {
    const counts = list(engine(), id("Matheus")).counts;
    expect(counts.overdue + counts.today + counts.upcoming + counts.unscheduled).toBe(counts.all);
    expect(counts.week).toBeLessThanOrEqual(counts.upcoming);
  });

  it("filtra o conjunto inteiro, além da primeira página", () => {
    const e = engine();
    const all = collect(e, id("Matheus"));
    const last = all[all.length - 1];
    const term = last.client_name!.split(" ")[1].toLowerCase();
    const found = collect(e, id("Matheus"), { q: term });
    expect(found.some((item) => item.work_item_id === last.work_item_id)).toBe(true);
    expect(found.every((item) => item.client_name!.toLowerCase().includes(term))).toBe(true);
    const tagged = collect(e, id("Matheus"), { tag: "MCMV" });
    expect(tagged.length).toBe(all.filter((item) => item.tags?.includes("MCMV")).length);
  });

  it("mantém no filtro de inatividade um processo com retorno futuro", () => {
    const e = engine();
    const idle = collect(e, id("Matheus"), { minIdle: "7", queue: "upcoming" });
    expect(idle.length).toBeGreaterThan(0);
    expect(idle.every((item) => (item.idle_days ?? 0) >= 7 && item.next_contact_on! > "2026-12-14")).toBe(true);
    const unknown = collect(e, id("Matheus"), { minIdle: "unknown" });
    expect(unknown.every((item) => item.source_updated_at === null)).toBe(true);
  });

  it("tentativa sem resposta mantém a última conversa e reagendar não muda o Rauzee", () => {
    const e = engine();
    const user = id("Emanuel");
    const item = collect(e, user).find((row) => row.last_contact_at && row.next_contact_on)!;
    const attempt = e.event(user, buildEventInput(item, { kind: "attempt", nextDate: "2026-12-16", note: "", channel: "Telefone", contactTarget: "", nextAction: "Ligar novamente" }, crypto.randomUUID()) as never);
    expect(attempt.status).toBe(200);
    const after = (attempt as unknown as { item: typeof item }).item;
    expect(after.last_contact_at).toBe(item.last_contact_at);
    expect(after.last_attempt_at).not.toBe(item.last_attempt_at);
    expect(after.next_contact_on).toBe("2026-12-16");
    const moved = e.event(user, buildEventInput(after, { kind: "reschedule", nextDate: "2026-12-21", note: "", channel: "", contactTarget: "", nextAction: "" }, crypto.randomUUID()) as never);
    expect((moved as unknown as { item: typeof item }).item.source_updated_at).toBe(item.source_updated_at);
    expect((moved as unknown as { item: typeof item }).item.last_attempt_at).toBe(after.last_attempt_at);
  });

  it("repetir o mesmo evento não duplica o histórico e versão antiga não sobrescreve", () => {
    const e = engine();
    const user = id("Augusto");
    const item = collect(e, user)[0];
    const before = e.eventCount(item.work_item_id);
    const event = buildEventInput(item, { kind: item.next_contact_on ? "reschedule" : "schedule", nextDate: "2026-12-16", note: "", channel: "", contactTarget: "", nextAction: "" }, crypto.randomUUID());
    expect(e.event(user, event as never).status).toBe(200);
    const replay = e.event(user, event as never);
    expect(replay).toMatchObject({ status: 200, replayed: true });
    expect(e.eventCount(item.work_item_id)).toBe(before + 1);
    // Larissa divide o Jurídico e enxerga a alteração de Augusto.
    const shared = e.queue(id("Larissa"), { work_item_id: item.work_item_id }) as { status: number; item: typeof item };
    expect(shared.item.next_contact_on).toBe("2026-12-16");
    // Larissa tenta editar com a versão antiga.
    const stale = buildEventInput(item, { kind: "reschedule", nextDate: "2026-12-21", note: "", channel: "", contactTarget: "", nextAction: "" }, crypto.randomUUID());
    expect(e.event(id("Larissa"), stale as never).status).toBe(409);
    expect(e.peek(item.work_item_id)!.next_contact_on).toBe("2026-12-16");
    // Mesmo event_id com outro conteúdo é conflito.
    expect(e.event(user, { ...event, note: "outra" } as never).status).toBe(409);
  });

  it("recusa datas passadas, transições inválidas, leitura global e perfis sem acesso", () => {
    const e = engine();
    const item = collect(e, id("Emanuel")).find((row) => !row.next_contact_on)!;
    const draft = (patch: Partial<ActionDraft>): ActionDraft => ({ kind: "schedule", nextDate: "2026-12-15", note: "", channel: "", contactTarget: "", nextAction: "", ...patch });
    expect(e.event(id("Emanuel"), buildEventInput(item, draft({ nextDate: "2026-12-13" }), crypto.randomUUID()) as never).status).toBe(422);
    expect(e.event(id("Emanuel"), buildEventInput(item, draft({ kind: "cancel" }), crypto.randomUUID()) as never).status).toBe(422);
    expect(e.event(id("Ana"), buildEventInput(item, draft({}), crypto.randomUUID()) as never).status).toBe(404);
    expect(e.event(id("Juliana"), buildEventInput(item, draft({}), crypto.randomUUID()) as never).status).toBe(404);
    expect(e.queue("d0000000-0000-4000-8000-0000000000ff", {}).status).toBe(403);
    expect(isValidQuery({ owner: "Larissa" })).toBe(false);
  });

  it("transfere de Crédito para Engenharia preservando retorno e histórico", () => {
    const e = engine();
    const item = collect(e, id("Emanuel")).find((row) => row.next_contact_on)!;
    const history = e.eventCount(item.work_item_id);
    e.moveStep(item.work_item_id, "11161", "Engenharia");
    expect(e.queue(id("Emanuel"), { work_item_id: item.work_item_id }).status).toBe(404);
    expect(list(e, id("Emanuel")).counts.all).toBe(52);
    const moved = e.queue(id("Larissa"), { work_item_id: item.work_item_id }) as unknown as { item: typeof item; events: Array<{ actor_user_id: string | null; payload: Record<string, unknown> }> };
    expect(moved.item.next_contact_on).toBe(item.next_contact_on);
    expect(moved.item.next_action).toBe(item.next_action);
    expect(moved.item.version).toBe(item.version + 1);
    expect(moved.events).toHaveLength(history + 1);
    expect(moved.events[0]).toMatchObject({ actor_user_id: null, payload: { kind: "handoff", from_step: "Crédito", to_step: "Engenharia", next_date: item.next_contact_on } });
    expect(list(e, id("Larissa")).counts.all).toBe(77);
    expect(list(e, id("Matheus")).counts.all).toBe(282);
  });

  it("controlador da demonstração preserva alterações ao trocar de perfil e restaura a amostra", async () => {
    const demo = createDemoController({ latencyMs: 0, now: clock });
    demo.setProfile(id("Augusto"));
    const page = await demo.client.list(filters({ queue: "unscheduled" }), 0);
    const item = page.items[0];
    await demo.client.submit(buildEventInput(item, { kind: "schedule", nextDate: "2026-12-16", note: "", channel: "", contactTarget: "", nextAction: "Teste" }, crypto.randomUUID()));
    demo.setProfile(id("Larissa"));
    expect((await demo.client.detail(item.work_item_id, 0)).item.next_contact_on).toBe("2026-12-16");
    demo.setScenario("network");
    await expect(demo.client.list(DEFAULT_FILTERS, 0)).rejects.toMatchObject({ kind: "network" });
    demo.reset();
    expect((await demo.client.detail(item.work_item_id, 0)).item.next_contact_on).toBeNull();
  });
});
