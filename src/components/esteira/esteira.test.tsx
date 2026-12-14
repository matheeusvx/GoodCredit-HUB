import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { EsteiraEvent, EsteiraItem } from "../../types/esteira";
import { changeMessage } from "../../lib/esteira/feedback";
import { describeEvent } from "../../lib/esteira/history";
import { HUB_VIEW_PATHS, resolveHubView } from "../../lib/hubNavigation";
import { QUICK_ACCESS_TOOLS } from "../home/QuickAccess";
import { SIDEBAR_MODULES } from "../Sidebar";
import { ActionForm, initialFormState, resolvedDraft } from "./ActionForm";
import { WorkItemCards, WorkItemTable } from "./WorkItemList";

const ME = "d0000000-0000-4000-8000-000000000001";
const OTHER = "d0000000-0000-4000-8000-000000000002";
const TODAY = "2026-12-14";

function item(patch: Partial<EsteiraItem> = {}): EsteiraItem {
  return {
    work_item_id: "10000000-0000-4000-8000-000000000001",
    source_type: "loan",
    source_id: "48213",
    client_name: "Cliente Fictício da Silva",
    phone: null,
    step_id: "11163",
    step_name: "Jurídico",
    tags: ["MCMV"],
    pendency_count: 2,
    owner_user_id: null,
    owner_user_ids: [ME, OTHER],
    next_contact_on: "2026-12-13",
    next_action: "Cobrar certidões",
    contact_target: "Cliente",
    source_created_at: "2026-10-01T12:00:00Z",
    source_updated_at: "2026-12-01T12:00:00Z",
    last_contact_at: null,
    last_attempt_at: null,
    version: 3,
    can_edit: true,
    idle_days: 13,
    queue: "overdue",
    ...patch
  };
}

const event = (payload: EsteiraEvent["payload"], patch: Partial<EsteiraEvent> = {}): EsteiraEvent => ({
  event_id: "20000000-0000-4000-8000-000000000001",
  work_item_id: "10000000-0000-4000-8000-000000000001",
  actor_user_id: ME,
  occurred_at: "2026-12-14T13:00:00Z",
  previous_date: null,
  previous_owner: null,
  payload,
  ...patch
});

describe("navegação do Hub", () => {
  it("inclui a Esteira logo após o Início, com rota própria", () => {
    expect(SIDEBAR_MODULES[0].view).toBe("home");
    expect(SIDEBAR_MODULES[1]).toMatchObject({ view: "esteira", label: "Esteira de Atendimento", enabled: true });
    expect(HUB_VIEW_PATHS.esteira).toBe("/esteira");
    expect(resolveHubView("/esteira")).toBe("esteira");
    expect(resolveHubView("/registro")).toBe("registration");
    expect(QUICK_ACCESS_TOOLS[0].target).toBe("esteira");
  });
});

describe("histórico da ficha", () => {
  it("apresenta transferência automática como Sistema, sem virar conversa", () => {
    const entry = describeEvent(event({ kind: "handoff", from_step: "Crédito", to_step: "Engenharia", next_date: "2026-12-16", owner_user_ids: [OTHER] }, { actor_user_id: null }), ME);
    expect(entry).toMatchObject({ tone: "handoff", actor: "Sistema", title: "Transferência automática: Crédito → Engenharia" });
    expect(entry.details).toContain("Retorno preservado: 16/12/2026");
  });

  it("mostra data anterior e nova e o autor sem expor UUID", () => {
    const entry = describeEvent(event({ kind: "reschedule", next_date: "2026-12-16" }, { previous_date: "2026-12-14", actor_user_id: OTHER }), ME);
    expect(entry.title).toBe("Retorno reagendado de 14/12/2026 para 16/12/2026");
    expect(entry.actor).toBe("Outro membro da equipe");
    expect(describeEvent(event({ kind: "attempt", next_date: null, channel: "Telefone" }, { previous_date: "2026-12-13" }), ME))
      .toMatchObject({ title: "Tentativa sem resposta · Telefone", actor: "Você", details: ["Lembrete de 13/12/2026 concluído, sem nova data"] });
  });
});

describe("confirmação das ações", () => {
  it("explica para qual fila o processo foi", () => {
    expect(changeMessage("attempt", { next_contact_on: "2026-12-13" }, { next_contact_on: "2026-12-16" }, TODAY, "overdue", false))
      .toBe("Tentativa registrada. Próximo retorno em 16/12/2026. Passou de “Atrasados” para “Próximos”. Ele não aparece mais na fila atual.");
    expect(changeMessage("cancel", { next_contact_on: "2026-12-16" }, { next_contact_on: null }, TODAY, "all", true))
      .toContain("O registro já havia sido salvo e não foi duplicado.");
  });
});

describe("formulário de ações", () => {
  const noop = () => undefined;

  it("não escolhe nova data nem conclusão por omissão em tentativas", () => {
    const target = item({ next_contact_on: "2026-12-20" });
    const form = initialFormState("attempt", target);
    expect(resolvedDraft(form, target).nextDate).toBeUndefined();
    expect(resolvedDraft({ ...form, followUp: "keep" }, target).nextDate).toBe("2026-12-20");
    expect(resolvedDraft({ ...form, followUp: "close" }, target).nextDate).toBeNull();
    const html = renderToStaticMarkup(
      <ActionForm item={target} today={TODAY} form={form} onChange={noop} onSubmit={noop} onCancel={noop} submitting={false} error={null} retryable={false} />
    );
    expect(html).toContain("Manter retorno de 20/12/2026");
    expect(html).toContain("Não marcar retorno agora");
    expect(html).toMatch(/<button type="submit" disabled=""/);
  });

  it("reagendar preserva próxima ação e interlocutor e mostra a data final", () => {
    const target = item();
    const form = { ...initialFormState("reschedule", target), nextDate: "2026-12-16" };
    expect(form.nextAction).toBe("Cobrar certidões");
    expect(form.contactTarget).toBe("Cliente");
    const html = renderToStaticMarkup(
      <ActionForm item={target} today={TODAY} form={form} onChange={noop} onSubmit={noop} onCancel={noop} submitting={false} error={null} retryable={false} />
    );
    expect(html).toContain("16/12/2026");
    expect(html).toContain("em 2 dias");
    expect(html).not.toContain("Manter retorno");
  });

  it("não oferece manter um retorno vencido", () => {
    const target = item();
    const html = renderToStaticMarkup(
      <ActionForm item={target} today={TODAY} form={initialFormState("contact", target)} onChange={noop} onSubmit={noop} onCancel={noop} submitting={false} error={null} retryable={false} />
    );
    expect(html).not.toContain("Manter retorno");
  });
});

describe("lista da esteira", () => {
  const props = { today: TODAY, currentUserId: null, selectedId: null, busy: false, onOpen: () => undefined };

  it("mostra estados com rótulo, sem UUID e respeitando a permissão da linha", () => {
    const rows = [
      item(),
      item({ work_item_id: "10000000-0000-4000-8000-000000000002", owner_user_ids: [], can_edit: false, next_contact_on: null, client_name: "Outro Cliente", phone: "(11) 90000-0000" })
    ];
    const html = renderToStaticMarkup(<><WorkItemTable items={rows} {...props} /><WorkItemCards items={rows} {...props} /></>);
    expect(html).toContain("Atrasado há 1 dia");
    expect(html).toContain("Sem retorno marcado");
    expect(html).toContain("2 responsáveis");
    expect(html).toContain("Sem responsável");
    expect(html).toContain("Só consulta");
    expect(html).not.toContain(ME);
    expect(html).not.toContain(OTHER);
    expect((html.match(/Tentei e não atendeu: Cliente Fictício/g) ?? []).length).toBe(2);
    expect(html).not.toContain("Tentei e não atendeu: Outro Cliente");
  });
});
