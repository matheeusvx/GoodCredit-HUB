import { todayInSaoPaulo } from "../../lib/registration/financial/dates";
import { useState } from "react";
import { blankCaseInput } from "../../lib/registration/financial/caseInput";
import { REGISTRATION_FINANCIAL_MODE_LABELS } from "../../lib/registration/financial/constants";
import { createFinancialCase } from "../../services/registrationFinancialService";
import type { RegistrationFinancialOperationMode } from "../../types/registrationFinancial";
import { SegmentedControl } from "../ui/SegmentedControl";
import { Alert, Button, Dialog, Field, INPUT } from "./ui";

/** Creates the case from the client's name alone; everything else is filled in on the case screen. */
export function NewCaseDialog({ onClose, onCreated }: { onClose: () => void; onCreated: (id: string) => void }) {
  const [clientName, setClientName] = useState("");
  const [openedAt, setOpenedAt] = useState(() => todayInSaoPaulo());
  const [mode, setMode] = useState<RegistrationFinancialOperationMode>("FULL_PAYMENT_TO_GOODCREDIT");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  async function create() {
    if (!clientName.trim()) { setError("Informe o nome do cliente."); return; }
    if (!openedAt || openedAt > todayInSaoPaulo()) { setError("Informe uma data de início até hoje."); return; }
    setSaving(true); setError("");
    try { onCreated(await createFinancialCase({ ...blankCaseInput(clientName.trim(), mode), openedAt })); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Não foi possível criar o processo."); setSaving(false); }
  }
  return (
    <Dialog title="Novo processo" onClose={onClose} footer={<>
      <Button onClick={onClose}>Cancelar</Button>
      <Button variant="primary" onClick={() => void create()} disabled={saving}>{saving ? "Criando..." : "Criar processo"}</Button>
    </>}>
      <form className="grid gap-5" onSubmit={(event) => { event.preventDefault(); void create(); }}>
        <Field label="Cliente" error={error && !clientName.trim() ? error : undefined}>
          <input value={clientName} onChange={(event) => setClientName(event.target.value)} className={INPUT} autoComplete="off" />
        </Field>
        <Field label="Início do atendimento na GoodCredit">
          <input type="date" required max={todayInSaoPaulo()} value={openedAt} onChange={event => setOpenedAt(event.target.value)} className={INPUT} />
        </Field>
        <div className="flex flex-col gap-1.5">
          <span className="text-[13px] font-medium text-ink-soft">Modalidade</span>
          <SegmentedControl label="Modalidade" fill value={mode} onChange={setMode} options={[
            { value: "FULL_PAYMENT_TO_GOODCREDIT", label: "Pagamento total" },
            { value: "ADVISORY_ONLY", label: REGISTRATION_FINANCIAL_MODE_LABELS.ADVISORY_ONLY }
          ]} />
        </div>
        {error && clientName.trim() && <Alert tone="error">{error}</Alert>}
        <button type="submit" hidden />
      </form>
    </Dialog>
  );
}
