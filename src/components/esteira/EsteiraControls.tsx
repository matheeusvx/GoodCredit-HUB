import { ArrowDownWideNarrow, Check, ChevronDown, Search, SlidersHorizontal, X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { EsteiraCounts, EsteiraFilters, EsteiraMinIdle, EsteiraQueue, EsteiraStepCount } from "../../types/esteira";
import { QUERY_TEXT_MAX, stepDisplayName } from "../../lib/esteira/contract";
import { QUEUE_LABELS } from "./esteiraUi";

const QUEUE_TONE: Record<EsteiraQueue, string> = {
  all: "bg-slate-400",
  overdue: "bg-rose-500",
  today: "bg-amber-500",
  upcoming: "bg-goodgreen-400",
  week: "bg-goodgreen-400",
  unscheduled: "bg-slate-300"
};

const MAIN_QUEUES: EsteiraQueue[] = ["all", "overdue", "today", "upcoming", "unscheduled"];

/** Seletor de filas com contagens. Próximos 7 dias é um subconjunto de Próximos. */
export function QueueBar({
  value,
  counts,
  onChange
}: {
  value: EsteiraQueue;
  counts: EsteiraCounts | null;
  onChange: (queue: EsteiraQueue) => void;
}) {
  const upcomingActive = value === "upcoming" || value === "week";
  return (
    <div className="flex flex-col gap-2">
      <div role="group" aria-label="Filas de retorno" className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-0.5 [scrollbar-width:none] sm:flex-wrap sm:overflow-visible">
        {MAIN_QUEUES.map((queue) => {
          const active = queue === "upcoming" ? upcomingActive : value === queue;
          const count = counts?.[queue];
          const urgent = (queue === "overdue" || queue === "today") && Boolean(count);
          return (
            <button
              key={queue}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(queue)}
              className={`inline-flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-3 text-sm font-semibold outline-none transition focus-visible:ring-2 focus-visible:ring-goodgreen-400 ${
                active ? "bg-goodgreen-600 text-white shadow-sm" : "bg-slate-100 text-ink-soft hover:bg-slate-200/70 hover:text-ink"
              }`}
            >
              {queue !== "all" && <span aria-hidden="true" className={`h-2 w-2 rounded-full ${QUEUE_TONE[queue]}`} />}
              {QUEUE_LABELS[queue]}
              <span
                className={`min-w-[1.75rem] rounded-full px-1.5 py-0.5 text-center text-xs font-semibold tabular-nums leading-none ${
                  active ? "bg-white/15 text-white" : urgent && queue === "overdue" ? "bg-rose-100 text-rose-700" : urgent ? "bg-amber-100 text-amber-800" : "bg-white text-ink-muted"
                }`}
              >
                {count ?? "–"}
              </span>
            </button>
          );
        })}
      </div>
      {upcomingActive && (
        <div role="group" aria-label="Período dos próximos retornos" className="flex items-center gap-1 text-[13px]">
          {(["upcoming", "week"] as const).map((queue) => (
            <button
              key={queue}
              type="button"
              aria-pressed={value === queue}
              onClick={() => onChange(queue)}
              className={`inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 font-medium outline-none transition focus-visible:ring-2 focus-visible:ring-goodgreen-400 ${
                value === queue ? "bg-goodgreen-50 text-goodgreen-800 ring-1 ring-inset ring-goodgreen-200" : "text-ink-muted hover:bg-slate-100 hover:text-ink"
              }`}
            >
              {queue === "upcoming" ? "Todos" : "Só os próximos 7 dias"}
              <span className="tabular-nums text-ink-muted">{counts?.[queue] ?? "–"}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export interface OwnerOption {
  value: string;
  label: string;
}

const IDLE_OPTIONS: Array<{ value: EsteiraMinIdle; label: string }> = [
  { value: "", label: "Parado há: qualquer tempo" },
  { value: "2", label: "Parado há 2 dias ou mais" },
  { value: "7", label: "Parado há 7 dias ou mais" },
  { value: "15", label: "Parado há 15 dias ou mais" },
  { value: "30", label: "Parado há 30 dias ou mais" },
  { value: "unknown", label: "Sem data de movimentação" }
];

export function idleFilterLabel(value: EsteiraMinIdle): string {
  return IDLE_OPTIONS.find((option) => option.value === value)?.label ?? "";
}

interface FilterFieldsProps {
  search: string;
  onSearch: (value: string) => void;
  filters: EsteiraFilters;
  onChange: (patch: Partial<EsteiraFilters>) => void;
  ownerOptions: OwnerOption[];
  tagSuggestions: string[];
  steps: EsteiraStepCount[];
  selectedSteps: string[];
  onStepsChange: (names: string[]) => void;
  layout: "inline" | "stacked";
  /** No desktop, os filtros menos usados ficam atrás de "Mais filtros": "basic" e "advanced" separam as duas partes. */
  part?: "all" | "basic" | "advanced";
}

const FIELD_CLASS = "h-9 w-full rounded-lg border border-slate-300/80 bg-white px-3 text-sm text-ink shadow-sm outline-none transition placeholder:text-slate-400 hover:border-slate-400 focus:border-goodgreen-500 focus:ring-4 focus:ring-goodgreen-100";

/** Campos de filtro, usados em linha no desktop e empilhados no painel do celular. */
export function FilterFields({ search, onSearch, filters, onChange, ownerOptions, tagSuggestions, steps, selectedSteps, onStepsChange, layout, part = "all" }: FilterFieldsProps) {
  const stacked = layout === "stacked";
  const wrap = (label: string, control: ReactNode, className = "") => (
    <label className={`flex min-w-0 flex-col gap-1 ${className}`}>
      <span className={stacked ? "text-[13px] font-medium text-ink-soft" : "sr-only"}>{label}</span>
      {control}
    </label>
  );
  const basic = part !== "advanced";
  const advanced = part !== "basic";
  return (
    <div className={stacked ? "flex flex-col gap-4" : "flex min-w-0 flex-wrap items-center gap-2"}>
      {basic && wrap("Buscar cliente pelo nome", (
        <span className="relative block">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input
            type="search"
            value={search}
            maxLength={QUERY_TEXT_MAX}
            onChange={(event) => onSearch(event.target.value)}
            placeholder="Buscar cliente"
            autoComplete="off"
            className={`${FIELD_CLASS} pl-8`}
          />
        </span>
      ), stacked ? "" : "w-64 lg:w-72")}
      {basic && (stacked
        ? <StepChecklist steps={steps} selected={selectedSteps} onChange={onStepsChange} />
        : <StepPicker steps={steps} selected={selectedSteps} onChange={onStepsChange} />)}
      {basic && wrap("Responsável", (
        <select value={filters.owner} onChange={(event) => onChange({ owner: event.target.value })} className={FIELD_CLASS}>
          {ownerOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      ), stacked ? "" : "w-44 shrink-0")}
      {advanced && (
        <>
          {wrap("Parado há", (
            <select value={filters.minIdle} onChange={(event) => onChange({ minIdle: event.target.value as EsteiraMinIdle })} className={FIELD_CLASS}>
              {IDLE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          ), stacked ? "" : "w-48 shrink-0")}
          {wrap("Etiqueta", (
            <>
              <input
                type="text"
                list="esteira-tag-suggestions"
                value={filters.tag}
                maxLength={QUERY_TEXT_MAX}
                onChange={(event) => onChange({ tag: event.target.value })}
                placeholder="Etiqueta"
                autoComplete="off"
                className={FIELD_CLASS}
              />
              <datalist id="esteira-tag-suggestions">
                {tagSuggestions.map((tag) => <option key={tag} value={tag} />)}
              </datalist>
            </>
          ), stacked ? "" : "w-36 shrink-0")}
          <button
            type="button"
            aria-pressed={filters.sortIdle}
            onClick={() => onChange({ sortIdle: !filters.sortIdle })}
            className={`inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-[13px] font-medium outline-none transition focus-visible:ring-2 focus-visible:ring-goodgreen-400 ${
              filters.sortIdle ? "border-goodgreen-200 bg-goodgreen-50 text-goodgreen-800" : "border-slate-200 bg-white text-ink-soft hover:border-slate-300 hover:text-ink"
            }`}
          >
            <ArrowDownWideNarrow className="h-4 w-4" aria-hidden="true" />
            Parados há mais tempo primeiro
          </button>
        </>
      )}
    </div>
  );
}

export function MoreFiltersButton({ open, count, onClick }: { open: boolean; count: number; onClick: () => void }) {
  return (
    <button type="button" aria-expanded={open} onClick={onClick} className={`btn-muted h-9 px-3 text-[13px] ${open ? "border-goodgreen-200 bg-goodgreen-50 text-goodgreen-800" : ""}`}>
      <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
      Mais filtros
      {count > 0 && <span className="rounded-full bg-goodgreen-600 px-1.5 text-[11px] font-semibold text-white">{count}</span>}
    </button>
  );
}

export interface ActiveChip {
  key: string;
  label: string;
  onRemove: () => void;
}

export function ActiveFilterChips({ chips, onClear }: { chips: ActiveChip[]; onClear: () => void }) {
  if (!chips.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5" aria-label="Filtros ativos">
      <span className="text-xs text-ink-muted">Filtros ativos:</span>
      {chips.map((chip) => (
        <button
          key={chip.key}
          type="button"
          onClick={chip.onRemove}
          className="inline-flex h-7 max-w-[16rem] items-center gap-1 rounded-full bg-goodgreen-50 pl-2.5 pr-1.5 text-xs font-medium text-goodgreen-800 ring-1 ring-inset ring-goodgreen-200 outline-none transition hover:bg-goodgreen-100 focus-visible:ring-2 focus-visible:ring-goodgreen-500"
          aria-label={`Remover filtro ${chip.label}`}
        >
          <span className="truncate">{chip.label}</span>
          <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        </button>
      ))}
      <button type="button" onClick={onClear} className="ml-1 rounded px-1.5 text-xs font-semibold text-goodgreen-700 underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-goodgreen-400">
        Limpar filtros
      </button>
    </div>
  );
}

export function MobileFilterButton({ count, onClick }: { count: number; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="btn-muted h-9 px-3">
      <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
      Filtros
      {count > 0 && <span className="rounded-full bg-goodgreen-600 px-1.5 text-[11px] font-semibold text-white">{count}</span>}
    </button>
  );
}

function toggleName(selected: string[], name: string, steps: EsteiraStepCount[]): string[] {
  const next = selected.includes(name) ? selected.filter((value) => value !== name) : [...selected, name];
  return steps.map((step) => step.name).filter((value) => next.includes(value));
}

function StepOptions({ steps, selected, onChange }: { steps: EsteiraStepCount[]; selected: string[]; onChange: (names: string[]) => void }) {
  return (
    <ul className="flex flex-col">
      {steps.map((step) => {
        const checked = selected.includes(step.name);
        return (
          <li key={step.name}>
            <label className={`flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-sm ${step.id ? "text-ink hover:bg-slate-50" : "cursor-default text-ink-muted"}`}>
              <input
                type="checkbox"
                checked={checked}
                disabled={!step.id && !checked}
                onChange={() => onChange(toggleName(selected, step.name, steps))}
                className="h-4 w-4 rounded border-slate-300 accent-goodgreen-600"
              />
              <span className="flex-1">{stepDisplayName(step.name)}</span>
              <span className="tabular-nums text-xs text-ink-muted">{step.count}</span>
            </label>
          </li>
        );
      })}
    </ul>
  );
}

function StepChecklist(props: { steps: EsteiraStepCount[]; selected: string[]; onChange: (names: string[]) => void }) {
  return (
    <fieldset>
      <legend className="mb-1 text-[13px] font-medium text-ink-soft">Etapas</legend>
      <StepOptions {...props} />
    </fieldset>
  );
}

/** Escolha de uma ou mais etapas. */
export function StepPicker({ steps, selected, onChange }: { steps: EsteiraStepCount[]; selected: string[]; onChange: (names: string[]) => void }) {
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
  const label = !selected.length ? "Todas as etapas"
    : selected.length === 1 ? stepDisplayName(selected[0])
      : `${selected.length} etapas`;
  return (
    <div ref={rootRef} className="relative w-44 shrink-0">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => setOpen((value) => !value)}
        className={`flex h-9 w-full items-center justify-between gap-2 rounded-lg border bg-white px-3 text-left text-sm shadow-sm outline-none transition hover:border-slate-400 focus-visible:border-goodgreen-500 focus-visible:ring-4 focus-visible:ring-goodgreen-100 ${
          selected.length ? "border-goodgreen-300 text-goodgreen-800" : "border-slate-300/80 text-ink"
        }`}
      >
        <span className="truncate">{label}</span>
        <ChevronDown className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
      </button>
      {open && (
        <div className="absolute left-0 z-30 mt-1.5 w-64 rounded-xl border border-slate-200 bg-white p-2 shadow-lift" role="group" aria-label="Etapas">
          <StepOptions steps={steps} selected={selected} onChange={onChange} />
          <div className="mt-1 flex items-center justify-between border-t border-slate-100 px-2 pt-2">
            <button type="button" onClick={() => onChange([])} disabled={!selected.length} className="text-[13px] font-medium text-goodgreen-700 hover:underline disabled:text-ink-muted disabled:no-underline">
              Todas as etapas
            </button>
            <button type="button" onClick={() => setOpen(false)} className="inline-flex items-center gap-1 rounded-md bg-goodgreen-600 px-2.5 py-1 text-[13px] font-semibold text-white hover:bg-goodgreen-700">
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              Pronto
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
