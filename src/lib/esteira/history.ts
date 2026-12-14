import type { EsteiraDirectory, EsteiraEvent } from "../../types/esteira";
import { describeOwners, stepDisplayName } from "./contract";
import { formatCivilDate } from "./dates";

export type HistoryTone = "contact" | "attempt" | "schedule" | "cancel" | "handoff" | "transfer" | "other";

export interface HistoryEntry {
  tone: HistoryTone;
  title: string;
  details: string[];
  note: string | null;
  actor: string;
}

export function actorLabel(actorId: string | null, currentUserId: string | null, directory?: EsteiraDirectory): string {
  if (actorId === null) return "Sistema";
  if (actorId === currentUserId) return "Você";
  return directory?.[actorId] ?? "Outro membro da equipe";
}

const fmt = (date: unknown) => (typeof date === "string" ? formatCivilDate(date) : null);

function ownerChange(p: EsteiraEvent["payload"], currentUserId: string | null, directory?: EsteiraDirectory): string[] {
  const line = (label: string, ids: unknown) => (Array.isArray(ids)
    ? [`${label}: ${describeOwners(ids as string[], currentUserId, directory).names.join(" e ") || "Sem responsável"}`]
    : []);
  return [...line("De", p.previous_owners), ...line("Para", p.owner_user_ids)];
}

/** Texto do histórico. Uma transferência automática nunca é apresentada como conversa. */
export function describeEvent(event: EsteiraEvent, currentUserId: string | null, directory?: EsteiraDirectory): HistoryEntry {
  const p = event.payload;
  const actor = actorLabel(event.actor_user_id, currentUserId, directory);
  const next = fmt(p.next_date);
  const previous = fmt(event.previous_date);
  const note = typeof p.note === "string" && p.note.trim() ? p.note : null;
  const followUp: string[] = [];
  if (typeof p.next_action === "string" && p.next_action) followUp.push(`Próxima ação: ${p.next_action}`);
  if (typeof p.contact_target === "string" && p.contact_target) followUp.push(`Falar com: ${p.contact_target}`);
  const channel = typeof p.channel === "string" && p.channel ? ` · ${p.channel}` : "";

  switch (p.kind) {
    case "schedule":
      return { tone: "schedule", title: `Retorno agendado para ${next ?? "data não informada"}`, details: followUp, note, actor };
    case "reschedule":
      return {
        tone: "schedule",
        title: previous ? `Retorno reagendado de ${previous} para ${next}` : `Retorno reagendado para ${next}`,
        details: followUp,
        note,
        actor
      };
    case "cancel":
      return { tone: "cancel", title: previous ? `Retorno de ${previous} cancelado` : "Retorno cancelado", details: ["O processo continua ativo."], note, actor };
    case "contact":
    case "attempt": {
      const title = p.kind === "contact" ? `Contato realizado${channel}` : `Tentativa sem resposta${channel}`;
      const details = [
        next
          ? previous && previous !== next ? `Retorno movido de ${previous} para ${next}` : previous === next ? `Retorno mantido em ${next}` : `Novo retorno em ${next}`
          : previous ? `Lembrete de ${previous} concluído, sem nova data` : "Sem novo retorno",
        ...(next ? followUp : [])
      ];
      return { tone: p.kind, title, details, note, actor };
    }
    case "transfer": {
      const preserved = fmt(p.next_date);
      return {
        tone: "transfer",
        title: p.owner_user_id === null ? "Responsável da etapa restaurado" : "Transferência manual de responsável",
        details: [...ownerChange(p, currentUserId, directory), ...(preserved ? [`Retorno preservado: ${preserved}`] : [])],
        note,
        actor
      };
    }
    case "handoff": {
      const from = p.from_step ? stepDisplayName(p.from_step) : "Etapa não informada";
      const to = p.to_step ? stepDisplayName(p.to_step) : "Etapa não informada";
      const preserved = fmt(p.next_date);
      const ownersAfter = Array.isArray(p.owner_user_ids) ? p.owner_user_ids : null;
      const details = [
        ...(ownersAfter?.length ? ownerChange(p, currentUserId, directory) : []),
        preserved ? `Retorno preservado: ${preserved}` : "Sem retorno marcado no momento da transferência",
        ...(ownersAfter && ownersAfter.length === 0 ? ["Etapa sem responsável configurado"] : [])
      ];
      const sameStep = p.from_step === p.to_step;
      return {
        tone: "handoff",
        title: sameStep ? `Responsáveis da etapa ${to} atualizados` : `Transferência automática: ${from} → ${to}`,
        details,
        note: null,
        actor
      };
    }
    default:
      return { tone: "other", title: "Atualização registrada", details: [], note, actor };
  }
}
