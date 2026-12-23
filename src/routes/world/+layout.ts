import type { LayoutLoad } from "./$types";
import {
  galleryFlagsOnScreen,
  parseGalleryMainView,
  type GalleryMainView,
} from "$lib/gallery";

export const prerender = true;

export const load: LayoutLoad = async ({ url, parent }) => {
  const { allFlags, continentOrder } = await parent();
  const galleryView: GalleryMainView = parseGalleryMainView(url.pathname);
  return {
    galleryView,
    chipSlug: galleryView,
    visible: galleryFlagsOnScreen(allFlags, galleryView, continentOrder),
    allFlags,
    continentOrder,
  };
};