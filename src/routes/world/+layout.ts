import type { LayoutLoad } from "./$types";
import {
  galleryFlagsOnScreen,
  gallerySlugToFilter,
  type GalleryFilter,
} from "$lib/gallery";

export const prerender = true;

export const load: LayoutLoad = async ({ url, parent }) => {
  const { allFlags, continentOrder } = await parent();
  const path = url.pathname.replace(/\/$/, "");
  let galleryMode: "all" | GalleryFilter = "all";
  const chipSlug = path === "/world" ? null : path.replace(/^\/world\//, "");
  if (chipSlug) {
    const filter = gallerySlugToFilter(chipSlug, allFlags, continentOrder);
    if (filter) galleryMode = filter;
  }
  return {
    galleryMode,
    chipSlug,
    visible: galleryFlagsOnScreen(allFlags, galleryMode),
    allFlags,
    continentOrder,
  };
};