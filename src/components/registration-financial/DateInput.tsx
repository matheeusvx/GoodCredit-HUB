import { useEffect, useRef, useState } from "react";
import { formatDateBR, maskDateBR, parseDateBR } from "../../lib/registration/financial/dates";
import { INPUT } from "./ui";

/**
 * A date typed as dd/mm/aaaa. The browser's own date field follows the browser's language
 * and shows mm/dd/yyyy on an English Chrome, which is how wrong dates get in.
 * `value` and `onChange` use YYYY-MM-DD (or null when empty).
 */
export function DateInput({ value, onChange, disabled, ariaLabel, id }: {
  value: string | null; onChange: (value: string | null) => void; disabled?: boolean; ariaLabel?: string; id?: string;
}) {
  const focused = useRef(false);
  const [text, setText] = useState(value ? formatDateBR(value) : "");
  const [invalid, setInvalid] = useState(false);
  useEffect(() => { if (!focused.current) { setText(value ? formatDateBR(value) : ""); setInvalid(false); } }, [value]);
  function change(next: string) {
    const masked = maskDateBR(next);
    setText(masked);
    if (!masked) { setInvalid(false); onChange(null); return; }
    const parsed = parseDateBR(masked);
    setInvalid(masked.length === 10 && !parsed);
    if (parsed) onChange(parsed);
  }
  return (
    <input
      id={id}
      aria-label={ariaLabel}
      aria-invalid={invalid || undefined}
      inputMode="numeric"
      placeholder="dd/mm/aaaa"
      maxLength={10}
      value={text}
      disabled={disabled}
      onFocus={() => { focused.current = true; }}
      onChange={(event) => change(event.target.value)}
      onBlur={() => {
        focused.current = false;
        // A half-typed date goes back to the saved one instead of being kept half-way.
        if (text && !parseDateBR(text)) { setText(value ? formatDateBR(value) : ""); setInvalid(false); }
      }}
      className={`${INPUT} tabular-nums ${invalid ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/20" : ""}`}
    />
  );
}
