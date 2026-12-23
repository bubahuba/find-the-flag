import type { FlagColor } from "./types";

export const COLOR_LABELS: Record<FlagColor, string> = {
  red: "red",
  blue: "blue",
  light_blue: "light blue",
  green: "green",
  yellow: "yellow",
  white: "white",
  black: "black",
  orange: "orange",
  purple: "purple",
  brown: "brown",
  pink: "pink",
  grey: "grey",
};

export function flagMatchesColor(
  flagColors: FlagColor[],
  challengeColor: FlagColor,
): boolean {
  return flagColors.includes(challengeColor);
}