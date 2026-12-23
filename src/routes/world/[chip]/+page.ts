import { error } from "@sveltejs/kit";
import type { PageLoad } from "./$types";
import type { Continent, FlagsData } from "$lib/types";
import flagsData from "../../../../public/data/flags.json";
import {
  allGalleryChipSlugs,
  gallerySlugToFilter,
} from "$lib/gallery";

export const prerender = true;

export function entries() {
  const data = flagsData as FlagsData;
  const continentOrder: Continent[] = data.meta?.continentValues ?? [
    ...new Set(data.flags.map((f) => f.continent)),
  ];
  return allGalleryChipSlugs(data.flags, continentOrder).map((chip) => ({
    chip,
  }));
}

export const load: PageLoad = async ({ params, parent }) => {
  const { allFlags, continentOrder } = await parent();
  const filter = gallerySlugToFilter(params.chip, allFlags, continentOrder);
  if (!filter) error(404, "Not found");
  return { filter };
};