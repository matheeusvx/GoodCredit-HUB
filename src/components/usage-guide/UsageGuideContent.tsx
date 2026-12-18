import type { ReactNode } from "react";
import type { UsageGuide, UsageGuideDestination } from "../../types/usageGuide";
import { GuideDemo } from "./GuideDemo";
import { guideDemos } from "./demos";

type Feedback = "instructions" | "link" | null;

interface Props {
  guide: UsageGuide;
  feedback: Feedback;
  onCopyInstructions: () => void;
  onCopyLink: () => void;
  onOpenModule: (destination: UsageGuideDestination) => void;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t border-slate-200 px-5 py-6 sm:px-6">
      <h3 className="text-base font-bold text-ink">{title}</h3>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function List({ items }: { items: string[] }) {
  return (
    <ul className="list-disc space-y-1.5 pl-5 text-sm leading-6 text-slate-700 marker:text-slate-400">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

function Terms({ items }: { items: Array<{ title: string; description: string; note?: string }> }) {
  return (
    <dl className="divide-y divide-slate-100">
      {items.map((item) => (
        <div key={item.title} className="grid gap-1 py-3 first:pt-0 last:pb-0 md:grid-cols-[minmax(0,0.38fr)_minmax(0,1fr)] md:gap-6">
          <dt className="text-sm font-semibold text-ink">
            {item.title}
            {item.note && <span className="ml-2 text-xs font-normal text-ink-muted">{item.note}</span>}
          </dt>
          <dd className="text-sm leading-6 text-slate-600">{item.description}</dd>
        </div>
      ))}
    </dl>
  );
}

export function UsageGuideContent({ guide, feedback, onCopyInstructions, onCopyLink, onOpenModule }: Props) {
  const demo = guideDemos[guide.id];

  return (
    <article id={guide.anchor} className="scroll-mt-5 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm" aria-labelledby={`${guide.anchor}-title`}>
      <header className="flex flex-col gap-4 px-5 py-6 sm:px-6">
        <div className="max-w-3xl">
          <h2 id={`${guide.anchor}-title`} className="text-xl font-bold text-ink sm:text-2xl">{guide.title}</h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">{guide.purpose}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={onCopyInstructions} className="btn-muted">
            {feedback === "instructions" ? "Instruções copiadas" : "Copiar instruções"}
          </button>
          <button type="button" onClick={onCopyLink} className="btn-muted">
            {feedback === "link" ? "Link copiado" : "Copiar link"}
          </button>
          <button type="button" onClick={() => onOpenModule(guide.destination)} className="btn-primary">
            Abrir {guide.title}
          </button>
        </div>
      </header>

      <Section title="Passo a passo">
        {demo ? (
          <GuideDemo steps={guide.steps} demo={demo} />
        ) : (
          <ol className="list-decimal space-y-2 pl-5 text-sm leading-6 text-slate-700">
            {guide.steps.map((step) => (
              <li key={step.id}>
                <span className="font-semibold text-ink">{step.title}.</span> {step.description}
              </li>
            ))}
          </ol>
        )}
      </Section>

      <Section title="Quando usar">
        <List items={guide.whenToUse} />
      </Section>

      <Section title="Informações necessárias">
        <Terms items={guide.requiredInformation.map((field) => ({
          title: field.name,
          note: field.required ? "obrigatório" : undefined,
          description: field.example ? `${field.description} Exemplo: ${field.example}.` : field.description
        }))} />
      </Section>

      <Section title="Como ler o resultado">
        <Terms items={guide.results} />
      </Section>

      <Section title="Ações">
        <Terms items={guide.actions} />
      </Section>

      <Section title="Cuidados">
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3">
          <ul className="list-disc space-y-1.5 pl-5 text-sm leading-6 text-amber-950 marker:text-amber-500">
            {guide.cautions.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      </Section>

      <Section title="Erros comuns">
        <List items={guide.commonMistakes} />
      </Section>
    </article>
  );
}
