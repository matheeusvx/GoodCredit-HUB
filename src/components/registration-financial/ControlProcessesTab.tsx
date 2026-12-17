import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { DERIVED_COLLECTION_LABELS, deriveCollectionStatus, MANUAL_COLLECTION_LABELS } from "../../lib/registration/financial/collectionStatus";
import { formatDateBR } from "../../lib/registration/financial/dates";
import { formatCentsBRL } from "../../lib/registration/financial/money";
import { calculateOperationalDashboard } from "../../lib/registration/financial/operationalReport";
import { IQ_STATUS_LABELS, ITBI_PAYMENT_STATUS_LABELS, PAYMENT_STATUS_LABELS, REGISTRY_COSTS_PAYMENT_STATUS_LABELS, SELLER_PAYMENT_STATUS_LABELS } from "../../lib/registration/financial/operationalConstants";
import type { RegistrationOperationalCasePatch } from "../../services/registrationFinancialService";
import type { RegistrationFinancialCaseWithMetrics } from "../../types/registrationFinancial";
import { StatTile } from "../ui/StatTile";
import { OperationalStatusSelect } from "./OperationalStatusSelect";
import { Button, INPUT } from "./ui";

type OptionalColumn = "referral" | "bank" | "cash" | "itbi" | "itbiPayment" | "protocol" | "registryCosts" | "registryPayment" | "bankDelivery" | "sellerPayment";
const OPTIONAL_LABELS: Record<OptionalColumn, string> = {
  referral: "Indicação", bank: "Agência/Banco", cash: "Resultado de caixa", itbi: "Valor do ITBI", itbiPayment: "Pagamento do ITBI", protocol: "Protocolo",
  registryCosts: "Valor das custas", registryPayment: "Pagamento das custas", bankDelivery: "Entrega no banco", sellerPayment: "Pagamento ao vendedor"
};
const COLUMNS_KEY = "balancete-colunas";
type CostTarget = "ITBI" | "REGISTRY_FEES";
type CollectionChoice = "AUTO" | "CHARGE_SENT" | "DO_NOT_CHARGE";

export function ControlProcessesTab({ records, onNew, onOpen, onQuickUpdate, onCostStatus }: {
  records: RegistrationFinancialCaseWithMetrics[]; onNew: () => void; onOpen: (id: string) => void;
  onQuickUpdate: (id: string, patch: RegistrationOperationalCasePatch) => Promise<void>;
  onCostStatus: (record: RegistrationFinancialCaseWithMetrics, target: CostTarget, status: string) => Promise<void>;
}) {
  const [search, setSearch] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [columns, setColumns] = useState<Set<OptionalColumn>>(() => {
    try { return new Set(JSON.parse(localStorage.getItem(COLUMNS_KEY) ?? "[]") as OptionalColumn[]); } catch { return new Set(); }
  });
  useEffect(() => { localStorage.setItem(COLUMNS_KEY, JSON.stringify([...columns])); }, [columns]);
  const show = (column: OptionalColumn) => columns.has(column);

  const filtered = useMemo(() => {
    const term = search.trim().toLocaleLowerCase("pt-BR");
    return records.filter(({ financialCase: item }) => (showArchived || !item.archivedAt) && (!term ||
      `${item.controlNumber ?? ""} ${item.clientName} ${item.processReference} ${item.registryOffice} ${item.operationalStatus}`.toLocaleLowerCase("pt-BR").includes(term)));
  }, [records, search, showArchived]);
  const dashboard = calculateOperationalDashboard(records);
  const visible = records.filter(({ financialCase }) => showArchived || !financialCase.archivedAt);

  return (
    <section role="tabpanel" aria-label="Processos" className="stagger space-y-5">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatTile label="A cobrar" value={String(dashboard.toCharge)} tone={dashboard.toCharge > 0 ? "amber" : "slate"} emphasis />
        <StatTile label="Processos ativos" value={String(dashboard.activeProcesses)} />
        <StatTile label="Recebido" value={formatCentsBRL(dashboard.receivedByGoodCreditCents)} />
        <StatTile label="ITBI ou custas a pagar" value={String(dashboard.pendingItbiOrRegistry)} />
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <label className="flex min-w-[240px] flex-1 flex-col gap-1.5">
          <span className="text-[13px] font-medium text-ink-soft">Buscar</span>
          <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} className={INPUT} />
        </label>
        <label className="inline-flex h-10 cursor-pointer items-center gap-2 text-sm text-ink-soft">
          <input type="checkbox" checked={showArchived} onChange={(event) => setShowArchived(event.target.checked)} className="h-4 w-4 accent-goodgreen-600" />Mostrar arquivados
        </label>
        <ColumnsMenu columns={columns} onChange={setColumns} />
        <Button variant="primary" onClick={onNew}>Novo processo</Button>
      </div>

      {filtered.length === 0 ? (
        <div className="surface px-6 py-12 text-center">
          {visible.length === 0 ? <>
            <p className="font-semibold text-ink">Nenhum processo ainda</p>
            <div className="mt-4"><Button variant="primary" onClick={onNew}>Novo processo</Button></div>
          </> : <>
            <p className="font-semibold text-ink">Nada encontrado para “{search}”</p>
            <div className="mt-4"><Button onClick={() => setSearch("")}>Limpar busca</Button></div>
          </>}
        </div>
      ) : <>
        <div className="surface relative hidden max-h-[70vh] overflow-auto lg:block">
          <table className="w-full min-w-[1080px] border-separate border-spacing-0 text-left text-sm">
            <thead className="sticky top-0 z-20 text-[13px] text-ink-muted">
              <tr>
                <Th sticky="number">Nº</Th><Th sticky="client">Cliente</Th><Th>Cobrança</Th><Th>A receber</Th><Th>Recebido</Th><Th>Lucro previsto</Th>
                <Th>Status de pagamento</Th><Th>IQ</Th><Th>Assinatura</Th>
                {show("referral") && <Th>Indicação</Th>}{show("bank") && <Th>Agência/Banco</Th>}{show("cash") && <Th>Resultado de caixa</Th>}
                {show("itbi") && <Th>Valor do ITBI</Th>}{show("itbiPayment") && <Th>Pagamento do ITBI</Th>}
                <Th>Cartório</Th>{show("protocol") && <Th>Protocolo</Th>}
                {show("registryCosts") && <Th>Valor das custas</Th>}{show("registryPayment") && <Th>Pagamento das custas</Th>}
                <Th>Status operacional</Th>
                {show("bankDelivery") && <Th>Entrega no banco</Th>}{show("sellerPayment") && <Th>Pagamento ao vendedor</Th>}
              </tr>
            </thead>
            <tbody>
              {filtered.map((record) => {
                const item = record.financialCase;
                const collection = deriveCollectionStatus(item, record.metrics);
                const manual: CollectionChoice = item.collectionStatus === "CHARGE_SENT" || item.collectionStatus === "DO_NOT_CHARGE" ? item.collectionStatus : "AUTO";
                const automatic = deriveCollectionStatus({ collectionStatus: null }, record.metrics);
                return (
                  <tr key={item.id} tabIndex={0} onClick={() => onOpen(item.id)} onKeyDown={(event) => { if (event.key === "Enter") onOpen(item.id); }}
                    aria-label={`Abrir processo de ${item.clientName}`}
                    className={`group cursor-pointer outline-none focus-visible:bg-goodgreen-50 ${item.archivedAt ? "text-ink-muted" : ""}`}>
                    <Td sticky="number"><span className="tabular-nums">{item.controlNumber ?? "—"}</span></Td>
                    <Td sticky="client">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-ink group-hover:text-goodgreen-800">{item.clientName}</p>
                          <p className="truncate text-xs text-ink-muted">{item.archivedAt ? "Arquivado" : item.processReference || "Sem referência"}</p>
                        </div>
                        <span className="shrink-0 rounded-md px-2 py-1 text-[13px] font-semibold text-goodgreen-700 group-hover:bg-goodgreen-50 group-hover:underline">Abrir</span>
                      </div>
                    </Td>
                    <Td>
                      <OperationalStatusSelect<CollectionChoice> value={manual} toneKey={collection} ariaLabel={`Cobrança de ${item.clientName}`}
                        options={{ AUTO: automatic ? DERIVED_COLLECTION_LABELS[automatic] : "Nada a cobrar", ...MANUAL_COLLECTION_LABELS }}
                        onSave={(value) => onQuickUpdate(item.id, { collectionStatus: value === "AUTO" ? null : value })} />
                    </Td>
                    <Td><span className={`font-semibold tabular-nums ${record.metrics.outstandingTotalCents > 0 ? "text-ink" : "text-ink-muted"}`}>{formatCentsBRL(record.metrics.outstandingTotalCents)}</span></Td>
                    <Td><span className="tabular-nums">{formatCentsBRL(record.metrics.advisoryReceivedCents + record.metrics.costFundsReceivedCents)}</span></Td>
                    <Td><span className={`tabular-nums ${(record.metrics.projectedProfitCents ?? 0) < 0 ? "text-rose-700" : ""}`}>{record.metrics.projectedProfitCents == null ? "—" : formatCentsBRL(record.metrics.projectedProfitCents)}</span></Td>
                    <Td><OperationalStatusSelect value={item.paymentStatus} options={PAYMENT_STATUS_LABELS} ariaLabel={`Status de pagamento de ${item.clientName}`} onSave={(value) => onQuickUpdate(item.id, { paymentStatus: value })} /></Td>
                    <Td><OperationalStatusSelect value={item.iqStatus} toneKey={null} options={IQ_STATUS_LABELS} ariaLabel={`IQ de ${item.clientName}`} onSave={(value) => onQuickUpdate(item.id, { iqStatus: value })} /></Td>
                    <Td><span className="tabular-nums">{formatDateBR(item.signingDate)}</span></Td>
                    {show("referral") && <Td>{item.referralSource || "—"}</Td>}
                    {show("bank") && <Td>{item.bankBranch || "—"}</Td>}
                    {show("cash") && <Td><span className="tabular-nums">{formatCentsBRL(record.metrics.cashResultCents)}</span></Td>}
                    {show("itbi") && <Td><span className="tabular-nums">{formatCentsBRL(item.itbiAmountCents)}</span></Td>}
                    {show("itbiPayment") && <Td><OperationalStatusSelect value={item.itbiPaymentStatus} options={ITBI_PAYMENT_STATUS_LABELS} ariaLabel={`Pagamento do ITBI de ${item.clientName}`} onSave={(value) => onCostStatus(record, "ITBI", value)} /></Td>}
                    <Td>{item.registryOffice || "—"}</Td>
                    {show("protocol") && <Td>{item.protocolReference || "—"}</Td>}
                    {show("registryCosts") && <Td><span className="tabular-nums">{formatCentsBRL(item.registryCostsCents)}</span></Td>}
                    {show("registryPayment") && <Td><OperationalStatusSelect value={item.registryCostsPaymentStatus} options={REGISTRY_COSTS_PAYMENT_STATUS_LABELS} ariaLabel={`Pagamento das custas de ${item.clientName}`} onSave={(value) => onCostStatus(record, "REGISTRY_FEES", value)} /></Td>}
                    <Td><p className="line-clamp-2 max-w-64 whitespace-pre-wrap" title={item.operationalStatus || undefined}>{item.operationalStatus || "—"}</p></Td>
                    {show("bankDelivery") && <Td><span className="tabular-nums">{formatDateBR(item.bankDeliveryDate)}</span></Td>}
                    {show("sellerPayment") && <Td><OperationalStatusSelect value={item.sellerPaymentStatus} options={SELLER_PAYMENT_STATUS_LABELS} ariaLabel={`Pagamento ao vendedor de ${item.clientName}`} onSave={(value) => onQuickUpdate(item.id, { sellerPaymentStatus: value })} /></Td>}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="grid gap-3 lg:hidden">
          {filtered.map(({ financialCase: item, metrics }) => {
            const collection = deriveCollectionStatus(item, metrics);
            return (
              <button key={item.id} type="button" onClick={() => onOpen(item.id)} className="surface block w-full p-4 text-left transition-colors hover:border-goodgreen-300">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs text-ink-muted">Nº {item.controlNumber ?? "—"}</p>
                    <p className="truncate font-semibold text-ink">{item.clientName}</p>
                  </div>
                  {collection && <span className={`shrink-0 rounded-full border px-2.5 py-1 text-xs font-semibold ${collection === "PAID" ? "border-goodgreen-200 bg-goodgreen-50 text-goodgreen-800" : collection === "DO_NOT_CHARGE" ? "border-slate-200 bg-slate-50 text-ink-soft" : "border-amber-300 bg-amber-50 text-amber-900"}`}>{DERIVED_COLLECTION_LABELS[collection]}</span>}
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
                  <div><dt className="text-xs text-ink-muted">A receber</dt><dd className="font-semibold tabular-nums text-ink">{formatCentsBRL(metrics.outstandingTotalCents)}</dd></div>
                  <div><dt className="text-xs text-ink-muted">Lucro previsto</dt><dd className="font-semibold tabular-nums text-ink">{metrics.projectedProfitCents == null ? "—" : formatCentsBRL(metrics.projectedProfitCents)}</dd></div>
                </dl>
                {item.operationalStatus && <p className="mt-3 line-clamp-2 whitespace-pre-wrap text-sm text-ink-soft">{item.operationalStatus}</p>}
              </button>
            );
          })}
        </div>
      </>}
    </section>
  );
}

function ColumnsMenu({ columns, onChange }: { columns: Set<OptionalColumn>; onChange: (next: Set<OptionalColumn>) => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => { if (!box.current?.contains(event.target as Node)) setOpen(false); };
    const esc = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", esc); };
  }, [open]);
  const all = Object.keys(OPTIONAL_LABELS) as OptionalColumn[];
  return (
    <div ref={box} className="relative hidden lg:block">
      <Button onClick={() => setOpen((value) => !value)} aria-expanded={open}>Colunas{columns.size > 0 ? ` (${columns.size})` : ""}</Button>
      {open && <div className="absolute right-0 z-30 mt-2 w-64 rounded-lg border border-slate-200 bg-white p-2 shadow-lift">
        {all.map((key) => (
          <label key={key} className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-sm text-ink hover:bg-slate-50">
            <input type="checkbox" className="h-4 w-4 accent-goodgreen-600" checked={columns.has(key)} onChange={(event) => {
              const next = new Set(columns); if (event.target.checked) next.add(key); else next.delete(key); onChange(next);
            }} />{OPTIONAL_LABELS[key]}
          </label>
        ))}
        <div className="mt-1 flex justify-between border-t border-slate-100 px-1 pt-2">
          <Button size="sm" variant="quiet" onClick={() => onChange(new Set(all))}>Mostrar todas</Button>
          <Button size="sm" variant="quiet" onClick={() => onChange(new Set())}>Limpar</Button>
        </div>
      </div>}
    </div>
  );
}

/** Nº and Cliente stay pinned on the left, so "Abrir" is always on screen however wide the table is. */
const STICKY = { number: "sticky left-0 z-10 w-14 min-w-14", client: "sticky left-14 z-10 min-w-[240px] max-w-[300px] border-r border-slate-200" } as const;

function Th({ children, sticky }: { children: ReactNode; sticky?: keyof typeof STICKY }) {
  return <th className={`whitespace-nowrap border-b border-slate-200 bg-slate-50 px-3 py-2.5 font-medium ${sticky ? `${STICKY[sticky]} z-30` : ""}`}>{children}</th>;
}
function Td({ children, sticky }: { children: ReactNode; sticky?: keyof typeof STICKY }) {
  return <td className={`border-b border-slate-100 px-3 py-2.5 align-middle group-hover:bg-slate-50 ${sticky ? `${STICKY[sticky]} bg-white` : ""}`}>{children}</td>;
}
