/**
 * Ambiente de demonstração da Esteira. Este módulo só é carregado por importação dinâmica quando
 * import.meta.env.DEV e VITE_RAUZEE_DEMO=true; a compilação de produção não o inclui.
 */
import { ArrowRightLeft, FlaskConical, RotateCcw, UsersRound } from "lucide-react";
import { useMemo, useState } from "react";
import type { EsteiraItem } from "../../../types/esteira";
import { createDemoController, DEMO_SCENARIOS, type DemoScenario } from "../../../lib/esteira/demo/demoClient";
import { DEMO_OUTSIDER_ID } from "../../../lib/esteira/demo/profiles";
import { stepDisplayName } from "../../../lib/esteira/contract";
import { EsteiraWorkspace } from "../EsteiraWorkspace";

const UNASSIGNED_STEP = "sem-responsavel";

export default function EsteiraDemo() {
  const controller = useMemo(() => createDemoController(), []);
  const [profileId, setProfileId] = useState(controller.getProfile().id);
  const [scenario, setScenario] = useState<DemoScenario>("normal");
  const [signal, setSignal] = useState(0);
  const bump = () => setSignal((value) => value + 1);

  const banner = (
    <div className="border-b border-goodgreen-100 bg-goodgreen-50/70">
      <div className="flex w-full flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2 sm:px-4">
        <span className="inline-flex items-center gap-1.5 rounded-md bg-goodgreen-800 px-2 py-1 text-xs font-semibold text-white">
          <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
          Demonstração · dados fictícios
        </span>
        <span className="sr-only">Alterações ficam só nesta aba e não são gravadas.</span>
        <label className="flex items-center gap-2 text-[13px] text-goodgreen-900">
          <UsersRound className="hidden h-4 w-4 text-goodgreen-600 sm:block" aria-hidden="true" />
          <span className="sr-only font-medium sm:not-sr-only">Ver como</span>
          <select
            value={profileId}
            onChange={(event) => {
              controller.setProfile(event.target.value);
              setProfileId(event.target.value);
              bump();
            }}
            className="h-8 rounded-md border border-goodgreen-200 bg-white pl-2 text-[13px] text-ink outline-none focus:ring-2 focus:ring-goodgreen-200"
          >
            {controller.profiles.map((profile) => (
              <option key={profile.id} value={profile.id}>{profile.name} · {profile.role}</option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 text-[13px] text-goodgreen-900">
          <span className="sr-only font-medium sm:not-sr-only">Cenário</span>
          <select
            value={scenario}
            onChange={(event) => {
              const next = event.target.value as DemoScenario;
              controller.setScenario(next);
              setScenario(next);
              bump();
            }}
            className="h-8 rounded-md border border-goodgreen-200 bg-white pl-2 text-[13px] text-ink outline-none focus:ring-2 focus:ring-goodgreen-200"
          >
            {DEMO_SCENARIOS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>
        <button
          type="button"
          onClick={() => {
            controller.reset();
            setScenario("normal");
            bump();
          }}
          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-goodgreen-200 bg-white px-2.5 text-[13px] font-medium text-goodgreen-800 outline-none hover:bg-goodgreen-50 focus-visible:ring-2 focus-visible:ring-goodgreen-200"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Restaurar amostra
        </button>
      </div>
    </div>
  );

  return (
    <EsteiraWorkspace
      client={controller.client}
      currentUserId={scenario === "forbidden" ? DEMO_OUTSIDER_ID : profileId}
      onSessionExpired={() => {
        controller.setScenario("normal");
        setScenario("normal");
        bump();
      }}
      reloadSignal={signal}
      banner={banner}
      demoTools={(item, reloadDetail, refreshList) => (
        <DemoItemTools
          item={item}
          steps={controller.steps.map((step) => ({ id: step.id, name: stepDisplayName(step.name) }))}
          onMove={(stepId) => {
            controller.moveStep(item.work_item_id, stepId === UNASSIGNED_STEP ? "99999" : stepId);
            refreshList();
            reloadDetail();
          }}
          onConcurrentEdit={() => {
            const author = controller.concurrentEdit(item.work_item_id);
            refreshList();
            return author;
          }}
        />
      )}
    />
  );
}

function DemoItemTools({
  item,
  steps,
  onMove,
  onConcurrentEdit
}: {
  item: EsteiraItem;
  steps: Array<{ id: string; name: string }>;
  onMove: (stepId: string) => void;
  onConcurrentEdit: () => string | null;
}) {
  const options = steps.filter((step) => step.id !== item.step_id);
  const [target, setTarget] = useState(options[0]?.id ?? "");
  const [message, setMessage] = useState<string | null>(null);
  return (
    <section aria-label="Simulações da demonstração" className="rounded-xl border border-dashed border-goodgreen-300 bg-goodgreen-50/50 p-4">
      <h3 className="flex items-center gap-1.5 font-sans tracking-normal text-sm font-bold text-goodgreen-900">
        <FlaskConical className="h-4 w-4" aria-hidden="true" />
        Simular o Rauzee (somente demonstração)
      </h3>
      <p className="mt-1 text-xs text-goodgreen-800/80">Reproduz uma carga em que o processo mudou de etapa. O Hub nunca edita a etapa.</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2 text-[13px] text-goodgreen-900">
          <span>Mover para</span>
          <select value={target} onChange={(event) => setTarget(event.target.value)} className="h-8 rounded-md border border-goodgreen-200 bg-white pl-2 text-[13px] text-ink">
            {options.map((step) => <option key={step.id} value={step.id}>{step.name}</option>)}
            <option value={UNASSIGNED_STEP}>Etapa sem responsável configurado</option>
          </select>
        </label>
        <button type="button" onClick={() => {
          setMessage(null);
          onMove(target);
        }} className="inline-flex h-8 items-center gap-1.5 rounded-md bg-goodgreen-700 px-2.5 text-[13px] font-semibold text-white hover:bg-goodgreen-800">
          <ArrowRightLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Aplicar mudança de etapa
        </button>
      </div>
      <div className="mt-3 border-t border-goodgreen-200/70 pt-3">
        <button type="button" onClick={() => {
          const author = onConcurrentEdit();
          setMessage(author
            ? `${author} reagendou este processo agora. A ficha aberta ainda mostra a versão anterior: registre uma ação para ver o conflito de versão.`
            : "Não foi possível simular a edição concorrente.");
        }} className="inline-flex h-8 items-center gap-1.5 rounded-md border border-goodgreen-200 bg-white px-2.5 text-[13px] font-medium text-goodgreen-800 hover:bg-goodgreen-50">
          Simular alteração por outra pessoa
        </button>
        {message && <p className="mt-2 text-xs text-goodgreen-900" role="status">{message}</p>}
      </div>
    </section>
  );
}
