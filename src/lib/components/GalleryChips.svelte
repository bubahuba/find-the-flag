<script lang="ts">
  import { galleryFilterChipPlan, type GalleryMainView } from "$lib/gallery";
  import { langStore, t } from "$lib/i18n";
  import type { Continent, Flag } from "$lib/types";

  interface Props {
    allFlags: Flag[];
    continentOrder: Continent[];
    activeView: GalleryMainView;
  }

  let { allFlags, continentOrder, activeView }: Props = $props();

  const lang = $derived($langStore);
  const chipPlan = $derived(
    galleryFilterChipPlan(allFlags, continentOrder),
  );

  const mainChips = $derived.by(() => {
    void lang;
    const chips: {
      view: GalleryMainView;
      href: string;
      label: string;
    }[] = [
      {
        view: "continents",
        href: "/world",
        label: t("galleryFilterContinents"),
      },
    ];
    if (chipPlan.showColorChip) {
      chips.push({
        view: "colors",
        href: "/world/colors",
        label: t("galleryFilterColors"),
      });
    }
    if (chipPlan.traits.length > 0) {
      chips.push({
        view: "style",
        href: "/world/style",
        label: t("galleryFilterStyle"),
      });
    }
    return chips;
  });
</script>

<div class="gallery-filters">
  <div
    class="gallery-filters__chips"
    role="group"
    aria-label={t("galleryFiltersLabel")}
  >
    {#each mainChips as chip (chip.view)}
      <a
        href={chip.href}
        class={["gallery-chip", activeView === chip.view && "gallery-chip--active"]}
        aria-current={activeView === chip.view ? "page" : undefined}
      >
        {chip.label}
      </a>
    {/each}
  </div>
</div>

<style>
  .gallery-chip {
    text-decoration: none;
    color: inherit;
    font: inherit;
    cursor: pointer;
  }
</style>