import type { EsteiraActionKind, EsteiraItem, EsteiraQueue } from "../../types/esteira";
import { addDays, formatCivilDate, queueOfDate } from "./dates";

const QUEUE_NAMES = {
  overdue: "Atrasados",
  today: "Hoje",
  upcoming: "Próximos",
  unscheduled: "Sem retorno marcado"
} as const;

function inQueue(queue: EsteiraQueue, item: Pick<EsteiraItem, "next_contact_on">, today: string): boolean {
  if (queue === "all") return true;
  if (queue === "week") {
    return Boolean(item.next_contact_on && item.next_contact_on >= addDays(today, 1) && item.next_contact_on <= addDays(today, 7));
  }
  return queueOfDate(item.next_contact_on, today) === queue;
}

/** Confirmação curta após o 200, explicando para qual fila o processo foi. */
export function changeMessage(
  kind: EsteiraActionKind,
  before: Pick<EsteiraItem, "next_contact_on">,
  after: Pick<EsteiraItem, "next_contact_on">,
  today: string,
  activeQueue: EsteiraQueue,
  replayed: boolean
): string {
  const date = after.next_contact_on ? formatCivilDate(after.next_contact_on) : null;
  const head = {
    schedule: `Retorno agendado para ${date}.`,
    reschedule: `Retorno reagendado para ${date}.`,
    cancel: "Retorno cancelado. O processo continua ativo.",
    contact: date ? `Contato registrado. Próximo retorno em ${date}.` : "Contato registrado. Lembrete concluído.",
    attempt: date ? `Tentativa registrada. Próximo retorno em ${date}.` : "Tentativa registrada. Lembrete concluído."
  }[kind];
  const from = queueOfDate(before.next_contact_on, today);
  const to = queueOfDate(after.next_contact_on, today);
  const moved = from !== to ? ` Passou de “${QUEUE_NAMES[from]}” para “${QUEUE_NAMES[to]}”.` : "";
  const hidden = !inQueue(activeQueue, after, today) ? " Ele não aparece mais na fila atual." : "";
  const replay = replayed ? " O registro já havia sido salvo e não foi duplicado." : "";
  return `${head}${moved}${hidden}${replay}`;
}
