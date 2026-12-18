import { Count, Field, Roll } from "../../../stageshow";
import { Choice, Hub, Panel, Stack } from "./hub";
import type { DemoDef } from "./types";

type S = { menu: boolean; semana: boolean; abriu: boolean };

const S0: S = { menu: false, semana: false, abriu: false };

const ATALHOS = ["Esteira de Atendimento", "Simulação", "Amortização", "Pró-Soluto", "Checklist", "Análise de Perfil"];

function Kpi({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="gcg-panel gcg-kpi">
      <span className="gcg-fact-label">{label}</span>
      <span className="gcg-kpi-value">{children}</span>
    </div>
  );
}

function Inicio({ s }: { s: S }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-end justify-between gap-3">
        <h4 className="gcg-panel-title">Seu atendimento</h4>
        <div className="w-[150px]">
          <Choice
            label=""
            value={s.semana ? "Últimos 7 dias" : "Hoje"}
            target="periodo"
            open={s.menu}
            options={["Hoje", "Últimos 7 dias", "Últimos 30 dias", "Este mês"]}
            targets={[undefined, "semana"]}
          />
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <Kpi label="Carteira atual"><Count value={48} /></Kpi>
        <Kpi label="Recebidos"><Count value={s.semana ? 12 : 3} /></Kpi>
        <Kpi label="Tempo de resposta"><Roll>{s.semana ? "22 min" : "18 min"}</Roll></Kpi>
      </div>
      <Panel title="Acesso rápido">
        <div className="grid grid-cols-3 gap-2">
          {ATALHOS.map((nome) => (
            <span key={nome} className="gcg-tile" data-target={nome === "Simulação" ? "simulacao" : undefined} data-cursor="pointer">
              {nome}
            </span>
          ))}
        </div>
      </Panel>
    </div>
  );
}

function Simulacao() {
  return (
    <Panel title="Dados do cliente">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Nome ou processo" value="" placeholder="" />
        <Field label="Data de nascimento" value="" placeholder="dd/mm/aaaa" />
        <Field label="Valor do imóvel" value="" leading={<span className="gcg-muted">R$</span>} />
        <Field label="Renda bruta familiar" value="" leading={<span className="gcg-muted">R$</span>} />
      </div>
    </Panel>
  );
}

export const homeDemo: DemoDef<S> = {
  height: { wide: 370, compact: 370 },
  poster: { menu: false, semana: true, abriu: false },
  render: (s, layout) => (
    <Hub module={s.abriu ? "Simulação de Financiamento" : "Início"} layout={layout}>
      <Stack value={s.abriu ? "sim" : "inicio"} states={{ inicio: <Inicio s={s} />, sim: <Simulacao /> }} />
    </Hub>
  ),
  steps: {
    "home-1": {
      start: S0,
      script: async (a) => {
        await a.wait(1800);
      }
    },
    "home-2": {
      start: S0,
      script: async (a) => {
        await a.click("periodo");
        await a.set({ menu: true });
        await a.wait(400);
        await a.click("semana");
        await a.set({ menu: false, semana: true });
        await a.wait(1600);
      }
    },
    "home-3": {
      start: { ...S0, semana: true },
      script: async (a) => {
        await a.click("simulacao");
        await a.set({ abriu: true });
        await a.wait(1800);
      }
    }
  }
};
