import { X } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { createPortal } from "react-dom";

/**
 * The balancete's building blocks. One look for every button, field and window,
 * so nothing on these screens sits on its own line or size.
 */

const BUTTON = {
  primary: "bg-goodgreen-600 text-white hover:bg-goodgreen-700 disabled:bg-goodgreen-600/50",
  secondary: "border border-slate-300 bg-white text-ink hover:bg-slate-50 disabled:text-ink-muted",
  danger: "border border-rose-200 bg-white text-rose-700 hover:bg-rose-50 disabled:text-rose-300",
  quiet: "text-ink-soft hover:bg-slate-100 hover:text-ink"
} as const;

export function Button({ variant = "secondary", size = "md", className = "", type = "button", ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof BUTTON; size?: "sm" | "md" }) {
  const height = size === "sm" ? "h-8 px-3 text-[13px]" : "h-10 px-4 text-sm";
  return <button type={type} {...props} className={`inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-400/60 disabled:cursor-not-allowed ${height} ${BUTTON[variant]} ${className}`} />;
}

/** An icon-only button. `label` is what a screen reader says. */
export function IconButton({ label, children, className = "", ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return <button type="button" aria-label={label} title={label} {...props} className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-slate-100 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-400/60 disabled:opacity-40 ${className}`}>{children}</button>;
}

export const INPUT = "h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-ink outline-none transition-colors placeholder:text-slate-400 focus:border-goodgreen-500 focus:ring-2 focus:ring-goodgreen-500/20 disabled:bg-slate-50 disabled:text-ink-muted";
export const TEXTAREA = "min-h-24 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-ink outline-none transition-colors focus:border-goodgreen-500 focus:ring-2 focus:ring-goodgreen-500/20 disabled:bg-slate-50 disabled:text-ink-muted";

/** A visible label over its control, with an optional hint or error under it. */
export function Field({ label, hint, error, className = "", children }: { label: string; hint?: string; error?: string; className?: string; children: ReactNode }) {
  return (
    <label className={`flex min-w-0 flex-col gap-1.5 ${className}`}>
      <span className="text-[13px] font-medium text-ink-soft">{label}</span>
      {children}
      {error ? <span className="text-xs text-rose-700">{error}</span> : hint ? <span className="text-xs text-ink-muted">{hint}</span> : null}
    </label>
  );
}

export function SelectInput<T extends string>({ value, options, onChange, disabled, placeholder = "Selecionar", ariaLabel }: {
  value: T | "" | null; options: Record<T, string> | Array<[T, string]>; onChange: (value: T) => void; disabled?: boolean; placeholder?: string | null; ariaLabel?: string;
}) {
  const entries = Array.isArray(options) ? options : (Object.entries(options) as Array<[T, string]>);
  return (
    <select aria-label={ariaLabel} value={value ?? ""} onChange={(event) => onChange(event.target.value as T)} disabled={disabled} className={INPUT}>
      {placeholder !== null && <option value="" disabled>{placeholder}</option>}
      {entries.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
    </select>
  );
}

/** A titled block of the case screen. */
export function Section({ title, actions, children }: { title: string; actions?: ReactNode; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="surface p-5 sm:p-6">
      <div className="mb-5 flex min-h-8 items-center justify-between gap-3">
        <h3 id={id} className="text-base font-semibold text-ink">{title}</h3>
        {actions}
      </div>
      {children}
    </section>
  );
}

/** A modal window: Esc and the close button dismiss it; focus starts on the first field. */
export function Dialog({ title, subtitle, onClose, footer, size = "md", children }: {
  title: string; subtitle?: string; onClose: () => void; footer: ReactNode; size?: "md" | "lg"; children: ReactNode;
}) {
  const titleId = useId();
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const first = panel.current?.querySelector<HTMLElement>("input:not([disabled]), select:not([disabled]), textarea:not([disabled])") ?? panel.current?.querySelector<HTMLElement>("[data-autofocus]");
    first?.focus();
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = overflow; };
  }, [onClose]);
  // Rendered on <body>: the page's entrance animation transforms its blocks, and a fixed
  // element inside a transformed one is laid out in that block instead of the whole screen.
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/40 p-0 sm:items-center sm:p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div ref={panel} role="dialog" aria-modal="true" aria-labelledby={titleId} className={`flex max-h-[92vh] w-full flex-col rounded-t-xl bg-white shadow-lift sm:rounded-xl ${size === "lg" ? "sm:max-w-2xl" : "sm:max-w-lg"}`}>
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="min-w-0">
            <h2 id={titleId} className="text-lg font-semibold text-ink">{title}</h2>
            {subtitle && <p className="mt-0.5 truncate text-sm text-ink-muted">{subtitle}</p>}
          </div>
          <IconButton label="Fechar" onClick={onClose} className="-mr-1"><X className="h-4 w-4" aria-hidden="true" /></IconButton>
        </div>
        <div className="overflow-y-auto px-5 py-5">{children}</div>
        <div className="flex flex-wrap justify-end gap-2 border-t border-slate-200 px-5 py-4">{footer}</div>
      </div>
    </div>,
    document.body
  );
}

export function Alert({ tone = "warning", children }: { tone?: "warning" | "error" | "info"; children: ReactNode }) {
  const style = tone === "error" ? "border-rose-200 bg-rose-50 text-rose-800" : tone === "info" ? "border-slate-200 bg-slate-50 text-ink-soft" : "border-amber-200 bg-amber-50 text-amber-900";
  return <div role={tone === "info" ? "status" : "alert"} className={`rounded-lg border px-4 py-3 text-sm ${style}`}>{children}</div>;
}

type ConfirmRequest = { title: string; message: ReactNode; confirmLabel: string; danger?: boolean };

/**
 * Promise-based replacement for window.confirm, drawn with the module's Dialog so every
 * question looks the same as the rest of the screen. Render `element` once in the page.
 */
export function useConfirm() {
  const [request, setRequest] = useState<(ConfirmRequest & { resolve: (answer: boolean) => void }) | null>(null);
  const confirm = useCallback((options: ConfirmRequest) => new Promise<boolean>((resolve) => setRequest({ ...options, resolve })), []);
  const answer = (value: boolean) => { request?.resolve(value); setRequest(null); };
  const close = useCallback(() => setRequest((current) => { current?.resolve(false); return null; }), []);
  const element = request ? (
    <Dialog title={request.title} onClose={close} footer={<>
      <Button onClick={() => answer(false)}>Voltar</Button>
      <Button data-autofocus variant={request.danger ? "danger" : "primary"} onClick={() => answer(true)}>{request.confirmLabel}</Button>
    </>}>
      <div className="text-sm text-ink-soft">{request.message}</div>
    </Dialog>
  ) : null;
  return { confirm, element };
}
