import type { ReactNode } from "react";
import type { Act, Layout } from "../../../stageshow";

/** One step of a guide's demo: where the scene starts and what happens in it. */
export interface DemoStep<S> {
  start: S;
  script: (a: Act<S>) => Promise<void>;
}

/**
 * A guide's demo. Step ids match `guide.steps[].id`, so the list beside the
 * stage and the scene stay in the same order.
 */
export interface DemoDef<S extends object> {
  steps: Record<string, DemoStep<S>>;
  /** The frame shown under reduced motion: the result of the last step. */
  poster: S;
  render: (s: S, layout: Layout) => ReactNode;
  /** Stage height in each layout: the tallest screen plus a margin, so the
   * window runs off the bottom instead of leaving an empty band. */
  height?: { wide: number; compact: number };
}
