<script lang="ts">
  import { ROUGH_MAX, shapeTask, type ShapeResult, type TaskDraft } from '#lib/taskShaper.js';
  import * as m from '#lib/paraglide/messages.js';

  let { onApply, applyLabel }: { onApply: (draft: TaskDraft) => void; applyLabel: string } =
    $props();

  let rough = $state('');
  let working = $state(false);
  let error = $state('');
  let result = $state<ShapeResult | null>(null);

  async function shape(e: Event) {
    e.preventDefault();
    if (!rough.trim() || working) return;
    working = true;
    error = '';
    result = null;
    try {
      // Loaded on demand: the Firebase SDK is only needed once someone asks for a draft.
      const { shaperModel } = await import('#lib/firebase.js');
      result = await shapeTask(shaperModel(), rough);
    } catch {
      error = m.shaper_error();
    }
    working = false;
  }
</script>

<section class="shaper" aria-labelledby="shaper-title">
  <h2 id="shaper-title" class="h-m">{m.shaper_title()}</h2>
  <p class="small muted">{m.shaper_lede()}</p>
  <div class="field">
    <label for="shaper-rough">{m.shaper_label()}</label>
    <textarea
      id="shaper-rough"
      class="input"
      maxlength={ROUGH_MAX}
      bind:value={rough}
      placeholder={m.shaper_placeholder()}
    ></textarea>
    <span class="hint">{m.shaper_privacy()}</span>
  </div>
  <button class="patch-btn" type="button" onclick={shape} disabled={working || !rough.trim()}>
    {working ? m.shaper_working() : m.shaper_button()}
  </button>

  <div aria-live="polite">
    {#if error}<p class="notice notice--error" role="alert">{error}</p>{/if}
    {#if result}
      <div class="draft">
        <p class="small muted">
          {result.source === 'on_device'
            ? m.shaper_source_device()
            : result.source === 'in_cloud'
              ? m.shaper_source_cloud()
              : m.shaper_source_unknown()}
        </p>
        <h3 class="h-s">{result.draft.title}</h3>
        <p>{result.draft.shortDescription}</p>
        <p class="brief">{result.draft.description}</p>
        <p class="small muted">
          {m.minutes_short({ count: result.draft.estimatedMinutes })}
          {#if result.draft.tags.length}· {result.draft.tags.map((t) => `#${t}`).join(' ')}{/if}
        </p>
        <p class="small muted">{m.shaper_check()}</p>
        <button class="patch-btn" type="button" onclick={() => result && onApply(result.draft)}>
          {applyLabel}
        </button>
      </div>
    {/if}
  </div>
</section>

<style>
  .shaper {
    display: grid;
    gap: 0.9rem;
    padding: 1.1rem;
    border-radius: var(--radius);
    box-shadow: inset 0 0 0 1.5px var(--c-line);
  }
  .shaper .patch-btn {
    justify-self: start;
  }
  .draft {
    display: grid;
    gap: 0.6rem;
    padding-top: 0.9rem;
    border-top: 1.5px dashed var(--c-line);
  }
  .brief {
    white-space: pre-line;
  }
</style>
