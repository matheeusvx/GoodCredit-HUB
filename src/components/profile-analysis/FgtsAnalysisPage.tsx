import { Info } from "lucide-react";
import { useState } from "react";
import { groupFgts, parseFgts, type FgtsAnalysis } from "../../lib/profile-analysis/fgts";
import { balanceNote, buildFgtsGroupPdf, downloadFgtsPdf, fgtsTotals, money } from "../../lib/profile-analysis/fgtsReport";
import { StatTile } from "../ui/StatTile";
import { ProfilePdfPage } from "./ProfilePdfPage";
import { ReportDownload } from "./ReportDownload";

function History({ data }: { data: FgtsAnalysis }) {
  const [filter, setFilter] = useState("");
  const kinds = [...new Set(data.movements.map(m => m.kind))];
  const visible = data.movements.filter(m => !filter || (filter === "late" ? m.late : m.kind === filter));
  return (
    <section className="surface min-w-0 p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-bold text-ink">Histórico de movimentações ({visible.length})</h2>
        <select aria-label="Filtrar movimentações" className="rounded-lg border border-slate-200 p-2 text-sm"
          value={filter} onChange={e => setFilter(e.target.value)}>
          <option value="">Todas as movimentações</option>
          {kinds.map(kind => <option key={kind}>{kind}</option>)}
          {data.late > 0 && <option value="late">Depósitos em atraso</option>}
        </select>
      </div>
      <div className="max-h-[32rem] overflow-auto">
        <table className="w-full whitespace-nowrap text-left text-sm tabular-nums">
          <thead className="sticky top-0 bg-slate-50 text-xs text-ink-muted">
            <tr>
              <th className="p-3">Data</th><th className="p-3">Lançamento</th>
              <th className="p-3 text-right">Valor</th><th className="p-3 text-right">Saldo</th>
              <th className="p-3 text-right">Pág.</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {visible.map((m, i) => (
              <tr key={i} className={m.late ? "bg-amber-50" : ""}>
                <td className="p-3">{m.date}</td>
                <td className="p-3">
                  {m.label || "Descrição ilegível"}
                  {m.late && (
                    <button
                      type="button"
                      aria-label="Depósito em atraso"
                      className="group relative ml-1 inline-flex h-6 w-6 items-center justify-center rounded-full align-middle text-amber-700 focus-visible:ring-2 focus-visible:ring-amber-600"
                      onClick={event => event.currentTarget.focus()}
                      onKeyDown={event => { if (event.key === "Escape") event.currentTarget.blur(); }}
                    >
                      <Info size={14} aria-hidden="true" />
                      <span aria-hidden="true" className="pointer-events-none absolute right-full mr-1 hidden rounded-md bg-slate-800 px-2 py-1 text-xs text-white group-hover:block group-focus:block">
                        Depósito em atraso
                      </span>
                    </button>
                  )}
                </td>
                <td className={`p-3 text-right ${m.value < 0 ? "text-rose-700" : "text-goodgreen-700"}`}>{money(m.value)}</td>
                <td className="p-3 text-right font-medium">{money(m.balance)}</td>
                <td className="p-3 text-right text-ink-muted">{m.pageNumber}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function FgtsResult({ data, clientName }: { data: FgtsAnalysis; clientName?: string }) {
  return (
    <>
      <section className="surface p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-bold text-ink">{data.holder || "Titular não identificado"}</h2>
            <p className="mt-1 text-sm font-medium">{data.employer || "Empregador não identificado"}</p>
            <p className="mt-1 text-sm text-ink-muted">
              Admissão {data.admission || "—"} {data.departure && `· Afastamento ${data.departure}`} · Extrato emitido em {data.issued || "—"}
            </p>
          </div>
          <ReportDownload download={() => downloadFgtsPdf(data, clientName)} />
        </div>
        {data.warnings.map(text => <p key={text} role="alert" className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{text}</p>)}
      </section>
      <div className="grid gap-4 md:grid-cols-3">
        <StatTile label="Saldo do último lançamento" value={money(data.closing.balance)} detail={data.closing.date} tone="green" emphasis />
        <StatTile label="Valor para fins rescisórios" value={money(data.terminationBase)} detail="Informado no cabeçalho do extrato" />
        <StatTile label="Total de depósitos" value={money(data.deposits)} detail={`${data.depositCount} depósitos · ${data.periodCount} competências`} />
      </div>
      <p className="text-sm text-ink-muted">{balanceNote}</p>
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <section className="surface p-5">
          <h2 className="font-bold text-ink">Conferência do saldo</h2>
          <dl className="mt-3 divide-y divide-slate-100 text-sm">
            {fgtsTotals(data).map(([label, value]) => (
              <div key={label} className="flex flex-wrap justify-between gap-2 py-2">
                <dt>{label}</dt><dd className="font-medium tabular-nums">{money(value)}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section className="surface space-y-3 p-5 text-sm">
          <h2 className="text-base font-bold text-ink">{data.reconciled ? "Saldo conferido" : "Revisão necessária"}</h2>
          <p>{data.movements.length} lançamentos de {data.movements[0].date} a {data.closing.date} · {data.ocr ? "OCR local" : "Texto do PDF"}</p>
          <p className="font-semibold">Depósitos indicados em atraso ({data.late})</p>
          <p className="text-ink-muted">A contagem considera apenas os depósitos que o extrato identifica como atrasados. Cada competência é contada uma vez, mesmo quando há vários depósitos no mês de referência.</p>
        </section>
      </div>
      <History data={data} />
    </>
  );
}

function FgtsDocuments({ documents, failures, clientName }: { clientName: string; documents: FgtsAnalysis[]; failures: string[] }) {
  if (documents.length === 1 && !failures.length) return <FgtsResult clientName={clientName} data={documents[0]} />;
  return (
    <>
      {failures.length > 0 && (
        <section role="alert" className="rounded-lg bg-amber-50 p-4 text-sm text-amber-900">
          <h2 className="font-semibold">Arquivos fora da análise</h2>
          {failures.map((failure, i) => <p key={i} className="mt-1 break-words">{failure}</p>)}
        </section>
      )}
      {groupFgts(documents).map((group, i) => (
        <section key={i} className="space-y-3">
          <header className="surface p-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold text-ink">{group.accounts[0].holder || "Titular não identificado"}</h2>
                <p className="mt-1 text-sm text-ink-muted">Soma dos últimos saldos · {group.accounts.length} conta(s)</p>
                <p className="text-2xl font-bold text-goodgreen-700">{money(group.balance)}</p>
              </div>
              <ReportDownload download={() => buildFgtsGroupPdf(group, failures.length, clientName).save(`goodcredit-fgts-${i + 1}.pdf`)} />
            </div>
            <p className="mt-3 text-sm text-ink-muted">O relatório reúne as contas deste titular. Abra cada extrato para consultar o histórico ou baixar o PDF individual.</p>
            {group.warnings.map(text => <p key={text} className="mt-2 text-sm text-amber-800">{text}</p>)}
          </header>
          {[...group.accounts, ...group.duplicates].map((doc, index) => (
            <details key={index} className="surface">
              <summary className="cursor-pointer p-4 text-sm font-semibold text-ink">
                {index < group.accounts.length ? `Conta ${index + 1}` : "Extrato repetido · fora da soma"} · {doc.employer || "Empregador não identificado"} · Emissão {doc.issued || "—"} · {money(doc.closing.balance)}
                {doc.warnings.length > 0 && <span className="ml-2 text-amber-800">Confira os avisos</span>}
              </summary>
              <div className="space-y-4 bg-slate-50 p-3"><FgtsResult clientName={clientName} data={doc} /></div>
            </details>
          ))}
        </section>
      ))}
    </>
  );
}

export function FgtsAnalysisPage({ onBack }: { onBack: () => void }) {
  return <ProfilePdfPage onBack={onBack} title="FGTS"
    description="Confira o vínculo, os depósitos, os saques e a evolução do saldo."
    fileTitle="Extrato do FGTS em PDF" multiple instruction="Um ou mais PDFs do mesmo titular, com uma conta por arquivo. Processamento local."
    parse={parseFgts} Result={FgtsDocuments} />;
}
