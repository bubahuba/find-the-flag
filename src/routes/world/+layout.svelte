<script lang="ts">
  import AppHeader from "$lib/components/AppHeader.svelte";
  import GalleryChips from "$lib/components/GalleryChips.svelte";
  import { langStore, t } from "$lib/i18n";

  let { children, data } = $props();
  const lang = $derived($langStore);
</script>

{#key lang}
  <div class="app__body">
    <AppHeader visible={data.visible} />
    <main class="gallery" aria-label={t("allFlagsGroup")}>
      <GalleryChips
        allFlags={data.allFlags}
        continentOrder={data.continentOrder}
        activeView={data.galleryView}
      />
      {#key data.galleryView}
        {@render children()}
      {/key}
    </main>
  </div>
{/key}