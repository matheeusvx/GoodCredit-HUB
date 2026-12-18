import { Bar, Button, Field, type Layout } from "../../../stageshow";
import { Fact, Hub } from "./hub";
import type { DemoDef } from "./types";

type S = { foco: boolean; busca: string; aberto: boolean; painel: "laudo" | "problema"; atual: "laudo" | "problema" | "valor"; nota: boolean; texto: string };

const S0: S = { foco: false, busca: "", aberto: false, painel: "laudo", atual: "laudo", nota: false, texto: "" };
const ACHOU: S = { ...S0, busca: "laudo" };
const ABERTO: S = { ...ACHOU, aberto: true };
const SEGUIU: S = { ...ABERTO, aberto: false, painel: "problema", atual: "valor" };

// The map in two columns: the main path on the left, the branch taken on the
// right. A phone column keeps the same map with narrower columns.
const COLUMNS = {
  wide: { a: 24, b: 214, wa: 150, wb: 140 },
  compact: { a: 12, b: 166, wa: 136, wb: 124 }
};
const ROW = [20, 96, 172, 248];
const NODE_H = 34;

const NODES = [
  { id: "boleto", col: "a", row: 0, label: "Emitir boleto de engenharia" },
  { id: "laudo", col: "a", row: 1, label: "Acompanhar laudo" },
  { id: "problema", col: "a", row: 2, label: "Problema técnico?", decision: true },
  { id: "corrigir", col: "a", row: 3, label: "Corrigir problemas no imóvel" },
  { id: "valor", col: "b", row: 2, label: "Valor suficiente?", decision: true },
  { id: "negociar", col: "b", row: 3, label: "Preparar negociação" }
] as const;

function Mapa({ s, layout }: { s: S; layout: Layout }) {
  const hit = s.busca.length >= 3;
  const c = COLUMNS[layout];
  const midA = c.a + c.wa / 2;
  const midB = c.b + c.wb / 2;
  const down = (x: number, from: number, to: number) => `M${x} ${ROW[from] + NODE_H} V${ROW[to]}`;
  const lines = [down(midA, 0, 1), down(midA, 1, 2), down(midA, 2, 3), `M${c.a + c.wa} ${ROW[2] + NODE_H / 2} H${c.b}`, down(midB, 2, 3)].join(" ");
  return (
    <div className="gcg-map">
      <svg className="gcg-map-lines" width="100%" height="100%" aria-hidden>
        <path d={lines} />
      </svg>
      {NODES.map((n) => (
        <div
          key={n.id}
          className="gcg-node"
          data-decision={"decision" in n || undefined}
          data-hit={(hit && n.id === "laudo") || undefined}
          data-current={s.atual === n.id || undefined}
          data-target={n.id === "laudo" || n.id === "problema" ? `node-${n.id}` : undefined}
          data-cursor="pointer"
          style={{ left: n.col === "a" ? c.a : c.b, top: ROW[n.row], width: n.col === "a" ? c.wa : c.wb }}
        >
          {n.label}
        </div>
      ))}
      <div className="gcg-sticky gcg-in" data-on={s.nota || undefined} style={{ left: c.b, top: ROW[0] + 50 }}>
        {s.texto || " "}
      </div>
    </div>
  );
}

function Detalhes({ s }: { s: S }) {
  return (
    <aside className="gcg-drawer" data-on={s.aberto || undefined}>
      {s.painel === "problema" ? (
        <>
          <h4 className="gcg-panel-title">Problema técnico?</h4>
          <span className="gcg-muted">Verificar se o laudo aponta problema técnico no imóvel.</span>
          <div className="flex gap-2">
            <Button size="small">Sim</Button>
            <Button size="small" data-target="nao" data-cursor="pointer">Não</Button>
          </div>
        </>
      ) : (
        <>
          <h4 className="gcg-panel-title">Acompanhar laudo</h4>
          <Fact label="Objetivo">
            <span className="gcg-wrap">Agendar a vistoria e conferir o laudo de engenharia.</span>
          </Fact>
          <Fact label="Prazo">Laudo, 5 dias úteis</Fact>
          <div className="flex flex-col gap-1.5">
            <span className="gcg-fact-label">Checklist da etapa</span>
            <Bar w="90%" h={6} tone={2} />
            <Bar w="70%" h={6} tone={2} />
          </div>
          <div>
            <Button size="small" data-target="anotar" data-cursor="pointer">Anotar nesta etapa</Button>
          </div>
        </>
      )}
    </aside>
  );
}

export const fluxogramaDemo: DemoDef<S> = {
  height: { wide: 420, compact: 440 },
  poster: { ...SEGUIU, nota: true, texto: "Cobrar o engenheiro na sexta" },
  render: (s, layout) => (
    <Hub module="Fluxograma" layout={layout}>
      <div className="flex flex-col gap-3">
        <div className="w-[210px]">
          <Field value={s.busca} placeholder="Buscar etapa, documento ou termo" focused={s.foco} box={{ "data-target": "busca" }} />
        </div>
        <Mapa s={s} layout={layout} />
      </div>
      <Detalhes s={s} />
    </Hub>
  ),
  steps: {
    "fluxograma-1": {
      start: S0,
      script: async (a) => {
        await a.click("busca");
        await a.set({ foco: true });
        await a.type("busca", "laudo", { interval: 110 });
        await a.set({ foco: false });
        await a.wait(900);
      }
    },
    "fluxograma-2": {
      start: ACHOU,
      script: async (a) => {
        await a.click("node-laudo");
        await a.set({ aberto: true, painel: "laudo" });
        await a.wait(1600);
      }
    },
    "fluxograma-3": {
      start: ABERTO,
      script: async (a) => {
        await a.click("node-problema");
        await a.set({ aberto: true, painel: "problema", atual: "problema" });
        await a.wait(800);
        await a.click("nao");
        await a.set({ aberto: false, atual: "valor" });
        await a.wait(1100);
      }
    },
    "fluxograma-4": {
      start: SEGUIU,
      script: async (a) => {
        await a.click("node-laudo");
        await a.set({ aberto: true, painel: "laudo" });
        await a.wait(500);
        await a.click("anotar");
        await a.set({ nota: true, aberto: false });
        await a.type("texto", "Cobrar o engenheiro na sexta", { interval: 45 });
        await a.wait(1400);
      }
    }
  }
};
