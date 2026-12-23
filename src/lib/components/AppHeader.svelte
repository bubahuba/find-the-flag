<script lang="ts">
  import { page } from "$app/state";
  import { playClick } from "$lib/audio";
  import { langStore, LANGUAGES, setLang, t } from "$lib/i18n";
  import { onlineState } from "$lib/online.svelte";
  import { cancelTaskSpeech, isTTSSupported, setTTSEnabled } from "$lib/tts";
  import { ttsState } from "$lib/ttsEnabled.svelte";
  import { showVisualMarkFor } from "$lib/visual";
  import type { Flag } from "$lib/types";

  interface Props {
    visible: Flag[];
    challenge?: import("svelte").Snippet;
    onSpeechToggle?: () => void;
  }

  let { visible, challenge, onSpeechToggle }: Props = $props();

  const inGallery = $derived(page.url.pathname.startsWith("/world"));
  const lang = $derived($langStore);
  const speechOn = $derived(ttsState.enabled);
  const speechOnline = $derived(onlineState.online);
  const speechLabel = $derived(
    !speechOnline
      ? t("speech_unavailable_offline")
      : speechOn
        ? t("speech_disable")
        : t("speech_enable"),
  );
  const showLegend = $derived(visible.some((f) => showVisualMarkFor(f, visible)));
</script>

{#key lang}
  <header class="header">
    <div class="header__top">
      <div class="brand">
        <img
          src="/app-icons/icon-192.png"
          width="40"
          height="40"
          alt=""
          class="brand__icon"
        />
        <div class="brand__heading">
          <h1>{t("appTitle")}</h1>
          {#if inGallery}
            <a class="brand__link" href="/">{t("backToGame")}</a>
          {:else}
            <a class="brand__link" href="/world">{t("allFlags")}</a>
          {/if}
        </div>
      </div>
      <div class="header__controls">
        <div class="header__controls__row">
          {#if isTTSSupported()}
            <button
              type="button"
              class={["speech-toggle", speechOn && "speech-toggle--on"]}
              aria-pressed={speechOn}
              aria-label={speechLabel}
              aria-disabled={!speechOnline}
              disabled={!speechOnline}
              title={speechLabel}
              onclick={() => {
                if (!speechOnline) return;
                void playClick();
                const next = !ttsState.enabled;
                setTTSEnabled(next);
                onSpeechToggle?.();
              }}
            >
              {#if speechOn}
                <svg
                  class="speech-toggle__icon"
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  aria-hidden="true"
                >
                  <path
                    d="M11 5 6 9H3v6h3l5 4V5Z"
                    stroke="currentColor"
                    stroke-width="1.75"
                    stroke-linejoin="round"
                  />
                  <path
                    d="M15.5 8.5a5 5 0 0 1 0 7"
                    stroke="currentColor"
                    stroke-width="1.75"
                    stroke-linecap="round"
                  />
                  <path
                    d="M18 6a8.5 8.5 0 0 1 0 12"
                    stroke="currentColor"
                    stroke-width="1.75"
                    stroke-linecap="round"
                  />
                </svg>
              {:else}
                <svg
                  class="speech-toggle__icon"
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  aria-hidden="true"
                >
                  <path
                    d="M11 5 6 9H3v6h3l5 4V5Z"
                    stroke="currentColor"
                    stroke-width="1.75"
                    stroke-linejoin="round"
                  />
                  <path
                    d="M17 9 21 13M21 9l-4 4"
                    stroke="currentColor"
                    stroke-width="1.75"
                    stroke-linecap="round"
                  />
                </svg>
              {/if}
            </button>
          {/if}
          <select
            class="lang__select"
            aria-label={t("languageLabel")}
            value={lang}
            onchange={(e) => {
              cancelTaskSpeech();
              setLang(e.currentTarget.value);
            }}
          >
            {#each LANGUAGES as { code, label }}
              <option value={code}>{label}</option>
            {/each}
          </select>
        </div>
      </div>
    </div>
    {#if showLegend}
      <p class="flag-marker-legend" title={t("flagVisualMarkerLegend")}>
        <span class="flag-marker-legend__mark" aria-hidden="true">*</span>
        <span class="flag-marker-legend__text"
          >{t("flagVisualMarkerLegend")}</span
        >
      </p>
    {/if}
    {#if challenge}
      {@render challenge()}
    {/if}
  </header>
{/key}