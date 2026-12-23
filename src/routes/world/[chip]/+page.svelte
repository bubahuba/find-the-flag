<script lang="ts">
  import GalleryTile from "$lib/components/GalleryTile.svelte";
  import { galleryColorSections, galleryVisibleFlags } from "$lib/gallery";
  import { colorLabel, galleryChipLabel, langStore } from "$lib/i18n";
  import type { GalleryFilter } from "$lib/gallery";

  let { data } = $props();
  const lang = $derived($langStore);
  const filter = $derived(data.filter);

  let revealed = $state(new Set<string>());

  const colorSections = $derived(
    filter === "colors" ? galleryColorSections(data.allFlags) : [],
  );

  const singleFlags = $derived(
    filter !== "colors" ? galleryVisibleFlags(data.allFlags, filter) : [],
  );

  const selectionTitle = $derived(
    filter === "colors" ? "" : galleryChipLabel(filter),
  );

  function toggleReveal(id: string, _name: string, now: boolean) {
    const next = new Set(revealed);
    if (now) next.add(id);
    else next.delete(id);
    revealed = next;
  }
</script>

{#key lang}
  {#if filter === "colors"}
    <div class="gallery__sections">
      {#each colorSections as { color, flags } (color)}
        <section class="gallery-section" aria-labelledby="gallery-color-{color}">
          <h2 class="gallery-section__title" id="gallery-color-{color}">
            {colorLabel(color)}
          </h2>
          <div
            class="grid gallery-section__grid"
            role="group"
            aria-label={colorLabel(color)}
          >
            {#each flags as flag (flag.id)}
              <GalleryTile
                {flag}
                visible={data.visible}
                revealed={revealed.has(flag.id)}
                ontoggle={toggleReveal}
              />
            {/each}
          </div>
        </section>
      {/each}
    </div>
  {:else}
    <h2 class="gallery__selection-title">{selectionTitle}</h2>
    <div
      class="grid gallery__grid"
      role="group"
      aria-label={selectionTitle}
    >
      {#each singleFlags as flag (flag.id)}
        <GalleryTile
          {flag}
          visible={data.visible}
          revealed={revealed.has(flag.id)}
          ontoggle={toggleReveal}
        />
      {/each}
    </div>
  {/if}
{/key}