import { Button, Check, Roll } from "../../../stageshow";
import { Choice, Hub, Panel, Stack } from "./hub";
import type { DemoDef } from "./types";

type S = {
  menu: "" | "participante" | "pessoa" | "fgts";
  participante: string;
  pessoa: string;
  perfil: boolean;
  fgts: string;
  gerado: boolean;
  recebidos: number;
  copiado: boolean;
};

const S0: S = { menu: "", participante: "", pessoa: "", perfil: false, fgts: "Não", gerado: false, recebidos: 0, copiado: false };
const FORM: S = { ...S0, participante: "Comprador", pessoa: "Pessoa física", perfil: true };
const PRONTO: S = { ...FORM, fgts: "Sim" };
const GERADO: S = { ...PRONTO, gerado: true };

const DOCS = ["RG/CNH", "Comprovante de endereço", "Certidão de casamento", "CTPS Digital", "PIS"];

function Form({ s }: { s: S }) {
  return (
    <Panel>
      <Choice
        label="Participante"
        value={s.participante}
        target="participante"
        open={s.menu === "participante"}
        options={["Comprador", "Vendedor"]}
        targets={["comprador", undefined]}
      />
      <Choice
        label="Tipo de pessoa"
        value={s.pessoa}
        target="pessoa"
        open={s.menu === "pessoa"}
        options={["Pessoa física", "Pessoa jurídica"]}
        targets={["pf", undefined]}
      />
      <div className="flex flex-col gap-1.5">
        <span className="ss-field__label">Perfil</span>
        <span className="gcg-radio" data-on={s.perfil || undefined} data-target="clt" data-cursor="pointer">Empregado CLT</span>
        <span className="gcg-radio">Profissional autônomo</span>
      </div>
      <Choice label="Usa FGTS?" value={s.fgts} target="fgts" open={s.menu === "fgts"} options={["Não", "Sim"]} targets={[undefined, "fgts-sim"]} />
    </Panel>
  );
}

function Result({ s }: { s: S }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="gcg-warn">
        <strong>Atenção</strong>
        <span>Enviar apenas holerites mensais.</span>
        <span data-danger>Não enviar holerite de adiantamento.</span>
        <span data-danger>O extrato de FGTS é obrigatório.</span>
      </div>
      <Panel>
        <div className="flex items-baseline">
          <h4 className="gcg-panel-title">Documentos pessoais</h4>
          <span className="gcg-count">
            <Roll>{`${s.recebidos}/5`}</Roll>
          </span>
        </div>
        <div>
          {DOCS.map((doc, i) => (
            <div key={doc} className="gcg-item" data-done={i < s.recebidos || undefined} data-target={`doc-${i}`} data-cursor="pointer">
              <Check on={i < s.recebidos} size={14} />
              <span className="gcg-item-label">{doc}</span>
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}

export const checklistDemo: DemoDef<S> = {
  height: { wide: 420, compact: 408 },
  poster: { ...GERADO, recebidos: 2, copiado: true },
  render: (s, layout) => (
    <Hub
      module="Checklist documental"
      layout={layout}
      actions={
        <>
          {layout === "wide" && (
            <Button size="small" data-target="copiar" data-cursor="pointer">
              <Roll variant="fade">{s.copiado ? "Mensagem copiada" : "Copiar mensagem"}</Roll>
            </Button>
          )}
          <Button size="small" variant="primary" data-target="gerar" data-cursor="pointer">
            Gerar checklist
          </Button>
        </>
      }
    >
      {layout === "wide" ? (
        <div className="grid grid-cols-[210px_1fr] items-start gap-3">
          <Form s={s} />
          <Stack
            value={s.gerado ? "result" : "empty"}
            states={{
              empty: <Panel><span className="gcg-muted">Escolha participante, tipo de pessoa e perfil, depois clique em Gerar checklist.</span></Panel>,
              result: <Result s={s} />
            }}
          />
        </div>
      ) : (
        <Stack value={s.gerado ? "result" : "form"} states={{ form: <Form s={s} />, result: <Result s={s} /> }} />
      )}
    </Hub>
  ),
  steps: {
    "checklist-1": {
      start: S0,
      script: async (a) => {
        await a.click("participante");
        await a.set({ menu: "participante" });
        await a.wait(350);
        await a.click("comprador");
        await a.set({ menu: "", participante: "Comprador" });
        await a.wait(300);
        await a.click("pessoa");
        await a.set({ menu: "pessoa" });
        await a.wait(350);
        await a.click("pf");
        await a.set({ menu: "", pessoa: "Pessoa física" });
        await a.wait(300);
        await a.click("clt");
        await a.set({ perfil: true });
        await a.wait(700);
      }
    },
    "checklist-2": {
      start: FORM,
      script: async (a) => {
        await a.click("fgts");
        await a.set({ menu: "fgts" });
        await a.wait(350);
        await a.click("fgts-sim");
        await a.set({ menu: "", fgts: "Sim" });
        await a.wait(700);
      }
    },
    "checklist-3": {
      start: PRONTO,
      script: async (a) => {
        await a.click("gerar");
        await a.set({ gerado: true });
        await a.wait(1600);
      }
    },
    "checklist-4": {
      start: GERADO,
      script: async (a) => {
        await a.click("doc-0");
        await a.set({ recebidos: 1 });
        await a.wait(400);
        await a.click("doc-1");
        await a.set({ recebidos: 2 });
        await a.wait(900);
      }
    },
    "checklist-5": {
      start: { ...GERADO, recebidos: 2 },
      script: async (a) => {
        if (a.rect("copiar").width === 0) {
          await a.wait(600);
          return;
        }
        await a.click("copiar");
        await a.set({ copiado: true });
        await a.wait(2200);
      }
    }
  }
};
