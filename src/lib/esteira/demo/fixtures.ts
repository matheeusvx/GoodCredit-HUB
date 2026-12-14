/**
 * Amostra sintética e determinística da Esteira: 282 processos ativos com a distribuição de
 * referência, mais encerrados que não devem aparecer. Nomes, telefones e números são fictícios.
 * Datas são relativas ao dia local de São Paulo para que filas e atalhos façam sentido em qualquer dia.
 */
import type { EsteiraEvent } from "../../../types/esteira";
import { addDays, todayInSaoPaulo } from "../dates";
import type { DemoMember, DemoRow, DemoSeed } from "./engine";
import { DEMO_PROFILES, DEMO_STEPS, demoProfileByName } from "./profiles";

function mulberry32(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const FIRST = ["Aline", "Bruno", "Camila", "Diego", "Elaine", "Fábio", "Gabriela", "Heitor", "Isabela", "João", "Karina", "Lucas", "Mariana", "Nícolas", "Olívia", "Paulo", "Queila", "Rafael", "Sabrina", "Thiago", "Úrsula", "Vinícius", "Wesley", "Yasmin", "Zeca", "Adriana", "Bernardo", "Cecília", "Davi", "Eduarda", "Felipe", "Giovana", "Hugo", "Ingrid", "Jéssica", "Kauã", "Letícia", "Márcio", "Natália", "Otávio", "Priscila", "Renan", "Simone", "Tatiane", "Valter", "Wagner", "Bianca", "Caio", "Débora", "Enzo"];
const LAST = ["Albuquerque", "Barros", "Cardoso", "Damasceno", "Esteves", "Figueiredo", "Guimarães", "Hollanda", "Ivo", "Junqueira", "Lacerda", "Macedo", "Nogueira", "Ourique", "Prado", "Queiroz", "Rezende", "Siqueira", "Teixeira", "Valadares", "Xavier", "Zanetti", "Bittencourt", "Coutinho", "Drummond", "Falcão", "Gusmão", "Leal", "Moura", "Pacheco"];
const TAGS = ["Prioridade", "MCMV", "SBPE", "Portabilidade", "Aguardando documentos", "Imóvel na planta", "Com FGTS", "Retorno do banco", "Indicação"];
const ACTIONS = [
  "Confirmar envio dos documentos pendentes",
  "Retornar sobre a avaliação do imóvel",
  "Validar comprovante de renda atualizado",
  "Agendar assinatura do contrato",
  "Confirmar dados do vendedor",
  "Cobrar certidões do imóvel",
  "Explicar condições aprovadas pelo banco",
  "Verificar saque do FGTS",
  "Confirmar vistoria da engenharia",
  "Enviar minuta para conferência"
];
const TARGETS = ["Cliente", "Cônjuge", "Corretor", "Imobiliária", "Vendedor", "Construtora"];
const CHANNELS = ["Telefone", "WhatsApp", "E-mail"];
const NOTES = [
  "Cliente pediu retorno no fim da tarde.",
  "Explicadas as condições aprovadas pelo banco.",
  "Documentos prometidos para esta semana.",
  "Aguardando resposta do banco.",
  "Combinado novo contato após a vistoria."
];

export interface DemoDatasetOptions {
  now?: Date;
  seed?: number;
}

export function createDemoSeed(options: DemoDatasetOptions = {}): DemoSeed {
  const now = options.now ?? new Date();
  const random = mulberry32(options.seed ?? 20261214);
  const today = todayInSaoPaulo(now);
  const pick = <T,>(list: readonly T[]) => list[Math.floor(random() * list.length)];
  const chance = (p: number) => random() < p;
  const int = (min: number, max: number) => min + Math.floor(random() * (max - min + 1));
  const uuid = () => {
    const hex = Array.from({ length: 32 }, () => Math.floor(random() * 16).toString(16));
    hex[12] = "4";
    hex[16] = "89ab"[Math.floor(random() * 4)];
    const s = hex.join("");
    return `${s.slice(0, 8)}-${s.slice(8, 12)}-${s.slice(12, 16)}-${s.slice(16, 20)}-${s.slice(20)}`;
  };
  /** Instante em São Paulo (UTC-3) para uma data civil e hora. Nunca no futuro. */
  const at = (ymd: string, hour = int(8, 18), minute = int(0, 59)) => {
    const iso = new Date(`${ymd}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00-03:00`);
    return new Date(Math.min(iso.getTime(), now.getTime() - 60_000)).toISOString();
  };

  const syncedAt = new Date(now.getTime() - 95 * 60_000).toISOString();
  const staleSync = new Date(now.getTime() - 26 * 3_600_000).toISOString();
  const members = new Map<string, DemoMember>(DEMO_PROFILES.map((p) => [p.id, { supervisor: p.supervisor, viewAll: p.viewAll }]));
  const stepOwners = new Map(DEMO_STEPS.map((step) => [step.id, { name: step.name, owners: step.owners }]));
  const items: DemoRow[] = [];
  const events: EsteiraEvent[] = [];
  const usedIds = new Set<number>();
  const sourceId = () => {
    let id = int(41000, 89999);
    while (usedIds.has(id)) id = int(41000, 89999);
    usedIds.add(id);
    return String(id);
  };
  const clients: Array<{ name: string; phone: string | null }> = [];
  const newClient = () => {
    const name = `${pick(FIRST)} ${pick(LAST)} ${pick(LAST)}`;
    const phone = chance(0.74) ? `(11) 9${int(1000, 9999)}-${int(1000, 9999)}` : null;
    const client = { name, phone };
    clients.push(client);
    return client;
  };

  const supervisor = demoProfileByName("Matheus").id;

  function makeRow(stepIndex: number, lifecycle: DemoRow["lifecycle"]): DemoRow {
    const step = DEMO_STEPS[stepIndex];
    // Alguns clientes têm mais de um processo; cada processo é uma linha própria.
    const client = clients.length > 20 && chance(0.04) ? pick(clients) : newClient();
    const createdDaysAgo = int(15, 240);
    const idle = chance(0.04) ? null : Math.min(createdDaysAgo, pick([0, 1, 1, 2, 3, 4, 5, 6, 8, 9, 11, 13, 16, 19, 23, 31, 38, 47]));
    const dueRoll = random();
    const due = dueRoll < 0.22 ? addDays(today, -int(1, 12))
      : dueRoll < 0.34 ? today
        : dueRoll < 0.7 ? addDays(today, int(1, 21))
          : null;
    const contactDaysAgo = chance(0.68) ? int(0, 30) : null;
    const attemptAfter = contactDaysAgo !== null ? (chance(0.35) ? int(0, contactDaysAgo) : null) : (chance(0.4) ? int(0, 10) : null);
    const lastContact = contactDaysAgo !== null ? at(addDays(today, -contactDaysAgo)) : null;
    const lastAttempt = attemptAfter !== null ? at(addDays(today, -attemptAfter)) : lastContact;
    const tagCount = chance(0.2) ? 0 : int(0, 3);
    const tags = chance(0.06) ? null : Array.from(new Set(Array.from({ length: tagCount }, () => pick(TAGS))));
    return {
      work_item_id: uuid(),
      source_type: "loan",
      source_id: sourceId(),
      lifecycle,
      client_name: client.name,
      phone: client.phone,
      person_id: null,
      step_id: step.id,
      step_name: step.name,
      tags,
      pendency_count: chance(0.15) ? null : int(0, 6),
      owner_user_id: null,
      owner_user_ids: [],
      next_contact_on: due,
      next_action: due && chance(0.85) ? pick(ACTIONS) : null,
      contact_target: due && chance(0.7) ? pick(TARGETS) : null,
      source_created_at: at(addDays(today, -createdDaysAgo)),
      source_updated_at: idle === null ? null : at(addDays(today, -idle)),
      synced_at: syncedAt,
      last_contact_at: lastContact,
      last_attempt_at: lastAttempt,
      version: 0
    };
  }

  DEMO_STEPS.forEach((step, stepIndex) => {
    for (let i = 0; i < step.reference; i += 1) items.push(makeRow(stepIndex, "ACTIVE"));
  });

  // Casos fixos para os critérios de aceite.
  const credit = items.filter((item) => item.step_id === "11159");
  credit[0].next_contact_on = addDays(today, 5);
  credit[0].next_action = "Retornar com a proposta revisada";
  credit[0].source_updated_at = at(addDays(today, -9));
  credit[1].next_contact_on = addDays(today, -1);
  credit[1].next_action = "Cobrar holerites dos últimos três meses";
  credit[2].phone = null;
  credit[2].client_name = "Maria Aparecida dos Santos Albuquerque de Oliveira Guimarães Figueiredo";
  credit[2].next_contact_on = today;
  credit[2].next_action = "Confirmar com a cliente se o cônjuge vai compor renda e se a documentação do imóvel em nome do vendedor já foi atualizada no cartório, conforme pedido do banco na última análise";
  credit[2].contact_target = "Cliente e cônjuge";
  const pair = items.filter((item) => item.step_id === "11161")[3];
  const twin = items.filter((item) => item.step_id === "11163")[4];
  twin.client_name = pair.client_name;
  twin.phone = pair.phone;
  items.filter((item) => item.step_id === "11158").slice(0, 3).forEach((item) => {
    item.synced_at = staleSync;
  });

  // Processos encerrados: ficam fora das contagens, mas preservam o histórico.
  const closed: Array<[number, DemoRow["lifecycle"], number]> = [[5, "COMPLETED", 11], [0, "CANCELED", 3], [1, "CANCELED", 3], [5, "CANCELED", 1]];
  closed.forEach(([stepIndex, lifecycle, count]) => {
    for (let i = 0; i < count; i += 1) items.push(makeRow(stepIndex, lifecycle));
  });

  // Histórico coerente com as datas de cada linha.
  for (const item of items) {
    const step = DEMO_STEPS.find((candidate) => candidate.id === item.step_id)!;
    const actor = () => (chance(0.12) ? supervisor : pick(step.owners));
    const history: EsteiraEvent[] = [];
    const push = (occurredAt: string, actorId: string | null, payload: EsteiraEvent["payload"], previousDate: string | null) => {
      history.push({
        event_id: uuid(),
        work_item_id: item.work_item_id,
        actor_user_id: actorId,
        occurred_at: occurredAt,
        previous_date: previousDate,
        previous_owner: null,
        payload
      });
    };
    const stepIndex = DEMO_STEPS.indexOf(step);
    if (stepIndex > 0 && chance(0.3)) {
      const from = DEMO_STEPS[stepIndex - 1];
      push(at(addDays(today, -int(12, 40))), null, {
        kind: "handoff", from_step: from.name, to_step: step.name, previous_owners: from.owners,
        owner_user_ids: step.owners, next_date: null, lifecycle: "ACTIVE"
      }, null);
    }
    if (item.last_contact_at) {
      push(item.last_contact_at, actor(), {
        kind: "contact", work_item_id: item.work_item_id, channel: pick(CHANNELS), note: pick(NOTES), next_date: null
      }, null);
    }
    if (item.last_attempt_at && item.last_attempt_at !== item.last_contact_at) {
      push(item.last_attempt_at, actor(), {
        kind: "attempt", work_item_id: item.work_item_id, channel: "Telefone", note: "Sem resposta.", next_date: null
      }, null);
    }
    if (item.next_contact_on) {
      const latest = [item.last_attempt_at, item.last_contact_at].filter(Boolean).sort().pop();
      const scheduledAt = latest ? new Date(Date.parse(latest) + 60_000).toISOString() : at(addDays(today, -int(1, 6)));
      const first = chance(0.3) ? addDays(item.next_contact_on, -int(1, 4)) : null;
      if (first) {
        push(new Date(Date.parse(scheduledAt) - 3_600_000).toISOString(), actor(), {
          kind: "schedule", work_item_id: item.work_item_id, next_date: first
        }, null);
        push(scheduledAt, actor(), {
          kind: "reschedule", work_item_id: item.work_item_id, next_date: item.next_contact_on,
          ...(item.next_action ? { next_action: item.next_action } : {}),
          ...(item.contact_target ? { contact_target: item.contact_target } : {})
        }, first);
      } else {
        push(scheduledAt, actor(), {
          kind: "schedule", work_item_id: item.work_item_id, next_date: item.next_contact_on,
          ...(item.next_action ? { next_action: item.next_action } : {}),
          ...(item.contact_target ? { contact_target: item.contact_target } : {})
        }, null);
      }
    }
    for (const event of history) {
      event.payload = { ...event.payload, event_id: event.event_id, version: 0 };
      if (event.payload.kind === "handoff") {
        delete event.payload.event_id;
        delete event.payload.version;
        delete event.payload.work_item_id;
      }
    }
    item.version = history.length;
    events.push(...history);
  }

  return {
    members,
    stepOwners,
    items,
    events,
    sync: { started_at: syncedAt, succeeded_at: syncedAt, failed: false }
  };
}
