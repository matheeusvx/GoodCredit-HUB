import { useEffect, useRef, useState } from "react";
import { formatCentsBRL, parseBRLToCents } from "../../lib/registration/financial/money";
import { INPUT } from "./ui";

export function FinancialMoneyInput({ valueCents, onChange, disabled, id, ariaLabel }: {
  valueCents: number; onChange: (value: number) => void; disabled?: boolean; id?: string; ariaLabel?: string;
}) {
  const focused = useRef(false);
  const [text, setText] = useState(valueCents > 0 ? formatCentsBRL(valueCents) : "");
  useEffect(() => { if (!focused.current) setText(valueCents > 0 ? formatCentsBRL(valueCents) : ""); }, [valueCents]);
  return (
    <input
      id={id}
      aria-label={ariaLabel}
      type="text"
      inputMode="decimal"
      placeholder="R$ 0,00"
      disabled={disabled}
      value={text}
      onFocus={() => { focused.current = true; }}
      onChange={(event) => { setText(event.target.value); onChange(Math.max(0, parseBRLToCents(event.target.value))); }}
      onBlur={() => { focused.current = false; const parsed = Math.max(0, parseBRLToCents(text)); onChange(parsed); setText(parsed > 0 ? formatCentsBRL(parsed) : ""); }}
      className={`${INPUT} tabular-nums`}
    />
  );
}
