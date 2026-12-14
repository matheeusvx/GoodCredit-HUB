import { CalendarClock, CalendarPlus, CloudOff, Eye, Phone, PhoneCall, PhoneMissed } from "lucide-react";
import type { KeyboardEvent, MouseEvent } from "react";
import type { EsteiraActionKind, EsteiraDirectory, EsteiraItem } from "../../types/esteira";
import { describeOwners, stepDisplayName } from "../../lib/esteira/contract";
import { DueBadge, relativeInstant, shortDateWithWeekday, TagList } from "./esteiraUi";

export type OpenMode = EsteiraActionKind | null;

export interface ListProps {
  items: EsteiraItem[];
  today: string;
  currentUserId: string | null;
  directory?: EsteiraDirectory;
  selectedId: string | null;
  busy: boolean;
  onOpen: (item: EsteiraItem, mode: OpenMode, trigger: HTMLElement) => void;
}

export function clientName(item: EsteiraItem): string {
  return item.client_name ?? "Cliente sem nome";
}

export function QuickActions({ item, onOpen, compact }: { item: EsteiraItem; onOpen: ListProps["onOpen"]; compact: boolean }) {
  if (!item.can_edit) {
    return (
      <span className="inline-flex items-center gap-1 text-xs text-ink-muted" title="Você pode consultar este cliente, sem registrar ações.">
        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
        Só consulta
      </span>
    );
  }
  const scheduleLabel = item.next_contact_on ? "Reagendar retorno" : "Agendar retorno";
  const actions: Array<{ kind: EsteiraActionKind; label: string; short: string; Icon: typeof PhoneCall }> = [
    { kind: "contact", label: "Registrar contato", short: "Falei", Icon: PhoneCall },
    { kind: "attempt", label: "Tentei e não atendeu", short: "Não atendeu", Icon: PhoneMissed },
    { kind: item.next_contact_on ? "reschedule" : "schedule", label: scheduleLabel, short: item.next_contact_on ? "Reagendar" : "Agendar", Icon: item.next_contact_on ? CalendarClock : CalendarPlus }
  ];
  const stop = (kind: EsteiraActionKind) => (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    onOpen(item, kind, event.currentTarget);
  };
  return (
    <div className="flex items-center justify-end gap-1">
      {actions.map(({ kind, label, short, Icon }) => (
        <button
          key={kind}
          type="button"
          onClick={stop(kind)}
          onKeyDown={(event) => event.stopPropagation()}
          aria-label={`${label}: ${clientName(item)}`}
          title={label}
          className={`inline-flex items-center justify-center gap-1.5 rounded-md border border-slate-200 bg-white text-ink-soft outline-none transition hover:border-goodgreen-300 hover:bg-goodgreen-50 hover:text-goodgreen-800 focus-visible:ring-2 focus-visible:ring-goodgreen-400 ${
            compact ? "h-8 w-8" : "h-9 min-w-0 flex-1 whitespace-nowrap px-2 text-xs font-semibold"
          }`}
        >
          <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
          {!compact && <span>{short}</span>}
        </button>
      ))}
    </div>
  );
}

export function OutdatedMark() {
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap text-[11px] font-medium text-amber-800" title="Este cliente não veio na última atualização do Rauzee. Confira lá antes de agir.">
      <CloudOff className="h-3 w-3" aria-hidden="true" />
      Conferir no Rauzee
    </span>
  );
}

export function NextActionText({ item, lines = 2 }: { item: EsteiraItem; lines?: 1 | 2 }) {
  if (!item.next_action && !item.contact_target) {
    return <p className="text-xs text-ink-muted">{item.next_contact_on ? "Sem anotação" : "—"}</p>;
  }
  return (
    <div className="min-w-0 text-xs leading-5">
      {item.next_action && <p className={`${lines === 1 ? "truncate" : "line-clamp-2"} text-ink-soft`} title={item.next_action}>{item.next_action}</p>}
      {item.contact_target && <p className="truncate text-ink-muted" title={item.contact_target}>Falar com {item.contact_target}</p>}
    </div>
  );
}

export function focusSibling(event: KeyboardEvent<HTMLElement>, selector: string) {
  const rows = Array.from(event.currentTarget.closest("[data-esteira-list]")?.querySelectorAll<HTMLElement>(selector) ?? []);
  const index = rows.indexOf(event.currentTarget);
  const next = event.key === "ArrowDown" ? rows[index + 1] : rows[index - 1];
  if (next) {
    event.preventDefault();
    next.focus();
  }
}

export function rowKeyHandler(item: EsteiraItem, onOpen: ListProps["onOpen"], selector: string) {
  return (event: KeyboardEvent<HTMLElement>) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onOpen(item, null, event.currentTarget);
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      focusSibling(event, selector);
    }
  };
}

export const rowStateClass = (selected: boolean) =>
  `group cursor-pointer outline-none transition-colors hover:bg-slate-50/80 focus-visible:bg-goodgreen-50/60 focus-visible:shadow-[inset_3px_0_0_theme(colors.goodgreen.600)] ${
    selected ? "bg-goodgreen-50/70 shadow-[inset_3px_0_0_theme(colors.goodgreen.600)]" : ""
  }`;

/** Tabela: uma linha por cliente, só com o que se usa no dia a dia. */
export function WorkItemTable({ items, today, currentUserId, directory, selectedId, busy, onOpen }: ListProps) {
  return (
    <div data-esteira-list className={`hidden transition-opacity md:block ${busy ? "opacity-60" : ""}`}>
      <table className="w-full table-fixed border-collapse text-left">
        <caption className="sr-only">Clientes da esteira. Enter abre a ficha; setas movem entre as linhas.</caption>
        <thead>
          <tr className="border-y border-slate-200 bg-slate-50/80 text-xs font-medium text-ink-muted">
            <th scope="col" className="w-[32%] px-4 py-2 font-medium lg:w-[26%] xl:w-[24%]">Cliente</th>
            <th scope="col" className="w-[20%] px-3 py-2 font-medium xl:w-[16%]">Etapa</th>
            <th scope="col" className="w-[22%] px-3 py-2 font-medium lg:w-[18%] xl:w-[15%]">Retorno</th>
            <th scope="col" className="hidden px-3 py-2 font-medium lg:[display:table-cell]">O que fazer</th>
            <th scope="col" className="hidden w-[14%] px-3 py-2 font-medium xl:[display:table-cell]">Último contato</th>
            <th scope="col" className="w-[124px] px-4 py-2 text-right font-medium"><span className="sr-only">Ações rápidas</span></th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => {
            const owners = describeOwners(item.owner_user_ids, currentUserId, directory);
            const contact = relativeInstant(item.last_contact_at, today, "Nenhum");
            return (
              <tr
                key={item.work_item_id}
                data-row-id={item.work_item_id}
                tabIndex={0}
                data-selected={item.work_item_id === selectedId || undefined}
                onClick={(event) => onOpen(item, null, event.currentTarget)}
                onKeyDown={rowKeyHandler(item, onOpen, "tr[data-row-id]")}
                className={`border-b border-slate-100 align-top ${rowStateClass(item.work_item_id === selectedId)}`}
              >
                <td className="px-4 py-3">
                  <p className="truncate text-sm font-semibold text-ink" title={item.client_name ?? undefined}>{clientName(item)}</p>
                  <p className="mt-0.5 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted">
                    <span className="whitespace-nowrap tabular-nums">Nº {item.source_id}</span>
                    <TagList tags={item.tags} max={1} />
                    {item.missing_from_latest && <OutdatedMark />}
                  </p>
                </td>
                <td className="px-3 py-3">
                  <p className="truncate text-[13px] font-medium text-ink" title={stepDisplayName(item.step_name)}>{item.step_name ?? "Sem etapa"}</p>
                  <p className={`truncate text-xs ${owners.unassigned ? "font-semibold text-amber-800" : "text-ink-muted"}`} title={owners.names.join(", ")}>{owners.short}</p>
                </td>
                <td className="px-3 py-3">
                  <DueBadge date={item.next_contact_on} today={today} />
                  {item.next_contact_on && <p className="mt-1 text-xs tabular-nums text-ink-muted">{shortDateWithWeekday(item.next_contact_on)}</p>}
                </td>
                <td className="hidden px-3 py-3 lg:[display:table-cell]"><NextActionText item={item} /></td>
                <td className="hidden px-3 py-3 text-xs xl:[display:table-cell]">
                  <span className={contact.exact ? "text-ink-soft" : "text-ink-muted"} title={contact.exact ?? undefined}>{contact.label}</span>
                </td>
                <td className="px-4 py-3"><QuickActions item={item} onOpen={onOpen} compact /></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Lista: um cartão por cliente com o essencial. Também é a forma usada no celular quando a
 * tabela ou a planilha não cabem (`mobileOnly`).
 */
export function WorkItemCards({ items, today, currentUserId, directory, selectedId, busy, onOpen, mobileOnly = false }: ListProps & { mobileOnly?: boolean }) {
  return (
    <ul data-esteira-list className={`divide-y divide-slate-100 transition-opacity ${mobileOnly ? "md:hidden" : ""} ${busy ? "opacity-60" : ""}`} aria-label="Clientes da esteira">
      {items.map((item) => {
        const owners = describeOwners(item.owner_user_ids, currentUserId, directory);
        const contact = relativeInstant(item.last_contact_at, today, "Nenhum contato registrado");
        return (
          <li key={item.work_item_id} className={item.work_item_id === selectedId ? "bg-goodgreen-50/60" : ""}>
            <div className="flex flex-col gap-2.5 px-4 py-3 md:flex-row md:items-center md:gap-6 md:px-5">
              <button
                type="button"
                data-row-id={item.work_item_id}
                onClick={(event) => onOpen(item, null, event.currentTarget)}
                onKeyDown={(event) => {
                  if (event.key === "ArrowDown" || event.key === "ArrowUp") focusSibling(event, "button[data-row-id]");
                }}
                className="block min-w-0 flex-1 rounded-lg text-left outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-400"
              >
                <span className="flex items-start justify-between gap-3">
                  <span className="min-w-0">
                    <span className="block truncate text-[15px] font-semibold text-ink">{clientName(item)}</span>
                    <span className="block truncate text-xs text-ink-muted">
                      {stepDisplayName(item.step_name)} · <span className={owners.unassigned ? "font-semibold text-amber-800" : ""}>{owners.short}</span>
                    </span>
                  </span>
                  <span className="shrink-0 text-right md:hidden">
                    <DueBadge date={item.next_contact_on} today={today} size="sm" />
                    {item.next_contact_on && <span className="mt-0.5 block text-[11px] tabular-nums text-ink-muted">{shortDateWithWeekday(item.next_contact_on)}</span>}
                  </span>
                </span>
                {(item.next_action || item.contact_target) && <span className="mt-1.5 block"><NextActionText item={item} lines={1} /></span>}
                <span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-ink-muted">
                  <span title={contact.exact ?? undefined}>{contact.exact ? `Último contato ${contact.label.toLowerCase()}` : contact.label}</span>
                  {item.phone && <span className="inline-flex items-center gap-1"><Phone className="h-3 w-3" aria-hidden="true" />{item.phone}</span>}
                  {item.missing_from_latest && <OutdatedMark />}
                </span>
              </button>
              <div className="hidden w-36 shrink-0 md:block">
                <DueBadge date={item.next_contact_on} today={today} />
                {item.next_contact_on && <p className="mt-1 text-xs tabular-nums text-ink-muted">{shortDateWithWeekday(item.next_contact_on)}</p>}
              </div>
              <div className="md:w-[310px] md:shrink-0"><QuickActions item={item} onOpen={onOpen} compact={false} /></div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function ListSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="divide-y divide-slate-100" aria-hidden="true">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex animate-pulse items-center gap-4 px-4 py-4">
          <div className="h-3.5 w-1/4 rounded bg-slate-200" />
          <div className="h-3 w-1/6 rounded bg-slate-100" />
          <div className="hidden h-3 w-1/6 rounded bg-slate-100 lg:block" />
          <div className="h-5 w-24 rounded bg-slate-100" />
          <div className="ml-auto h-8 w-24 rounded bg-slate-100" />
        </div>
      ))}
    </div>
  );
}
