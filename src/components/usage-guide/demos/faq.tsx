import { Bar, Button, Collapse, Field } from "../../../stageshow";
import { Hub, Panel } from "./hub";
import type { DemoDef } from "./types";

type S = { foco: boolean; busca: string; aberta: boolean; copiado: boolean };

const S0: S = { foco: false, busca: "", aberta: false, copiado: false };
const BUSCOU: S = { ...S0, busca: "renda" };
const ABERTA: S = { ...BUSCOU, aberta: true };

const OUTRAS = [148, 196, 172];

export const faqDemo: DemoDef<S> = {
  height: { wide: 400, compact: 400 },
  poster: { ...ABERTA, copiado: true },
  render: (s, layout) => {
    const filtrou = s.busca.length >= 3;
    return (
      <Hub module="FAQ de Atendimento" layout={layout}>
        <div className="flex flex-col gap-3">
          <div className="flex items-end justify-between gap-3">
            <div className="w-[230px]">
              <Field value={s.busca} placeholder="Pesquisar pergunta ou assunto" focused={s.foco} box={{ "data-target": "busca" }} />
            </div>
            <span className="gcg-muted whitespace-nowrap">{filtrou ? "4 perguntas" : "50 perguntas"}</span>
          </div>
          <Panel>
            <div className="gcg-faq" data-target="pergunta" data-cursor="pointer">
              <span className="gcg-faq-n">12</span>
              <span className="font-semibold">Quantas pessoas podem compor renda em um financiamento?</span>
            </div>
            <Collapse open={s.aberta}>
              <div className="flex flex-col gap-2 pb-1 pl-7">
                <Bar w="92%" h={6} tone={2} />
                <Bar w="80%" h={6} tone={2} />
                <Bar w="56%" h={6} tone={2} />
                <div className="flex gap-2 pt-1">
                  <Button size="small" data-target="copiar" data-cursor="pointer">{s.copiado ? "Resposta copiada" : "Copiar resposta"}</Button>
                  <Button size="small">Copiar link</Button>
                </div>
              </div>
            </Collapse>
            {OUTRAS.map((w, i) => (
              <div key={w} className="gcg-faq">
                <span className="gcg-faq-n">{[18, 23, 31][i]}</span>
                <Bar w={w} h={6} tone={4} />
              </div>
            ))}
          </Panel>
        </div>
      </Hub>
    );
  },
  steps: {
    "faq-1": {
      start: S0,
      script: async (a) => {
        await a.click("busca");
        await a.set({ foco: true });
        await a.type("busca", "renda", { interval: 110 });
        await a.set({ foco: false });
        await a.wait(900);
      }
    },
    "faq-2": {
      start: BUSCOU,
      script: async (a) => {
        await a.click("pergunta");
        await a.set({ aberta: true });
        await a.wait(1400);
      }
    },
    "faq-3": {
      start: ABERTA,
      script: async (a) => {
        await a.click("copiar");
        await a.set({ copiado: true });
        await a.wait(1800);
      }
    }
  }
};
