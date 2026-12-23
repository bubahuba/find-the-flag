<script lang="ts">
  import { page } from "$app/state";
  import { galleryFilterChipPlan, galleryFilterToSlug } from "$lib/gallery";
  import { galleryChipLabel, langStore, t } from "$lib/i18n";
  import type { Challenge, Continent, Flag } from "$lib/types";

  interface Props {
    allFlags: Flag[];
    continentOrder: Continent[];
  }

  let { allFlags, continentOrder }: Props = $props();

  const lang = $derived($langStore);
  const pathname = $derived(page.url.pathname);
  const chipPlan = $derived(
    galleryFilterChipPlan(allFlags, continentOrder),
  );

  function chipHref(slug: string | null): string {
    return slug ? `/world/${slug}` : "/world";
  }

  function isAllActive(): boolean {
    return pathname === "/world" || pathname === "/world/";
  }

  function isSlugActive(slug: string): boolean {
    return pathname === `/world/${slug}`;
  }

  function continentActive(challenge: Challenge): boolean {
    if (isAllActive()) return false;
    return isSlugActive(galleryFilterToSlug(challenge));
  }

  const continentChips = $derived.by(() => {
    void lang;
    return chipPlan.continents.map((challenge) => ({
      slug: galleryFilterToSlug(challenge),
      label: galleryChipLabel(challenge),
      active: continentActive(challenge),
    }));
  });

  const traitChips = $derived.by(() => {
    void lang;
    return chipPlan.traits.map((challenge) => {
      const slug = galleryFilterToSlug(challenge);
      return {
        slug,
        label: galleryChipLabel(challenge),
        active: isSlugActive(slug),
      };
    });
  });
</script>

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

<style>
  .gallery-chip {
    text-decoration: none;
    color: inherit;
    font: inherit;
    cursor: pointer;
  }
</style>