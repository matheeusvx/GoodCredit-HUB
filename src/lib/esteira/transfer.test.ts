import { describe, expect, it, vi } from "vitest";
import type { EsteiraDetailResponse, EsteiraEvent } from "../../types/esteira";
import { createHttpEsteiraClient } from "./client";
import { buildTransferInput, DEFAULT_FILTERS, describeOwners, isValidEventInput, transferTargets } from "./contract";
import { createDemoController } from "./demo/demoClient";
import { demoProfileByName } from "./demo/profiles";
import { describeEvent } from "./history";

// Caminho não literal: evita levar os tipos do backend para a compilação do front-end.
const BACKEND_MODULE = "../../../api/_lib/rauzee";
const { validEvent } = await import(/* @vite-ignore */ BACKEND_MODULE) as { validEvent: (e: Record<string, unknown>) => boolean };

const id = (name: string) => demoProfileByName(name).id;
const ITEM = { work_item_id: "10000000-0000-4000-8000-000000000001", version: 3 };
const EVENT = "20000000-0000-4000-8000-000000000004";
const fields = (value: unknown) => value as Record<string, unknown>;

describe("contrato da transferência", () => {
  it("monta só os campos aceitos e concorda com o servidor", () => {
    const send = buildTransferInput(ITEM, id("Larissa"), "  Cobertura ", EVENT);
    expect(send).toEqual({ event_id: EVENT, ...ITEM, kind: "transfer", owner_user_id: id("Larissa"), note: "Cobertura" });
    const restore = buildTransferInput(ITEM, null, " ", EVENT);
    expect(restore).toEqual({ event_id: EVENT, ...ITEM, kind: "transfer", owner_user_id: null });
    for (const [event, ok] of [
      [send, true], [restore, true],
      [{ ...restore, owner_user_id: undefined }, false], [{ ...send, owner_user_id: "" }, false],
      [{ ...send, next_date: null }, false], [{ ...send, actor_user_id: id("Ana") }, false]
    ] as const) {
      expect(isValidEventInput(fields(event))).toBe(ok);
      expect(validEvent(fields(event))).toBe(ok);
    }
  });

  it("aceita a resposta sem item e trata corpo inesperado como incerto", async () => {
    const fetchImpl = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ replayed: false })))
      .mockResolvedValueOnce(new Response(JSON.stringify({ replayed: true })))
      .mockResolvedValueOnce(new Response("{}"))
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: "x" }), { status: 422 }));
    const client = createHttpEsteiraClient({ getAccessToken: () => "t", fetchImpl });
    const send = buildTransferInput(ITEM, id("Larissa"), "", EVENT);
    await expect(client.transfer(send)).resolves.toEqual({ replayed: false });
    await expect(client.transfer(send)).resolves.toEqual({ replayed: true });
    await expect(client.transfer(send)).rejects.toMatchObject({ kind: "invalid", uncertain: true });
    await expect(client.transfer(send)).rejects.toMatchObject({ status: 422, uncertain: false });
    const [url, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect([url, init.method, JSON.parse(String(init.body))]).toEqual(["/api/rauzee/retornos", "POST", send]);
  });

  it("não oferece o único responsável atual, mas oferece quem divide o processo", () => {
    const directory = { a: "Bia", b: "Álvaro" };
    expect(transferTargets(["a"], "b", directory)).toEqual([{ id: "b", label: "Álvaro (você)" }]);
    expect(transferTargets(["a", "b"], null, directory).map((option) => option.label)).toEqual(["Álvaro", "Bia"]);
    expect(transferTargets([], null, undefined)).toEqual([]);
    expect(describeOwners(["a", "b"], null, directory).short).toBe("Bia e Álvaro");
  });
});

describe("histórico de transferências", () => {
  const event = (payload: EsteiraEvent["payload"], actor: string | null): EsteiraEvent => ({
    event_id: EVENT, work_item_id: ITEM.work_item_id, actor_user_id: actor, occurred_at: "2026-12-14T13:00:00Z",
    previous_date: null, previous_owner: null, payload
  });
  const directory = { a: "Larissa", b: "Augusto", c: "Emanuel" };

  it("mostra autor, responsáveis e justificativa e separa manual de automática", () => {
    const manual = describeEvent(event({ kind: "transfer", owner_user_id: "c", previous_owners: ["a", "b"], owner_user_ids: ["c"], note: "Férias", next_date: null }, "a"), null, directory);
    expect(manual).toEqual({ tone: "transfer", title: "Transferência manual de responsável", details: ["De: Larissa e Augusto", "Para: Emanuel"], note: "Férias", actor: "Larissa" });
    const restored = describeEvent(event({ kind: "transfer", owner_user_id: null, previous_owners: ["c"], owner_user_ids: ["a", "b"] }, "c"), null, directory);
    expect(restored.title).toBe("Responsável da etapa restaurado");
    const automatic = describeEvent(event({ kind: "handoff", from_step: "Crédito", to_step: "Jurídico", previous_owners: ["c"], owner_user_ids: ["a", "b"] }, null), null, directory);
    expect(automatic).toMatchObject({ tone: "handoff", actor: "Sistema", title: "Transferência automática: Crédito → Jurídico" });
  });
});

describe("simulador da transferência", () => {
  async function juridico() {
    const demo = createDemoController({ latencyMs: 0 });
    demo.setProfile(id("Larissa"));
    const list = await demo.client.list({ ...DEFAULT_FILTERS, stepId: "11163" }, 0);
    expect(list.directory?.[id("Augusto")]).toBe("Augusto");
    return { demo, item: list.items[0] };
  }
  const detail = (demo: ReturnType<typeof createDemoController>, workItemId: string): Promise<EsteiraDetailResponse> => demo.client.detail(workItemId, 0);

  it("funcionário transfere processo compartilhado, perde acesso e o novo responsável restaura", async () => {
    const { demo, item } = await juridico();
    const send = buildTransferInput(item, id("Emanuel"), "Cobertura", crypto.randomUUID());
    expect(await demo.client.transfer(send)).toEqual({ replayed: false });
    expect(await demo.client.transfer(send)).toEqual({ replayed: true });
    await expect(demo.client.transfer({ ...send, note: "outra" })).rejects.toMatchObject({ status: 409 });
    await expect(detail(demo, item.work_item_id)).rejects.toMatchObject({ status: 404 });
    demo.setProfile(id("Emanuel"));
    const received = await detail(demo, item.work_item_id);
    expect(received).toMatchObject({ canEdit: true, item: { manual_owner_id: id("Emanuel"), version: item.version + 1, next_contact_on: item.next_contact_on } });
    expect(received.events[0].payload.previous_owners).toEqual(item.owner_user_ids);
    await demo.client.transfer(buildTransferInput(received.item, null, "", crypto.randomUUID()));
    demo.setProfile(id("Augusto"));
    expect((await detail(demo, item.work_item_id)).item).toMatchObject({ manual_owner_id: null, owner_user_ids: item.owner_user_ids });
  });

  it("recusa leitura global, versão antiga e destino inválido; mudar de etapa remove a exceção", async () => {
    const { demo, item } = await juridico();
    const to = (owner: string | null, version = item.version) => demo.client.transfer(buildTransferInput({ ...item, version }, owner, "", crypto.randomUUID()));
    await expect(to(null)).rejects.toMatchObject({ status: 422 });
    await expect(to("d0000000-0000-4000-8000-0000000000ff")).rejects.toMatchObject({ status: 422 });
    demo.setProfile(id("Ana"));
    await expect(to(id("Emanuel"))).rejects.toMatchObject({ status: 404 });
    demo.setProfile(id("Matheus"));
    await to(id("Emanuel"));
    await expect(to(id("Juliana"))).rejects.toMatchObject({ status: 409 });
    await expect(to(id("Emanuel"), item.version + 1)).rejects.toMatchObject({ status: 422 });
    demo.moveStep(item.work_item_id, "11159");
    demo.moveStep(item.work_item_id, "11163");
    expect((await detail(demo, item.work_item_id)).item).toMatchObject({ manual_owner_id: null, owner_user_ids: item.owner_user_ids });
  });
});
