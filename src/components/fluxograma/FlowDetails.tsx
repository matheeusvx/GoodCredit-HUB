import {
  ArrowRight,
  Check,
  CircleCheck,
  Clock3,
  ExternalLink,
  Hourglass,
  Info,
  MonitorSmartphone,
  RotateCcw,
  TriangleAlert
} from "lucide-react";
import type { ReactNode } from "react";
import { AgentGuidance, QuickLinks } from "./FlowAssist";
import { PROPERTY_TYPE_LABELS, agentTasksForEdge, agentTasksForNode } from "./fluxogramaData";
import { linksForNode } from "./fluxogramaLinks";
import { nodeChecklists, nodeLabel, phaseTitle } from "./fluxogramaFlow";
import { journeyActions, type JourneySnapshot } from "./fluxogramaJourney";
import type { FluxAction, FluxState } from "./fluxogramaState";
import type { CaseProfile, PropertyType, ResolvedFlow, ResolvedNode } from "./fluxogramaTypes";
import { SIDEBAR_MODULES, type HubView } from "../Sidebar";
import { EDGE_KIND_HELP, EDGE_KIND_LABEL, Highlight, NODE_KIND_LABEL, edgeIcon, nodeKindIcon } from "./fluxogramaUi";

interface DetailsContext {
  flow: ResolvedFlow;
  state: FluxState;
  snapshot: JourneySnapshot;
  dispatch: (action: FluxAction) => void;
  onNavigate: (view: HubView) => void;
  onShowNode: (id: string) => void;
  onShowEdge: (id: string) => void;
  terms?: string[];
  /** Conteúdo pessoal do usuário na etapa, como "Minhas anotações". Fica fora do índice geral. */
  renderNodeNotes?: (node: ResolvedNode) => ReactNode;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t border-slate-100 px-5 py-4">
      <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">{title}</h3>
      {children}
    </section>
  );
}

export function nodeStatusText(snapshot: JourneySnapshot, guided: boolean, id: string): string | null {
  if (!guided) return null;
  if (snapshot.active.includes(id)) return "Etapa atual";
  if (snapshot.waiting.some((join) => join.node === id)) return "Aguardando frentes paralelas";
  if (snapshot.visited.has(id)) return "Concluída no percurso";
  return null;
}

const SHORTCUT_LABEL = new Map<HubView, string>(SIDEBAR_MODULES.map((module) => [module.view, module.label]));

export function NodeDetails({ node, ctx, headingId }: { node: ResolvedNode; ctx: DetailsContext; headingId?: string }) {
  const { flow, state, snapshot, dispatch, terms } = ctx;
  const Icon = nodeKindIcon(node);
  const status = nodeStatusText(snapshot, state.guided, node.id);
  const isActive = state.guided && snapshot.active.includes(node.id);
  const actions = state.guided ? journeyActions(flow, snapshot, node.id, state.checks) : [];
  const groups = nodeChecklists(node, state.profile, state.bank);
  const waiting = snapshot.waiting.find((join) => join.node === node.id);
  const outgoing = flow.outgoing.get(node.id) ?? [];
  const incoming = flow.incoming.get(node.id) ?? [];
  const lastEntry = snapshot.lastEntryByNode.get(node.id);
  const answered = state.guided && !isActive && lastEntry && outgoing.length > 1 && node.kind !== "paralelo";
  const answeredEdge = answered ? flow.edgeById.get(lastEntry.edges[0]) : undefined;
  const firstActive = snapshot.active[0];
  const agentTasks = agentTasksForNode(node.id);
  const quickLinks = linksForNode(node.id, state.bank);

  return (
    <div>
      <div className="px-5 pb-4 pt-1">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-ink-muted">
          <span>{phaseTitle(node.phase)}</span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1">
            <Icon className="h-3.5 w-3.5 text-goodgreen-700" aria-hidden="true" />
            {NODE_KIND_LABEL[node.kind]}
          </span>
        </p>
        <h2 id={headingId} tabIndex={-1} className="mt-1.5 font-display text-xl font-bold leading-tight text-ink outline-none">
          <Highlight text={nodeLabel(node)} terms={terms} />
        </h2>
        {status && (
          <p
            className={`mt-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
              isActive ? "bg-goodgreen-700 text-white" : "bg-goodgreen-50 text-goodgreen-800 ring-1 ring-goodgreen-200"
            }`}
          >
            {isActive ? <CircleCheck className="h-3.5 w-3.5" /> : waiting ? <Hourglass className="h-3.5 w-3.5" /> : <Check className="h-3.5 w-3.5" />}
            {status}
          </p>
        )}
        {state.guided && !isActive && firstActive && (
          <div className="mt-3 flex items-start gap-2 rounded-lg bg-slate-50 px-3 py-2.5 text-sm text-ink-soft ring-1 ring-slate-200">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
            <div>
              <p>Você está consultando esta etapa. O percurso continua em {snapshot.active.map((id) => nodeLabel(flow.nodeById.get(id)!)).join(" e ")}.</p>
              <button
                type="button"
                onClick={() => ctx.onShowNode(firstActive)}
                className="mt-1 text-sm font-semibold text-goodgreen-800 underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-300"
              >
                Ir para a etapa atual
              </button>
            </div>
          </div>
        )}
      </div>

      <AgentGuidance tasks={agentTasks.tasks} reminders={agentTasks.reminders} terms={terms} />

      {isActive && (
        <Section title={node.kind === "decisao" ? "Escolha uma resposta" : "Próximo passo do percurso"}>
          {actions.length === 0 ? (
            <p className="text-sm text-ink-soft">{node.kind === "fim" ? "Fim do processo. Não há próxima etapa." : "Sem ações disponíveis nesta etapa."}</p>
          ) : (
            <ul className="space-y-2">
              {actions.map((action) => {
                const edge = flow.edgeById.get(action.edges[0]);
                const ActionIcon = edge ? edgeIcon(edge) : action.kind === "credito" ? RotateCcw : ArrowRight;
                const targetTitles = action.targets.map((id) => nodeLabel(flow.nodeById.get(id)!)).join(" e ");
                return (
                  <li key={action.id}>
                    <button
                      type="button"
                      disabled={action.disabled}
                      aria-describedby={action.reason ? `${action.id}-reason` : undefined}
                      onClick={() => dispatch({ type: "take", node: node.id, actionId: action.id })}
                      className="group flex w-full items-start gap-2.5 rounded-xl border border-goodgreen-300 bg-goodgreen-50 px-3 py-2.5 text-left transition hover:border-goodgreen-600 hover:bg-goodgreen-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-400 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-50"
                    >
                      <ActionIcon className="mt-0.5 h-4 w-4 shrink-0 text-goodgreen-800 group-disabled:text-ink-muted" aria-hidden="true" />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold text-goodgreen-900 group-disabled:text-ink-muted">{action.label}</span>
                        <span className="block text-xs text-ink-soft">Segue para {targetTitles}</span>
                      </span>
                    </button>
                    {action.reason && (
                      <p id={`${action.id}-reason`} className="mt-1 flex items-start gap-1.5 px-1 text-xs font-medium text-ink-soft">
                        <TriangleAlert className="mt-px h-3.5 w-3.5 shrink-0 text-goodgreen-800" aria-hidden="true" />
                        <span>
                          <strong className="font-semibold text-ink">Atenção.</strong> {action.reason}
                        </span>
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Section>
      )}

      {answered && answeredEdge && (
        <Section title="Resposta registrada">
          <p className="text-sm text-ink">
            <strong className="font-semibold">{answeredEdge.label}</strong>
          </p>
          <p className="mt-2 text-xs text-ink-muted">Mudar a resposta descarta apenas as passagens que dependem dela.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {outgoing
              .filter((edge) => edge.id !== answeredEdge.id)
              .map((edge) => (
                <button
                  key={edge.id}
                  type="button"
                  onClick={() => dispatch({ type: "changeAnswer", node: node.id, edgeId: edge.id })}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-ink-soft transition hover:border-goodgreen-400 hover:text-goodgreen-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-300"
                >
                  Mudar para “{edge.label}”
                </button>
              ))}
          </div>
        </Section>
      )}

      {(waiting || (node.id === "Y" || node.id === "AD")) && state.guided && (
        <Section title="Para seguir">
          <ul className="space-y-1.5 text-sm">
            {(waiting?.base || node.id === "Y") && (
              <JoinItem done={snapshot.visited.has("P")} label="Laudo resolvido" />
            )}
            {(waiting?.groups ?? []).map((group) => (
              <JoinItem key={group.label} done={group.done} label={group.label} />
            ))}
            {!waiting && snapshot.active.includes(node.id) && <JoinItem done label="Todas as frentes concluídas" />}
          </ul>
        </Section>
      )}

      <QuickLinks links={quickLinks} terms={terms} />

      {ctx.renderNodeNotes?.(node)}

      <Section title="Objetivo">
        <p className="text-sm leading-relaxed text-ink">
          <Highlight text={node.objective} terms={terms} />
        </p>
      </Section>

      {node.actions.length > 0 && (
        <Section title="Como fazer">
          <ul className="space-y-1.5 text-sm leading-relaxed text-ink">
            {node.actions.map((text) => (
              <li key={text} className="flex gap-2">
                <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-goodgreen-500" />
                <span>
                  <Highlight text={text} terms={terms} />
                </span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {node.conditions.length > 0 && (
        <Section title={node.kind === "encontro" ? "Condições para seguir" : "Condições"}>
          <ul className="space-y-1.5 text-sm leading-relaxed text-ink">
            {node.conditions.map((text) => (
              <li key={text} className="flex gap-2">
                <ArrowRight className="mt-1 h-3.5 w-3.5 shrink-0 text-goodgreen-700" aria-hidden="true" />
                <span>
                  <Highlight text={text} terms={terms} />
                </span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {node.alerts.length > 0 && (
        <Section title="Atenção">
          <ul className="space-y-2">
            {node.alerts.map((text) => (
              <li key={text} className="flex gap-2 rounded-lg border-l-[3px] border-goodgreen-700 bg-goodgreen-50/70 px-3 py-2 text-sm text-goodgreen-900">
                <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  <strong className="font-semibold">Atenção. </strong>
                  <Highlight text={text} terms={terms} />
                </span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {(node.deadline || node.system) && (
        <Section title="Prazo e sistema">
          <dl className="grid gap-2 text-sm sm:grid-cols-2">
            {node.deadline && (
              <div className="rounded-lg bg-slate-50 px-3 py-2 ring-1 ring-slate-200">
                <dt className="flex items-center gap-1 text-xs font-medium text-ink-muted">
                  <Clock3 className="h-3.5 w-3.5" aria-hidden="true" /> Prazo
                </dt>
                <dd className="font-semibold text-ink">
                  <Highlight text={node.deadline} terms={terms} />
                </dd>
              </div>
            )}
            {node.system && (
              <div className="rounded-lg bg-slate-50 px-3 py-2 ring-1 ring-slate-200">
                <dt className="flex items-center gap-1 text-xs font-medium text-ink-muted">
                  <MonitorSmartphone className="h-3.5 w-3.5" aria-hidden="true" /> Sistema
                </dt>
                <dd className="font-semibold text-ink">
                  <Highlight text={node.system} terms={terms} />
                </dd>
              </div>
            )}
          </dl>
        </Section>
      )}

      {groups.length > 0 && (
        <Section title="Checklist da etapa">
          <ProfileControls node={node} profile={state.profile} dispatch={dispatch} />
          <div className="mt-3 space-y-4">
            {groups.map((group) => (
              <fieldset key={group.id}>
                <legend className="mb-1.5 text-sm font-semibold text-ink">
                  <Highlight text={group.title} terms={terms} />
                </legend>
                <ul className="space-y-1">
                  {group.items.map((item) => (
                    <li key={item.key}>
                      <label className="flex cursor-pointer items-start gap-2.5 rounded-lg px-1.5 py-1 text-sm text-ink hover:bg-slate-50">
                        <input
                          type="checkbox"
                          checked={Boolean(state.checks[item.key])}
                          onChange={() => dispatch({ type: "toggleCheck", key: item.key })}
                          className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-goodgreen-600 accent-goodgreen-600 focus-visible:ring-goodgreen-400"
                        />
                        <span>
                          <Highlight text={item.text} terms={terms} />
                          {item.required && (
                            <span className="ml-1.5 rounded bg-goodgreen-100 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-goodgreen-800">
                              Obrigatório
                            </span>
                          )}
                          {item.hint && (
                            <span className="block text-xs text-ink-muted">
                              <Highlight text={item.hint} terms={terms} />
                            </span>
                          )}
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              </fieldset>
            ))}
          </div>
          <p className="mt-3 text-xs text-ink-muted">Marcações de treinamento, guardadas só nesta tela.</p>
        </Section>
      )}

      {node.finalNote && (
        <Section title="Depois do registro">
          <p className="rounded-lg bg-goodgreen-50 px-3 py-2.5 text-sm leading-relaxed text-goodgreen-900 ring-1 ring-goodgreen-200">
            <Highlight text={node.finalNote} terms={terms} />
          </p>
        </Section>
      )}

      {node.shortcuts.length > 0 && (
        <Section title="Ferramentas do Hub">
          <div className="flex flex-wrap gap-2">
            {node.shortcuts.map((view) => (
              <button
                key={view}
                type="button"
                onClick={() => ctx.onNavigate(view)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-ink-soft shadow-sm transition hover:border-goodgreen-300 hover:text-goodgreen-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-300"
              >
                Abrir {SHORTCUT_LABEL.get(view) ?? view}
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-ink-muted">Abre a ferramenta vazia. Nenhum dado é enviado.</p>
        </Section>
      )}

      {!isActive && outgoing.length > 0 && (
        <Section title="Próximas ações no mapa">
          <EdgeList edges={outgoing} flow={flow} direction="out" onShowEdge={ctx.onShowEdge} terms={terms} />
        </Section>
      )}

      {incoming.length > 0 && (
        <Section title="Chega de">
          <EdgeList edges={incoming} flow={flow} direction="in" onShowEdge={ctx.onShowEdge} terms={terms} />
        </Section>
      )}
    </div>
  );
}

function JoinItem({ done, label }: { done: boolean; label: string }) {
  return (
    <li className="flex items-center gap-2">
      {done ? (
        <CircleCheck className="h-4 w-4 text-goodgreen-700" aria-hidden="true" />
      ) : (
        <Hourglass className="h-4 w-4 text-ink-muted" aria-hidden="true" />
      )}
      <span className={done ? "text-ink" : "text-ink-soft"}>
        {label}
        <span className="sr-only">{done ? ": concluído" : ": pendente"}</span>
      </span>
    </li>
  );
}

function EdgeList({
  edges,
  flow,
  direction,
  onShowEdge,
  terms
}: {
  edges: ResolvedFlow["edges"];
  flow: ResolvedFlow;
  direction: "in" | "out";
  onShowEdge: (id: string) => void;
  terms?: string[];
}) {
  return (
    <ul className="space-y-1.5">
      {edges.map((edge) => {
        const other = flow.nodeById.get(direction === "out" ? edge.to : edge.from)!;
        const Icon = edgeIcon(edge);
        return (
          <li key={edge.id}>
            <button
              type="button"
              onClick={() => onShowEdge(edge.id)}
              className="flex w-full items-start gap-2 rounded-lg border border-goodgreen-200 bg-goodgreen-50/70 px-3 py-2 text-left transition hover:border-goodgreen-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-300"
            >
              <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-goodgreen-800" aria-hidden="true" />
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-goodgreen-900">
                  <Highlight text={edge.label} terms={terms} />
                </span>
                <span className="block text-xs text-ink-soft">
                  {direction === "out" ? "Para" : "De"} {nodeLabel(other)} · {EDGE_KIND_LABEL[edge.kind]}
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

const PROPERTY_OPTIONS = Object.entries(PROPERTY_TYPE_LABELS) as Array<[PropertyType, string]>;

function ProfileControls({
  node,
  profile,
  dispatch
}: {
  node: ResolvedNode;
  profile: CaseProfile;
  dispatch: (action: FluxAction) => void;
}) {
  const refs = node.checklists.filter((ref) => typeof ref === "string");
  const showIncome = refs.includes("renda");
  const showProduct = refs.includes("produto");
  const showProperty = refs.includes("imovel");
  const showSeller = refs.includes("vendedor-restricao") && node.id !== "JR";
  if (!showIncome && !showProduct && !showProperty && !showSeller) return null;
  const selectClass =
    "mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-ink focus:border-goodgreen-400 focus:outline-none focus:ring-2 focus:ring-goodgreen-200";
  return (
    <div className="grid gap-2 rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200 sm:grid-cols-2">
      <p className="text-xs font-medium text-ink-muted sm:col-span-2">Perfil do caso · comprador e vendedor pessoas físicas</p>
      {showIncome && (
        <label className="text-xs font-semibold text-ink-soft">
          Renda
          <select className={selectClass} value={profile.renda} onChange={(event) => dispatch({ type: "setProfile", profile: { renda: event.target.value as CaseProfile["renda"] } })}>
            <option value="clt">CLT</option>
            <option value="autonomo">Autônomo PF</option>
          </select>
        </label>
      )}
      {showProduct && (
        <label className="text-xs font-semibold text-ink-soft">
          Produto
          <select className={selectClass} value={profile.produto} onChange={(event) => dispatch({ type: "setProfile", profile: { produto: event.target.value as CaseProfile["produto"] } })}>
            <option value="mcmv">MCMV</option>
            <option value="sbpe">SBPE</option>
          </select>
        </label>
      )}
      {showProperty && (
        <label className="text-xs font-semibold text-ink-soft">
          Tipo de imóvel
          <select className={selectClass} value={profile.imovel} onChange={(event) => dispatch({ type: "setProfile", profile: { imovel: event.target.value as PropertyType } })}>
            {PROPERTY_OPTIONS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
      )}
      {showSeller && (
        <label className="text-xs font-semibold text-ink-soft">
          Vendedor
          <select
            className={selectClass}
            value={profile.vendedorComRestricao ? "com" : "sem"}
            onChange={(event) => dispatch({ type: "setProfile", profile: { vendedorComRestricao: event.target.value === "com" } })}
          >
            <option value="sem">Sem restrição</option>
            <option value="com">Com restrição</option>
          </select>
        </label>
      )}
    </div>
  );
}

export function EdgeDetails({ edgeId, ctx, headingId }: { edgeId: string; ctx: DetailsContext; headingId?: string }) {
  const { flow, state, snapshot, dispatch, terms } = ctx;
  const edge = flow.edgeById.get(edgeId);
  if (!edge) return null;
  const source = flow.nodeById.get(edge.from)!;
  const target = flow.nodeById.get(edge.to)!;
  const Icon = edgeIcon(edge);
  const action = state.guided
    ? journeyActions(flow, snapshot, edge.from, state.checks).find((item) => item.edges.includes(edge.id))
    : undefined;
  const taken = snapshot.takenEdges.has(edge.id);

  return (
    <div>
      <div className="px-5 pb-4 pt-1">
        <p className="text-xs font-medium text-ink-muted">
          Post-it · {EDGE_KIND_LABEL[edge.kind]}
          {edge.example ? " · exemplo de retorno" : ""}
        </p>
        <div className="relative mt-2 rounded-xl border border-goodgreen-300 bg-goodgreen-50 px-4 py-3">
          <span aria-hidden="true" className="flx-note-fold" />
          <h2 id={headingId} tabIndex={-1} className="flex items-start gap-2 font-display text-lg font-bold leading-snug text-goodgreen-900 outline-none">
            <Icon className="mt-1 h-4 w-4 shrink-0" aria-hidden="true" />
            <Highlight text={edge.condition} terms={terms} />
          </h2>
          {edge.action && (
            <p className="mt-0.5 pl-6 text-sm font-medium text-goodgreen-800">
              <Highlight text={edge.action} terms={terms} />
            </p>
          )}
        </div>
        {taken && state.guided && (
          <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-goodgreen-800">
            <Check className="h-3.5 w-3.5" aria-hidden="true" /> Trajeto já percorrido
          </p>
        )}
      </div>
      <AgentGuidance tasks={agentTasksForEdge(edge.id)} terms={terms} />
      <Section title="Trajeto">
        <div className="flex items-stretch gap-2">
          <NodeChip label="Origem" node={source} onClick={() => ctx.onShowNode(source.id)} />
          <ArrowRight className="mt-6 h-4 w-4 shrink-0 text-goodgreen-700" aria-hidden="true" />
          <NodeChip label="Destino" node={target} onClick={() => ctx.onShowNode(target.id)} />
        </div>
        <p className="mt-3 text-sm text-ink-soft">{EDGE_KIND_HELP[edge.kind]}</p>
        {edge.example && (
          <p className="mt-2 text-sm text-ink-soft">
            O retorno real segue a etapa registrada como origem do retorno ao crédito. Este trajeto é um dos exemplos aprovados.
          </p>
        )}
      </Section>
      {action && (
        <Section title="Percurso guiado">
          <button
            type="button"
            disabled={action.disabled}
            onClick={() => dispatch({ type: "take", node: action.node, actionId: action.id })}
            className="inline-flex items-center gap-2 rounded-lg bg-goodgreen-700 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-goodgreen-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-300 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            Seguir por este caminho <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
          {action.reason && <p className="mt-2 text-xs font-medium text-ink-soft">Atenção. {action.reason}</p>}
        </Section>
      )}
    </div>
  );
}

function NodeChip({ label, node, onClick }: { label: string; node: ResolvedNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-left shadow-sm transition hover:border-goodgreen-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-300"
    >
      <span className="block text-[11px] font-semibold uppercase tracking-wide text-ink-muted">{label}</span>
      <span className="mt-0.5 block text-sm font-semibold leading-snug text-ink">{nodeLabel(node)}</span>
    </button>
  );
}

export type { DetailsContext };
