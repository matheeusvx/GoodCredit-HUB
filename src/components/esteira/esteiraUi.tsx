import { AlertTriangle, CalendarClock, CalendarX2, Clock3 } from "lucide-react";
import type { EsteiraItem, EsteiraItemQueue } from "../../types/esteira";
import {
  agoLabel,
  daysSinceInstant,
  describeDue,
  formatCivilShort,
  formatInstant,
  formatWeekday,
  type DueTone
} from "../../lib/esteira/dates";

export const QUEUE_LABELS: Record<EsteiraItemQueue | "all" | "week", string> = {
  all: "Todos",
  overdue: "Atrasados",
  today: "Hoje",
  upcoming: "Próximos",
  week: "Próximos 7 dias",
  unscheduled: "Sem retorno marcado"
};

const DUE_STYLES: Record<DueTone, string> = {
  overdue: "bg-rose-50 text-rose-700 ring-rose-200",
  today: "bg-amber-50 text-amber-800 ring-amber-200",
  upcoming: "bg-slate-50 text-ink-soft ring-slate-200",
  none: "bg-transparent text-ink-muted ring-slate-200"
};

const DUE_ICONS = { overdue: AlertTriangle, today: Clock3, upcoming: CalendarClock, none: CalendarX2 };

export function DueBadge({ date, today, size = "md" }: { date: string | null; today: string; size?: "sm" | "md" }) {
  const due = describeDue(date, today);
  const Icon = DUE_ICONS[due.tone];
  return (
    <span className={`inline-flex max-w-full items-center gap-1 whitespace-nowrap rounded-md px-1.5 font-semibold ring-1 ring-inset ${size === "sm" ? "py-0.5 text-[11px]" : "py-0.5 text-xs"} ${DUE_STYLES[due.tone]}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      {due.label}
    </span>
  );
}

/** "16/12 · qua" */
export function shortDateWithWeekday(ymd: string): string {
  return `${formatCivilShort(ymd)} · ${formatWeekday(ymd)}`;
}

export function relativeInstant(instant: string | null, today: string, empty: string): { label: string; exact: string | null; days: number | null } {
  if (!instant) return { label: empty, exact: null, days: null };
  const days = daysSinceInstant(instant, today);
  return { label: days === null ? empty : agoLabel(days), exact: formatInstant(instant), days };
}

/** Dias sem atualização do Rauzee, usando idle_days do servidor quando disponível. */
export function idleOf(item: EsteiraItem, today: string): number | null {
  if (item.idle_days !== undefined && item.idle_days !== null) return item.idle_days;
  return daysSinceInstant(item.source_updated_at, today);
}

export function idleTone(days: number | null): string {
  if (days === null) return "text-ink-muted";
  if (days >= 15) return "font-semibold text-ink";
  if (days >= 7) return "font-medium text-ink";
  return "text-ink-soft";
}

export function Tag({ children }: { children: string }) {
  return (
    <span className="inline-flex max-w-[9rem] items-center truncate rounded bg-goodgreen-50 px-1.5 py-px text-[11px] font-medium text-goodgreen-700 ring-1 ring-inset ring-goodgreen-100" title={children}>
      {children}
    </span>
  );
}

export function TagList({ tags, max = 2 }: { tags: string[] | null; max?: number }) {
  if (!tags?.length) return null;
  const visible = tags.slice(0, max);
  const rest = tags.length - visible.length;
  return (
    <span className="inline-flex min-w-0 flex-wrap items-center gap-1">
      {visible.map((tag) => <Tag key={tag}>{tag}</Tag>)}
      {rest > 0 && (
        <span className="text-[11px] font-medium text-ink-muted" title={tags.slice(max).join(", ")}>+{rest}</span>
      )}
    </span>
  );
}

export function pendencyLabel(count: number | null): string | null {
  if (count === null) return null;
  if (count === 0) return "Sem pendências registradas";
  return count === 1 ? "1 pendência registrada" : `${count} pendências registradas`;
}

export function processLabel(item: Pick<EsteiraItem, "source_id">): string {
  return `Processo nº ${item.source_id}`;
}
