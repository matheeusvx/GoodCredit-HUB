import { Bar, Button, Collapse, Count, Field, Menu, Popover, type Layout } from "../../../stageshow";
import { Cols, Fact, Hub, Panel, Stack } from "./hub";
import type { DemoDef } from "./types";

type Status = "Pendente" | "Conforme" | "Com pendência";
type S = { tela: "lista" | "editor"; foco: "" | "nome" | "obs"; nome: string; status: Status[]; menu: boolean; obs: string };

const ITENS = ["Verificar Carta FGTS, 3 anos", "Atualizar PF3", "Análise de Matrícula", "Confirmar IQ"];
const S0: S = { tela: "lista", foco: "", nome: "", status: ["Pendente", "Pendente", "Pendente", "Pendente"], menu: false, obs: "" };
const EDITOR: S = { ...S0, tela: "editor", nome: "Maria Silva" };
const MARCADO: S = { ...EDITOR, status: ["Conforme", "Conforme", "Pendente", "Pendente"] };
const PENDENCIA: S = { ...MARCADO, status: ["Conforme", "Conforme", "Com pendência", "Pendente"], obs: "Matrícula com mais de 30 dias" };

const conformes = (s: S) => s.status.filter((x) => x === "Conforme").length;

function Lista() {
  return (
    <Panel>
      <div className="flex items-center justify-between">
        <h4 className="gcg-panel-title">Checklists</h4>
        <Button size="small" variant="primary" data-target="novo" data-cursor="pointer">Novo checklist</Button>
      </div>
      {[120, 96, 140].map((w) => (
        <div key={w} className="gcg-row">
          <Bar w={w} h={6} tone={4} />
          <Bar w={60} h={6} tone={2} />
          <Bar w={44} h={14} r={7} tone={2} />
        </div>
      ))}
    </Panel>
  );
}

function Editor({ s, layout }: { s: S; layout: Layout }) {
  return (
    <Cols layout={layout} wide="minmax(0, 1fr) 180px" className="items-start">
      <Panel>
        <Field label="Nome do cliente" value={s.nome} focused={s.foco === "nome"} box={{ "data-target": "nome" }} />
        <div>
          {ITENS.map((item, i) => (
            <div key={item}>
              <div className="gcg-item gcg-item-status">
                <span className="gcg-box" data-on={s.status[i] === "Conforme" || undefined} data-target={`item-${i}`} data-cursor="pointer" />
                <span className="gcg-item-label">{item}</span>
                <span className="gcg-choice">
                  <span className="gcg-status" data-tone={s.status[i]} data-target={i === 2 ? "status-2" : undefined} data-cursor="pointer">
                    {s.status[i]}
                  </span>
                  {i === 2 && (
                    <Popover show={s.menu} origin="top right" className="gcg-pop gcg-pop-menu">
                      <Menu items={["Pendente", "Conforme", "Com pendência", "Não se aplica"]} targets={[undefined, undefined, "pendencia"]} />
                    </Popover>
                  )}
                </span>
              </div>
              {i === 2 && (
                <Collapse open={s.status[2] === "Com pendência"}>
                  <div className="gcg-obs">
                    <Field value={s.obs} placeholder="Descreva a pendência" focused={s.foco === "obs"} box={{ "data-target": "obs" }} />
                  </div>
                </Collapse>
              )}
            </div>
          ))}
        </div>
      </Panel>
      <Panel title="Progresso">
        <div className={layout === "compact" ? "grid grid-cols-2 gap-3" : "flex flex-col gap-2.5"}>
          <Fact label="Conformes" strong>
            <Count value={conformes(s)} /> de 21
          </Fact>
          <Fact label="Com pendência">
            <Count value={s.status.filter((x) => x === "Com pendência").length} />
          </Fact>
        </div>
        <div className="gcg-meter"><span style={{ width: `${(conformes(s) / 21) * 100}%` }} /></div>
      </Panel>
    </Cols>
  );
}

export const complianceDemo: DemoDef<S> = {
  height: { wide: 374, compact: 474 },
  poster: PENDENCIA,
  render: (s, layout) => (
    <Hub module="Checklist de Conformidade" layout={layout}>
      <Stack value={s.tela} states={{ lista: <Lista />, editor: <Editor s={s} layout={layout} /> }} />
    </Hub>
  ),
  steps: {
    "compliance-1": {
      start: S0,
      script: async (a) => {
        await a.click("novo");
        await a.set({ tela: "editor" });
        await a.wait(500);
        await a.click("nome");
        await a.set({ foco: "nome" });
        await a.type("nome", "Maria Silva", { interval: 70 });
        await a.set({ foco: "" });
        await a.wait(400);
      }
    },
    "compliance-2": {
      start: EDITOR,
      script: async (a) => {
        await a.click("item-0");
        await a.set({ status: ["Conforme", "Pendente", "Pendente", "Pendente"] });
        await a.wait(300);
        await a.click("item-1");
        await a.set({ status: MARCADO.status });
        await a.wait(800);
      }
    },
    "compliance-3": {
      start: MARCADO,
      script: async (a) => {
        await a.click("status-2");
        await a.set({ menu: true });
        await a.wait(400);
        await a.click("pendencia");
        await a.set({ menu: false, status: PENDENCIA.status });
        await a.wait(400);
        await a.click("obs");
        await a.set({ foco: "obs" });
        await a.type("obs", "Matrícula com mais de 30 dias", { interval: 45 });
        await a.set({ foco: "" });
        await a.wait(500);
      }
    },
    "compliance-4": {
      start: PENDENCIA,
      script: async (a) => {
        await a.wait(2000);
      }
    }
  }
};
