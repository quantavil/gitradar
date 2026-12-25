<script lang="ts">
  import { untrack } from 'svelte'
  import { AiError, listModels, PROVIDER_IDS, PROVIDERS, verifyKey, type Model, type ProviderId } from './ai/providers'
  import { ai } from './ai/settings.svelte'

  const SHOWN = 80

  let draft = $state('')
  let reveal = $state(false)
  let status = $state<{ kind: 'busy' | 'ok' | 'error'; text: string } | null>(null)
  let models = $state.raw<Model[]>([])
  let loading = $state(false)
  let listError = $state('')
  let query = $state('')
  let controller: AbortController | null = null

  const provider = $derived(PROVIDERS[ai.provider])
  const verified = $derived(ai.key !== '' && draft.trim() === ai.key)
  const chosen = $derived(models.find((model) => model.id === ai.model))
  const matches = $derived.by(() => {
    const terms = query.toLowerCase().split(/\s+/).filter(Boolean)
    return models.filter((model) => {
      const haystack = `${model.id} ${model.name} ${model.note}`.toLowerCase()
      return terms.every((term) => haystack.includes(term))
    })
  })
  // The chosen model stays on top so it can be seen without searching.
  const shown = $derived(
    [...(chosen && !query ? [chosen] : []), ...matches.filter((model) => query || model.id !== ai.model)].slice(
      0,
      SHOWN,
    ),
  )

  const message = (error: unknown) => (error instanceof AiError ? error.message : 'Something went wrong.')

  async function fetchModels(id: ProviderId, key: string, signal: AbortSignal) {
    loading = true
    listError = ''
    try {
      const found = await listModels(id, key, signal)
      if (!signal.aborted) models = found
    } catch (error) {
      if (!signal.aborted) listError = message(error)
    } finally {
      if (!signal.aborted) loading = false
    }
  }

  // Switching provider starts over; the list is fetched by itself whenever it can be.
  $effect(() => {
    const id = ai.provider
    return untrack(() => {
      controller = new AbortController()
      draft = ai.key
      reveal = false
      status = null
      models = []
      query = ''
      listError = ''
      loading = false
      if (id === 'openrouter' || ai.key) void fetchModels(id, ai.key, controller.signal)
      return () => controller?.abort()
    })
  })

  async function verify(event: SubmitEvent) {
    event.preventDefault()
    const id = ai.provider
    const key = draft.trim()
    if (!key || !controller) return
    const { signal } = controller
    status = { kind: 'busy', text: 'Checking the key…' }
    try {
      const detail = await verifyKey(id, key, signal)
      if (signal.aborted) return
      ai.saveKey(id, key)
      status = { kind: 'ok', text: detail }
      await fetchModels(id, key, signal)
    } catch (error) {
      if (!signal.aborted) status = { kind: 'error', text: message(error) }
    }
  }

  function forget() {
    ai.forgetKey(ai.provider)
    draft = ''
    status = null
    if (ai.provider === 'gemini') models = []
  }
</script>

<div class="pills" role="group" aria-label="Provider">
  {#each PROVIDER_IDS as id (id)}
    <button type="button" class="pill" aria-pressed={ai.provider === id} onclick={() => (ai.provider = id)}>
      {PROVIDERS[id].label}
    </button>
  {/each}
</div>

<form onsubmit={verify}>
  <label for="ai-key">1. API key</label>
  <div class="line">
    <input
      id="ai-key"
      class="field"
      type={reveal ? 'text' : 'password'}
      placeholder={provider.placeholder}
      autocomplete="off"
      autocapitalize="none"
      spellcheck="false"
      bind:value={draft}
      oninput={() => (status = null)}
    />
    <button type="button" class="btn" aria-pressed={reveal} onclick={() => (reveal = !reveal)}>
      {reveal ? 'Hide' : 'Show'}
    </button>
    <button type="submit" class="btn pri" disabled={!draft.trim() || status?.kind === 'busy'}>Verify</button>
  </div>
  <p class={['status', status?.kind]} role="status">
    {#if status}
      {status.text}
    {:else if verified}
      Saved key in use.
      <button type="button" class="link" onclick={forget}>Remove it</button>
    {:else}
      <a class="link" href={provider.keyUrl} target="_blank" rel="noopener noreferrer">Get your {provider.label} key</a>
    {/if}
  </p>
</form>

<fieldset>
  <legend>2. Model</legend>
  {#if loading}
    <p class="note">Fetching models…</p>
  {:else if listError}
    <p class="status error">{listError}</p>
  {:else if models.length === 0}
    <p class="note">Verify your key to see the models it can use.</p>
  {:else}
    <input
      type="search"
      class="field"
      placeholder={`Search ${models.length} models`}
      aria-label="Search models"
      bind:value={query}
    />
    <div class="models">
      {#each shown as model (model.id)}
        <label class="model">
          <input
            type="radio"
            name="model"
            value={model.id}
            checked={ai.model === model.id}
            onchange={() => (ai.model = model.id)}
          />
          <span class="name">{model.name}</span>
          <span class="id">{model.id}{model.note ? ` · ${model.note}` : ''}</span>
        </label>
      {:else}
        <p class="note">No model matches.</p>
      {/each}
    </div>
    {#if matches.length > shown.length}
      <p class="note">Showing {shown.length} of {matches.length}. Search to narrow it down.</p>
    {/if}
  {/if}
</fieldset>

<div class="interests">
  <label for="ai-interests">3. What interests you <small>(optional)</small></label>
  <textarea
    id="ai-interests"
    class="field"
    rows="2"
    maxlength="300"
    placeholder="For example: coding agents, self-hosting, Linux tools"
    value={ai.interests}
    oninput={(event) => (ai.interests = event.currentTarget.value)}
  ></textarea>
</div>

<p class={['ready', { on: ai.ready }]} role="status">
  {ai.ready
    ? `Ready. Highlight uses ${chosen?.name ?? ai.model}.`
    : 'Highlight turns on once a key and a model are set.'}
</p>
<p class="note">
  Your key stays in this browser, is sent only to {provider.label}, and is left out of backups. Anyone using this
  browser profile can read it, so give it a spending limit.
</p>

<style>
  form,
  fieldset,
  .interests {
    display: grid;
    gap: 8px;
    margin: 0;
    padding: 0;
    border: 0;
    min-width: 0;
  }

  label,
  legend {
    padding: 0;
    font-weight: 600;
  }

  legend {
    margin-bottom: 8px;
  }

  small {
    color: var(--ink-3);
    font-weight: 500;
  }

  .line {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  .line .field {
    flex: 1 1 150px;
  }

  textarea {
    height: auto;
    padding-block: 10px;
    field-sizing: content;
    resize: vertical;
  }

  .note,
  .status {
    color: var(--ink-3);
    font-size: 13px;
  }

  .status {
    min-height: 1.5em;
  }

  .status.ok {
    color: var(--ink);
    font-weight: 600;
  }

  .status.error {
    color: var(--danger);
    font-weight: 600;
  }

  .models {
    display: grid;
    align-content: start;
    max-height: 320px;
    overflow-y: auto;
    overscroll-behavior: contain;
    padding: 4px;
    border: 1px solid var(--hair);
    border-radius: 14px;
  }

  .model {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    column-gap: 10px;
    padding: 8px 10px;
    border-radius: 10px;
    cursor: pointer;
    content-visibility: auto;
    contain-intrinsic-size: auto 52px;
  }

  .model:hover {
    background: var(--panel);
  }

  .model:has(:checked) {
    background: var(--wash);
  }

  .model input {
    grid-row: span 2;
    align-self: center;
    margin: 0;
    accent-color: var(--ink);
  }

  .model .name {
    font-weight: 600;
  }

  .id {
    color: var(--ink-3);
    font-size: 12.5px;
    font-weight: 400;
    overflow-wrap: anywhere;
  }

  .ready {
    padding: 12px 14px;
    border-radius: 12px;
    background: var(--panel);
    font-weight: 600;
    font-size: 13.5px;
  }

  .ready.on {
    background: var(--wash);
  }
</style>
