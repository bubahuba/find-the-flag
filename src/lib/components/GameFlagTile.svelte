<script lang="ts">
  import FlagHost from "$lib/components/FlagHost.svelte";
  import { attachFlagInspect } from "$lib/flagInspect";
  import { langStore, localizedFlagName, t } from "$lib/i18n";
  import { showVisualMarkFor } from "$lib/visual";
  import type { Flag } from "$lib/types";

  interface Props {
    flag: Flag;
    grid: Flag[];
    phase: "play" | "result";
    selected: Set<string>;
    correctIds: Set<string>;
    onTileClick: (e: MouseEvent, id: string, btn: HTMLButtonElement) => void;
  }

  let { flag, grid, phase, selected, correctIds, onTileClick }: Props = $props();

  const lang = $derived($langStore);
  const name = $derived.by(() => {
    void lang;
    return localizedFlagName(flag);
  });
  const isSel = $derived(selected.has(flag.id));
  const resultClass = $derived.by(() => {
    if (phase !== "result") return "";
    const should = correctIds.has(flag.id);
    const picked = selected.has(flag.id);
    if (should && picked) return "tile--ok";
    if (should && !picked) return "tile--miss";
    if (!should && picked) return "tile--wrong";
    return "";
  });
  const showMark = $derived(showVisualMarkFor(flag, grid));
</script>

<button
  type="button"
  class={[
    "tile",
    isSel && "tile--selected",
    resultClass,
    phase === "result" && "gallery-tile--revealed",
  ]}
  aria-pressed={isSel}
  aria-label={name}
  disabled={phase === "result"}
  onclick={(e) => onTileClick(e, flag.id, e.currentTarget as HTMLButtonElement)}
>
  <span class="tile__media tile__media--inspect" {@attach attachFlagInspect}>
    <FlagHost image={flag.image} />
    {#if resultClass === "tile--wrong"}
      <span class="tile__wrong-mark" aria-hidden="true"></span>
    {/if}
    {#if showMark}
      <span
        class="tile__visual-mark"
        title={t("flagVisualMarkerLegend")}
        aria-label={t("flagVisualMarkerLegend")}>{flag.visualMarker}</span
      >
    {/if}
    <span class="gallery-tile__caption" aria-hidden={phase !== "result"}>
      <span class="gallery-tile__caption-text">{name}</span>
    </span>
  </span>
</button>