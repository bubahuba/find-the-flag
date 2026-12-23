import { getContext, onMount, setContext, tick } from "svelte";

export const GALLERY_CONTENT_READY_KEY = Symbol("galleryContentReady");

export type GalleryContentReadyContext = {
  markContentReady: () => void;
};

export function setGalleryContentReadyContext(
  api: GalleryContentReadyContext,
): void {
  setContext(GALLERY_CONTENT_READY_KEY, api);
}

/** Call once per gallery tab page after its grid has mounted. */
export function registerGalleryContentReady(): void {
  const ctx = getContext<GalleryContentReadyContext | undefined>(
    GALLERY_CONTENT_READY_KEY,
  );
  if (!ctx) return;

  onMount(() => {
    void tick().then(() => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          ctx.markContentReady();
        });
      });
    });
  });
}