import type {
  EsteiraDetailResponse,
  EsteiraEventInput,
  EsteiraFilters,
  EsteiraListResponse,
  EsteiraSubmitResponse,
  EsteiraTransferInput,
  EsteiraTransferResponse
} from "../../types/esteira";
import { buildListParams } from "./contract";

export type EsteiraErrorKind = "http" | "network" | "invalid";

export class EsteiraApiError extends Error {
  readonly status: number;
  readonly kind: EsteiraErrorKind;

  constructor(kind: EsteiraErrorKind, status: number, message: string) {
    super(message);
    this.name = "EsteiraApiError";
    this.kind = kind;
    this.status = status;
  }

  /** O resultado de um envio pode ter sido gravado: repetir com o mesmo event_id. */
  get uncertain(): boolean {
    return this.kind === "network" || this.kind === "invalid" || this.status >= 500;
  }
}

/** Mesmo contrato para os adaptadores HTTP e de demonstração. */
export interface EsteiraClient {
  readonly mode: "live" | "demo";
  list(filters: EsteiraFilters, cursor: number, signal?: AbortSignal): Promise<EsteiraListResponse>;
  detail(workItemId: string, cursor: number, signal?: AbortSignal): Promise<EsteiraDetailResponse>;
  submit(event: EsteiraEventInput): Promise<EsteiraSubmitResponse>;
  transfer(event: EsteiraTransferInput): Promise<EsteiraTransferResponse>;
  /**
   * Muda a etapa de um processo. Só existe quando o backend oferece essa operação: hoje a etapa
   * vem do Rauzee e não há rota para alterá-la, por isso o cliente HTTP não implementa.
   */
  moveStep?(workItemId: string, stepId: string, stepName: string): Promise<void>;
}

const MESSAGES: Record<number, string> = {
  400: "Parâmetros inválidos.",
  401: "Sua sessão expirou.",
  403: "Acesso restrito.",
  404: "Registro indisponível.",
  409: "Conflito de edição. Atualize o registro.",
  422: "Verifique a data, a ação e o responsável.",
  503: "Esteira indisponível."
};

function isListResponse(body: unknown): body is EsteiraListResponse {
  if (!body || typeof body !== "object") return false;
  const value = body as Partial<EsteiraListResponse>;
  return Array.isArray(value.items) && Boolean(value.counts) && typeof value.today === "string";
}

function isDetailResponse(body: unknown): body is EsteiraDetailResponse {
  if (!body || typeof body !== "object") return false;
  const value = body as Partial<EsteiraDetailResponse>;
  return Boolean(value.item) && Array.isArray(value.events);
}

function isSubmitResponse(body: unknown): body is EsteiraSubmitResponse {
  return Boolean(body && typeof body === "object" && "item" in body && "replayed" in body);
}

function isTransferResponse(body: unknown): body is EsteiraTransferResponse {
  return Boolean(body && typeof body === "object" && "replayed" in body && typeof body.replayed === "boolean");
}

export interface HttpClientOptions {
  /** Token de acesso da sessão Supabase atual. */
  getAccessToken: () => string | null;
  /** Renova a sessão após um 401; devolve o novo token ou null. */
  refreshAccessToken?: () => Promise<string | null>;
  fetchImpl?: typeof fetch;
  baseUrl?: string;
}

/** Adaptador real: chamadas relativas à mesma origem com Authorization Bearer. */
export function createHttpEsteiraClient(options: HttpClientOptions): EsteiraClient {
  const doFetch = options.fetchImpl ?? ((input: RequestInfo | URL, init?: RequestInit) => fetch(input, init));
  const base = options.baseUrl ?? "";

  async function request(path: string, init: RequestInit, retryOnUnauthorized = true): Promise<unknown> {
    const token = options.getAccessToken();
    if (!token) throw new EsteiraApiError("http", 401, MESSAGES[401]);
    let response: Response;
    try {
      response = await doFetch(`${base}${path}`, {
        ...init,
        cache: "no-store",
        headers: { ...(init.headers ?? {}), Authorization: `Bearer ${token}`, Accept: "application/json" }
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") throw error;
      throw new EsteiraApiError("network", 0, "Não foi possível conectar ao Hub.");
    }
    if (response.status === 401 && retryOnUnauthorized && options.refreshAccessToken) {
      const refreshed = await options.refreshAccessToken().catch(() => null);
      if (refreshed) return request(path, init, false);
    }
    const body = await response.json().catch(() => undefined) as unknown;
    if (!response.ok) {
      const message = body && typeof body === "object" && "error" in body && typeof body.error === "string"
        ? body.error
        : MESSAGES[response.status] ?? "Esteira indisponível.";
      throw new EsteiraApiError("http", response.status, message);
    }
    return body;
  }

  const post = (event: EsteiraEventInput | EsteiraTransferInput) => request("/api/rauzee/retornos", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(event)
  });

  return {
    mode: "live",
    async list(filters, cursor, signal) {
      const body = await request(`/api/rauzee/esteira?${buildListParams(filters, cursor).toString()}`, { method: "GET", signal });
      if (!isListResponse(body)) throw new EsteiraApiError("invalid", 200, "Resposta inesperada da esteira.");
      return body;
    },
    async detail(workItemId, cursor, signal) {
      const params = new URLSearchParams({ work_item_id: workItemId });
      if (cursor > 0) params.set("cursor", String(cursor));
      const body = await request(`/api/rauzee/esteira?${params.toString()}`, { method: "GET", signal });
      if (!isDetailResponse(body)) throw new EsteiraApiError("invalid", 200, "Resposta inesperada da esteira.");
      return body;
    },
    async submit(event) {
      const body = await post(event);
      if (!isSubmitResponse(body)) throw new EsteiraApiError("invalid", 200, "Não foi possível confirmar o registro.");
      return body;
    },
    async transfer(event) {
      const body = await post(event);
      if (!isTransferResponse(body)) throw new EsteiraApiError("invalid", 200, "Não foi possível confirmar a transferência.");
      return body;
    }
  };
}

/**
 * O simulador só existe em desenvolvimento com VITE_RAUZEE_DEMO=true. Em produção
 * import.meta.env.DEV é falso e o bloco, junto da importação dinâmica, sai do pacote.
 */
export const ESTEIRA_DEMO_ENABLED = import.meta.env.DEV && import.meta.env.VITE_RAUZEE_DEMO === "true";
