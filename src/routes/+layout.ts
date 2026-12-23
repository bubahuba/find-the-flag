import type { LayoutLoad } from "./$types";
import type { Continent, FlagsData } from "$lib/types";
import flagsData from "../../public/data/flags.json";

export const prerender = true;

export const load: LayoutLoad = () => {
  const data = flagsData as FlagsData;
  const continentOrder: Continent[] = data.meta?.continentValues ?? [
    ...new Set(data.flags.map((f) => f.continent)),
  ];
  return {
    allFlags: data.flags,
    continentOrder,
  };
};