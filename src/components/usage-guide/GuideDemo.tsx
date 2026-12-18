import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { Stage, type Act } from "../../stageshow";
import type { UsageGuideStep } from "../../types/usageGuide";
import type { DemoDef } from "./demos/types";
import "./demos/demos.css";


/**
 * Steps beside the stage only when the section is wide enough for the stage to
 * keep its wide design; otherwise the stage takes the full width and the steps
 * follow it. Measured on the section, not the browser: the Hub's sidebar and the
 * guide's index take a share of the window that a media query cannot see.
 */
const SIDE_BY_SIDE = 1000;

function useSide(ref: RefObject<HTMLDivElement | null>) {
  const [side, setSide] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setSide(entry.contentRect.width >= SIDE_BY_SIDE));
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);
  return side;
}

/**
 * The guide's steps beside a miniature of the module doing them. The demo
 * plays once when it comes into view; choosing a step replays it from there.
 */
export function GuideDemo<S extends object>({ steps, demo }: { steps: UsageGuideStep[]; demo: DemoDef<S> }) {
  const [start, setStart] = useState({ index: 0, run: 0 });
  const [current, setCurrent] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const side = useSide(root);

  // The script marks each step on the stage (data-mark); the list follows it
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const read = () => {
      const mark = el.querySelector('[data-mark^="passo-"]')?.getAttribute("data-mark");
      if (mark) setCurrent(Number(mark.slice(6)));
    };
    const observer = new MutationObserver(read);
    observer.observe(el, { subtree: true, attributes: true, attributeFilter: ["data-mark"] });
    return () => observer.disconnect();
  }, []);

  const { index } = start;
  const script = useCallback(
    async (a: Act<S>) => {
      await a.wait(600);
      for (let i = index; i < steps.length; i++) {
        a.mark(`passo-${i}`);
        await demo.steps[steps[i].id]?.script(a);
      }
    },
    [index, steps, demo]
  );

  const height = demo.height ?? { wide: 440, compact: 460 };
  const first = demo.steps[steps[index].id]?.start ?? demo.poster;

  return (
    <div ref={root} className="grid items-start gap-6" style={side ? { gridTemplateColumns: "minmax(0, 0.6fr) minmax(0, 1.4fr)" } : undefined}>
      <ol className={side ? "order-1" : "order-2"}>
        {steps.map((step, i) => (
          <li key={step.id} className="border-t border-slate-200 last:border-b">
            <button
              type="button"
              onClick={() => {
                setCurrent(i);
                setStart((s) => ({ index: i, run: s.run + 1 }));
              }}
              aria-current={current === i ? "step" : undefined}
              className={`group w-full text-left ${side ? "py-2" : "py-3"} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-goodgreen-400`}
            >
              <span className="block text-sm font-bold text-ink transition-colors group-hover:text-goodgreen-700 group-aria-[current]:text-goodgreen-700">
                {i + 1}. {step.title}
              </span>
              <span className={`mt-0.5 block text-slate-600 ${side ? "text-[13px] leading-5" : "text-sm leading-6"}`}>{step.description}</span>
            </button>
          </li>
        ))}
      </ol>
      <div ref={box} className={`overflow-hidden rounded-lg bg-canvas ${side ? "order-2" : "order-1"}`} aria-hidden="true">
        <Stage<S>
          key={`${start.index}-${start.run}`}
          width={720}
          height={height.wide}
          compact={{ below: 560, width: 358, height: height.compact }}
          fill
          play="once"
          initial={first}
          poster={demo.poster}
          script={script}
          cursor={{ at: { wide: { x: 560, y: height.wide - 50 }, compact: { x: 300, y: height.compact - 50 } } }}
          accent="#1f7c4e"
          fidelity="standard"
          greys="cool"
          tokens={{ "--ss-font": "Inter, ui-sans-serif, system-ui, sans-serif" }}
          className="gcg"
        >
          {(s, _rect, layout) => demo.render(s, layout)}
        </Stage>
      </div>
    </div>
  );
}
