import { describe, expect, it } from "vitest";
import { createDemoController } from "./demo/demoClient";
import { DEFAULT_FILTERS } from "./contract";
import { compareQueueItems, listAcrossSteps } from "./multiStep";

describe("filtro de várias etapas", () => {
  it("junta as etapas escolhidas, soma as contagens e pagina de 50 em 50", async () => {
    const demo = createDemoController({ latencyMs: 0 });
    const first = await demo.client.list(DEFAULT_FILTERS, 0);
    const chosen = first.steps.filter((step) => step.name === "Crédito" || step.name === "Engenharia");
    const expected = chosen.reduce((sum, step) => sum + step.count, 0);
    const page1 = await listAcrossSteps(demo.client, DEFAULT_FILTERS, chosen, 0);
    expect(page1.counts.all).toBe(expected);
    expect(page1.items).toHaveLength(50);
    expect(new Set(page1.items.map((item) => item.step_name))).toEqual(new Set(["Crédito", "Engenharia"]));
    const page2 = await listAcrossSteps(demo.client, DEFAULT_FILTERS, chosen, page1.nextCursor!);
    expect(page2.items).toHaveLength(expected - 50);
    expect(page2.nextCursor).toBeNull();
    const all = [...page1.items, ...page2.items];
    expect(new Set(all.map((item) => item.work_item_id)).size).toBe(expected);
    expect([...all].sort(compareQueueItems(false))).toEqual(all);
  });
});
