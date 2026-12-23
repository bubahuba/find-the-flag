import { getLang, localizedFlagName } from "./i18n";
import type { Flag } from "./types";

export function compareFlagNames(a: Flag, b: Flag): number {
  const lang = getLang();
  return localizedFlagName(a).localeCompare(localizedFlagName(b), lang, {
    sensitivity: "base",
  });
}