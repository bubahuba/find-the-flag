import type { Flag } from "./types";

export function visualGroupsWithDuplicateOnScreen(visible: Flag[]): Set<string> {
  const counts = new Map<string, number>();
  for (const flag of visible) {
    if (!flag.visualGroup) continue;
    counts.set(flag.visualGroup, (counts.get(flag.visualGroup) ?? 0) + 1);
  }
  return new Set(
    [...counts.entries()].filter(([, n]) => n > 1).map(([group]) => group),
  );
}

export function showVisualMarkFor(flag: Flag, visible: Flag[]): boolean {
  if (!flag.visualMarker || !flag.visualGroup) return false;
  return visualGroupsWithDuplicateOnScreen(visible).has(flag.visualGroup);
}