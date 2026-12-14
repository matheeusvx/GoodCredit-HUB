import { ArrowRight, ChevronRight, RefreshCw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useEsteiraClient } from "../../../hooks/useEsteiraClient";
import { AUTO_REFRESH_CHECK_MS, shouldAutoRefresh } from "../../../lib/esteira/autoRefresh";
import { EsteiraApiError } from "../../../lib/esteira/client";
import { DEFAULT_FILTERS, stepDisplayName } from "../../../lib/esteira/contract";
import { setEsteiraLaunch } from "../../../lib/esteira/launch";
import type { EsteiraCounts, EsteiraItem, EsteiraItemQueue, EsteiraListResponse } from "../../../types/esteira";
import { DueBadge } from "../../esteira/esteiraUi";
import type { HubView } from "../../Sidebar";

const TABS: Array<{ queue: EsteiraItemQueue; label: string; dot: string; empty: string }> = [
  { queue: "today", label: "Hoje", dot: "bg-amber-500", empty: "Nenhum cliente para hoje." },
  { queue: "overdue", label: "Atrasados", dot: "bg-rose-500", empty: "Nenhum cliente atrasado." },
  { queue: "upcoming", label: "Próximos", dot: "bg-goodgreen-500", empty: "Nenhum retorno futuro marcado." },
  { queue: "unscheduled", label: "Sem retorno", dot: "bg-slate-300", empty: "Todos os clientes têm retorno marcado." }
];

/** A primeira fila com clientes, na ordem das abas. */
export function firstQueue(counts: EsteiraCounts): EsteiraItemQueue {
  return TABS.find((tab) => counts[tab.queue] > 0)?.queue ?? "today";
}

type Scope = "me" | "all";

/** Clientes da Esteira que a pessoa tem para atender. Supervisão sem carteira própria vê a equipe. */
export function EsteiraClientsCard({ onNavigate }: { onNavigate: (view: HubView) => void }) {
  const client = useEsteiraClient();
  const [chosen, setChosen] = useState<EsteiraItemQueue | null>(null);
  const [tick, setTick] = useState(0);
  const [view, setView] = useState<{ data: EsteiraListResponse; queue: EsteiraItemQueue; scope: Scope } | null>(null);
  const [error, setError] = useState<EsteiraApiError | null>(null);
  const lastRead = useRef(0);

  useEffect(() => {
    const controller = new AbortController();
    const read = (queue: EsteiraItemQueue, owner: Scope) => client.list({ ...DEFAULT_FILTERS, queue, owner }, 0, controller.signal);
    lastRead.current = Date.now();
    (async () => {
      let queue = chosen ?? "today";
      let scope: Scope = "me";
      let data = await read(queue, scope);
      if (data.counts.all === 0 && data.canViewAll) {
        scope = "all";
        data = await read(queue, scope);
      }
      if (!chosen && firstQueue(data.counts) !== queue) {
        queue = firstQueue(data.counts);
        data = await read(queue, scope);
      }
      if (controller.signal.aborted) return;
      setView({ data, queue, scope });
      setError(null);
    })().catch((caught: unknown) => {
      if (controller.signal.aborted) return;
      setError(caught instanceof EsteiraApiError ? caught : new EsteiraApiError("network", 0, "Falha de comunicação."));
    });
    return () => controller.abort();
  }, [client, chosen, tick]);

  useEffect(() => {
    const check = () => {
      if (shouldAutoRefresh(document.hidden, lastRead.current, Date.now())) setTick((value) => value + 1);
    };
    const timer = window.setInterval(check, AUTO_REFRESH_CHECK_MS);
    document.addEventListener("visibilitychange", check);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, []);

  const active = chosen ?? view?.queue ?? "today";
  const ready = view && view.queue === active ? view : null;
  const tab = TABS.find((option) => option.queue === active)!;
  const open = (item?: EsteiraItem) => {
    if (view) setEsteiraLaunch({ filters: { queue: active, owner: view.scope }, item });
    onNavigate("esteira");
  };

  return (
    <section className="surface flex h-[440px] min-w-0 flex-col p-5 sm:p-6" aria-labelledby="home-esteira-title">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="home-esteira-title" className="text-base font-bold text-ink">Clientes para atender</h2>
          <p className="mt-0.5 text-[13px] text-ink-muted">{view?.scope === "all" ? "Esteira de toda a equipe" : "Sua carteira na Esteira"}</p>
        </div>
        <button type="button" onClick={() => open()} className="inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-1 text-[13px] font-semibold text-goodgreen-700 outline-none hover:text-goodgreen-800 hover:underline focus-visible:ring-2 focus-visible:ring-goodgreen-400">
          Ver na Esteira <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {error && (!view || error.status === 401 || error.status === 403) ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
          <p className="text-sm text-ink-muted">
            {error.status === 403 ? "Sua conta ainda não tem acesso à Esteira." : error.status === 401 ? "Sua sessão expirou. Entre novamente." : "Não foi possível carregar seus clientes."}
          </p>
          {error.status !== 403 && error.status !== 401 && (
            <button type="button" className="btn-muted" onClick={() => setTick((value) => value + 1)}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" /> Tentar novamente
            </button>
          )}
        </div>
      ) : (
        <>
          <div role="group" aria-label="Filas" className="mt-4 flex flex-wrap gap-1.5">
            {TABS.map(({ queue, label, dot }) => (
              <button
                key={queue}
                type="button"
                aria-pressed={queue === active}
                onClick={() => setChosen(queue)}
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-semibold outline-none transition focus-visible:ring-2 focus-visible:ring-goodgreen-400 ${
                  queue === active ? "bg-goodgreen-600 text-white" : "bg-slate-100 text-ink-soft hover:bg-slate-200/70"
                }`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${queue === active ? "bg-white" : dot}`} aria-hidden="true" />
                {label}
                <span className="tabular-nums opacity-80">{view ? view.data.counts[queue] : "…"}</span>
              </button>
            ))}
          </div>

          <div className="-mx-2 mt-3 min-h-0 flex-1 overflow-y-auto" aria-busy={!ready && !error}>
            {!ready ? (
              error ? <p className="px-2 py-8 text-center text-sm text-ink-muted">Não foi possível carregar esta fila.</p>
                : <div className="space-y-2 px-2">{[0, 1, 2, 3].map((row) => <div key={row} className="h-12 animate-pulse rounded-lg bg-slate-100" />)}</div>
            ) : ready.data.items.length === 0 ? (
              <p className="px-2 py-10 text-center text-sm text-ink-muted">{tab.empty}</p>
            ) : (
              <ul>
                {ready.data.items.map((item) => (
                  <li key={item.work_item_id}>
                    <button type="button" onClick={() => open(item)} className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left outline-none transition hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-goodgreen-400">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-ink">{item.client_name ?? "Cliente sem nome"}</span>
                        <span className="block truncate text-xs text-ink-muted">
                          {stepDisplayName(item.step_name)}{item.next_action ? ` · ${item.next_action}` : ""}
                        </span>
                      </span>
                      {item.next_contact_on && <DueBadge date={item.next_contact_on} today={ready.data.today} size="sm" />}
                      <ChevronRight className="h-4 w-4 shrink-0 text-slate-300" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </section>
  );
}
