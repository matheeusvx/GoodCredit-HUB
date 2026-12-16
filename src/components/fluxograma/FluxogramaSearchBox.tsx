import { Search, Link2, StickyNote, X } from "lucide-react";
import { forwardRef, useEffect, useId, useImperativeHandle, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { searchFlow, type SearchResult } from "./fluxogramaSearch";
import type { BankId } from "./fluxogramaTypes";

const SUGGESTIONS = ["registrato", "laudo prazo", "pro soluto", "cartório", "habite-se", "empreendimento"];

export interface FluxogramaSearchHandle {
  focusTrigger: () => void;
}

function Snippet({ result }: { result: SearchResult }) {
  const { text, marks } = result.snippet;
  const parts: Array<{ text: string; mark: boolean }> = [];
  let cursor = 0;
  for (const [start, end] of marks) {
    if (start > cursor) parts.push({ text: text.slice(cursor, start), mark: false });
    parts.push({ text: text.slice(start, end), mark: true });
    cursor = end;
  }
  if (cursor < text.length) parts.push({ text: text.slice(cursor), mark: false });
  return (
    <>
      {parts.map((part, index) =>
        part.mark ? (
          <mark key={index} className="rounded-sm bg-goodgreen-200/80 px-0.5 text-goodgreen-900">
            {part.text}
          </mark>
        ) : (
          <span key={index}>{part.text}</span>
        )
      )}
    </>
  );
}

/** Lupa fixa no canto superior direito do módulo. Consulta sem alterar o percurso. */
export const FluxogramaSearch = forwardRef<FluxogramaSearchHandle, { bank: BankId; onSelect: (result: SearchResult) => void }>(
  function FluxogramaSearch({ bank, onSelect }, ref) {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState("");
    const [activeIndex, setActiveIndex] = useState(0);
    const triggerRef = useRef<HTMLButtonElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const rootRef = useRef<HTMLDivElement>(null);
    const listId = useId();
    const results = useMemo(() => searchFlow(bank, query), [bank, query]);
    const hasQuery = query.trim().length > 0;

    useImperativeHandle(ref, () => ({ focusTrigger: () => triggerRef.current?.focus() }), []);

    useEffect(() => setActiveIndex(0), [query, bank]);

    useEffect(() => {
      if (!open) return;
      inputRef.current?.focus();
      const onPointerDown = (event: PointerEvent) => {
        if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
      };
      document.addEventListener("pointerdown", onPointerDown);
      return () => document.removeEventListener("pointerdown", onPointerDown);
    }, [open]);

    useEffect(() => {
      if (!open) return;
      document.getElementById(`${listId}-option-${activeIndex}`)?.scrollIntoView({ block: "nearest" });
    }, [activeIndex, listId, open]);

    function close(returnFocus = true) {
      setOpen(false);
      if (returnFocus) window.setTimeout(() => triggerRef.current?.focus(), 0);
    }

    function choose(result: SearchResult) {
      setOpen(false);
      onSelect(result);
    }

    function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
      } else if (event.key === "ArrowDown" && results.length) {
        event.preventDefault();
        setActiveIndex((index) => (index + 1) % results.length);
      } else if (event.key === "ArrowUp" && results.length) {
        event.preventDefault();
        setActiveIndex((index) => (index - 1 + results.length) % results.length);
      } else if (event.key === "Enter" && results[activeIndex]) {
        event.preventDefault();
        choose(results[activeIndex]);
      }
    }

    return (
      <div ref={rootRef} className="relative">
        <button
          ref={triggerRef}
          type="button"
          aria-label="Pesquisar no fluxograma"
          title="Pesquisar no fluxograma"
          aria-expanded={open}
          aria-haspopup="dialog"
          onClick={() => (open ? close() : setOpen(true))}
          className={`flx-press grid h-11 w-11 place-items-center rounded-xl border shadow-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-400 focus-visible:ring-offset-2 ${
            open ? "border-goodgreen-600 bg-goodgreen-700 text-white" : "border-slate-200 bg-white text-ink-soft hover:border-goodgreen-300 hover:text-goodgreen-800"
          }`}
        >
          <Search className={`h-5 w-5 ${open ? "flx-icon-search" : ""}`} aria-hidden="true" />
        </button>

        {open && (
          <div
            role="dialog"
            aria-label="Pesquisar no fluxograma"
            className="absolute right-0 top-[calc(100%+8px)] z-40 w-[min(440px,calc(100vw-24px))] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lift flx-popover flx-popover--corner"
          >
            <div className="flex items-center gap-2 border-b border-slate-100 px-3 py-2.5">
              <Search className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
              <input
                ref={inputRef}
                type="text"
                role="combobox"
                aria-expanded={hasQuery && results.length > 0}
                aria-controls={listId}
                aria-autocomplete="list"
                aria-activedescendant={results.length ? `${listId}-option-${activeIndex}` : undefined}
                aria-label="Buscar etapa, documento ou termo"
                placeholder="Buscar etapa, documento ou termo"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={onKeyDown}
                autoComplete="off"
                spellCheck={false}
                className="h-9 min-w-0 flex-1 bg-transparent text-[15px] text-ink placeholder:text-ink-muted focus:outline-none"
              />
              {hasQuery && (
                <button
                  type="button"
                  aria-label="Limpar busca"
                  onClick={() => {
                    setQuery("");
                    inputRef.current?.focus();
                  }}
                  className="grid h-8 w-8 place-items-center rounded-lg text-ink-muted hover:bg-slate-100 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-300"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>

            <p className="sr-only" aria-live="polite">
              {hasQuery ? `${results.length} ${results.length === 1 ? "resultado" : "resultados"}` : ""}
            </p>

            {!hasQuery && (
              <div className="px-4 py-3">
                <p className="text-xs font-medium text-ink-muted">Pesquise etapas, siglas, documentos, prazos e post-its. Exemplos:</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {SUGGESTIONS.map((suggestion, index) => (
                    <button
                      key={suggestion}
                      type="button"
                      style={{ "--flx-i": index + 1 } as CSSProperties}
                      onClick={() => {
                        setQuery(suggestion);
                        inputRef.current?.focus();
                      }}
                      className="flx-rise rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-ink-soft hover:bg-goodgreen-50 hover:text-goodgreen-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-300"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {hasQuery && results.length === 0 && (
              <div className="px-4 py-5 text-center">
                <p className="text-sm font-semibold text-ink">Nenhum resultado para este termo</p>
                <p className="mt-1 text-xs text-ink-muted">Tente uma sigla, um documento ou parte do nome da etapa.</p>
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    inputRef.current?.focus();
                  }}
                  className="mt-3 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-ink-soft hover:border-goodgreen-300 hover:text-goodgreen-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-300"
                >
                  Limpar busca
                </button>
              </div>
            )}

            {hasQuery && results.length > 0 && (
              <>
                <p className="px-4 pt-2.5 text-xs font-medium text-ink-muted">
                  {results.length} {results.length === 1 ? "resultado" : "resultados"}
                </p>
                <ul id={listId} role="listbox" aria-label="Resultados da busca" className="max-h-[min(420px,60vh)] overflow-y-auto p-2">
                  {results.map((result, index) => (
                    <li
                      key={result.key}
                      id={`${listId}-option-${index}`}
                      role="option"
                      aria-selected={index === activeIndex}
                      onPointerDown={(event) => event.preventDefault()}
                      onClick={() => choose(result)}
                      onMouseMove={() => setActiveIndex(index)}
                      style={{ "--flx-i": Math.min(index, 8) } as CSSProperties}
                      className={`flx-rise cursor-pointer rounded-xl px-3 py-2.5 transition-colors ${index === activeIndex ? "bg-goodgreen-50 ring-1 ring-goodgreen-200" : ""}`}
                    >
                      <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                        {result.type === "nota" && <StickyNote className="h-3 w-3 text-goodgreen-700" aria-hidden="true" />}
                        {result.type === "link" && <Link2 className="h-3 w-3 text-goodgreen-700" aria-hidden="true" />}
                        {result.phase} · {result.type === "nota" ? "Post-it" : result.type === "link" ? "Consulta rápida" : result.context}
                      </p>
                      <p className="mt-0.5 text-sm font-semibold text-ink">{result.title}</p>
                      {result.type === "nota" && <p className="text-xs text-ink-soft">{result.context.replace("Post-it · ", "")}</p>}
                      {result.type === "link" && <p className="text-xs font-medium text-ink-soft">{result.context.replace("Consulta rápida · ", "")}</p>}
                      <p className="mt-1 text-xs leading-relaxed text-ink-soft">
                        <span className="font-medium text-ink-muted">{result.snippet.label}: </span>
                        <Snippet result={result} />
                      </p>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        )}
      </div>
    );
  }
);
