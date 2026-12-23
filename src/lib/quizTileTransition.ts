import { prefersReducedMotion } from "svelte/motion";
import { fly, type TransitionConfig } from "svelte/transition";

const STAGGER_MS = 45;
const DURATION_MS = 380;

export { STAGGER_MS as quizTileStaggerMs };

function staggerDelay(index: number, reduced: boolean): number {
  return reduced ? 0 : index * STAGGER_MS;
}

/** Longest staggered tile `out:` before the grid can swap. */
export function quizTileOutroMs(tileCount: number): number {
  if (prefersReducedMotion.current || tileCount <= 0) return 0;
  return (tileCount - 1) * STAGGER_MS + DURATION_MS;
}

/** Staggered `in:` transition for quiz grid cells (use with `|global`). */
export function quizTileIn(
  node: Element,
  { index }: { index: number },
): TransitionConfig {
  const reduced = prefersReducedMotion.current;
  return fly(node, {
    y: reduced ? 0 : 18,
    opacity: reduced ? 1 : 0,
    duration: reduced ? 0 : DURATION_MS,
    delay: staggerDelay(index, reduced),
  });
}

/** Staggered `out:` transition for quiz grid cells (use with `|global`). */
export function quizTileOut(
  node: Element,
  { index }: { index: number },
): TransitionConfig {
  const reduced = prefersReducedMotion.current;
  return fly(node, {
    y: reduced ? 0 : -14,
    opacity: reduced ? 1 : 0,
    duration: reduced ? 0 : DURATION_MS,
    delay: staggerDelay(index, reduced),
  });
}