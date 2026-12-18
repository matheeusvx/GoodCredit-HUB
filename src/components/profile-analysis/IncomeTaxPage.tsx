import { downloadIncomeTaxPdf, money, taxSections, type TaxSection } from "../../lib/profile-analysis/incomeTaxReport";
import { ReportDownload } from "./ReportDownload";
import { ProfilePdfPage } from "./ProfilePdfPage";
import { parseIncomeTax, type IncomeTaxAnalysis } from "../../lib/profile-analysis/incomeTax";
import { StatTile } from "../ui/StatTile";

function Amounts({ title, page, rows }: TaxSection) {
  return (
    <section className="surface p-5">
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h3 className="font-bold text-ink">{title}</h3>
        {page && <span className="shrink-0 text-xs text-ink-muted">Pág. {page}</span>}
      </div>
      <dl className="divide-y divide-slate-100 text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="flex flex-wrap justify-between gap-2 py-2">
            <dt className="text-ink-soft">{label}</dt>
            <dd className="font-medium tabular-nums text-ink">{money(value)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function IncomeTaxResult({ data, clientName }: { data: IncomeTaxAnalysis; clientName?: string }) {
  const [taxable, other, adjustment, ...balances] = taxSections(data);
  return (
    <>
      <section className="surface p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="font-bold text-ink">{data.name || "Nome não identificado"} · CPF {data.cpf || "—"}</h2>
          <ReportDownload download={() => downloadIncomeTaxPdf(data, clientName)} />
        </div>
        <p className="mt-1 text-sm text-ink-muted">
          Exercício {data.exercise} · Ano-calendário {data.year} · {data.regime || "Regime —"} · Dependentes {data.dependents ?? "—"}
        </p>
        {data.warnings.map(text => <p key={text} role="alert" className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{text}</p>)}
      </section>
      <div className="grid gap-4 md:grid-cols-2">
        <StatTile label="Média mensal do titular" value={money(data.monthly)} tone="green" emphasis detail="Pessoa jurídica e pessoa física/exterior, divididas por 12" />
        <StatTile label="Tributáveis anuais da declaração" value={money(data.total)} detail={`Inclui dependentes, acumulados e atividade rural · Pág. ${data.summaryPage}`} />
      </div>
      <p className="text-sm text-ink-muted">A média usa apenas os dois primeiros itens abaixo. Confira a recorrência dos rendimentos antes de usá-la na análise de crédito.</p>
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Amounts {...taxable} />
        <div className="grid gap-5">
          <Amounts {...other} />
          <Amounts {...adjustment} />
        </div>
        {balances.map(section => <Amounts key={section.title} {...section} />)}
      </div>
    </>
  );
}

export function IncomeTaxPage({ onBack }: { onBack: () => void }) {
  return <ProfilePdfPage onBack={onBack} title="Imposto de Renda"
    description="Confira os rendimentos, o patrimônio e o ajuste anual da declaração de IRPF."
    fileTitle="Declaração de ajuste anual completa" instruction="Um PDF pesquisável ou digitalizado por vez, processado no seu navegador."
    parse={parseIncomeTax} Result={IncomeTaxResult} />;
}
