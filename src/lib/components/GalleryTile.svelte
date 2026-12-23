<script lang="ts">
  import { playClick } from "$lib/audio";
  import FlagHost from "$lib/components/FlagHost.svelte";
  import { getLang, langStore, localizedFlagName, t } from "$lib/i18n";
  import { isTTSEnabled, speakTask } from "$lib/tts";
  import { showVisualMarkFor } from "$lib/visual";
  import type { Flag } from "$lib/types";

  interface Props {
    flag: Flag;
    visible: Flag[];
    revealed: boolean;
    ontoggle: (id: string, name: string, nowRevealed: boolean) => void;
  }

  let { flag, visible, revealed, ontoggle }: Props = $props();

  const lang = $derived($langStore);
  const name = $derived(localizedFlagName(flag));
  const showMark = $derived(showVisualMarkFor(flag, visible));
</script>

{#key lang}
  <button
    type="button"
    class={["tile", "gallery-tile", revealed && "gallery-tile--revealed"]}
    aria-label={name}
    aria-pressed={revealed}
    onclick={() => {
      void playClick();
      const now = !revealed;
      ontoggle(flag.id, name, now);
      if (now && isTTSEnabled()) speakTask(name, getLang());
    }}
  >
    <span class="tile__media">
      <FlagHost image={flag.image} variant="gallery" />
      <span class="gallery-tile__caption" aria-hidden="true">
        <span class="gallery-tile__caption-text">{name}</span>
      </span>
      {#if showMark}
        <span
          class="tile__visual-mark"
          title={t("flagVisualMarkerLegend")}
          aria-label={t("flagVisualMarkerLegend")}>{flag.visualMarker}</span
        >
      {/if}
    </span>
  </button>
{/key}