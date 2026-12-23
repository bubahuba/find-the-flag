<script lang="ts">
  import AppHeader from "$lib/components/AppHeader.svelte";
  import GameFlagTile from "$lib/components/GameFlagTile.svelte";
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
    t,
  } from "$lib/i18n";
  import { preloadFlagSvgsForGrid } from "$lib/flagSvg";
  import {
    quizTileIn,
    quizTileOut,
    quizTileOutroMs,
  } from "$lib/quizTileTransition";
  import {
    cancelTaskSpeech,
    isTTSEnabled,
    speakTask,
  } from "$lib/tts";
  import { onMount, tick } from "svelte";
  import type { Challenge, Round } from "$lib/types";

  let { data } = $props();
  const lang = $derived($langStore);

  let challengePool = $state<Challenge[]>([]);
  let poolIndex = $state(0);
  let round = $state<Round | null>(null);
  let selected = $state(new Set<string>());
  let phase = $state<"play" | "result">("play");
  let lastResult = $state<RoundScore | null>(null);
  /** Bumped when a new play grid is shown — drives staggered tile entrance. */
  let enterGeneration = $state(0);
  /** When false, current grid plays `out:` before the next round mounts. */
  let gridShown = $state(true);

  function waitMs(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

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

  async function nextRound() {
    if (challengePool.length === 0) startPool();
    for (let attempt = 0; attempt < challengePool.length; attempt++) {
      const challenge =
        challengePool[(poolIndex + attempt) % challengePool.length]!;
      try {
        const next = buildRound(data.allFlags, challenge);
        const previous = round;
        if (previous && gridShown) {
          gridShown = false;
          await tick();
          await waitMs(quizTileOutroMs(previous.grid.length));
        }
        await preloadFlagSvgsForGrid(next.grid);
        poolIndex = (poolIndex + attempt + 1) % challengePool.length;
        selected = new Set();
        phase = "play";
        lastResult = null;
        round = next;
        enterGeneration += 1;
        gridShown = true;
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
    playSelect(!wasSelected);
  }

  function submitAnswer() {
    if (phase !== "play" || !round) return;
    cancelTaskSpeech();
    playSubmit();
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

  function onTileClick(e: MouseEvent, id: string, btn: HTMLButtonElement) {
    if (btn.dataset.inspectDrag === "1") {
      delete btn.dataset.inspectDrag;
      e.preventDefault();
      return;
    }
    toggleFlag(id);
  }

  const challengeText = $derived.by(() => {
    void lang;
    if (!round) return "";
    return challengeLabel(round.challenge);
  });

  const ui = $derived.by(() => {
    void lang;
    return {
      roundError: t("roundError"),
      flagsGroup: t("flagsGroup"),
      checkAnswers: t("checkAnswers"),
      nextRound: t("nextRound"),
    };
  });

  const resultCopy = $derived.by(() => {
    void lang;
    if (!lastResult) return null;
    const { n, x, wrong } = lastResult;
    return {
      score: t("score", { n, x }),
      hint: resultHint(n, x, wrong),
    };
  });

  onMount(() => {
    startPool();
    void nextRound();
  });
</script>

{#if !round}
  <p class="error">{ui.roundError}</p>
{:else}
  <div class="app__body">
    <AppHeader
      visible={round.grid}
      onSpeechToggle={() => {
        if (isTTSEnabled() && phase === "play") announceTask();
      }}
    >
      {#snippet challenge()}
        <p class="challenge" id="challenge-text">{challengeText}</p>
      {/snippet}
    </AppHeader>
    <main class="grid" role="group" aria-label={ui.flagsGroup}>
      {#if gridShown}
        {#key enterGeneration}
          {#each round.grid as flag, index (flag.id)}
            <div
              class="grid__cell"
              in:quizTileIn|global={{ index }}
              out:quizTileOut|global={{ index }}
            >
            <GameFlagTile
              {flag}
              grid={round.grid}
              {phase}
              {selected}
              correctIds={round.correctIds}
              {onTileClick}
            />
            </div>
          {/each}
        {/key}
      {/if}
    </main>
  </div>
  <footer class="footer">
    {#if phase === "play"}
      <button type="button" class="btn btn--primary" onclick={() => submitAnswer()}>
        {ui.checkAnswers}
      </button>
    {:else if resultCopy}
      <div class="result">
        <p class="result__score">{resultCopy.score}</p>
        <p class="result__hint">{resultCopy.hint}</p>
        <button
          type="button"
          class="btn btn--primary"
          onclick={() => {
            playNextRound();
            void nextRound();
          }}
        >
          {ui.nextRound}
        </button>
      </div>
    {/if}
  </footer>
{/if}