import { ChevronDown, X } from "lucide-react";
import { useState } from "react";
import type { UsageGuide } from "../../types/usageGuide";

interface Props {
  guides: UsageGuide[];
  selectedId: UsageGuide["id"];
  query: string;
  onQueryChange: (value: string) => void;
  onSelect: (guide: UsageGuide) => void;
}

function Search({ query, onQueryChange }: Pick<Props, "query" | "onQueryChange">) {
  return (
    <label className="field">
      <span>Pesquisar</span>
      <div className="relative">
        <input
          type="search"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          placeholder="Ex.: ITBI, FGTS, retorno"
          className="pr-10 [&::-webkit-search-cancel-button]:hidden"
        />
        {query && (
          <button
            type="button"
            onClick={() => onQueryChange("")}
            aria-label="Limpar pesquisa"
            className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-slate-500 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-400"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>
    </label>
  );
}

function Items({ guides, selectedId, onSelect, onQueryChange }: Pick<Props, "guides" | "selectedId" | "onSelect" | "onQueryChange">) {
  if (guides.length === 0) {
    return (
      <div className="px-1 py-3 text-sm text-slate-600">
        <p>Nenhum módulo tem esse termo.</p>
        <button type="button" onClick={() => onQueryChange("")} className="mt-2 font-semibold text-goodgreen-700 hover:underline">
          Limpar pesquisa
        </button>
      </div>
    );
  }
  return (
    <nav aria-label="Módulos do Guia de Uso" className="space-y-0.5">
      {guides.map((guide) => {
        const selected = guide.id === selectedId;
        return (
          <button
            key={guide.id}
            type="button"
            onClick={() => onSelect(guide)}
            aria-current={selected ? "page" : undefined}
            className={`flex min-h-9 w-full items-center rounded-lg px-3 py-1.5 text-left text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-400 ${selected ? "bg-goodgreen-50 font-semibold text-goodgreen-800" : "text-slate-600 hover:bg-slate-50 hover:text-ink"}`}
          >
            {guide.title}
          </button>
        );
      })}
    </nav>
  );
}

export function UsageGuideNavigation(props: Props) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const selected = props.guides.find((guide) => guide.id === props.selectedId);

  return (
    <>
      <aside className="hidden space-y-4 self-start rounded-xl border border-slate-200 bg-white p-3 shadow-sm lg:sticky lg:top-5 lg:block">
        <Search query={props.query} onQueryChange={props.onQueryChange} />
        <Items {...props} />
      </aside>
      <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-3 shadow-sm lg:hidden">
        <Search query={props.query} onQueryChange={props.onQueryChange} />
        <button
          type="button"
          aria-expanded={mobileOpen || props.query.length > 0}
          aria-controls="usage-guide-mobile-navigation"
          onClick={() => setMobileOpen((current) => !current)}
          className="flex min-h-11 w-full items-center justify-between gap-3 rounded-lg px-2 text-left text-sm font-semibold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-400"
        >
          <span>{selected?.title ?? "Módulos"}</span>
          <ChevronDown className={`h-5 w-5 transition-transform ${mobileOpen ? "rotate-180" : ""}`} aria-hidden="true" />
        </button>
        {(mobileOpen || props.query.length > 0) && (
          <div id="usage-guide-mobile-navigation" className="border-t border-slate-100 pt-2" onClick={() => setMobileOpen(false)}>
            <Items {...props} />
          </div>
        )}
      </div>
    </>
  );
}
