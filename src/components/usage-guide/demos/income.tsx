import { Badge, Button, Count, Roll } from "../../../stageshow";
import { brl, Fact, Hub, Panel, Stack } from "./hub";
import type { DemoDef } from "./types";

type S = { tela: "inicio" | "envio" | "resultado"; arquivo: boolean; lendo: boolean; revisado: boolean; baixado: boolean };

const S0: S = { tela: "inicio", arquivo: false, lendo: false, revisado: false, baixado: false };
const ENVIO: S = { ...S0, tela: "envio" };
const RESULTADO: S = { ...ENVIO, arquivo: true, tela: "resultado" };
const REVISADO: S = { ...RESULTADO, revisado: true };

const DOCS = [
  { nome: "Extratos Bancários", alvo: "extratos" },
  { nome: "Carteira de Trabalho" },
  { nome: "Imposto de Renda" },
  { nome: "FGTS" }
];

function Inicio() {
  return (
    <div className="grid grid-cols-2 gap-2">
      {DOCS.map((d) => (
        <span key={d.nome} className="gcg-tile gcg-tile-tall" data-target={d.alvo} data-cursor="pointer">
          {d.nome}
        </span>
      ))}
    </div>
  );
}

function Envio({ s }: { s: S }) {
  return (
    <Panel title="Extratos Bancários">
      <div className="gcg-drop" data-target="drop" data-cursor="pointer">
        <span className="gcg-muted">Arraste ou selecione PDF, CSV, XLSX ou XLS</span>
      </div>
      <div className="gcg-file gcg-in" data-on={s.arquivo || undefined}>
        <span className="font-semibold">extrato-abril.pdf</span>
        <span className="gcg-muted"><Roll variant="fade">{s.lendo ? "Lendo…" : "Pronto para analisar"}</Roll></span>
      </div>
    </Panel>
  );
}

function Resultado({ s }: { s: S }) {
  return (
    <div className="flex flex-col gap-3">
      <Panel>
        <div className="gcg-facts">
          <Fact label="Renda confirmada" strong><Count value={8000} format={brl} /></Fact>
          <Fact label="Pendente"><Count value={s.revisado ? 0 : 1500} format={brl} /></Fact>
          <Fact label="Estabilidade">Alta</Fact>
        </div>
      </Panel>
      <Panel title="Movimentações">
        <div>
          <div className="gcg-mov"><span>Salário Empresa Alfa</span><span className="gcg-num">{brl(6200)}</span><Badge tone="success">Renda</Badge></div>
          <div className="gcg-mov" data-target="pendente" data-cursor="pointer">
            <span>Pix Maria Ribeiro</span>
            <span className="gcg-num">{brl(1500)}</span>
            <Badge tone={s.revisado ? "neutral" : "warning"}>{s.revisado ? "Transferência própria" : "Pendente"}</Badge>
          </div>
          <div className="gcg-mov"><span>Freelance Studio Beta</span><span className="gcg-num">{brl(1800)}</span><Badge tone="success">Renda</Badge></div>
        </div>
      </Panel>
    </div>
  );
}

export const incomeDemo: DemoDef<S> = {
  height: { wide: 348, compact: 432 },
  poster: { ...REVISADO, baixado: true },
  render: (s, layout) => (
    <Hub
      module="Análise de Perfil"
      layout={layout}
      actions={
        s.tela === "envio" ? (
          <Button size="small" variant="primary" data-target="analisar" data-cursor="pointer">Analisar documento</Button>
        ) : s.tela === "resultado" ? (
          <Button size="small" variant="primary" data-target="baixar" data-cursor="pointer">
            <Roll variant="fade">{s.baixado ? "Relatório baixado" : "Baixar relatório em PDF"}</Roll>
          </Button>
        ) : undefined
      }
    >
      <Stack value={s.tela} states={{ inicio: <Inicio />, envio: <Envio s={s} />, resultado: <Resultado s={s} /> }} />
    </Hub>
  ),
  steps: {
    "income-1": {
      start: S0,
      script: async (a) => {
        await a.click("extratos");
        await a.set({ tela: "envio" });
        await a.wait(900);
      }
    },
    "income-2": {
      start: ENVIO,
      script: async (a) => {
        await a.click("drop");
        await a.set({ arquivo: true });
        await a.wait(700);
        await a.click("analisar");
        await a.set({ lendo: true });
        await a.wait(1300);
        await a.set({ tela: "resultado", lendo: false });
        await a.wait(900);
      }
    },
    "income-3": {
      start: RESULTADO,
      script: async (a) => {
        await a.click("pendente");
        await a.set({ revisado: true });
        await a.wait(1000);
      }
    },
    "income-4": {
      start: REVISADO,
      script: async (a) => {
        await a.wait(1800);
      }
    },
    "income-5": {
      start: REVISADO,
      script: async (a) => {
        await a.click("baixar");
        await a.set({ baixado: true });
        await a.wait(1800);
      }
    }
  }
};

