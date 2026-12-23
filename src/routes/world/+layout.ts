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
  if (path !== "/world") {
    const slug = path.replace(/^\/world\//, "");
    const filter = gallerySlugToFilter(slug, allFlags, continentOrder);
    if (filter) galleryMode = filter;
  }
  return {
    galleryMode,
    visible: galleryFlagsOnScreen(allFlags, galleryMode),
    allFlags,
    continentOrder,
  };
};