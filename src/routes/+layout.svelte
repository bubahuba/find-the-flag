<script lang="ts">
  import "../app.css";
  import { onMount } from "svelte";
  import { bindGameAudioGestures } from "$lib/audio";
  import { initPwa, refreshApp } from "$lib/pwa";
  import { bindPullToRefresh } from "$lib/pullToRefresh";
  import { getLang, setLang, t } from "$lib/i18n";
  import { bindOnlineStatus } from "$lib/online.svelte";
  import { cancelTaskSpeech, prepareTTS } from "$lib/tts";

  let { children } = $props();

  onMount(() => {
    if (import.meta.env.DEV) void import("$lib/devPwaCleanup");
    const unbindOnline = bindOnlineStatus();
    const onOffline = () => cancelTaskSpeech();
    window.addEventListener("offline", onOffline);
    bindGameAudioGestures();
    prepareTTS();
    setLang(getLang());
    initPwa();
    bindPullToRefresh({
      onRefresh: refreshApp,
      getMessage: (key) => {
        if (key === "pull") return t("pullToRefresh");
        if (key === "release") return t("pullToRefreshRelease");
        return t("refreshing");
      },
    });
    return () => {
      unbindOnline();
      window.removeEventListener("offline", onOffline);
    };
  });
</script>

<svelte:head>
  <title>{t("appTitle")}</title>
  <link rel="manifest" href="/manifest.webmanifest" />
</svelte:head>

<div class="app-shell">
  {@render children()}
</div>