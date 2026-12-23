export type Continent =
  | "Africa"
  | "Antarctica"
  | "Asia"
  | "Europe"
  | "Middle America"
  | "North America"
  | "Oceania"
  | "South America";

export type FlagColor =
  | "red"
  | "blue"
  | "light_blue"
  | "green"
  | "yellow"
  | "white"
  | "black"
  | "orange"
  | "purple"
  | "brown"
  | "pink"
  | "grey";

export interface Flag {
  id: string;
  stateName: string;
  continent: Continent;
  colors: FlagColor[];
  has_star: boolean;
  has_stripes: boolean;
  has_sea: boolean;
  has_cross: boolean;
  has_crescent: boolean;
  has_animal: boolean;
  image: string;
  visualMarker?: string;
  visualGroup?: string;
}

export interface ColorChallenge {
  type: "color";
  color: FlagColor;
}

export type TraitType =
  | "has_cross"
  | "has_crescent"
  | "has_animal"
  | "has_star"
  | "has_stripes"
  | "has_sea";

export interface TraitChallenge {
  type: TraitType;
}

export interface ContinentChallenge {
  type: "continent";
  continent: Continent;
}

export type Challenge = ColorChallenge | TraitChallenge | ContinentChallenge;

export interface RoundScore {
  n: number;
  x: number;
  wrong: number;
}

export interface Round {
  challenge: Challenge;
  grid: Flag[];
  correctIds: Set<string>;
  totalCorrect: number;
}

export interface FlagsData {
  flags: Flag[];
  meta?: { continentValues?: Continent[] };
}