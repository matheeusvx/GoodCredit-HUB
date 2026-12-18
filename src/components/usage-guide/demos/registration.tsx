import { Button, Count, Field, Popover, Segmented, type Layout } from "../../../stageshow";
import { brl, Cols, Fact, Hub, Panel, Stack } from "./hub";
import type { DemoDef } from "./types";

type S = { cidade: boolean; foco: "" | "valor" | "assessoria"; valor: string; calculado: boolean; balancete: boolean; dialogo: boolean; assessoria: string; recebido: boolean };

const S0: S = { cidade: false, foco: "", valor: "", calculado: false, balancete: false, dialogo: false, assessoria: "", recebido: false };
const CIDADE: S = { ...S0, cidade: true };
const VALOR: S = { ...CIDADE, valor: "230.000,00", calculado: true };
const BALANCETE: S = { ...VALOR, balancete: true };

const CIDADES = [
  { nome: "São Bernardo do Campo", ok: true },
  { nome: "Diadema", ok: true },
  { nome: "São Paulo", ok: true },
  { nome: "Santo André", ok: false },
  { nome: "Guarulhos", ok: false },
  { nome: "Mauá", ok: false }
];

function Itbi({ s, layout }: { s: S; layout: Layout }) {
  const entrada = (
    <Panel>
      <div className="grid grid-cols-2 gap-1.5">
        {CIDADES.map((c, i) => (
          <span key={c.nome} className="gcg-city" data-on={(i === 0 && s.cidade) || undefined} data-target={i === 0 ? "sbc" : undefined} data-cursor="pointer">
            <span className="gcg-city-name">{c.nome}</span>
            <span className={c.ok ? "gcg-ok" : "gcg-wait"}>{c.ok ? "Disponível" : "Em desenvolvimento"}</span>
          </span>
        ))}
      </div>
      <div className="flex items-end gap-2">
        <div className="min-w-0 flex-1">
          <Field label="Valor de compra e venda" value={s.valor} leading={<span className="gcg-muted">R$</span>} focused={s.foco === "valor"} box={{ "data-target": "valor" }} />
        </div>
        <Button variant="primary" data-target="calcular" data-cursor="pointer">Calcular</Button>
      </div>
    </Panel>
  );
  const resultado = (
    <Panel title={layout === "compact" ? "São Bernardo do Campo, R$ 230.000,00" : undefined}>
      <Fact label="Alíquota">{s.calculado ? "2,5%" : "–"}</Fact>
      <Fact label="Valor pela alíquota"><Count value={s.calculado ? 5750 : 0} format={brl} /></Fact>
      <Fact label="Dedução"><Count value={s.calculado ? 2250 : 0} format={brl} /></Fact>
      <div className="gcg-rule" />
      <Fact label="ITBI estimado" strong><Count value={s.calculado ? 3500 : 0} format={brl} /></Fact>
    </Panel>
  );
  if (layout === "compact") {
    // A phone column shows the inputs, then the result once Calcular is pressed
    return <Stack value={s.calculado ? "resultado" : "entrada"} states={{ entrada, resultado }} />;
  }
  return (
    <Cols layout={layout} wide="minmax(0, 1fr) 200px" className="items-start">
      {entrada}
      {resultado}
    </Cols>
  );
}

function Balancete({ s, layout }: { s: S; layout: Layout }) {
  const aReceber = <Count value={s.recebido ? 1800 : 4800} format={brl} />;
  const receber = <Button size="small" data-target="receber" data-cursor="pointer">Registrar recebimento</Button>;
  return (
    <div className="relative">
      {layout === "compact" ? (
        <Panel>
          <span className="font-semibold">Ana Ribeiro</span>
          <div className="mt-2 grid grid-cols-2 gap-3">
            <Fact label="A receber" strong>{aReceber}</Fact>
            <Fact label="Lucro previsto">{brl(2400)}</Fact>
          </div>
          <div className="mt-3">{receber}</div>
          <div className="mt-4 flex flex-col gap-3">
            {[0, 1, 2, 3].map((i) => <span key={i} className="gcg-bar-cell" />)}
          </div>
        </Panel>
      ) : (
      <Panel>
        <div className="gcg-table">
          <span className="gcg-th">Cliente</span>
          <span className="gcg-th gcg-num">A receber</span>
          <span className="gcg-th gcg-num">Lucro previsto</span>
          <span className="gcg-th" />
          <span className="font-semibold">Ana Ribeiro</span>
          <span className="gcg-num">{aReceber}</span>
          <span className="gcg-num">{brl(2400)}</span>
          <span>{receber}</span>
          {[0, 1, 2, 3, 4].map((i) => (
            <span key={i} className="contents">
              <span className="gcg-bar-cell" /><span className="gcg-bar-cell" /><span className="gcg-bar-cell" /><span />
            </span>
          ))}
        </div>
      </Panel>
      )}
      <Popover show={s.dialogo} origin="top right" className="gcg-pop gcg-dialog">
        <div className="flex flex-col gap-2 p-2">
          <span className="gcg-panel-title">Registrar recebimento</span>
          <Field label="Assessoria" value={s.assessoria} leading={<span className="gcg-muted">R$</span>} focused={s.foco === "assessoria"} box={{ "data-target": "assessoria" }} />
          <Field label="Para custas (ITBI e cartório)" value="0,00" leading={<span className="gcg-muted">R$</span>} />
          <Button size="small" variant="primary" data-target="confirmar" data-cursor="pointer">Registrar {s.assessoria ? `R$ ${s.assessoria}` : "R$ 0,00"}</Button>
        </div>
      </Popover>
    </div>
  );
}

export const registrationDemo: DemoDef<S> = {
  height: { wide: 358, compact: 346 },
  poster: { ...BALANCETE, assessoria: "3.000,00", recebido: true },
  render: (s, layout) => (
    <Hub
      module="Registro"
      layout={layout}
      actions={<Segmented items={layout === "wide" ? ["Simulação de ITBI", "Balancete Cartorial"] : ["ITBI", "Balancete"]} value={s.balancete ? 1 : 0} targets={[undefined, "balancete"]} />}
    >
      <Stack value={s.balancete ? "balancete" : "itbi"} states={{ itbi: <Itbi s={s} layout={layout} />, balancete: <Balancete s={s} layout={layout} /> }} />
    </Hub>
  ),
  steps: {
    "registration-1": {
      start: S0,
      script: async (a) => {
        await a.click("sbc");
        await a.set({ cidade: true });
        await a.wait(800);
      }
    },
    "registration-2": {
      start: CIDADE,
      script: async (a) => {
        await a.click("valor");
        await a.set({ foco: "valor" });
        await a.type("valor", "230.000,00", { interval: 60 });
        await a.set({ foco: "" });
        await a.click("calcular");
        await a.set({ calculado: true });
        await a.wait(400);
      }
    },
    "registration-3": {
      start: { ...VALOR, calculado: false },
      script: async (a) => {
        await a.set({ calculado: true });
        await a.wait(2200);
      }
    },
    "registration-4": {
      start: VALOR,
      script: async (a) => {
        await a.click("balancete");
        await a.set({ balancete: true });
        await a.wait(1400);
      }
    },
    "registration-5": {
      start: BALANCETE,
      script: async (a) => {
        await a.click("receber");
        await a.set({ dialogo: true });
        await a.wait(400);
        await a.click("assessoria");
        await a.set({ foco: "assessoria" });
        await a.type("assessoria", "3.000,00", { interval: 70 });
        await a.set({ foco: "" });
        await a.click("confirmar");
        await a.set({ dialogo: false, recebido: true });
        await a.wait(1800);
      }
    }
  }
};
