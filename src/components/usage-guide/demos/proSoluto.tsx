import { Button, Count, Field, Roll } from "../../../stageshow";
import { brl, Cols, Fact, Hub, Panel, Stack } from "./hub";
import type { DemoDef } from "./types";

type Campo = "" | "ccv" | "aval" | "pct" | "credito" | "fgts" | "entrada";
type S = { ver: boolean; foco: Campo; ccv: string; aval: string; pct: string; credito: string; fgts: string; entrada: string; copiado: boolean };

const S0: S = { ver: false, foco: "", ccv: "", aval: "", pct: "", credito: "", fgts: "", entrada: "", copiado: false };
const VENDEDOR: S = { ...S0, ccv: "270.000,00", aval: "250.000,00" };
const LIMITE: S = { ...VENDEDOR, pct: "80,00", credito: "200.000,00" };
const RECURSOS: S = { ...LIMITE, fgts: "28.000,00", entrada: "10.000,00" };

const num = (v: string) => Number(v.replace(/\./g, "").replace(",", ".")) || 0;

function calc(s: S) {
  const limite = num(s.aval) * (num(s.pct) / 100);
  const financiamento = s.credito ? Math.min(num(s.credito), limite) : 0;
  const total = financiamento + num(s.fgts) + num(s.entrada);
  const pro = Math.max(0, num(s.ccv) - total);
  return { limite, financiamento, total, pro, pct: num(s.ccv) ? (pro / num(s.ccv)) * 100 : 0 };
}

export const proSolutoDemo: DemoDef<S> = {
  height: { wide: 344, compact: 332 },
  poster: { ...RECURSOS, ver: true, copiado: true },
  render: (s, layout) => {
    const r = calc(s);
    const money = <span className="gcg-muted">R$</span>;
    const field = (campo: Exclude<Campo, "">, label: string, lead = money) => (
      <Field label={label} value={s[campo]} leading={lead} focused={s.foco === campo} box={{ "data-target": campo }} />
    );
    const form = (
      <Panel>
        <div className="grid grid-cols-2 gap-3">
          {field("ccv", "Valor do CCV")}
          {field("aval", "Avaliação do imóvel")}
          <Field label="Máximo financiável" value={s.pct} trailing={<span className="gcg-muted">%</span>} focused={s.foco === "pct"} box={{ "data-target": "pct" }} />
          {field("credito", "Crédito aprovado")}
          {field("fgts", "FGTS utilizado")}
          {field("entrada", "Entrada já paga")}
        </div>
      </Panel>
    );
    const resultado = (
      <Panel>
        <Fact label="Limite pela avaliação"><Count value={r.limite} format={brl} /></Fact>
        <Fact label="Financiamento considerado"><Count value={r.financiamento} format={brl} /></Fact>
        <Fact label="Total de recursos"><Count value={r.total} format={brl} /></Fact>
        <div className="gcg-rule" />
        <Fact label="Pró-soluto apurado" strong><Count value={r.pro} format={brl} /></Fact>
        <span className="gcg-muted"><Count value={r.pct} format={(n) => `${n.toFixed(2).replace(".", ",")}%`} /> do CCV</span>
      </Panel>
    );
    return (
      <Hub
        module="Cálculo de Pró-Soluto"
        layout={layout}
        actions={
          <Button size="small" variant="primary" data-target="copiar" data-cursor="pointer">
            <Roll variant="fade">{s.copiado ? "Resumo copiado" : "Copiar Resumo"}</Roll>
          </Button>
        }
      >
        {layout === "compact" ? (
          // A phone column shows the form while it is filled, then the result
          <Stack value={s.ver ? "resultado" : "form"} states={{ form, resultado }} />
        ) : (
          <Cols layout={layout} wide="minmax(0, 1fr) 200px" className="items-start">
            {form}
            {resultado}
          </Cols>
        )}
      </Hub>
    );
  },
  steps: {
    "pro-soluto-1": {
      start: S0,
      script: async (a) => {
        for (const [campo, texto] of [["ccv", "270.000,00"], ["aval", "250.000,00"]] as const) {
          await a.click(campo);
          await a.set({ foco: campo });
          await a.type(campo, texto, { interval: 55 });
        }
        await a.set({ foco: "" });
        await a.wait(500);
      }
    },
    "pro-soluto-2": {
      start: VENDEDOR,
      script: async (a) => {
        for (const [campo, texto] of [["pct", "80,00"], ["credito", "200.000,00"]] as const) {
          await a.click(campo);
          await a.set({ foco: campo });
          await a.type(campo, texto, { interval: 55 });
        }
        await a.set({ foco: "" });
        await a.wait(700);
      }
    },
    "pro-soluto-3": {
      start: LIMITE,
      script: async (a) => {
        for (const [campo, texto] of [["fgts", "28.000,00"], ["entrada", "10.000,00"]] as const) {
          await a.click(campo);
          await a.set({ foco: campo });
          await a.type(campo, texto, { interval: 55 });
        }
        await a.set({ foco: "" });
        await a.wait(500);
      }
    },
    "pro-soluto-4": {
      start: RECURSOS,
      script: async (a) => {
        await a.set({ ver: true });
        await a.wait(2000);
      }
    },
    "pro-soluto-5": {
      start: { ...RECURSOS, ver: true },
      script: async (a) => {
        await a.click("copiar");
        await a.set({ copiado: true });
        await a.wait(1800);
      }
    }
  }
};
