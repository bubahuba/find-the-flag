<script lang="ts">
  import AppHeader from "$lib/components/AppHeader.svelte";
  import GalleryChips from "$lib/components/GalleryChips.svelte";
  import type { GalleryMainView } from "$lib/gallery";
  import { setGalleryContentReadyContext } from "$lib/galleryContentReady";
  import { t } from "$lib/i18n";

  let { children, data } = $props();

  let contentLoadingView = $state<GalleryMainView | null>(null);
  let previousGalleryView = $state<GalleryMainView | null>(null);

  /** Before child effects so chip loading class never gaps after navigation. */
  $effect.pre(() => {
    const view = data.galleryView;
    if (previousGalleryView !== null && previousGalleryView !== view) {
      contentLoadingView = view;
    }
    previousGalleryView = view;
  });

  setGalleryContentReadyContext({
    markContentReady: () => {
      contentLoadingView = null;
    },
  });
</script>

<div class="app__body">
  <AppHeader visible={data.visible} />
  <div class="gallery">
    <div class="gallery__chrome">
      <GalleryChips
        allFlags={data.allFlags}
        continentOrder={data.continentOrder}
        activeView={data.galleryView}
        loadingView={contentLoadingView}
      />
    </div>
    <main class="gallery__content" aria-label={t("allFlagsGroup")}>
      {#key data.galleryView}
        {@render children()}
      {/key}
    </main>
  </div>
</div>