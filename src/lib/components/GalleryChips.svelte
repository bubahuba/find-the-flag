<script lang="ts">
  import {
    galleryFilterChipPlan,
    parseGalleryMainView,
    type GalleryMainView,
  } from "$lib/gallery";
  import { langStore, t } from "$lib/i18n";
  import { navigating } from "$app/state";
  import type { Continent, Flag } from "$lib/types";

  interface Props {
    allFlags: Flag[];
    continentOrder: Continent[];
    activeView: GalleryMainView;
    loadingView?: GalleryMainView | null;
  }

  let {
    allFlags,
    continentOrder,
    activeView,
    loadingView = null,
  }: Props = $props();

  /** Chip that should show loading pulse until gallery content is ready. */
  let chipLoadingView = $state<GalleryMainView | null>(null);
  let previousParentLoadingView = $state<GalleryMainView | null>(null);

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

  const inFlightView = $derived.by(() => {
    const navTo = navigating.to?.url.pathname;
    if (navTo) return parseGalleryMainView(navTo);
    if (loadingView) return loadingView;
    return null;
  });

  $effect.pre(() => {
    if (loadingView) chipLoadingView = loadingView;
  });

  /** Clear only after parent finishes swap (loadingView was set, then cleared). */
  $effect(() => {
    if (
      previousParentLoadingView &&
      !loadingView &&
      chipLoadingView === activeView
    ) {
      chipLoadingView = null;
    }
    previousParentLoadingView = loadingView;
  });

  function onChipPress(view: GalleryMainView): void {
    if (view !== activeView) chipLoadingView = view;
  }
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
        class={[
          "gallery-chip",
          activeView === chip.view && "gallery-chip--active",
          chipLoadingView === chip.view && "gallery-chip--loading",
        ]}
        aria-current={activeView === chip.view ? "page" : undefined}
        aria-busy={inFlightView === chip.view || undefined}
        onpointerdown={() => onChipPress(chip.view)}
      >
        {chip.label}
      </a>
    {/each}
  </div>
</div>