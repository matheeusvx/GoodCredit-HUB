import { Button, Count, Field, Segmented, type Layout } from "../../../stageshow";
import { brl, Cols, Fact, Hub, Panel, Stack } from "./hub";
import type { DemoDef } from "./types";

type S = { foco: "" | "holerite" | "deposito"; holerite: string; deposito: string; comparado: boolean; plano: boolean; enviado: boolean };

const S0: S = { foco: "", holerite: "", deposito: "", comparado: false, plano: false, enviado: false };
const PREENCHIDO: S = { ...S0, holerite: "4.800,00", deposito: "400,00" };
const COMPARADO: S = { ...PREENCHIDO, comparado: true };
const PLANO: S = { ...COMPARADO, plano: true };

const EVENTOS = [
  { mes: "Mês 1", valor: 28000 },
  { mes: "Mês 25", valor: 9600 },
  { mes: "Mês 49", valor: 9600 }
];

function Comparacao({ s, layout }: { s: S; layout: Layout }) {
  const money = <span className="gcg-muted">R$</span>;
  const formulario = (
      <Panel title="Competência 04/2026">
        <Field label="Valor bruto do holerite" value={s.holerite} leading={money} focused={s.foco === "holerite"} box={{ "data-target": "holerite" }} />
        <Field label="Depósito mensal do FGTS" value={s.deposito} leading={money} focused={s.foco === "deposito"} box={{ "data-target": "deposito" }} />
        <div>
          <Button size="small" variant="primary" data-target="comparar" data-cursor="pointer">Comparar</Button>
        </div>
      </Panel>
  );
  const resultado = (
      <Panel>
        <Fact label="Renda estimada pelo FGTS" strong>
          <Count value={s.comparado ? 5000 : 0} format={brl} />
        </Fact>
        <Fact label="Holerite">{s.comparado ? brl(4800) : "–"}</Fact>
        <div className="gcg-in gcg-note" data-on={s.comparado || undefined}>
          No Caixa Aqui, escolha a opção FGTS: é o maior valor.
        </div>
      </Panel>
  );
  return (
    layout === "compact" ? (
      // A phone column shows the two values, then the comparison
      <Stack value={s.comparado ? "resultado" : "form"} states={{ form: formulario, resultado }} />
    ) : (
      <Cols layout={layout} wide="minmax(0, 1fr) 210px" className="items-start">
        {formulario}
        {resultado}
      </Cols>
    )
  );
}

function Planejamento({ s }: { s: S }) {
  return (
    <Panel title="Amortização a cada 24 meses">
      <div className="gcg-table gcg-table-3">
        <span className="gcg-th">Evento</span>
        <span className="gcg-th gcg-num">Saldo disponível</span>
        <span className="gcg-th gcg-num">Valor a usar</span>
        {EVENTOS.map((e) => (
          <span key={e.mes} className="contents">
            <span className="font-semibold">{e.mes}</span>
            <span className="gcg-num">{brl(e.valor)}</span>
            <span className="gcg-num">{brl(e.valor)}</span>
          </span>
        ))}
      </div>
      <div className="flex items-center justify-between gap-3">
        <span className="gcg-muted">3 eventos ativos</span>
        <Button size="small" variant="primary" data-target="enviar" data-cursor="pointer">
          {s.enviado ? "Enviado para a planilha" : "Enviar para Planilha de Amortização"}
        </Button>
      </div>
    </Panel>
  );
}

export const fgtsDemo: DemoDef<S> = {
  height: { wide: 320, compact: 306 },
  poster: COMPARADO,
  render: (s, layout) => (
    <Hub
      module="Uso de FGTS"
      layout={layout}
      actions={<Segmented items={["Renda", "Amortização"]} value={s.plano ? 1 : 0} targets={[undefined, "aba-plano"]} />}
    >
      <Stack value={s.plano ? "plano" : "comparacao"} states={{ comparacao: <Comparacao s={s} layout={layout} />, plano: <Planejamento s={s} /> }} />
    </Hub>
  ),
  steps: {
    "fgts-1": {
      start: S0,
      script: async (a) => {
        for (const [campo, texto] of [["holerite", "4.800,00"], ["deposito", "400,00"]] as const) {
          await a.click(campo);
          await a.set({ foco: campo });
          await a.type(campo, texto, { interval: 65 });
        }
        await a.set({ foco: "" });
        await a.wait(400);
      }
    },
    "fgts-2": {
      start: PREENCHIDO,
      script: async (a) => {
        await a.click("comparar");
        await a.set({ comparado: true });
        await a.wait(2400);
      }
    },
    "fgts-3": {
      start: COMPARADO,
      script: async (a) => {
        await a.click("aba-plano");
        await a.set({ plano: true });
        await a.wait(1800);
      }
    },
    "fgts-4": {
      start: PLANO,
      script: async (a) => {
        await a.click("enviar");
        await a.set({ enviado: true });
        await a.wait(1800);
      }
    }
  }
};
