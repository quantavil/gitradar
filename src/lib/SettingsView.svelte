<script lang="ts">
  import AiSettings from './AiSettings.svelte'
  import ConfirmDialog from './ConfirmDialog.svelte'
  import { today } from './format'
  import { transition } from './motion'
  import { triage } from './triage.svelte'
  import { THEMES } from './types'

  let message = $state<{ ok: boolean; text: string } | null>(null)
  let pendingImport = $state<{ name: string; text: string } | null>(null)
  let clearing = $state<'saved' | 'hidden' | null>(null)

  function exportTriage() {
    const url = URL.createObjectURL(new Blob([triage.exportJson()], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `gitradar-${today()}.json`
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  async function chooseImport(event: Event) {
    const input = event.currentTarget
    if (!(input instanceof HTMLInputElement)) return
    const file = input.files?.[0]
    input.value = ''
    if (!file) return
    try {
      pendingImport = { name: file.name, text: await file.text() }
      message = null
    } catch {
      message = { ok: false, text: 'Could not read that file.' }
    }
  }

  function confirmImport() {
    if (!pendingImport) return
    const result = triage.importJson(pendingImport.text)
    pendingImport = null
    message = result.ok
      ? { ok: true, text: `Imported ${result.saved} saved and ${result.seen} hidden repos.` }
      : { ok: false, text: result.error }
  }

  const clearPrompt = $derived(
    clearing === 'hidden'
      ? {
          title: 'Clear all hidden repos?',
          body: 'This removes every hidden repo from this browser and cannot be undone. The feed will show them again.',
          label: 'Clear hidden',
        }
      : {
          title: 'Clear all saved repos?',
          body: 'This removes every saved repo from this browser and cannot be undone.',
          label: 'Clear saved',
        },
  )

  function confirmClear() {
    if (clearing === 'saved') triage.clearSaved()
    else triage.clearHidden()
    clearing = null
  }
</script>

<section class="view">
  <h1 tabindex="-1">Settings</h1>

  <section class="set" aria-labelledby="ai-title">
    <h2 id="ai-title">AI highlight</h2>
    <div class="panel">
      <AiSettings />
    </div>
  </section>

  <section class="set" aria-labelledby="theme-title">
    <h2 id="theme-title">Theme</h2>
    <div class="themes" role="group" aria-label="Theme">
      {#each THEMES as theme (theme.id)}
        <button
          type="button"
          class="theme"
          aria-pressed={triage.theme === theme.id}
          onclick={() => transition(() => (triage.theme = theme.id))}
        >
          <span class="swatch" style:background={theme.swatch[0]} style:color={theme.swatch[1]}>
            {#if theme.id === 'system'}
              <span class="half"></span>
            {/if}
            <span class="aa">Aa</span>
            <span class="pip" style:background={theme.swatch[2]}></span>
          </span>
          <span class="tl">{theme.label}</span>
        </button>
      {/each}
    </div>
  </section>

  <section class="set" aria-labelledby="data-title">
    <h2 id="data-title">Data</h2>
    <div class="stack">
      <div class="actions">
        <button type="button" class="btn" onclick={exportTriage}>Export</button>
        <label class="btn file">
          Import
          <input class="sr-only" type="file" accept="application/json,.json" onchange={chooseImport} />
        </label>
      </div>
      {#if message}
        <p class={['msg', { error: !message.ok }]} role="status">{message.text}</p>
      {/if}
    </div>
  </section>

  <section class="set" aria-labelledby="delete-title">
    <h2 id="delete-title">Delete</h2>
    <div class="actions">
      <button type="button" class="btn" onclick={() => (clearing = 'saved')}>Clear saved</button>
      <button type="button" class="btn" onclick={() => (clearing = 'hidden')}>Clear hidden</button>
    </div>
  </section>

  <footer class="set">
    <a class="link" href="https://github.com/quantavil/gitradar" target="_blank" rel="noopener noreferrer">GitHub</a>
    <a class="link" href="https://trendshift.io" target="_blank" rel="noopener noreferrer">Data from trendshift.io</a>
  </footer>
</section>

<ConfirmDialog
  open={pendingImport !== null}
  title="Replace your data?"
  body={`This replaces every saved and hidden repo in this browser with the contents of ${pendingImport?.name ?? 'the selected file'}. Export first if you want to keep the current data.`}
  confirmLabel="Replace data"
  danger
  onconfirm={confirmImport}
  oncancel={() => (pendingImport = null)}
/>

<ConfirmDialog
  open={clearing !== null}
  title={clearPrompt.title}
  body={clearPrompt.body}
  confirmLabel={clearPrompt.label}
  danger
  onconfirm={confirmClear}
  oncancel={() => (clearing = null)}
/>

<style>
  .view {
    max-width: 760px;
    margin: 0 auto;
  }

  h1 {
    padding: 32px 16px 28px;
  }

  .set {
    display: grid;
    grid-template-columns: 140px minmax(0, 1fr);
    align-items: start;
    gap: 14px 32px;
    padding: 28px 16px;
    border-top: 1px solid var(--hair);
  }

  h2 {
    font-size: 15px;
    line-height: 36px;
  }

  .panel {
    display: grid;
    gap: 20px;
    min-width: 0;
  }

  .themes {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(80px, 1fr));
    gap: 10px;
  }

  .theme {
    display: grid;
    gap: 6px;
    padding: 6px;
    border: 1px solid var(--hair);
    border-radius: 14px;
    color: var(--ink-2);
    font-size: 13px;
    font-weight: 500;
    text-align: left;
  }

  .theme:hover {
    background: var(--panel);
  }

  .theme[aria-pressed='true'] {
    border-color: var(--ink);
    box-shadow: 0 0 0 1px var(--ink);
    color: var(--ink);
  }

  .swatch {
    position: relative;
    display: flex;
    align-items: center;
    height: 46px;
    padding: 0 10px;
    overflow: hidden;
    border: 1px solid rgb(127 127 127 / 0.25);
    border-radius: 9px;
    font-weight: 700;
    font-size: 15px;
  }

  /* "System" shows the dark half it may resolve to. */
  .half {
    position: absolute;
    inset: 0 0 0 50%;
    background: #0f0f0e;
  }

  .aa {
    position: relative;
  }

  .swatch:has(.half) .aa {
    mix-blend-mode: difference;
    color: #fff;
  }

  .pip {
    position: relative;
    width: 12px;
    height: 12px;
    margin-left: auto;
    border-radius: 50%;
  }

  .tl {
    padding: 0 4px 2px;
  }

  .stack {
    display: grid;
    gap: 10px;
    justify-items: start;
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  .file {
    cursor: pointer;
  }

  .file:focus-within {
    outline: 2px solid var(--ink);
    outline-offset: 2px;
  }

  .msg.error {
    color: var(--danger);
  }

  footer.set {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 22px;
    padding-bottom: 40px;
    color: var(--ink-3);
    font-size: 13px;
  }

  @media (max-width: 719px) {
    .set {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
