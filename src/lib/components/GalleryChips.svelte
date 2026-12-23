<script lang="ts">
  import { galleryFilterChipPlan, galleryFilterToSlug } from "$lib/gallery";
  import { galleryChipLabel, langStore, t } from "$lib/i18n";
  import type { Continent, Flag } from "$lib/types";

  interface Props {
    allFlags: Flag[];
    continentOrder: Continent[];
    /** `null` = All (`/world`), else segment under `/world/…` */
    activeSlug: string | null;
  }

  let { allFlags, continentOrder, activeSlug }: Props = $props();

  const lang = $derived($langStore);
  const chipPlan = $derived(
    galleryFilterChipPlan(allFlags, continentOrder),
  );

  function chipHref(slug: string | null): string {
    return slug ? `/world/${slug}` : "/world";
  }

  function isAllActive(): boolean {
    return activeSlug === null;
  }

  function isSlugActive(slug: string): boolean {
    return activeSlug === slug;
  }

  const continentChips = $derived(
    chipPlan.continents.map((challenge) => {
      const slug = galleryFilterToSlug(challenge);
      return {
        slug,
        label: galleryChipLabel(challenge),
        active: !isAllActive() && isSlugActive(slug),
      };
    }),
  );

  const traitChips = $derived(
    chipPlan.traits.map((challenge) => {
      const slug = galleryFilterToSlug(challenge);
      return {
        slug,
        label: galleryChipLabel(challenge),
        active: isSlugActive(slug),
      };
    }),
  );
</script>

{#key lang}
  <div class="gallery-filters">
    <div
      class="gallery-filters__chips"
      role="group"
      aria-label={t("galleryFiltersLabel")}
    >
      <a
        href="/world"
        class={["gallery-chip", isAllActive() && "gallery-chip--active"]}
        aria-current={isAllActive() ? "page" : undefined}
      >
        {t("galleryFilterAll")}
      </a>
      {#each continentChips as chip (chip.slug)}
        <a
          href={chipHref(chip.slug)}
          class={["gallery-chip", chip.active && "gallery-chip--active"]}
          aria-current={chip.active ? "page" : undefined}
        >
          {chip.label}
        </a>
      {/each}
      {#if chipPlan.showColorChip}
        <a
          href={chipHref("colors")}
          class={["gallery-chip", isSlugActive("colors") && "gallery-chip--active"]}
          aria-current={isSlugActive("colors") ? "page" : undefined}
        >
          {t("galleryFilterColors")}
        </a>
      {/if}
      {#each traitChips as chip (chip.slug)}
        <a
          href={chipHref(chip.slug)}
          class={["gallery-chip", chip.active && "gallery-chip--active"]}
          aria-current={chip.active ? "page" : undefined}
        >
          {chip.label}
        </a>
      {/each}
    </div>
  </div>
{/key}

<style>
  .gallery-chip {
    text-decoration: none;
    color: inherit;
    font: inherit;
    cursor: pointer;
  }
</style>