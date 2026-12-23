<script lang="ts">
  import { attachFlagSvgHost } from "$lib/flagSvg";

  interface Props {
    image: string;
    inspect?: boolean;
    /** Gallery: lazy `<img>` only — avoids hundreds of inline SVG hydrations while scrolling. */
    variant?: "game" | "gallery";
  }

  let { image, inspect = false, variant = "game" }: Props = $props();

  const src = $derived(image.startsWith("/") ? image : `/${image}`);
</script>

{#if variant === "gallery"}
  <img
    class="tile__flag-gallery"
    {src}
    alt=""
    width="1200"
    height="800"
    loading="lazy"
    decoding="async"
    draggable="false"
    aria-hidden="true"
  />
{:else}
  <span class="tile__flag-pan">
    <span
      class="tile__flag"
      data-src={src}
      aria-hidden="true"
      {@attach attachFlagSvgHost}
    ></span>
  </span>
{/if}