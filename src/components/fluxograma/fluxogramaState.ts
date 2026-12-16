/**
 * Estado da tela, todo em memória. Consulta (seleção, busca) e andamento (percurso, marcações,
 * perfil) ficam separados: consultar nunca altera o percurso.
 */
import { DEFAULT_PROFILE, resolveFlow } from "./fluxogramaFlow";
import {
  EMPTY_JOURNEY,
  changeAnswer,
  journeyActions,
  replayJourney,
  takeAction,
  undoJourney,
  type JourneyState
} from "./fluxogramaJourney";
import type { BankId, CaseProfile } from "./fluxogramaTypes";

export type Selection = { kind: "node"; id: string } | { kind: "edge"; id: string } | null;

export interface SearchFocus {
  kind: "node" | "edge";
  id: string;
  terms: string[];
}

export interface FluxState {
  bank: BankId;
  mode: "overview" | "map";
  guided: boolean;
  journey: JourneyState;
  checks: Record<string, boolean>;
  profile: CaseProfile;
  selection: Selection;
  /** Resultado de busca em destaque no mapa e no painel. */
  searchFocus: SearchFocus | null;
  /** Seleção anterior à busca, para "Voltar ao percurso". */
  searchReturn: { selection: Selection; mode: FluxState["mode"] } | null;
}

export const INITIAL_STATE: FluxState = {
  bank: "caixa",
  mode: "map",
  guided: false,
  journey: EMPTY_JOURNEY,
  checks: {},
  profile: DEFAULT_PROFILE,
  selection: null,
  searchFocus: null,
  searchReturn: null
};

export type FluxAction =
  | { type: "setBank"; bank: BankId }
  | { type: "setMode"; mode: FluxState["mode"] }
  | { type: "select"; selection: Selection }
  | { type: "startGuided" }
  | { type: "stopGuided" }
  | { type: "restartJourney" }
  | { type: "take"; node: string; actionId: string }
  | { type: "undo" }
  | { type: "changeAnswer"; node: string; edgeId: string }
  | { type: "toggleCheck"; key: string }
  | { type: "setProfile"; profile: Partial<CaseProfile> }
  | { type: "searchSelect"; kind: "node" | "edge"; id: string; terms: string[] }
  | { type: "searchBack" }
  | { type: "clearSearchFocus" };

export function fluxReducer(state: FluxState, action: FluxAction): FluxState {
  const flow = resolveFlow(state.bank);
  switch (action.type) {
    case "setBank":
      return { ...state, bank: action.bank, searchFocus: null };
    case "setMode":
      return { ...state, mode: action.mode };
    case "select":
      return { ...state, selection: action.selection, searchFocus: null };
    case "startGuided": {
      const snapshot = replayJourney(state.journey);
      return { ...state, guided: true, mode: "map", selection: { kind: "node", id: snapshot.active[0] ?? "A" }, searchFocus: null };
    }
    case "stopGuided":
      return { ...state, guided: false };
    case "restartJourney":
      return { ...state, journey: EMPTY_JOURNEY, checks: {}, selection: { kind: "node", id: "A" }, searchReturn: null };
    case "take": {
      const snapshot = replayJourney(state.journey);
      const chosen = journeyActions(flow, snapshot, action.node, state.checks).find((item) => item.id === action.actionId);
      if (!chosen || chosen.disabled) return state;
      const journey = takeAction(state.journey, chosen);
      const next = replayJourney(journey);
      const focus = chosen.targets.find((target) => next.active.includes(target)) ?? next.active[next.active.length - 1];
      return { ...state, journey, selection: focus ? { kind: "node", id: focus } : state.selection, searchFocus: null };
    }
    case "undo": {
      const journey = undoJourney(state.journey);
      const last = state.journey.log[state.journey.log.length - 1];
      return { ...state, journey, selection: last ? { kind: "node", id: last.node } : state.selection };
    }
    case "changeAnswer": {
      const journey = changeAnswer(flow, state.journey, action.node, action.edgeId, state.checks);
      const target = flow.edgeById.get(action.edgeId)?.to;
      return { ...state, journey, selection: target ? { kind: "node", id: target } : state.selection };
    }
    case "toggleCheck":
      return { ...state, checks: { ...state.checks, [action.key]: !state.checks[action.key] } };
    case "setProfile":
      return { ...state, profile: { ...state.profile, ...action.profile } };
    case "searchSelect":
      return {
        ...state,
        mode: "map",
        selection: { kind: action.kind, id: action.id },
        searchFocus: { kind: action.kind, id: action.id, terms: action.terms },
        searchReturn: state.searchReturn ?? { selection: state.selection, mode: state.mode }
      };
    case "searchBack":
      if (!state.searchReturn) return state;
      return { ...state, selection: state.searchReturn.selection, mode: state.searchReturn.mode, searchFocus: null, searchReturn: null };
    case "clearSearchFocus":
      return { ...state, searchFocus: null };
  }
}
