import { dayKey } from "./productivity";

/**
 * Ações do usuário no Hub, por dia: cliques em botões e links e campos preenchidos. Guarda apenas a
 * quantidade, neste navegador e por conta; nunca o que foi clicado ou digitado.
 */
const KEEP_DAYS = 120;
const TARGETS = "button, a[href], summary, [role='button'], [role='tab'], [role='menuitem'], [data-row-id]";
const FIELDS = "input, select, textarea";
const keyOf = (userId: string) => `goodcredit-hub:actions:${userId}`;

export function readActivity(userId: string | undefined): Record<string, number> {
  if (!userId) return {};
  try {
    const value = JSON.parse(localStorage.getItem(keyOf(userId)) ?? "{}") as unknown;
    if (!value || typeof value !== "object") return {};
    return Object.fromEntries(Object.entries(value).filter(([day, count]) =>
      /^\d{4}-\d{2}-\d{2}$/.test(day) && Number.isInteger(count) && count > 0)) as Record<string, number>;
  } catch {
    return {};
  }
}

export function addAction(userId: string, now = new Date()): void {
  const days = readActivity(userId);
  const today = dayKey(now);
  days[today] = (days[today] ?? 0) + 1;
  const oldest = dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - KEEP_DAYS));
  for (const day of Object.keys(days)) if (day < oldest) delete days[day];
  try {
    localStorage.setItem(keyOf(userId), JSON.stringify(days));
  } catch {
    // Armazenamento cheio ou bloqueado: a contagem não pode atrapalhar o uso do Hub.
  }
}

/** Conta enquanto o Hub estiver aberto; devolve a função que encerra. */
export function trackActivity(userId: string): () => void {
  const count = (selector: string) => (event: Event) => {
    const element = event.target instanceof Element ? event.target.closest(selector) : null;
    // Só ações reais da pessoa; explorar o próprio gráfico de ritmo não conta.
    if (event.isTrusted && element && !element.closest("[data-activity-ignore]")) addAction(userId);
  };
  const onClick = count(TARGETS);
  const onChange = count(FIELDS);
  document.addEventListener("click", onClick, true);
  document.addEventListener("change", onChange, true);
  return () => {
    document.removeEventListener("click", onClick, true);
    document.removeEventListener("change", onChange, true);
  };
}
