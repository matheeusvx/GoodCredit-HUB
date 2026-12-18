import { Bar, Button, Collapse, Count, Field, Segmented } from "../../../stageshow";
import type { Act, Layout } from "../../../stageshow";
import type { ReactNode } from "react";
import { brl, Choice, Cols, Fact, Hub, Panel, Stack } from "./hub";
import type { DemoDef } from "./types";

type Campo = "" | "nome" | "nasc" | "imovel" | "financ" | "renda";
type Secao = "cliente" | "operacao" | "banco";
type S = { secao: Secao; foco: Campo; nome: string; nasc: string; imovel: string; financ: string; renda: string; menu: boolean; banco: string; calculado: boolean; enviado: boolean };

const S0: S = { secao: "cliente", foco: "", nome: "", nasc: "", imovel: "", financ: "", renda: "", menu: false, banco: "", calculado: false, enviado: false };
const CLIENTE: S = { ...S0, nome: "Cliente Exemplo", nasc: "10/05/1985" };
const OPERACAO: S = { ...CLIENTE, secao: "operacao", imovel: "400.000,00", financ: "320.000,00", renda: "15.000,00" };
const BANCO: S = { ...OPERACAO, secao: "banco", banco: "CAIXA" };
const CALCULADO: S = { ...BANCO, calculado: true };

const pct = (n: number) => `${n.toFixed(1).replace(".", ",")}%`;

/** A form section on the phone: its title always shows, its fields open only while it is the one being filled. */
function SecaoFormulario({ titulo, alvo, aberta, resumo, children }: { titulo: string; alvo: string; aberta: boolean; resumo?: string; children: ReactNode }) {
  return (
    <section className="gcg-panel gcg-acc">
      <div className="flex items-center justify-between gap-3" data-target={alvo} data-cursor="pointer">
        <h4 className="gcg-panel-title">{titulo}</h4>
        <span className="gcg-in gcg-muted truncate" data-on={(!aberta && resumo) || undefined}>{resumo}</span>
      </div>
      <Collapse open={aberta}>
        <div className="flex flex-col gap-2.5 pt-2.5">{children}</div>
      </Collapse>
    </section>
  );
}

function Formulario({ s, layout }: { s: S; layout: Layout }) {
  const money = <span className="gcg-muted">R$</span>;
  const camposCliente = (
    <>
      <Field label="Nome ou processo" value={s.nome} focused={s.foco === "nome"} box={{ "data-target": "nome" }} />
      <Field label="Data de nascimento" value={s.nasc} placeholder="dd/mm/aaaa" focused={s.foco === "nasc"} box={{ "data-target": "nasc" }} />
    </>
  );
  const camposOperacao = (
    <>
      <Field label="Valor do imóvel" value={s.imovel} leading={money} focused={s.foco === "imovel"} box={{ "data-target": "imovel" }} />
      <Field label="Valor do financiamento" value={s.financ} leading={money} focused={s.foco === "financ"} box={{ "data-target": "financ" }} />
      <Field label="Renda bruta familiar" value={s.renda} leading={money} focused={s.foco === "renda"} box={{ "data-target": "renda" }} />
    </>
  );
  const camposBanco = (
    <>
      <Choice label="Banco" value={s.banco} target="banco" open={s.menu} options={["CAIXA", "Itaú", "Bradesco", "Santander"]} targets={["caixa"]} />
      <div className="flex items-center justify-between">
        <span className="ss-field__label">Sistema</span>
        <Segmented items={["SAC", "PRICE"]} value={0} />
      </div>
    </>
  );
  if (layout === "compact") {
    return (
      <div className="flex flex-col gap-3">
        <SecaoFormulario titulo="Cliente" alvo="secao-cliente" aberta={s.secao === "cliente"} resumo={s.nome}>{camposCliente}</SecaoFormulario>
        <SecaoFormulario titulo="Operação" alvo="secao-operacao" aberta={s.secao === "operacao"} resumo={s.financ && `R$ ${s.financ}`}>{camposOperacao}</SecaoFormulario>
        <SecaoFormulario titulo="Banco e sistema" alvo="secao-banco" aberta={s.secao === "banco"} resumo={s.banco && `${s.banco}, SAC`}>{camposBanco}</SecaoFormulario>
      </div>
    );
  }
  return (
    <Cols layout={layout} wide="minmax(0, 1fr) minmax(0, 1fr)" className="items-start">
      <div className="flex flex-col gap-3">
        <Panel title="Cliente">{camposCliente}</Panel>
        <Panel title="Banco e sistema" className="gcg-over">{camposBanco}</Panel>
      </div>
      <Panel title="Operação">{camposOperacao}</Panel>
    </Cols>
  );
}

function Resultado({ s }: { s: S }) {
  return (
    <div className="flex flex-col gap-3">
      <Panel title="CAIXA, SAC, 30 anos">
        <div className="gcg-facts">
          <Fact label="Primeira parcela" strong>
            <Count value={s.calculado ? 3560.11 : 0} format={brl} />
          </Fact>
          <Fact label="Última parcela">
            <Count value={s.calculado ? 896.31 : 0} format={brl} />
          </Fact>
          <Fact label="Taxa anual">10,49%</Fact>
          <Fact label="LTV">
            <Count value={s.calculado ? 80 : 0} format={(n) => `${Math.round(n)}%`} />
          </Fact>
          <Fact label="Comprometimento de renda">
            <Count value={s.calculado ? 23.7 : 0} format={pct} />
          </Fact>
          <Fact label="Taxa mensal">0,835%</Fact>
        </div>
      </Panel>
      <Panel title="Resumo da simulação">
        <Bar w="88%" h={6} tone={2} />
        <Bar w="72%" h={6} tone={2} />
        <Bar w="80%" h={6} tone={2} />
        <Bar w="46%" h={6} tone={2} />
      </Panel>
    </div>
  );
}

/** SAC, R$ 320 mil em 360 meses: amortização fixa de R$ 888,89 e juros sobre o saldo. */
const PARCELAS: [string, number, number][] = [
  ["1", 3560.11, 319111.11],
  ["2", 3552.72, 318222.22],
  ["3", 3545.3, 317333.33],
];

function Planilha({ layout }: { layout: Layout }) {
  const compact = layout === "compact";
  return (
    <div className="flex flex-col gap-3">
      <Panel title="Contrato">
        <div className={compact ? "grid grid-cols-2 gap-3" : "grid grid-cols-3 gap-3"}>
          <div className={compact ? "col-span-2" : undefined}>
            <Field label="Valor financiado" value="320.000,00" leading={<span className="gcg-muted">R$</span>} />
          </div>
          <Field label="Prazo em meses" value="360" />
          <Field label="Taxa anual efetiva" value="10,49" trailing={<span className="gcg-muted">%</span>} />
        </div>
      </Panel>
      <Panel title="Parcelas">
        <div className="gcg-table gcg-table-3">
          <span className="gcg-th">Mês</span>
          <span className="gcg-th gcg-num">Parcela</span>
          <span className="gcg-th gcg-num">Saldo devedor</span>
          {PARCELAS.map(([mes, parcela, saldo]) => (
            <span key={mes} className="contents">
              <span>{mes}</span>
              <span className="gcg-num">{brl(parcela)}</span>
              <span className="gcg-num">{brl(saldo)}</span>
            </span>
          ))}
          {[0, 1].map((i) => (
            <span key={i} className="contents">
              <span className="gcg-bar-cell" /><span className="gcg-bar-cell" /><span className="gcg-bar-cell" />
            </span>
          ))}
        </div>
      </Panel>
    </div>
  );
}

/** On the phone the next section opens from its title; side by side it is already open. */
async function abrir(a: Act<S>, secao: Secao) {
  if (a.rect(`secao-${secao}`).width > 0) {
    await a.click(`secao-${secao}`);
    await a.set({ secao });
    await a.wait(550);
  } else {
    await a.set({ secao });
  }
}

export const simulationDemo: DemoDef<S> = {
  height: { wide: 446, compact: 446 },
  poster: CALCULADO,
  render: (s, layout) => (
    <Hub
      module={s.enviado ? "Planilha de Amortização" : "Simulação de Financiamento"}
      title={s.enviado ? "Amortização" : "Simulação"}
      layout={layout}
      actions={
        !s.enviado && (
          <>
            {layout === "wide" && (
              <Button size="small" data-target="enviar" data-cursor="pointer">Enviar para Amortização</Button>
            )}
            <Button size="small" variant="primary" data-target="calcular" data-cursor="pointer">Calcular Simulação</Button>
          </>
        )
      }
    >
      <Stack
        value={s.enviado ? "planilha" : s.calculado ? "resultado" : "form"}
        states={{ form: <Formulario s={s} layout={layout} />, resultado: <Resultado s={s} />, planilha: <Planilha layout={layout} /> }}
      />
    </Hub>
  ),
  steps: {
    "simulation-1": {
      start: S0,
      script: async (a) => {
        for (const [campo, texto] of [["nome", "Cliente Exemplo"], ["nasc", "10/05/1985"]] as const) {
          await a.click(campo);
          await a.set({ foco: campo });
          await a.type(campo, texto, { interval: 55 });
        }
        await a.set({ foco: "" });
        await a.wait(300);
      }
    },
    "simulation-2": {
      start: CLIENTE,
      script: async (a) => {
        await abrir(a, "operacao");
        for (const [campo, texto] of [["imovel", "400.000,00"], ["financ", "320.000,00"], ["renda", "15.000,00"]] as const) {
          await a.click(campo);
          await a.set({ foco: campo });
          await a.type(campo, texto, { interval: 55 });
        }
        await a.set({ foco: "" });
        await a.wait(300);
      }
    },
    "simulation-3": {
      start: OPERACAO,
      script: async (a) => {
        await abrir(a, "banco");
        await a.click("banco");
        await a.set({ menu: true });
        await a.wait(400);
        await a.click("caixa");
        await a.set({ menu: false, banco: "CAIXA" });
        await a.wait(700);
      }
    },
    "simulation-4": {
      start: BANCO,
      script: async (a) => {
        await a.click("calcular");
        await a.set({ calculado: true });
        await a.wait(2000);
      }
    },
    "simulation-5": {
      start: CALCULADO,
      script: async (a) => {
        if (a.rect("enviar").width === 0) {
          await a.wait(600);
          return;
        }
        await a.click("enviar");
        await a.set({ enviado: true });
        await a.wait(2000);
      }
    }
  }
};
