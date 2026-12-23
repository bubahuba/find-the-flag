<script lang="ts">
  import GalleryTile from "$lib/components/GalleryTile.svelte";
  import { galleryColorSections } from "$lib/gallery";
  import { registerGalleryContentReady } from "$lib/galleryContentReady";
  import { colorLabel, langStore } from "$lib/i18n";
  import { quizTileIn } from "$lib/quizTileTransition";

  registerGalleryContentReady();

  let { data } = $props();
  const lang = $derived($langStore);

  let revealed = $state(new Set<string>());

  const sections = $derived(galleryColorSections(data.allFlags));

  function toggleReveal(id: string, _name: string, now: boolean) {
    const next = new Set(revealed);
    if (now) next.add(id);
    else next.delete(id);
    revealed = next;
  }
</script>

{#key lang}
  <div class="gallery__sections">
    {#each sections as { color, flags } (color)}
      <section class="gallery-section" aria-labelledby="gallery-color-{color}">
        <h2 class="gallery-section__title" id="gallery-color-{color}">
          {colorLabel(color)}
        </h2>
        <div
          class="grid gallery-section__grid"
          role="group"
          aria-label={colorLabel(color)}
        >
          {#each flags as flag, index (flag.id)}
            <div class="grid__cell" in:quizTileIn|global={{ index }}>
              <GalleryTile
                {flag}
                visible={data.visible}
                revealed={revealed.has(flag.id)}
                ontoggle={toggleReveal}
              />
            </div>
          {/each}
        </div>
      </section>
    {/each}
  </div>
{/key}