import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import type { WeekdayBucket } from "../../../lib/home/productivity";
import { Roll } from "../../ui/Roll";
import { easeOutExpo, useTween } from "./useTween";

// Column adapted from the "Investment App User Age" reference: one 3D column (two faces, a lid, white edges)
// drawn once at 48 × 188.921 and stretched to each bar's height, so the lid deepens with the bar.
const BAR_VIEW = "0 0 48 188.921";
const BAR_RIGHT = "M23.9683 15.685L47.0527 8.2763V181.04L23.9683 188.449Z";
const BAR_LID = "M23.9672 0.0161L47.7527 8.05164L23.9672 15.6854L0.181641 8.05164Z";
const BAR_LEFT = "M0.881216 8.2758L23.9672 15.6849V188.449L0.881216 180.6494Z";
const BAR_EDGES = [
  "M23.6187 15.6855h0.699575v172.764h-0.699575Z",
  "M23.9683 16.4893L23.9684 15.6856L47.7527 8.05167L47.7527 8.8553Z",
  "M24.1562 16.4884L24.1561 15.6847L0.181752 8.05066L0.181702 8.85444Z",
  "M23.9683 0.0161L23.9684 0.81981L47.7527 8.4537L47.7527 7.65007Z",
  "M24.1562 0.016L24.1561 0.81974L0.181752 8.45374L0.181702 7.64996Z"
].join("");

const PLOT_HEIGHT = 196;
const VALUE_GAP = 6;
const MAX_BAR = PLOT_HEIGHT - 22;
const MIN_BAR = 10; // an empty day still shows its foot
const BAR_MAX_WIDTH = 56;
const COLUMN_GAP = 8;
// Hover intent: the day only changes once the pointer rests on a column, so sweeping the mouse
// across the chart on the way to something else does not replay every animation.
const HOVER_DELAY_MS = 120;
const LEAVE_DELAY_MS = 250;

export function WeekdayColumnsChart({ days, windowDays, todayCount }: { days: WeekdayBucket[]; windowDays: number; todayCount: number }) {
  const ids = useId().replace(/[^\w-]/g, "");
  const n = days.length;
  const values = days.map((d) => d.value);
  const max = Math.max(0, ...values);
  const tallest = values.reduce((best, value, i) => (value > values[best] ? i : best), 0);
  const total = values.reduce((sum, v) => sum + v, 0);

  const [hovered, setHovered] = useState<number | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const hoverTimer = useRef<number | undefined>(undefined);
  const scheduleHover = (index: number | null, delay: number) => {
    window.clearTimeout(hoverTimer.current);
    hoverTimer.current = window.setTimeout(() => setHovered(index), delay);
  };
  useEffect(() => () => window.clearTimeout(hoverTimer.current), []);
  const active = hovered ?? selected ?? tallest;
  const isTallest = active === tallest && max > 0;

  const target = values.map((v) => (max > 0 ? MIN_BAR + (v / max) * (MAX_BAR - MIN_BAR) : MIN_BAR));
  const heights = useTween(target, { from: values.map(() => 0), delay: 250, stagger: 60, duration: 1000, ease: easeOutExpo });

  const day = days[active];
  const columnWidth = `((100% - ${COLUMN_GAP * (n - 1)}px) / ${n})`;
  const pillLeft = `(${active} * (${columnWidth} + ${COLUMN_GAP}px))`;
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const next = { ArrowRight: active + 1, ArrowLeft: active - 1, Home: 0, End: n - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    const index = Math.min(n - 1, Math.max(0, next));
    window.clearTimeout(hoverTimer.current);
    setHovered(null);
    setSelected(index);
    event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>("button")[index]?.focus();
  };

  return (
    <section className="surface flex flex-col gap-6 p-5 sm:p-6 lg:flex-row lg:gap-10" aria-labelledby="home-week-title" data-activity-ignore>
      <div className="lg:w-60 lg:shrink-0">
      <h2 id="home-week-title" className="text-base font-bold text-ink">
        Ritmo da semana
      </h2>
      <p className="mt-0.5 text-[13px] text-ink-muted">Suas ações no Hub nos últimos {windowDays} dias</p>

      <div className="mt-5">
        <p key={isTallest ? "top" : "day"} className="animate-fade text-[13px] text-ink-muted">
          {max === 0 ? "Sem atividade no período" : isTallest ? "Seu dia mais produtivo" : "Atividade na"}
        </p>
        {/* name and count on fixed lines: a longer weekday name must not wrap and shift the card */}
        <p key={day?.day} className="animate-rise mt-0.5 whitespace-nowrap text-[26px] font-semibold leading-8 tracking-tight text-ink">
          {day?.long ?? ""}
        </p>
        <p className="mt-0.5 whitespace-nowrap text-sm text-ink-muted tabular-nums">
          <Roll value={String(day?.value ?? 0)} /> {day?.value === 1 ? "ação" : "ações"}
          {total > 0 && <span className="text-slate-400"> · {Math.round(((day?.value ?? 0) / total) * 100)}%</span>}
        </p>
      </div>

      <div className="mt-5 border-t border-slate-100 pt-4">
        <p className="text-[13px] text-ink-muted">Hoje</p>
        <p className="mt-0.5 text-sm text-ink-muted">
          <span className="text-xl font-semibold text-ink"><Roll value={String(todayCount)} /></span> {todayCount === 1 ? "ação" : "ações"}
        </p>
      </div>
      </div>

      <div className="min-w-0 flex-1 lg:mt-auto">
        <div
          role="group"
          aria-label="Ações por dia da semana"
          className="relative isolate flex"
          style={{ height: PLOT_HEIGHT, gap: COLUMN_GAP }}
          onPointerLeave={() => scheduleHover(null, LEAVE_DELAY_MS)}
        >
          <svg aria-hidden="true" className="pointer-events-none absolute h-0 w-0 overflow-hidden">
            <defs>
              <linearGradient id={`${ids}-grey-right`} gradientUnits="userSpaceOnUse" x1="35.86" y1="8" x2="35.86" y2="188.4">
                <stop offset="0" stopColor="#e4e9ed" />
                <stop offset="1" stopColor="#cfd7de" />
              </linearGradient>
              <linearGradient id={`${ids}-grey-left`} gradientUnits="userSpaceOnUse" x1="23.97" y1="0" x2="0.18" y2="0">
                <stop offset="0" stopColor="#e4e9ed" />
                <stop offset="1" stopColor="#cfd7de" />
              </linearGradient>
              <linearGradient id={`${ids}-lit-right`} gradientUnits="userSpaceOnUse" x1="23.97" y1="0" x2="47.75" y2="0">
                <stop offset="0" stopColor="#b2dcc3" />
                <stop offset="1" stopColor="#2f9461" />
              </linearGradient>
              <linearGradient id={`${ids}-lit-left`} gradientUnits="userSpaceOnUse" x1="23.97" y1="0" x2="0.18" y2="0">
                <stop offset="0" stopColor="#b2dcc3" />
                <stop offset="1" stopColor="#1f7c4e" />
              </linearGradient>
            </defs>
          </svg>

          {days.map((d, i) => {
            const lit = i === active && max > 0;
            const height = heights[i] ?? 0;
            return (
              <button
                key={d.day}
                type="button"
                aria-label={`${d.long}: ${d.value} ${d.value === 1 ? "ação" : "ações"}`}
                aria-pressed={i === active}
                tabIndex={i === active ? 0 : -1}
                onPointerEnter={() => scheduleHover(i, HOVER_DELAY_MS)}
                onClick={() => { window.clearTimeout(hoverTimer.current); setHovered(null); setSelected(i); }}
                onKeyDown={onKeyDown}
                className="group relative min-w-0 flex-1 cursor-pointer outline-none"
              >
                <svg
                  aria-hidden="true"
                  viewBox={BAR_VIEW}
                  preserveAspectRatio="none"
                  className="pointer-events-none absolute bottom-0 left-1/2 -translate-x-1/2"
                  style={{ width: `min(${BAR_MAX_WIDTH}px, 78%)`, height }}
                >
                  <g className="transition-opacity duration-300" opacity={lit ? 0 : 1}>
                    <path d={BAR_RIGHT} fill={`url(#${ids}-grey-right)`} />
                    <path d={BAR_LID} fill="#eef1f3" />
                    <path d={BAR_LEFT} fill={`url(#${ids}-grey-left)`} />
                    <path d={BAR_EDGES} fill="#ffffff" />
                  </g>
                  <g className="transition-opacity duration-300" opacity={lit ? 1 : 0}>
                    <path d={BAR_RIGHT} fill={`url(#${ids}-lit-right)`} />
                    <path d={BAR_LID} fill="#d8eee1" />
                    <path d={BAR_LEFT} fill={`url(#${ids}-lit-left)`} />
                    <path d={BAR_EDGES} fill="#ffffff" />
                  </g>
                </svg>
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute left-1/2 -translate-x-1/2 text-xs tabular-nums ${
                    lit ? "font-semibold text-goodgreen-700" : "text-ink-muted"
                  }`}
                  style={{ bottom: height + VALUE_GAP, opacity: Math.min(1, height / 12) }}
                >
                  {d.value}
                </span>
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -inset-1 rounded-lg opacity-0 ring-2 ring-goodgreen-400/60 transition-opacity group-focus-visible:opacity-100"
                />
              </button>
            );
          })}
          {/* the columns' feet fade into the card */}
          <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-b from-white/0 to-white" />
        </div>

        {/* day labels; the active one sits in a pill that slides along. The white labels live in a layer
            clipped to the pill and move with it, so the active day is never white on white mid-slide. */}
        <div aria-hidden="true" className="relative mt-2">
          <div className="flex" style={{ gap: COLUMN_GAP }}>
            {days.map((d) => (
              <span key={d.day} className="flex-1 py-1.5 text-center text-xs font-semibold text-ink-muted">
                {d.label}
              </span>
            ))}
          </div>
          <span className="absolute inset-y-0 rounded-lg bg-ink transition-[left] duration-500 ease-out" style={{ left: `calc${pillLeft}`, width: `calc${columnWidth}` }} />
          <div
            className="absolute inset-0 flex transition-[clip-path] duration-500 ease-out"
            style={{ gap: COLUMN_GAP, clipPath: `inset(0 calc(100% - ${pillLeft} - ${columnWidth}) 0 calc${pillLeft} round 8px)` }}
          >
            {days.map((d) => (
              <span key={d.day} className="flex-1 py-1.5 text-center text-xs font-semibold text-white">
                {d.label}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
