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
    const slug = galleryFilterToSlug(challenge);
    return isSlugActive(slug);
  }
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
        class="gallery-chip"
        class:gallery-chip--active={isAllActive()}
        aria-current={isAllActive() ? "page" : undefined}
      >
        {t("galleryFilterAll")}
      </a>
      {#each chipPlan.continents as challenge (galleryFilterToSlug(challenge))}
        {@const slug = galleryFilterToSlug(challenge)}
        <a
          href={chipHref(slug)}
          class="gallery-chip"
          class:gallery-chip--active={continentActive(challenge)}
          aria-current={continentActive(challenge) ? "page" : undefined}
        >
          {galleryChipLabel(challenge)}
        </a>
      {/each}
      {#if chipPlan.showColorChip}
        <a
          href={chipHref("colors")}
          class="gallery-chip"
          class:gallery-chip--active={isSlugActive("colors")}
          aria-current={isSlugActive("colors") ? "page" : undefined}
        >
          {t("galleryFilterColors")}
        </a>
      {/if}
      {#each chipPlan.traits as challenge (challenge.type)}
        {@const slug = galleryFilterToSlug(challenge)}
        <a
          href={chipHref(slug)}
          class="gallery-chip"
          class:gallery-chip--active={isSlugActive(slug)}
          aria-current={isSlugActive(slug) ? "page" : undefined}
        >
          {galleryChipLabel(challenge)}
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