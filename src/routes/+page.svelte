<script lang="ts">
  import AppHeader from "$lib/components/AppHeader.svelte";
  import FlagHost from "$lib/components/FlagHost.svelte";
  import { flagInspect } from "$lib/flagInspect";
  import {
    playApplause,
    playBoo,
    playNextRound,
    playSelect,
    playSubmit,
  } from "$lib/audio";
  import {
    buildChallengePool,
    buildRound,
    challengeLabel,
    isGoodScore,
    isPerfectScore,
    scoreRound,
    type RoundScore,
  } from "$lib/game";
  import {
    getLang,
    langStore,
    localizedFlagName,
    t,
  } from "$lib/i18n";
  import { showVisualMarkFor } from "$lib/visual";
  import {
    cancelTaskSpeech,
    isTTSEnabled,
    speakTask,
  } from "$lib/tts";
  import { onMount } from "svelte";
  import type { Challenge, Round } from "$lib/types";

  let { data } = $props();
  const lang = $derived($langStore);

  let challengePool = $state<Challenge[]>([]);
  let poolIndex = $state(0);
  let round = $state<Round | null>(null);
  let selected = $state(new Set<string>());
  let phase = $state<"play" | "result">("play");
  let lastResult = $state<RoundScore | null>(null);

  function shuffleInPlace<T>(arr: T[]): void {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = arr[i]!;
      arr[i] = arr[j]!;
      arr[j] = tmp;
    }
  }

  function startPool() {
    challengePool = buildChallengePool(data.allFlags);
    shuffleInPlace(challengePool);
    poolIndex = 0;
  }

  function nextRound() {
    if (challengePool.length === 0) startPool();
    for (let attempt = 0; attempt < challengePool.length; attempt++) {
      const challenge =
        challengePool[(poolIndex + attempt) % challengePool.length]!;
      try {
        round = buildRound(data.allFlags, challenge);
        poolIndex = (poolIndex + attempt + 1) % challengePool.length;
        selected = new Set();
        phase = "play";
        lastResult = null;
        announceTask();
        return;
      } catch {
        /* try another challenge */
      }
    }
    round = null;
  }

  function announceTask() {
    if (!round || phase !== "play") return;
    speakTask(challengeLabel(round.challenge), getLang());
  }

  function toggleFlag(id: string) {
    if (phase !== "play") return;
    const wasSelected = selected.has(id);
    const next = new Set(selected);
    if (wasSelected) next.delete(id);
    else next.add(id);
    selected = next;
    void playSelect(!wasSelected);
  }

  function submitAnswer() {
    if (phase !== "play" || !round) return;
    cancelTaskSpeech();
    void playSubmit();
    phase = "result";
    lastResult = scoreRound(round.correctIds, [...selected]);
    const { n, x, wrong } = lastResult;
    setTimeout(() => {
      void (async () => {
        if (lastResult && isPerfectScore(lastResult)) await playApplause(true);
        else if (isGoodScore(n, x, wrong)) await playApplause(false);
        else await playBoo(x > 0 && (n === 0 || n / x < 0.35));
      })();
    }, 320);
  }

  function resultHint(n: number, x: number, wrong: number): string {
    if (n === x && wrong === 0) return t("hint_perfect");
    if (isGoodScore(n, x, wrong)) return t("hint_good");
    if (n === 0) return t("hint_zero");
    return t("hint_close");
  }

  function tileResultClass(flagId: string): string {
    if (phase !== "result" || !round || !lastResult) return "";
    const should = round.correctIds.has(flagId);
    const picked = selected.has(flagId);
    if (should && picked) return "tile--ok";
    if (should && !picked) return "tile--miss";
    if (!should && picked) return "tile--wrong";
    return "";
  }

  function onTileClick(e: MouseEvent, id: string, btn: HTMLButtonElement) {
    if (btn.dataset.inspectDrag === "1") {
      delete btn.dataset.inspectDrag;
      e.preventDefault();
      return;
    }
    toggleFlag(id);
  }

  onMount(() => {
    startPool();
    nextRound();
  });
</script>

{#if !round}
    <p class="error">{t("roundError")}</p>
  {:else}
    {@const currentRound = round}
    <div class="app__body">
      <AppHeader
        visible={currentRound.grid}
        onSpeechToggle={() => {
          if (isTTSEnabled() && phase === "play") announceTask();
        }}
      >
        {#snippet challenge()}
          <p class="challenge" id="challenge-text">
            {challengeLabel(currentRound.challenge)}
          </p>
        {/snippet}
      </AppHeader>
      <main class="grid" role="group" aria-label={t("flagsGroup")}>
        {#each currentRound.grid as flag (flag.id)}
          {@const _lang = lang}
          {@const name = localizedFlagName(flag)}
          {@const resultClass = tileResultClass(flag.id)}
          {@const isSel = selected.has(flag.id)}
          <button
            type="button"
            class="tile {isSel ? 'tile--selected' : ''} {resultClass}"
            aria-pressed={isSel}
            aria-label={name}
            disabled={phase === "result"}
            onclick={(e) =>
              onTileClick(e, flag.id, e.currentTarget as HTMLButtonElement)}
          >
            <span
              class="tile__media tile__media--inspect"
              use:flagInspect
            >
              <FlagHost image={flag.image} />
              {#if resultClass === "tile--wrong"}
                <span class="tile__wrong-mark" aria-hidden="true"></span>
              {/if}
              {#if showVisualMarkFor(flag, currentRound.grid)}
                <span
                  class="tile__visual-mark"
                  title={t("flagVisualMarkerLegend")}
                  aria-label={t("flagVisualMarkerLegend")}
                  >{flag.visualMarker}</span
                >
              {/if}
            </span>
            {#if phase === "result"}
              <span class="tile__name">{name}</span>
            {/if}
          </button>
        {/each}
      </main>
    </div>
    <footer class="footer">
      {#if phase === "play"}
        <button
          type="button"
          class="btn btn--primary"
          onclick={() => submitAnswer()}
        >
          {t("checkAnswers")}
        </button>
      {:else if lastResult}
        {@const { n, x, wrong } = lastResult}
        <div class="result">
          <p class="result__score">{t("score", { n, x })}</p>
          <p class="result__hint">{resultHint(n, x, wrong)}</p>
          <button
            type="button"
            class="btn btn--primary"
            onclick={() => {
              void playNextRound();
              nextRound();
            }}
          >
            {t("nextRound")}
          </button>
        </div>
      {/if}
    </footer>
  {/if}