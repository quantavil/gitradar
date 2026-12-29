<script lang="ts">
  import { selectionActions } from './actions'
  import { feed } from './feed.svelte'
  import { periodName } from './format'
  import { highlighter, type Scope } from './highlight.svelte'
  import Icon from './Icon.svelte'
  import { nearEnd } from './near-end'
  import RepoRow from './RepoRow.svelte'
  import RowList from './RowList.svelte'
  import Select from './Select.svelte'
  import { selection } from './selection.svelte'
  import SelectionBar from './SelectionBar.svelte'
  import { browserStorage, writeJson } from './storage'
  import Timeline from './Timeline.svelte'
  import { triage } from './triage.svelte'
  import { LANGUAGES, SORTS, TIMEFRAMES, type Repo, type SortKey } from './types'

  interface Props {
    scope: Scope
    onsettings: () => void
    onhidden: () => void
  }

  let { scope, onsettings, onhidden }: Props = $props()

  const HINT_KEY = 'gr:hint'
  const coarse = matchMedia('(pointer: coarse)').matches

  let root = $state<HTMLElement>()
  let hintSeen = $state(browserStorage()?.getItem(HINT_KEY) === '1')

  const booting = $derived(!triage.ready || (feed.all.length === 0 && feed.status !== 'error'))

  // The picks across a range are gathered on top, so they are not buried in weeks of rows.
  const mattered = $derived.by(() => {
    const mark = feed.isRange ? highlighter.get(scope.id) : undefined
    return mark && !mark.busy ? feed.rollup.filter((repo) => mark.picks.has(repo.full_name)) : []
  })

  function dismissHint() {
    hintSeen = true
    writeJson(browserStorage(), HINT_KEY, 1)
  }

  // Once the reader has saved or hidden something, the tip has done its job.
  $effect(() => {
    if (triage.lastAction && !hintSeen) dismissHint()
  })

  // The header names, and Highlight reads, whichever report is at the top of the screen.
  function onscroll() {
    let index = feed.start
    for (const section of root?.querySelectorAll<HTMLElement>('section[data-index]') ?? []) {
      if (section.getBoundingClientRect().top > 220) break
      index = Number(section.dataset.index)
    }
    feed.viewing = index
  }

  function missingText(date: string): string {
    const length = TIMEFRAMES.find((item) => item.id === feed.shownTimeframe)!.label.toLowerCase()
    const asked = periodName(date, 'daily').short
    const from = feed.all.length ? ` These begin at ${feed.nameAt(feed.all.length - 1).short}.` : ''
    return `There is no ${length} report for ${asked}.${from}`
  }

  function readAll(repos: Repo[]) {
    selectionActions(repos).hide()
    selection.clear()
  }

  const others = $derived(TIMEFRAMES.filter((item) => item.id !== feed.shownTimeframe && item.id !== 'daily'))
</script>

<svelte:window {onscroll} />

<div bind:this={root}>
  <Timeline />

  <div class="filters">
    <div>
      <Select value={feed.language} options={LANGUAGES} onchange={(id) => feed.setLanguage(id)} ariaLabel="Language" />
    </div>
    <div>
      <Select
        value={feed.sort}
        options={SORTS}
        onchange={(id) => feed.setSort(id as SortKey)}
        ariaLabel="Sort"
        align="end"
      />
    </div>
  </div>

  {#if !hintSeen}
    <p class="hint">
      <span>
        {coarse
          ? 'Swipe right to save, left to hide. Press and hold to select.'
          : 'Swipe a row right to save, left to hide. Drag down to select.'}
      </span>
      <button type="button" aria-label="Dismiss tip" onclick={dismissHint}>
        <Icon name="close" size={14} />
      </button>
    </p>
  {/if}

  {#if feed.missing}
    {const date = $derived(feed.missing)}
    <div class="notice" role="status">
      <p>{missingText(date)}</p>
      {#each others as other (other.id)}
        <button type="button" class="btn" onclick={() => feed.jumpIn(other.id, date)}>
          Open that {other.label.toLowerCase()}
        </button>
      {/each}
    </div>
  {/if}

  {#if feed.status === 'error'}
    <div class="notice" role="alert">
      <p>Could not load repositories: {feed.error}</p>
      <button type="button" class="btn" onclick={() => feed.load()}>Try again</button>
    </div>
  {/if}

  {#if booting}
    {#if feed.status !== 'error'}
      <div class="skeleton" aria-busy="true" aria-label="Loading repositories">
        {#each { length: 7 }, index (index)}
          <i></i>
        {/each}
      </div>
    {/if}
  {:else}
    <RowList context="feed">
      {#if mattered.length}
        <section>
          <h2>What mattered <small>{feed.nameAt(feed.last).short} to {feed.nameAt(feed.start).short}</small></h2>
          <ul>
            {#each mattered as repo, index (repo.full_name)}
              <RepoRow {repo} period={repo.period_key} rank={index + 1} />
            {/each}
          </ul>
        </section>
      {/if}
      {#each feed.reports as report, offset (report.key)}
        {const heading = $derived(feed.nameAt(feed.start + offset))}
        <section data-index={feed.start + offset}>
          <h2>{heading.title} <small>{heading.sub}</small></h2>
          {#if report.repos.length}
            <ul>
              {#each report.repos as repo (repo.full_name)}
                <RepoRow {repo} period={report.key} rank={repo.rank} />
              {/each}
            </ul>
            <div class="read-all">
              <button type="button" aria-label="Mark {heading.short} read" onclick={() => readAll(report.repos)}>
                Mark read
              </button>
            </div>
          {:else}
            <p class="empty">You have saved or hidden these, or they appear in a newer report above.</p>
          {/if}
        </section>
      {/each}
    </RowList>

    {#if feed.hasMore}
      {#key feed.reports.length}
        <div class="sentinel" {@attach nearEnd(() => feed.more())}></div>
      {/key}
    {/if}

    <footer>
      {#if triage.hidden.length}
        <button type="button" class="link" onclick={onhidden}>{triage.hidden.length} hidden</button>
      {/if}
      <a class="link" href="https://trendshift.io" target="_blank" rel="noopener noreferrer">Data from trendshift.io</a>
    </footer>
  {/if}
</div>

<SelectionBar {scope} {onsettings} />

<style>
  .filters {
    display: flex;
    justify-content: flex-end;
    gap: 4px;
    padding: 14px 12px 0;
  }

  .filters > div {
    display: flex;
    min-width: 0;
  }

  .hint {
    display: flex;
    align-items: center;
    gap: 12px;
    margin: 14px 16px 0;
    color: var(--ink-3);
    font-size: 13px;
  }

  .hint button {
    display: flex;
    padding: 6px;
  }

  .notice {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 24px;
    padding: 16px 18px;
    border-radius: 16px;
    background: var(--wash);
  }

  .notice p {
    width: 100%;
    margin: 0 0 4px;
  }

  .skeleton {
    display: grid;
    gap: 10px;
    padding: 56px 16px 0;
  }

  .skeleton i {
    height: 62px;
    border-radius: 16px;
    background: var(--panel);
    animation: pulse 1.2s ease-in-out infinite alternate;
  }

  @keyframes pulse {
    to {
      opacity: 0.45;
    }
  }

  /* Let the centered rule close the section without doubling the last row's divider. */
  section ul:has(+ .read-all) > :global(li:last-child) :global(.face::after) {
    content: none;
  }

  .read-all {
    display: flex;
    align-items: center;
    padding: 16px 16px 0;
  }

  .read-all::before,
  .read-all::after {
    content: '';
    flex: 1;
    border-bottom: 1px solid var(--hair);
  }

  .read-all button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 6px 18px;
    border: 1px solid var(--hair-2);
    border-radius: 99px;
    color: var(--ink-3);
    font-size: 12px;
    font-weight: 500;
    letter-spacing: 0.02em;
    white-space: nowrap;
    transition:
      color 0.15s,
      border-color 0.15s,
      background-color 0.15s;
  }

  .read-all button:hover,
  .read-all button:focus-visible {
    border-color: var(--ink-3);
    background: var(--panel);
    color: var(--ink);
  }

  footer {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 22px;
    padding: 56px 16px 40px;
    color: var(--ink-3);
    font-size: 13px;
  }
</style>
