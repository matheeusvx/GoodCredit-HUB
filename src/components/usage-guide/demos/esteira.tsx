import { Badge, Bar, Button, Collapse, Field, Tabs } from "../../../stageshow";
import { Fact, Hub } from "./hub";
import type { DemoDef } from "./types";

type S = { fila: number; ficha: boolean; form: boolean; foco: boolean; acao: string; amanha: boolean; salvo: boolean };

const S0: S = { fila: 0, ficha: false, form: false, foco: false, acao: "", amanha: false, salvo: false };
const HOJE: S = { ...S0, fila: 1 };
const FICHA: S = { ...HOJE, ficha: true };
const PRONTO: S = { ...FICHA, form: true, acao: "Confirmar envio dos documentos", amanha: true };

const OUTROS = [
  { w: 96, etapa: "Engenharia" },
  { w: 112, etapa: "Crédito" },
  { w: 84, etapa: "FGTS" },
  { w: 104, etapa: "Jurídico" },
  { w: 90, etapa: "Prospecção" },
  { w: 118, etapa: "Crédito" }
];

function Lista({ s }: { s: S }) {
  return (
    <div className="gcg-panel gcg-list">
      <Collapse open={!s.salvo}>
        <div className="gcg-row" data-target="ana" data-cursor="pointer" data-selected={s.ficha || undefined}>
          <span className="gcg-row-name">Ana Ribeiro</span>
          <span className="gcg-muted">Crédito</span>
          <Badge tone={s.fila === 0 ? "danger" : "accent"}>{s.fila === 0 ? "Atrasado há 2 dias" : "Hoje"}</Badge>
        </div>
      </Collapse>
      {OUTROS.map((o) => (
        <div key={o.w} className="gcg-row">
          <Bar w={o.w} h={6} tone={4} />
          <span className="gcg-muted">{o.etapa}</span>
          <Bar w={52} h={14} r={7} tone={2} />
        </div>
      ))}
    </div>
  );
}

function Ficha({ s }: { s: S }) {
  return (
    <aside className="gcg-drawer" data-on={(s.ficha && !s.salvo) || undefined}>
      <h4 className="gcg-panel-title">Ana Ribeiro</h4>
      <div className="grid grid-cols-2 gap-2">
        <Fact label="Etapa">Crédito</Fact>
        <Fact label="Último contato">12/12</Fact>
      </div>
      <Collapse open={!s.form}>
        <div className="flex gap-2 pt-1">
          <Button size="small" variant="primary" data-target="registrar" data-cursor="pointer">Registrar contato</Button>
          <Button size="small">Não atendeu</Button>
        </div>
      </Collapse>
      <Collapse open={s.form}>
        <div className="flex flex-col gap-2.5 pt-1">
          <Field label="Próxima ação" value={s.acao} focused={s.foco} box={{ "data-target": "acao" }} />
          <div className="flex flex-col gap-1.5">
            <span className="ss-field__label">Data do retorno</span>
            <div className="flex gap-1.5">
              <span className="gcg-chip">Hoje</span>
              <span className="gcg-chip" data-on={s.amanha || undefined} data-target="amanha" data-cursor="pointer">Amanhã</span>
              <span className="gcg-chip">+2 dias</span>
              <span className="gcg-chip">+7 dias</span>
            </div>
          </div>
          <div>
            <Button size="small" variant="primary" data-target="salvar" data-cursor="pointer">Salvar</Button>
          </div>
        </div>
      </Collapse>
    </aside>
  );
}

export const esteiraDemo: DemoDef<S> = {
  height: { wide: 400, compact: 420 },
  poster: { ...PRONTO, form: false, ficha: false, salvo: true },
  render: (s, layout) => (
    <Hub module="Esteira de Atendimento" layout={layout}>
      <div className="flex flex-col gap-3">
        <Tabs items={["Atrasados", "Hoje", "Próximos", "Sem retorno"]} value={s.fila} targets={[undefined, "hoje"]} />
        <Collapse open={s.salvo}>
          <div className="gcg-note">Retorno agendado para amanhã. Ana Ribeiro volta à fila Hoje nessa data.</div>
        </Collapse>
        <Lista s={s} />
      </div>
      <Ficha s={s} />
    </Hub>
  ),
  steps: {
    "esteira-1": {
      start: S0,
      script: async (a) => {
        await a.wait(500);
        await a.click("hoje");
        await a.set({ fila: 1 });
        await a.wait(900);
      }
    },
    "esteira-2": {
      start: HOJE,
      script: async (a) => {
        await a.click("ana");
        await a.set({ ficha: true });
        await a.wait(1300);
      }
    },
    "esteira-3": {
      start: FICHA,
      script: async (a) => {
        await a.click("registrar");
        await a.set({ form: true });
        await a.wait(500);
        await a.click("acao");
        await a.set({ foco: true });
        await a.type("acao", "Confirmar envio dos documentos", { interval: 38 });
        await a.set({ foco: false });
        await a.click("amanha");
        await a.set({ amanha: true });
        await a.wait(700);
      }
    },
    "esteira-4": {
      start: PRONTO,
      script: async (a) => {
        await a.click("salvar");
        await a.set({ salvo: true });
        await a.wait(2200);
      }
    }
  }
};
