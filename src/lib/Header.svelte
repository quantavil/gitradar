<script lang="ts">
  import { feed } from './feed.svelte'
  import { today } from './format'
  import HighlightButton from './HighlightButton.svelte'
  import type { Scope } from './highlight.svelte'
  import Icon from './Icon.svelte'
  import { MediaQuery } from 'svelte/reactivity'
  import { transition } from './motion'
  import { triage } from './triage.svelte'
  import { TIMEFRAMES, type View } from './types'

  interface Props {
    view: View
    scope: Scope
    onview: (view: View) => void
    onhome: () => void
  }

  let { view, scope, onview, onhome }: Props = $props()

  const systemDark = new MediaQuery('prefers-color-scheme: dark')
  let dateInput = $state<HTMLInputElement>()

  const dark = $derived(triage.theme === 'system' ? systemDark.current : !['light', 'solarized'].includes(triage.theme))

  const dateLabel = $derived(
    feed.isRange
      ? `${feed.nameAt(feed.last).short} – ${feed.nameAt(feed.start).short}`
      : feed.nameAt(feed.viewing).short,
  )

  function pickDate() {
    try {
      dateInput?.showPicker()
    } catch {
      dateInput?.focus()
    }
  }

  function ondate() {
    if (!dateInput?.value) return
    feed.jump(dateInput.value)
    dateInput.value = ''
    window.scrollTo({ top: 0 })
  }
</script>

<header>
  <div class="bar">
    <button type="button" class="brand" onclick={onhome}><i></i>GitRadar</button>

    {#if view === 'feed'}
      <div class="pills tabs" role="group" aria-label="Report length">
        {#each TIMEFRAMES as timeframe (timeframe.id)}
          <button
            type="button"
            class="pill"
            aria-pressed={feed.timeframe === timeframe.id}
            onclick={() => feed.setTimeframe(timeframe.id)}
          >
            {timeframe.label}
          </button>
        {/each}
      </div>
      <span class="date">
        <button type="button" class="pill" disabled={feed.all.length === 0} onclick={pickDate}>
          <span class="long">{dateLabel}</span>
          <span class="brief">{feed.isRange ? `${feed.last - feed.start + 1} reports` : dateLabel}</span>
          <Icon name="chevron" size={13} />
        </button>
        <input
          bind:this={dateInput}
          type="date"
          class="sr-only"
          tabindex="-1"
          aria-label="Jump to date"
          min="2024-01-01"
          max={today()}
          onchange={ondate}
        />
      </span>
    {/if}

    <button
      type="button"
      class="pill saved"
      aria-current={view === 'saved' ? 'page' : undefined}
      onclick={() => onview('saved')}
    >
      <Icon name="save" size={17} />
      <span class="long">Saved</span>
      {#if triage.saved.length}<span class="count">{triage.saved.length}</span>{/if}
    </button>
    <button
      type="button"
      class="pill icon theme"
      aria-label="Switch light or dark theme"
      onclick={() => transition(() => (triage.theme = dark ? 'light' : 'dark'))}
    >
      <Icon name={dark ? 'sun' : 'moon'} />
    </button>
    <button
      type="button"
      class="pill icon settings"
      aria-label="Settings"
      aria-current={view === 'settings' ? 'page' : undefined}
      onclick={() => onview('settings')}
    >
      <Icon name="settings" />
    </button>
    {#if view === 'feed'}
      <span class="act"><HighlightButton {scope} onsettings={() => onview('settings')} /></span>
    {/if}
  </div>
</header>

<style>
  header {
    position: sticky;
    top: 0;
    z-index: var(--z-top);
    background: color-mix(in srgb, var(--bg) 85%, transparent);
    backdrop-filter: blur(16px);
    -webkit-backdrop-filter: blur(16px);
    border-bottom: 1px solid var(--hair);
  }

  .bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 4px;
    max-width: 1040px;
    min-height: 64px;
    margin: 0 auto;
    padding: 8px 32px;
  }

  .brand {
    display: inline-flex;
    align-items: center;
    gap: 9px;
    margin-right: 20px;
    font-size: 17px;
    font-weight: 800;
    letter-spacing: -0.02em;
  }

  .brand i {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: var(--mark);
    box-shadow: 0 0 0 2px var(--ink);
  }

  /* Everything after the tabs sits on the right. */
  .date {
    position: relative;
    margin-left: auto;
  }

  /* The native date picker opens from here. */
  .date input {
    inset: auto auto 0 0;
  }

  .saved {
    margin-left: 0;
  }

  .bar > .brand + .saved {
    margin-left: auto;
  }

  .count {
    font-variant-numeric: tabular-nums;
    color: var(--ink-3);
  }

  .icon {
    width: 36px;
    padding: 0;
    justify-content: center;
  }

  .act {
    display: flex;
    margin-left: 6px;
  }

  .brief {
    display: none;
  }

  @media (max-width: 719px) {
    .bar {
      padding: 10px 12px;
    }

    .brand {
      margin-right: auto;
    }

    .theme {
      display: none;
    }

    .saved .long,
    .date .long {
      display: none;
    }

    .brief {
      display: inline;
    }

    .act {
      order: 1;
      margin-left: 4px;
    }

    /* A full-width break, so the report controls take the second row. */
    .bar::after {
      content: '';
      order: 2;
      width: 100%;
      margin-top: -8px;
    }

    .tabs {
      order: 3;
    }

    .date {
      order: 4;
    }

    .tabs .pill,
    .date .pill {
      padding: 0 10px;
      font-size: 13.5px;
    }
  }
</style>
