import { describe, expect, it } from "vitest";
import { buildDailyActions, buildStatusBuckets, buildWeekdayBuckets, type ProductivitySource } from "./productivity";

const now = new Date(2026, 10, 24, 15, 0, 0); // 24/11/2026, terça

const source: ProductivitySource = {
  checklists: [
    { status: "COMPLETED", createdAt: "2026-11-03T13:00:00Z", updatedAt: "2026-11-05T13:00:00Z", archivedAt: null },
    { status: "HAS_ISSUES", createdAt: "2026-10-10T13:00:00Z", updatedAt: "2026-10-10T18:00:00Z", archivedAt: null },
    { status: "IN_PROGRESS", createdAt: "2026-06-01T13:00:00Z", updatedAt: "2026-06-01T13:00:00Z", archivedAt: "2026-07-01T00:00:00Z" }
  ],
  registros: [
    { status: "AWAITING_PAYMENT", openedAt: "2026-11-17", createdAt: "2026-11-17T12:00:00Z", finalizedAt: null, archivedAt: null },
    { status: "COSTS_IN_PROGRESS", openedAt: "2026-09-02", createdAt: "2026-09-02T12:00:00Z", finalizedAt: "2026-10-01T00:00:00Z", archivedAt: null }
  ],
  transactions: [{ createdAt: "2026-11-17T14:00:00Z" }]
};

describe("buildStatusBuckets", () => {
  it("leaves archived work out and puts finalized registros in Concluídos", () => {
    const buckets = Object.fromEntries(buildStatusBuckets(source).map((b) => [b.key, b.value]));
    expect(buckets).toEqual({ COMPLETED: 2, IN_PROGRESS: 0, AWAITING_PAYMENT: 1, HAS_ISSUES: 1 });
  });
});

describe("buildWeekdayBuckets", () => {
  it("counts every action on its weekday within the window, Monday first", () => {
    const days = buildWeekdayBuckets(buildDailyActions(source, {}, 90, now));
    expect(days.map((d) => d.label)).toEqual(["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"]);
    // 17/11 (terça): registro + lançamento; 03/11 (terça): checklist criado
    expect(days[1].value).toBe(3);
    // 05/11 (quinta): checklist salvo em outro dia
    expect(days[3].value).toBe(1);
    // 10/10 (sábado): criado e salvo no mesmo dia conta uma vez
    expect(days[5].value).toBe(1);
  });

  it("uses the clicks of a day without adding the records saved on it", () => {
    const daily = buildDailyActions(source, { "2026-11-17": 40, "2026-11-03": 0, "2026-11-23": 12, "2026-01-05": 99 }, 90, now);
    expect(daily.get("2026-11-17")).toBe(40);
    expect(daily.get("2026-11-03")).toBe(1);
    expect(daily.get("2026-11-23")).toBe(12);
    expect(daily.has("2026-01-05")).toBe(false);
    expect(buildWeekdayBuckets(daily).slice(0, 2).map((d) => d.value)).toEqual([12, 41]);
  });
});
