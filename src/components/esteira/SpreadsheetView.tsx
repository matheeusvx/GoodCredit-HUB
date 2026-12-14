import { Columns3, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { EsteiraItem } from "../../types/esteira";
import { describeOwners, stepDisplayName } from "../../lib/esteira/contract";
import { agoLabel, formatCivilDate, formatInstant } from "../../lib/esteira/dates";
import { DEFAULT_SHEET_COLUMNS, SHEET_COLUMNS, type SheetColumn } from "../../lib/esteira/viewPrefs";
import { DueBadge, idleOf, relativeInstant } from "./esteiraUi";
import { clientName, OutdatedMark, QuickActions, rowKeyHandler, rowStateClass, type ListProps } from "./WorkItemList";

const WIDTHS: Record<SheetColumn, string> = {
  source_id: "w-24",
  step: "w-36",
  owner: "w-40",
  phone: "w-36",
  due: "w-40",
  next_contact_on: "w-28",
  next_action: "w-64",
  contact_target: "w-32",
  last_contact_at: "w-40",
  last_attempt_at: "w-40",
  idle: "w-28",
  source_updated_at: "w-40",
  tags: "w-44",
  pendencies: "w-28",
  source_created_at: "w-32"
};

function cellValue(column: SheetColumn, item: EsteiraItem, props: ListProps): ReactNode {
  const muted = (text: string) => <span className="text-ink-muted">{text}</span>;
  switch (column) {
    case "source_id": return <span className="tabular-nums">{item.source_id}</span>;
    case "step": return stepDisplayName(item.step_name);
    case "owner": {
      const owners = describeOwners(item.owner_user_ids, props.currentUserId, props.directory);
      return <span className={owners.unassigned ? "font-semibold text-amber-800" : ""} title={owners.names.join(", ")}>{owners.short}</span>;
    }
    case "phone": return item.phone ?? muted("—");
    case "due": return <DueBadge date={item.next_contact_on} today={props.today} size="sm" />;
    case "next_contact_on": return item.next_contact_on ? <span className="tabular-nums">{formatCivilDate(item.next_contact_on)}</span> : muted("—");
    case "next_action": return item.next_action ? <span title={item.next_action}>{item.next_action}</span> : muted("—");
    case "contact_target": return item.contact_target ?? muted("—");
    case "last_contact_at": {
      const contact = relativeInstant(item.last_contact_at, props.today, "—");
      return contact.exact ? <span title={contact.exact}>{contact.label}</span> : muted("—");
    }
    case "last_attempt_at": {
      const attempt = relativeInstant(item.last_attempt_at, props.today, "—");
      return attempt.exact ? <span title={attempt.exact}>{attempt.label}</span> : muted("—");
    }
    case "idle": {
      const idle = idleOf(item, props.today);
      if (idle === null) return muted("—");
      return <span className={`tabular-nums ${idle >= 15 ? "font-semibold text-rose-700" : idle >= 7 ? "font-medium text-amber-800" : ""}`}>{idle === 1 ? "1 dia" : `${idle} dias`}</span>;
    }
    case "source_updated_at": {
      if (!item.source_updated_at) return muted("—");
      const idle = idleOf(item, props.today);
      return <span title={formatInstant(item.source_updated_at)}>{idle === null ? formatInstant(item.source_updated_at) : agoLabel(idle)}</span>;
    }
    case "tags": return item.tags?.length ? <span title={item.tags.join(", ")}>{item.tags.join(", ")}</span> : muted("—");
    case "pendencies": return item.pendency_count === null ? muted("—") : <span className="tabular-nums">{item.pendency_count}</span>;
    case "source_created_at": return item.source_created_at ? <span className="tabular-nums" title={formatInstant(item.source_created_at)}>{formatInstant(item.source_created_at).slice(0, 10)}</span> : muted("—");
  }
}

/** Planilha: todas as informações em grade compacta, com colunas escolhidas por cada pessoa. */
export function SpreadsheetView(props: ListProps & { columns: SheetColumn[] }) {
  const { items, selectedId, busy, onOpen, columns } = props;
  const labels = new Map(SHEET_COLUMNS.map((column) => [column.value, column.label]));
  return (
    <div data-esteira-list className={`overflow-x-auto transition-opacity ${busy ? "opacity-60" : ""}`}>
      <table className="min-w-full border-collapse text-left text-[13px]">
        <caption className="sr-only">Planilha de clientes da esteira. Enter abre a ficha; setas movem entre as linhas.</caption>
        <thead>
          <tr className="bg-slate-50 text-xs font-semibold text-ink-soft">
            <th scope="col" className="sticky left-0 z-10 w-60 min-w-[15rem] border-b border-r border-slate-200 bg-slate-50 px-3 py-2">Cliente</th>
            {columns.map((column) => (
              <th key={column} scope="col" className={`${WIDTHS[column]} whitespace-nowrap border-b border-r border-slate-200 px-3 py-2`}>{labels.get(column)}</th>
            ))}
            <th scope="col" className="w-[124px] border-b border-slate-200 px-3 py-2"><span className="sr-only">Ações rápidas</span></th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => {
            const selected = item.work_item_id === selectedId;
            return (
              <tr
                key={item.work_item_id}
                data-row-id={item.work_item_id}
                tabIndex={0}
                data-selected={selected || undefined}
                onClick={(event) => onOpen(item, null, event.currentTarget)}
                onKeyDown={rowKeyHandler(item, onOpen, "tr[data-row-id]")}
                className={rowStateClass(selected)}
              >
                <td className={`sticky left-0 z-[1] max-w-[15rem] border-b border-r border-slate-100 px-3 py-1.5 font-semibold text-ink ${selected ? "bg-goodgreen-50" : "bg-white group-hover:bg-slate-50"}`}>
                  <span className="block truncate" title={item.client_name ?? undefined}>{clientName(item)}</span>
                  {item.missing_from_latest && <OutdatedMark />}
                </td>
                {columns.map((column) => (
                  <td key={column} className={`${WIDTHS[column]} max-w-[16rem] truncate whitespace-nowrap border-b border-r border-slate-100 px-3 py-1.5 text-ink-soft`}>
                    {cellValue(column, item, props)}
                  </td>
                ))}
                <td className="border-b border-slate-100 px-3 py-1"><QuickActions item={item} onOpen={onOpen} compact /></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Botão "Colunas" com a lista de colunas que a pessoa quer ver na planilha. */
export function ColumnPicker({ columns, onChange }: { columns: SheetColumn[]; onChange: (columns: SheetColumn[]) => void }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  const toggle = (column: SheetColumn) => {
    const next = columns.includes(column) ? columns.filter((value) => value !== column) : [...columns, column];
    if (next.length) onChange(SHEET_COLUMNS.map((option) => option.value).filter((value) => next.includes(value)));
  };
  return (
    <div ref={rootRef} className="relative">
      <button type="button" aria-expanded={open} onClick={() => setOpen((value) => !value)} className="btn-muted h-9 px-3 text-[13px]">
        <Columns3 className="h-4 w-4" aria-hidden="true" />
        Colunas
        <span className="tabular-nums text-ink-muted">{columns.length}</span>
      </button>
      {open && (
        <div className="absolute right-0 z-30 mt-1.5 w-64 rounded-xl border border-slate-200 bg-white p-2 shadow-lift" role="group" aria-label="Colunas da planilha">
          <p className="px-2 pb-1.5 pt-1 text-xs text-ink-muted">Escolha o que aparece na planilha. Fica salvo neste navegador.</p>
          <ul className="max-h-72 overflow-y-auto">
            {SHEET_COLUMNS.map((column) => (
              <li key={column.value}>
                <label className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-sm text-ink hover:bg-slate-50">
                  <input
                    type="checkbox"
                    checked={columns.includes(column.value)}
                    disabled={columns.length === 1 && columns.includes(column.value)}
                    onChange={() => toggle(column.value)}
                    className="h-4 w-4 rounded border-slate-300 accent-goodgreen-600"
                  />
                  {column.label}
                </label>
              </li>
            ))}
          </ul>
          <button type="button" onClick={() => onChange([...DEFAULT_SHEET_COLUMNS])} className="mt-1 flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-[13px] font-medium text-goodgreen-700 hover:bg-goodgreen-50">
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Voltar ao padrão
          </button>
        </div>
      )}
    </div>
  );
}
