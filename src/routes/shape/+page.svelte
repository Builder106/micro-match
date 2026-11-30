<script lang="ts">
  import { page } from '$app/state';
  import Seo from '#lib/components/Seo.svelte';
  import TaskShaper from '#lib/components/TaskShaper.svelte';
  import { go } from '#lib/go.js';
  import { DRAFT_KEY } from '#lib/taskShaper.js';
  import type { TaskDraft } from '#lib/taskShaper.js';
  import type { Locale } from '#lib/locale.js';
  import * as m from '#lib/paraglide/messages.js';

  const locale = $derived((page.data.locale as Locale | undefined) ?? 'en');

  // The draft waits in this tab while the nonprofit signs in, then fills the task form.
  async function post(draft: TaskDraft) {
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    } catch {
      // Private windows can block storage; the draft is then just not carried over.
    }
    await go('/org', locale);
  }
</script>

<Seo title={m.shaper_meta_title()} description={m.shaper_meta_description()} />

<header class="page-head">
  <h1 class="display h-xl" tabindex="-1">{m.shaper_page_title()}</h1>
  <p class="lede">{m.shaper_page_lede()}</p>
</header>

<div class="shape">
  <TaskShaper onApply={post} applyLabel={m.shaper_post()} />
</div>

<style>
  .shape {
    max-width: 40rem;
  }
</style>
