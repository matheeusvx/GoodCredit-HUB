import { Button, Count, Field, Popover, Roll, Segmented, type Layout } from "../../../stageshow";
import { brl, Cols, Fact, Hub, Panel, Stack } from "./hub";
import type { DemoDef } from "./types";

type S = { foco: "" | "valor" | "prazo" | "taxa" | "aporte"; valor: string; prazo: string; taxa: string; sac: boolean; menu: boolean; aporte: string; ativo: boolean; pdf: boolean };

const S0: S = { foco: "", valor: "", prazo: "", taxa: "", sac: false, menu: false, aporte: "", ativo: false, pdf: false };
const CONTRATO: S = { ...S0, valor: "250.000,00", prazo: "360", taxa: "9,81" };
const SAC: S = { ...CONTRATO, sac: true };
const ATIVO: S = { ...SAC, aporte: "500,00", ativo: true };

// Saldo devedor em SAC: o original zera em 360 meses; com R$ 500,00 a mais por mês, em 210
const W = 300;
const H = 120;
const original = `M0 ${H * 0.08} L${W} ${H}`;
const corrigido = `M0 ${H * 0.08} L${W * (210 / 360)} ${H}`;

function Grafico({ on }: { on: boolean }) {
  return (
    <svg className="gcg-chart" viewBox={`0 0 ${W} ${H}`} width="100%" height={H} preserveAspectRatio="none" aria-hidden>
      <path d={original} className="gcg-chart-base" />
      <path d={corrigido} className="gcg-chart-line" data-on={on || undefined} pathLength={1} />
    </svg>
  );
}

function contrato(s: S, layout: Layout) {
  return (
    <Panel>
      <Field label="Valor financiado" value={s.valor} leading={<span className="gcg-muted">R$</span>} focused={s.foco === "valor"} box={{ "data-target": "valor" }} />
      <Field label="Prazo em meses" value={s.prazo} focused={s.foco === "prazo"} box={{ "data-target": "prazo" }} />
      <Field label="Taxa anual efetiva" value={s.taxa} trailing={<span className="gcg-muted">%</span>} focused={s.foco === "taxa"} box={{ "data-target": "taxa" }} />
      {layout === "compact" && (
        <div className="flex items-center justify-between">
          <span className="ss-field__label">Sistema</span>
          <Segmented items={["SAC", "PRICE"]} value={s.sac ? 0 : 1} targets={["sac", undefined]} />
        </div>
      )}
    </Panel>
  );
}

function impacto(s: S) {
  return (
    <Panel title="Impacto das amortizações">
      <div className="grid grid-cols-2 gap-x-3 gap-y-2">
        <div className="col-span-2">
          <Fact label="Economia de juros" strong>
            <Count value={s.ativo ? 147474 : 0} format={brl} />
          </Fact>
        </div>
        <Fact label="Prazo corrigido">
          <Roll>{s.ativo ? "210 meses" : "360 meses"}</Roll>
        </Fact>
        <Fact label="Parcelas eliminadas">
          <Count value={s.ativo ? 150 : 0} />
        </Fact>
      </div>
      <Grafico on={s.ativo} />
    </Panel>
  );
}

export const amortizationDemo: DemoDef<S> = {
  height: { wide: 376, compact: 362 },
  poster: { ...ATIVO, pdf: true },
  render: (s, layout) => (
    <Hub
      module="Planilha de Amortização"
      title="Amortização"
      layout={layout}
      actions={
        <>
          {layout === "wide" && <Segmented items={["SAC", "PRICE"]} value={s.sac ? 0 : 1} targets={["sac", undefined]} />}
          <span className="gcg-choice">
            <Button size="small" data-target="aportes" data-cursor="pointer">
              <Roll variant="fade">{s.ativo ? "Manuais Ativos" : "Aportes Manuais"}</Roll>
            </Button>
            <Popover show={s.menu} origin="top right" className="gcg-pop gcg-pop-right">
              <div className="flex flex-col gap-2 p-2">
                <Field label="Todo mês" value={s.aporte} leading={<span className="gcg-muted">R$</span>} focused={s.foco === "aporte"} box={{ "data-target": "aporte" }} />
                <Button size="small" variant="primary" data-target="aplicar" data-cursor="pointer">Aplicar</Button>
              </div>
            </Popover>
          </span>
          <Button size="small" variant="primary" data-target="pdf" data-cursor="pointer">
            <Roll variant="fade">{s.pdf ? "PDF gerado" : "Gerar PDF"}</Roll>
          </Button>
        </>
      }
    >
      {layout === "wide" ? (
        <Cols layout={layout} wide="190px minmax(0, 1fr)">
          {contrato(s, layout)}
          {impacto(s)}
        </Cols>
      ) : (
        // A phone column shows the contract while it is filled, then its impact
        <Stack value={s.ativo ? "impacto" : "contrato"} states={{ contrato: contrato(s, layout), impacto: impacto(s) }} />
      )}
    </Hub>
  ),
  steps: {
    "amortization-1": {
      start: S0,
      script: async (a) => {
        for (const [campo, texto] of [["valor", "250.000,00"], ["prazo", "360"], ["taxa", "9,81"]] as const) {
          await a.click(campo);
          await a.set({ foco: campo });
          await a.type(campo, texto, { interval: 60 });
        }
        await a.set({ foco: "" });
        await a.wait(500);
      }
    },
    "amortization-2": {
      start: CONTRATO,
      script: async (a) => {
        await a.click("sac");
        await a.set({ sac: true });
        await a.wait(800);
      }
    },
    "amortization-3": {
      start: SAC,
      script: async (a) => {
        await a.click("aportes");
        await a.set({ menu: true });
        await a.wait(400);
        await a.click("aporte");
        await a.set({ foco: "aporte" });
        await a.type("aporte", "500,00", { interval: 80 });
        await a.click("aplicar");
        await a.set({ menu: false, foco: "", ativo: true });
        await a.wait(400);
      }
    },
    "amortization-4": {
      start: { ...ATIVO, ativo: false },
      script: async (a) => {
        await a.set({ ativo: true });
        await a.wait(2200);
      }
    },
    "amortization-5": {
      start: ATIVO,
      script: async (a) => {
        await a.click("pdf");
        await a.set({ pdf: true });
        await a.wait(1800);
      }
    }
  }
};
