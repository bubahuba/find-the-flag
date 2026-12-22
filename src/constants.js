export const COLOR_LABELS = {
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

/** Selecting "blue" in a round also accepts flags that use light blue. */
export function flagMatchesColor(flagColors, challengeColor) {
  if (challengeColor === "blue") {
    return flagColors.includes("blue") || flagColors.includes("light_blue");
  }
  return flagColors.includes(challengeColor);
}