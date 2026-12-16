import { ArrowLeft, Eye, EyeOff, Maximize2, NotebookPen, Play, Plus, RotateCcw, Route, Undo2, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useReducer, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import type { HubView } from "../Sidebar";
import { useAuth } from "../../contexts/AuthContext";
import { supabase } from "../../lib/supabase";
import { createSupabaseNotesBackend } from "../../services/fluxogramaNotesService";
import { MapNotesLayer, NodeNotesSection, NotesListPanel, availabilityMessage, useNoteInteraction, type NotesUi } from "./FlowNotes";
import { NEW_NOTE_DEFAULTS, defaultLinkedOffset, noteWorldPosition, type NotesBackend } from "./fluxogramaNotes";
import { useFluxogramaNotes } from "./useFluxogramaNotes";
import { SegmentedControl } from "../ui/SegmentedControl";
import { EdgeDetails, NodeDetails, type DetailsContext } from "./FlowDetails";
import type { NodeStatus } from "./FlowMapItems";
import { nodeLabel, resolveFlow } from "./fluxogramaFlow";
import { journeyActions, replayJourney } from "./fluxogramaJourney";
import { CARD_W, getFlowLayout } from "./fluxogramaLayout";
import type { SearchResult } from "./fluxogramaSearch";
import { INITIAL_STATE, fluxReducer, type FluxAction, type Selection } from "./fluxogramaState";
import type { BankId, PhaseId } from "./fluxogramaTypes";
import { UsefulLinksMenu } from "./FlowAssist";
import { FluxogramaMap, type FluxogramaMapHandle, type TrailMotion, type Viewport } from "./FluxogramaMap";
import { FluxogramaMobileList, type MobileListHandle } from "./FluxogramaMobileList";
import { FluxogramaOverview } from "./FluxogramaOverview";
import { FluxogramaSearch, type FluxogramaSearchHandle } from "./FluxogramaSearchBox";
import { prefersReducedMotion } from "./fluxogramaUi";

const PANEL_WIDTH = 400;
const DESCRIPTION = "Do primeiro contato ao registro no cartório. Consulta e treinamento, sem alterar dados reais.";

function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (notify) => {
      const media = window.matchMedia(query);
      media.addEventListener("change", notify);
      return () => media.removeEventListener("change", notify);
    },
    () => window.matchMedia(query).matches,
    () => true
  );
}

const flowLayout = getFlowLayout();
const cardRect = (id: string) => flowLayout.nodes.get(id)?.rect;

export function FluxogramaPage({
  onNavigate,
  notesSource
}: {
  onNavigate: (view: HubView) => void;
  /** Fonte alternativa das anotações, para ambientes de teste. Padrão: conta autenticada no Supabase. */
  notesSource?: { userId: string; backend: NotesBackend } | null;
}) {
  const [state, dispatch] = useReducer(fluxReducer, INITIAL_STATE);
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const defaultSource = useMemo(
    () => (supabase && userId ? { userId, backend: createSupabaseNotesBackend(supabase, userId) } : null),
    [userId]
  );
  const notes = useFluxogramaNotes(notesSource !== undefined ? notesSource : defaultSource);
  const notesUser = notesSource !== undefined ? notesSource?.userId ?? null : userId;
  const [notesHidden, setNotesHidden] = useState(false);
  const [notesPanelOpen, setNotesPanelOpen] = useState(false);
  const [noteFocus, setNoteFocus] = useState<{ id: string; nonce: number; edit?: boolean } | null>(null);
  const noteInteraction = useNoteInteraction();
  const [noteReturn, setNoteReturn] = useState<Viewport | null>(null);
  const flow = resolveFlow(state.bank);
  const snapshot = useMemo(() => replayJourney(state.journey), [state.journey]);
  const isDesktop = useMediaQuery("(min-width: 768px)");
  const mapRef = useRef<FluxogramaMapHandle>(null);
  const searchRef = useRef<FluxogramaSearchHandle>(null);
  const mobileRef = useRef<MobileListHandle>(null);
  const viewportBeforeSearch = useRef<Viewport | null>(null);
  const [flash, setFlash] = useState<{ kind: "node" | "edge"; id: string; nonce: number } | null>(null);
  const flashTimer = useRef<number | null>(null);
  const [trail, setTrail] = useState<TrailMotion | null>(null);
  const trailTimer = useRef<number | null>(null);
  const [entranceDone, setEntranceDone] = useState(false);
  const onEntranceDone = useCallback(() => setEntranceDone(true), []);

  const showMap = isDesktop && state.mode === "map";
  const panelOpen = isDesktop && state.selection !== null;
  const terms = state.searchFocus?.terms;

  useEffect(() => () => {
    if (flashTimer.current !== null) window.clearTimeout(flashTimer.current);
    if (trailTimer.current !== null) window.clearTimeout(trailTimer.current);
  }, []);

  // Troca de conta ou saída: some tudo o que é privado da conta anterior.
  useEffect(() => {
    setNotesPanelOpen(false);
    setNoteFocus(null);
    setNoteReturn(null);
  }, [notesUser]);

  /** Ao escolher um caminho, anima o trajeto. A navegação não espera a animação. */
  const act = useCallback(
    (action: FluxAction) => {
      if (action.type === "take") {
        const chosen = journeyActions(flow, snapshot, action.node, state.checks).find((item) => item.id === action.actionId);
        if (chosen && !chosen.disabled && !prefersReducedMotion()) {
          if (trailTimer.current !== null) window.clearTimeout(trailTimer.current);
          setTrail({ origin: action.node, edges: chosen.edges, targets: chosen.targets, nonce: Date.now() });
          trailTimer.current = window.setTimeout(() => setTrail(null), 1400);
        }
      }
      dispatch(action);
    },
    [flow, snapshot, state.checks]
  );

  function flashItem(kind: "node" | "edge", id: string) {
    if (flashTimer.current !== null) window.clearTimeout(flashTimer.current);
    setFlash({ kind, id, nonce: Date.now() });
    flashTimer.current = window.setTimeout(() => setFlash(null), 2400);
  }

  const nodeStatus = useMemo(() => {
    const map = new Map<string, NodeStatus>();
    if (!state.guided) return map;
    snapshot.visited.forEach((id) => map.set(id, "visited"));
    snapshot.waiting.forEach((join) => map.set(join.node, "waiting"));
    snapshot.active.forEach((id) => map.set(id, "active"));
    return map;
  }, [snapshot, state.guided]);

  const nextEdges = useMemo(() => {
    const set = new Set<string>();
    if (!state.guided) return set;
    for (const id of snapshot.active) {
      for (const action of journeyActions(flow, snapshot, id, state.checks)) {
        action.edges.forEach((edge) => set.add(edge));
      }
    }
    return set;
  }, [flow, snapshot, state.checks, state.guided]);

  const takenEdges = useMemo(() => (state.guided ? snapshot.takenEdges : new Set<string>()), [snapshot, state.guided]);

  const select = useCallback((selection: Selection) => dispatch({ type: "select", selection }), []);

  function focusPanelHeading() {
    window.setTimeout(() => document.getElementById("flx-panel-heading")?.focus({ preventScroll: true }), 80);
  }

  function showNode(id: string) {
    dispatch({ type: "select", selection: { kind: "node", id } });
    if (state.mode !== "map") dispatch({ type: "setMode", mode: "map" });
    mapRef.current?.focusNode(id);
  }

  function showEdge(id: string) {
    dispatch({ type: "select", selection: { kind: "edge", id } });
    mapRef.current?.focusEdge(id);
  }

  function onSearchSelect(result: SearchResult) {
    const kind = result.type === "nota" ? "edge" : "node";
    if (!state.searchReturn) viewportBeforeSearch.current = mapRef.current?.getViewport() ?? null;
    dispatch({ type: "searchSelect", kind, id: result.targetId, terms: result.terms });
    flashItem(kind, result.targetId);
    if (isDesktop) {
      // A troca para o mapa pode montar o componente; o mapa guarda o pedido até ter tamanho.
      window.setTimeout(() => {
        if (kind === "node") mapRef.current?.focusNode(result.targetId);
        else mapRef.current?.focusEdge(result.targetId);
      }, 0);
      focusPanelHeading();
    } else {
      mobileRef.current?.reveal(kind, result.targetId);
    }
  }

  function onSearchBack() {
    dispatch({ type: "searchBack" });
    if (viewportBeforeSearch.current) mapRef.current?.setViewport(viewportBeforeSearch.current);
    viewportBeforeSearch.current = null;
  }

  function startGuided() {
    dispatch({ type: "startGuided" });
    const first = snapshot.active[0] ?? "A";
    if (isDesktop) window.setTimeout(() => mapRef.current?.focusNode(first), 0);
    else mobileRef.current?.reveal("node", first);
  }

  function restart() {
    dispatch({ type: "restartJourney" });
    if (isDesktop) window.setTimeout(() => mapRef.current?.focusNode("A"), 0);
  }

  function openPhase(phase: PhaseId) {
    dispatch({ type: "setMode", mode: "map" });
    const rect = getFlowLayout().phases.find((item) => item.id === phase)!.rect;
    window.setTimeout(() => mapRef.current?.focusRect(rect, { minScale: 0.3 }), 0);
  }

  // Ao avançar no percurso, acompanha a etapa atual no mapa sem perder a bifurcação de origem.
  const lastLogLength = useRef(state.journey.log.length);
  useEffect(() => {
    if (state.journey.log.length !== lastLogLength.current && state.selection?.kind === "node" && isDesktop) {
      const last = state.journey.log[state.journey.log.length - 1];
      if (state.journey.log.length > lastLogLength.current && last) mapRef.current?.focusTrail(last.node, last.targets);
      else mapRef.current?.focusNode(state.selection.id);
    }
    lastLogLength.current = state.journey.log.length;
  }, [isDesktop, state.journey.log, state.selection]);

  /* ---------- Minhas anotações ---------- */

  const canWriteNotes = notes.snapshot.availability === "ready";
  const nodeTitle = useCallback((id: string) => flow.nodeById.get(id)?.title, [flow]);
  const nodeCode = useCallback((id: string) => flow.nodeById.get(id)?.code, [flow]);

  function rememberViewport() {
    if (!noteReturn) setNoteReturn(mapRef.current?.getViewport() ?? null);
  }

  function frameNote(id: string) {
    const entry = notes.snapshot.notes.find((item) => item.id === id);
    const position = entry ? noteWorldPosition(entry.draft, cardRect) : null;
    if (!position) return;
    mapRef.current?.focusRect(
      { x: position.x - 40, y: position.y - 60, w: entry!.draft.width + 80, h: (entry!.draft.height ?? entry!.draft.width) + 140 },
      { minScale: 0.85 }
    );
  }

  function createFreeNote() {
    if (!notes.store) return;
    const count = notes.snapshot.notes.length % 6;
    const center = isDesktop && mapRef.current ? mapRef.current.visibleCenter() : null;
    const base = center ?? { x: flowLayout.phases[0].rect.x + 60, y: flowLayout.phases[0].rect.y + 70 };
    const id = notes.store.create({
      x: base.x - NEW_NOTE_DEFAULTS.width / 2 + count * 18,
      y: base.y - NEW_NOTE_DEFAULTS.width / 2 + count * 18
    });
    if (!id) return;
    setNotesHidden(false);
    setNoteFocus({ id, nonce: Date.now(), edit: true });
    if (!isDesktop) setNotesPanelOpen(true);
  }

  function createNodeNote(nodeId: string) {
    if (!notes.store) return;
    const siblings = notes.snapshot.notes.filter((entry) => entry.draft.nodeId === nodeId).length;
    const offset = defaultLinkedOffset(CARD_W);
    const id = notes.store.create({ nodeId, x: offset.x + siblings * 14, y: offset.y + siblings * 26 });
    if (!id) return;
    setNotesHidden(false);
    setNoteFocus({ id, nonce: Date.now(), edit: true });
    if (isDesktop) {
      const rect = cardRect(nodeId);
      if (rect)
        mapRef.current?.focusRect(
          { x: rect.x - 40, y: rect.y - 80, w: rect.w + NEW_NOTE_DEFAULTS.width + 100, h: Math.max(rect.h, NEW_NOTE_DEFAULTS.width) + 200 },
          { minScale: 0.85 }
        );
    }
  }

  function locateNote(id: string) {
    const entry = notes.snapshot.notes.find((item) => item.id === id);
    if (!entry) return;
    setNotesHidden(false);
    setNoteFocus({ id, nonce: Date.now() });
    if (isDesktop) {
      if (state.mode !== "map") dispatch({ type: "setMode", mode: "map" });
      rememberViewport();
      setNotesPanelOpen(false);
      window.setTimeout(() => frameNote(id), 0);
    } else if (entry.draft.nodeId) {
      mobileRef.current?.reveal("node", entry.draft.nodeId);
    } else {
      setNotesPanelOpen(true);
      window.setTimeout(() => document.getElementById(`flx-note-${id}`)?.scrollIntoView({ block: "center" }), 40);
    }
  }

  function unlinkNote(id: string) {
    const entry = notes.snapshot.notes.find((item) => item.id === id);
    if (!entry || !notes.store) return;
    const rect = entry.draft.nodeId ? cardRect(entry.draft.nodeId) : undefined;
    const center = mapRef.current?.visibleCenter() ?? { x: flowLayout.phases[0].rect.x + 60, y: flowLayout.phases[0].rect.y + 70 };
    const target = rect ? { x: rect.x + entry.draft.x, y: rect.y + entry.draft.y } : { x: center.x - entry.draft.width / 2, y: center.y - 60 };
    notes.store.edit(id, { nodeId: null, ...target }, { immediate: true });
  }

  function revealNote(id: string, extraWidth: number) {
    const entry = notes.snapshot.notes.find((item) => item.id === id);
    const position = entry ? noteWorldPosition(entry.draft, cardRect) : null;
    if (!entry || !position) return;
    const scale = mapRef.current?.getViewport().s ?? 1;
    const height = entry.draft.height ?? entry.draft.width;
    // Nota à esquerda e espaço da ferramenta à direita, no zoom atual.
    mapRef.current?.focusRect(
      { x: position.x - 16 / scale, y: position.y - 40 / scale, w: entry.draft.width + (extraWidth + 32) / scale, h: height + 80 / scale },
      { keepScale: true }
    );
  }

  const notesUi: NotesUi = {
    store: notes.store,
    snapshot: notes.snapshot,
    nodeTitle,
    nodeCode,
    cardRect,
    onCreateForNode: createNodeNote,
    onCreateFree: createFreeNote,
    onLocate: locateNote,
    onUnlink: unlinkNote,
    onReveal: revealNote,
    focusRequest: noteFocus,
    interaction: noteInteraction,
    mode: isDesktop ? "map" : "inline"
  };

  const notesMessage = availabilityMessage(notes.snapshot);
  const notesToolbar = (
    <div className="flex items-center rounded-xl border border-slate-200 bg-white p-1 shadow-panel" role="group" aria-label="Minhas anotações">
      <button
        type="button"
        onClick={createFreeNote}
        disabled={!canWriteNotes}
        title={canWriteNotes ? "Nova nota livre na área visível." : notesMessage ?? undefined}
        className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-goodgreen-800 transition-colors hover:bg-goodgreen-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-400 disabled:cursor-not-allowed disabled:text-ink-muted disabled:hover:bg-transparent"
      >
        <Plus className="h-4 w-4" aria-hidden="true" /> Anotação
      </button>
      <button
        type="button"
        aria-pressed={notesPanelOpen}
        aria-label={`Minhas anotações, ${notes.snapshot.notes.length}`}
        onClick={() => setNotesPanelOpen((open) => !open)}
        className={`inline-flex h-8 items-center gap-1 rounded-lg px-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-400 ${
          notesPanelOpen ? "bg-goodgreen-50 text-goodgreen-800" : "text-ink-soft hover:bg-slate-100"
        }`}
      >
        <NotebookPen className="h-4 w-4" aria-hidden="true" />
        <span className="tabular-nums">{notes.snapshot.notes.length}</span>
      </button>
      <button
        type="button"
        aria-pressed={notesHidden}
        aria-label={notesHidden ? "Mostrar minhas notas no mapa" : "Ocultar minhas notas do mapa"}
        title={notesHidden ? "Mostrar minhas notas" : "Ocultar minhas notas"}
        onClick={() => setNotesHidden((hidden) => !hidden)}
        className="grid h-8 w-8 place-items-center rounded-lg text-ink-soft transition-colors hover:bg-slate-100 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-400"
      >
        {notesHidden ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );

  const noteReturnChip = noteReturn ? (
    <div data-map-overlay className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-2 py-1.5 shadow-lift">
      <span className="whitespace-nowrap pl-2 text-xs text-ink-soft">Minha nota em destaque</span>
      <button
        type="button"
        onClick={() => {
          mapRef.current?.setViewport(noteReturn);
          setNoteReturn(null);
        }}
        className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-goodgreen-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-goodgreen-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-300 focus-visible:ring-offset-1"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Voltar ao percurso
      </button>
      <button
        type="button"
        aria-label="Dispensar"
        onClick={() => setNoteReturn(null)}
        className="grid h-6 w-6 place-items-center rounded-full text-ink-muted hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-300"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  ) : null;

  const ctx: DetailsContext = {
    flow,
    state,
    snapshot,
    dispatch: act,
    onNavigate,
    onShowNode: showNode,
    onShowEdge: showEdge,
    terms,
    renderNodeNotes: (node) => <NodeNotesSection nodeId={node.id} ui={notesUi} />
  };

  const activeLabels = snapshot.active.map((id) => flow.nodeById.get(id)!);
  const journeyBar = state.guided ? (
    <div
      data-map-overlay
      className="flex flex-wrap items-center gap-2 rounded-2xl border border-goodgreen-200 bg-white/95 px-3 py-2 shadow-panel backdrop-blur"
      role="region"
      aria-label="Percurso guiado"
    >
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-goodgreen-800">
        <Route className="h-4 w-4" aria-hidden="true" /> Percurso guiado
      </span>
      <span className="text-xs text-ink-muted">{snapshot.finished ? "Concluído:" : activeLabels.length > 1 ? "Frentes em andamento:" : "Etapa atual:"}</span>
      {activeLabels.map((node) => (
        <button
          key={node.id}
          type="button"
          onClick={() => (isDesktop ? showNode(node.id) : mobileRef.current?.reveal("node", node.id))}
          className="max-w-[16rem] truncate rounded-full bg-goodgreen-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-goodgreen-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-300 focus-visible:ring-offset-1"
        >
          {nodeLabel(node)}
        </button>
      ))}
      {snapshot.waiting.map((join) => (
        <span key={join.node} className="text-xs text-ink-soft">
          · Aguardando {join.groups.filter((group) => !group.done).map((group) => group.label.toLowerCase()).join(" e ")} para {flow.nodeById.get(join.node)!.title.toLowerCase()}
        </span>
      ))}
      <span className="ml-auto flex items-center gap-1">
        <BarButton label="Voltar um passo" disabled={state.journey.log.length === 0} onClick={() => dispatch({ type: "undo" })}>
          <Undo2 className="h-4 w-4" />
        </BarButton>
        <BarButton label="Reiniciar percurso" disabled={state.journey.log.length === 0} onClick={restart}>
          <RotateCcw className="h-4 w-4" />
        </BarButton>
        <BarButton label="Sair do percurso guiado" onClick={() => dispatch({ type: "stopGuided" })}>
          <X className="h-4 w-4" />
        </BarButton>
      </span>
    </div>
  ) : null;

  const searchBackChip = state.searchReturn ? (
    <div data-map-overlay className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-2 py-1.5 shadow-lift">
      <span className="whitespace-nowrap pl-2 text-xs text-ink-soft">Resultado da busca em destaque</span>
      <button
        type="button"
        onClick={onSearchBack}
        className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-goodgreen-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-goodgreen-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-300 focus-visible:ring-offset-1"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Voltar ao percurso
      </button>
    </div>
  ) : null;

  return (
    <div className="flex flex-col bg-canvas md:h-[calc(100dvh-7.75rem)] lg:h-[100dvh]">
      {/* No celular, a linha do título com a lupa fica fixa no topo durante a rolagem. */}
      <header className="sticky top-0 z-40 shrink-0 border-b border-slate-200/80 bg-white md:relative md:border-b-0">
        <div className="flex items-center justify-between gap-3 px-4 py-2.5 sm:px-6 md:items-start md:pb-0 md:pt-4 xl:px-8">
          <div className="min-w-0">
            <h1 className="text-2xl font-bold text-ink sm:text-[28px]">Fluxograma</h1>
            <p className="mt-1 hidden text-sm text-ink-muted md:block">{DESCRIPTION}</p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <UsefulLinksMenu bank={state.bank} />
            <FluxogramaSearch ref={searchRef} bank={state.bank} onSelect={onSearchSelect} />
          </div>
        </div>
      </header>
      <div className="relative z-30 shrink-0 border-b border-slate-200/80 bg-white">
        <p className="px-4 pt-3 text-sm text-ink-muted md:hidden">{DESCRIPTION}</p>
        <div className="flex flex-wrap items-center gap-2 px-4 pb-3 pt-3 sm:px-6 xl:px-8">
          <SegmentedControl<BankId>
            label="Banco"
            size="xs"
            value={state.bank}
            onChange={(bank) => dispatch({ type: "setBank", bank })}
            options={[
              { value: "caixa", label: "CAIXA", badge: "Prioridade" },
              { value: "outros", label: "Outros bancos" }
            ]}
          />
          {isDesktop && (
            <SegmentedControl<"map" | "overview">
              label="Visualização"
              size="xs"
              value={state.mode}
              onChange={(mode) => dispatch({ type: "setMode", mode })}
              options={[
                { value: "map", label: "Mapa" },
                { value: "overview", label: "Visão geral" }
              ]}
            />
          )}
          <span className="flex flex-wrap items-center gap-2 sm:ml-auto">
            {showMap && (
              <button
                type="button"
                onClick={() => mapRef.current?.fit()}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold text-ink-soft shadow-sm hover:border-goodgreen-300 hover:text-goodgreen-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-300"
              >
                <Maximize2 className="h-4 w-4" aria-hidden="true" /> Ajustar à tela
              </button>
            )}
            <button
              type="button"
              onClick={startGuided}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-goodgreen-700 px-3.5 text-sm font-semibold text-white shadow-sm hover:bg-goodgreen-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-300 focus-visible:ring-offset-2"
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              {state.guided ? "Ir para a etapa atual" : state.journey.log.length ? "Continuar percurso" : "Iniciar percurso"}
            </button>
          </span>
        </div>
      </div>

      {isDesktop ? (
        <div className="relative min-h-[480px] flex-1 overflow-clip">
          {state.mode === "overview" ? (
            <FluxogramaOverview flow={flow} snapshot={snapshot} guided={state.guided} onOpenNode={showNode} onOpenPhase={openPhase} />
          ) : (
            <FluxogramaMap
              ref={mapRef}
              flow={flow}
              selection={state.selection}
              nodeStatus={nodeStatus}
              takenEdges={takenEdges}
              nextEdges={nextEdges}
              flash={flash}
              rightInset={panelOpen ? PANEL_WIDTH : 0}
              onSelect={select}
              trail={trail}
              animateEntrance={!entranceDone}
              onEntranceDone={onEntranceDone}
              toolbar={notesToolbar}
              renderLayer={(viewport) => <MapNotesLayer ui={notesUi} scale={viewport.s} hidden={notesHidden} />}
              overlay={
                <div
                  className="pointer-events-none absolute left-4 top-4 z-10 flex flex-col items-start gap-2"
                  style={{ right: panelOpen ? PANEL_WIDTH + 16 : 16 }}
                >
                  {journeyBar && <div className="pointer-events-auto w-full max-w-3xl">{journeyBar}</div>}
                  {searchBackChip && <div className="pointer-events-auto">{searchBackChip}</div>}
                  {noteReturnChip && <div className="pointer-events-auto">{noteReturnChip}</div>}
                </div>
              }
            />
          )}

          {showMap && notesPanelOpen && (
            <div
              data-map-overlay
              role="dialog"
              aria-label="Minhas anotações"
              className="flx-pop absolute bottom-16 left-4 z-20 flex max-h-[min(62%,520px)] w-[340px] flex-col rounded-2xl border border-slate-200 bg-white shadow-lift"
            >
              <NotesListPanel ui={notesUi} onClose={() => setNotesPanelOpen(false)} />
            </div>
          )}

          {panelOpen && state.selection && (
            <aside
              aria-label="Detalhes da seleção"
              className="flx-panel-in absolute bottom-0 right-0 top-0 z-30 flex flex-col border-l border-slate-200 bg-white shadow-lift"
              style={{ width: `min(${PANEL_WIDTH}px, 100%)` }}
              onKeyDown={(event) => {
                if (event.key === "Escape") select(null);
              }}
            >
              <div className="flex shrink-0 items-center justify-between px-3 pt-3">
                <span className="pl-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
                  {state.selection.kind === "node" ? "Etapa" : "Ligação"}
                  {state.searchFocus ? " · resultado da busca" : ""}
                </span>
                <button
                  type="button"
                  aria-label="Fechar painel"
                  onClick={() => select(null)}
                  className="grid h-8 w-8 place-items-center rounded-lg text-ink-muted hover:bg-slate-100 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-300"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div key={`${state.selection.kind}:${state.selection.id}`} className="flx-details-in min-h-0 flex-1 overflow-y-auto pb-6">
                {state.selection.kind === "node" ? (
                  <NodeDetails key={state.selection.id} node={flow.nodeById.get(state.selection.id)!} ctx={ctx} headingId="flx-panel-heading" />
                ) : (
                  <EdgeDetails key={state.selection.id} edgeId={state.selection.id} ctx={ctx} headingId="flx-panel-heading" />
                )}
              </div>
            </aside>
          )}
        </div>
      ) : (
        <div>
          {(journeyBar || searchBackChip) && (
            <div className="sticky top-[65px] z-20 space-y-2 bg-canvas/95 px-4 py-2 backdrop-blur">
              {journeyBar}
              {state.searchReturn && (
                <button
                  type="button"
                  onClick={() => dispatch({ type: "searchBack" })}
                  className="inline-flex items-center gap-1 rounded-full bg-goodgreen-700 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Voltar ao percurso
                </button>
              )}
            </div>
          )}
          <div className="px-4 pt-4">
            <div className="rounded-2xl border border-slate-200 bg-white shadow-panel">
              <button
                type="button"
                aria-expanded={notesPanelOpen}
                aria-controls="flx-m-notes"
                onClick={() => setNotesPanelOpen((open) => !open)}
                className="flex w-full items-center gap-2 rounded-2xl px-4 py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-400"
              >
                <NotebookPen className="h-4 w-4 text-goodgreen-700" aria-hidden="true" />
                <span className="flex-1 text-sm font-semibold text-ink">Minhas anotações</span>
                <span className="rounded-full bg-goodgreen-100 px-2 py-0.5 text-xs font-semibold tabular-nums text-goodgreen-800">
                  {notes.snapshot.notes.length}
                </span>
              </button>
              {notesPanelOpen && (
                <div id="flx-m-notes" className="max-h-[70vh] border-t border-slate-100">
                  <NotesListPanel ui={notesUi} />
                </div>
              )}
            </div>
          </div>
          <FluxogramaMobileList ref={mobileRef} ctx={ctx} highlightId={flash?.id ?? null} />
        </div>
      )}
    </div>
  );
}

function BarButton({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="grid h-8 w-8 place-items-center rounded-lg text-ink-soft hover:bg-slate-100 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-300 disabled:cursor-not-allowed disabled:opacity-40"
    >
      {children}
    </button>
  );
}
