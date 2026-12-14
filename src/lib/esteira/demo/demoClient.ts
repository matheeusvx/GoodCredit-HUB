/**
 * Adaptador de demonstração: mesmo contrato do HTTP, servido pelo simulador em memória.
 * Carregado apenas por importação dinâmica em desenvolvimento com VITE_RAUZEE_DEMO=true.
 */
import type { EsteiraClient } from "../client";
import { EsteiraApiError } from "../client";
import { buildListParams } from "../contract";
import { addDays } from "../dates";
import type {
  EsteiraDetailResponse,
  EsteiraListResponse,
  EsteiraSubmitResponse,
  EsteiraTransferResponse
} from "../../../types/esteira";
import { DemoEngine, type EngineResult } from "./engine";
import { createDemoSeed } from "./fixtures";
import { DEMO_DIRECTORY, DEMO_OUTSIDER_ID, DEMO_PROFILES, DEMO_STEPS, type DemoProfile } from "./profiles";

export type DemoScenario = "normal" | "sync-failed" | "sync-pending" | "network" | "session-expired" | "forbidden";

export const DEMO_SCENARIOS: Array<{ value: DemoScenario; label: string }> = [
  { value: "normal", label: "Operação normal" },
  { value: "sync-failed", label: "Última sincronização falhou" },
  { value: "sync-pending", label: "Aguardando primeira sincronização" },
  { value: "network", label: "Falha de comunicação" },
  { value: "session-expired", label: "Sessão expirada" },
  { value: "forbidden", label: "Conta sem acesso à esteira" }
];

const MESSAGES: Record<number, string> = {
  400: "Parâmetros inválidos.",
  401: "Sessão inválida.",
  403: "Acesso restrito.",
  404: "Registro indisponível.",
  409: "Conflito de edição. Atualize o registro.",
  422: "Verifique a data, a ação e o responsável."
};

function unwrap<T>(result: EngineResult): T {
  const { status, ...body } = result;
  if (status !== 200) throw new EsteiraApiError("http", status, MESSAGES[status] ?? "Esteira indisponível.");
  return body as T;
}

const wait = (ms: number, signal?: AbortSignal) => new Promise<void>((resolve, reject) => {
  const timer = setTimeout(resolve, ms);
  signal?.addEventListener("abort", () => {
    clearTimeout(timer);
    reject(new DOMException("Aborted", "AbortError"));
  }, { once: true });
});

export interface DemoController {
  client: EsteiraClient;
  profiles: DemoProfile[];
  steps: typeof DEMO_STEPS;
  getProfile(): DemoProfile;
  setProfile(id: string): void;
  getScenario(): DemoScenario;
  setScenario(scenario: DemoScenario): void;
  /** Simula o Rauzee movendo o processo de etapa na próxima carga. */
  moveStep(workItemId: string, stepId: string): void;
  /** Outra pessoa altera o mesmo processo, para testar o conflito de versão. */
  concurrentEdit(workItemId: string): string | null;
  reset(): void;
}

export function createDemoController(options: { latencyMs?: number; now?: () => Date } = {}): DemoController {
  const clock = options.now ?? (() => new Date());
  const latency = options.latencyMs ?? 220;
  let engine = new DemoEngine(createDemoSeed({ now: clock() }), clock);
  let profile = DEMO_PROFILES[0];
  let scenario: DemoScenario = "normal";

  const userId = () => (scenario === "forbidden" ? DEMO_OUTSIDER_ID : profile.id);
  async function gate(signal?: AbortSignal) {
    if (latency > 0) await wait(latency, signal);
    if (scenario === "network") throw new EsteiraApiError("network", 0, "Não foi possível conectar ao Hub.");
    if (scenario === "session-expired") throw new EsteiraApiError("http", 401, MESSAGES[401]);
  }

  const client: EsteiraClient = {
    mode: "demo",
    async list(filters, cursor, signal) {
      await gate(signal);
      const query = Object.fromEntries(buildListParams(filters, cursor));
      return { ...unwrap<EsteiraListResponse>(engine.queue(userId(), query)), directory: DEMO_DIRECTORY };
    },
    async detail(workItemId, cursor, signal) {
      await gate(signal);
      const query: Record<string, string> = { work_item_id: workItemId };
      if (cursor > 0) query.cursor = String(cursor);
      return { ...unwrap<EsteiraDetailResponse>(engine.queue(userId(), query)), directory: DEMO_DIRECTORY };
    },
    async submit(event) {
      await gate();
      return unwrap<EsteiraSubmitResponse>(engine.event(userId(), JSON.parse(JSON.stringify(event)) as Record<string, unknown>));
    },
    async transfer(event) {
      await gate();
      return unwrap<EsteiraTransferResponse>(engine.event(userId(), JSON.parse(JSON.stringify(event)) as Record<string, unknown>));
    },
    async moveStep(workItemId, stepId, stepName) {
      await gate();
      if (!engine.peek(workItemId)) throw new EsteiraApiError("http", 404, MESSAGES[404] ?? "Processo não encontrado.");
      engine.moveStep(workItemId, stepId, stepName);
    }
  };

  return {
    client,
    profiles: DEMO_PROFILES,
    steps: DEMO_STEPS,
    getProfile: () => profile,
    setProfile(id) {
      profile = DEMO_PROFILES.find((candidate) => candidate.id === id) ?? profile;
    },
    getScenario: () => scenario,
    setScenario(next) {
      scenario = next;
      engine.setSyncState(next === "sync-failed" ? "failed" : next === "sync-pending" ? "pending" : "ok");
    },
    moveStep(workItemId, stepId) {
      // Uma etapa desconhecida fica sem responsável, visível apenas para a supervisão.
      const step = DEMO_STEPS.find((candidate) => candidate.id === stepId);
      engine.moveStep(workItemId, stepId, step?.name ?? "Etapa não configurada");
    },
    concurrentEdit(workItemId) {
      const row = engine.peek(workItemId);
      if (!row) return null;
      const author = DEMO_PROFILES.find((candidate) => candidate.supervisor && candidate.id !== profile.id)
        ?? DEMO_PROFILES[1];
      const today = engine.today();
      const next = row.next_contact_on && row.next_contact_on > today ? today : addDays(today, 1);
      const result = engine.event(author.id, {
        event_id: crypto.randomUUID(),
        work_item_id: workItemId,
        version: row.version,
        kind: row.next_contact_on ? "reschedule" : "schedule",
        next_date: next,
        next_action: "Alteração simulada por outra pessoa"
      });
      return result.status === 200 ? author.name : null;
    },
    reset() {
      engine = new DemoEngine(createDemoSeed({ now: clock() }), clock);
      scenario = "normal";
    }
  };
}
