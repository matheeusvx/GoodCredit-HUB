import type { ReactNode } from "react";
import { Bar, Field, Icon, Menu, Popover, Window, type Layout } from "../../../stageshow";

/**
 * The Hub in miniature: its sidebar, with only the current module named, and
 * the module's own screen. In the compact layout the sidebar goes and the
 * module's name moves to the title bar, unless the bar holds the module's
 * buttons: a phone column has room for one or the other.
 */
export function Hub({ module, title = module, layout, actions, children }: { module: string; title?: string; layout: Layout; actions?: ReactNode; children: ReactNode }) {
  const wide = layout === "wide";
  return (
    <Window
      className="gcg-win"
      sidebarWidth={160}
      sidebar={wide ? <Side module={module} /> : undefined}
      title={wide || !actions ? title : undefined}
      toolbar={actions ? <span className="gcg-actions">{actions}</span> : undefined}
    >
      <div className="gcg-body">{children}</div>
    </Window>
  );
}

const NAV_WIDTHS = [62, 88, 74, 96, 70, 84, 66, 90];

function Side({ module }: { module: string }) {
  return (
    <div className="gcg-side">
      <span className="gcg-brand">GoodCredit</span>
      <div className="gcg-nav">
        {NAV_WIDTHS.slice(0, 3).map((w) => (
          <span key={w} className="gcg-nav-item"><Bar w={w} h={5} tone={3} /></span>
        ))}
        <span className="gcg-nav-item" data-active>{module}</span>
        {NAV_WIDTHS.slice(3).map((w) => (
          <span key={w} className="gcg-nav-item"><Bar w={w} h={5} tone={3} /></span>
        ))}
      </div>
    </div>
  );
}

/** A select: the field the cursor clicks, and its menu while open. */
export function Choice({
  label,
  value,
  target,
  open = false,
  options = [],
  active,
  targets,
  placeholder = "Selecione"
}: {
  label: string;
  value: string;
  target?: string;
  open?: boolean;
  options?: string[];
  active?: number;
  targets?: (string | undefined)[];
  placeholder?: string;
}) {
  return (
    <div className="gcg-choice">
      <Field
        label={label}
        value={value}
        placeholder={placeholder}
        focused={open}
        trailing={<Icon name="chevron-down" size={13} className="gcg-chev" />}
        box={{ "data-target": target, "data-cursor": "pointer" }}
      />
      {options.length > 0 && (
        <Popover show={open} origin="top left" className="gcg-pop">
          <Menu items={options} value={active} targets={targets} />
        </Popover>
      )}
    </div>
  );
}

/** A section of a module's screen: a white card with an optional heading. */
export function Panel({ title, children, className = "" }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <section className={`gcg-panel ${className}`}>
      {title && <h4 className="gcg-panel-title">{title}</h4>}
      {children}
    </section>
  );
}

/** Two figures side by side in a result: a small label over its value. */
export function Fact({ label, children, strong }: { label: string; children: ReactNode; strong?: boolean }) {
  return (
    <div className="gcg-fact" data-strong={strong || undefined}>
      <span className="gcg-fact-label">{label}</span>
      <span className="gcg-fact-value">{children}</span>
    </div>
  );
}

export const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/**
 * Screens or panels that take turns in one place, aligned to the top: the old
 * one fades as the new one rises in. The box holds the tallest, so nothing
 * around it shifts.
 */
export function Stack<K extends string>({ value, states }: { value: K; states: Record<K, ReactNode> }) {
  return (
    <div className="gcg-stack">
      {(Object.keys(states) as K[]).map((key) => (
        <div key={key} className="gcg-stack-item" data-on={key === value || undefined}>
          {states[key]}
        </div>
      ))}
    </div>
  );
}

/**
 * Panels side by side in the wide layout, one under the other in the compact
 * one. Columns follow the stage's layout, never the browser's width: the stage
 * can be a phone column on a wide monitor.
 */
export function Cols({ layout, wide, className = "", children }: { layout: Layout; wide: string; className?: string; children: ReactNode }) {
  return (
    <div className={`grid gap-3 ${className}`} style={layout === "wide" ? { gridTemplateColumns: wide } : undefined}>
      {children}
    </div>
  );
}
