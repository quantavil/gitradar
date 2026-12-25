<script lang="ts">
  import {
    applyFilters,
    COLLECTION_SORTS,
    isFiltered,
    languageOptions,
    ROWS_PER_PAGE,
    sourceOptions,
    type CollectionSort,
  } from './collection'
  import { nearEnd } from './near-end'
  import RepoRow from './RepoRow.svelte'
  import RowList from './RowList.svelte'
  import Select from './Select.svelte'
  import { triage } from './triage.svelte'

  interface Props {
    tab: 'saved' | 'hidden'
    ontab: (tab: 'saved' | 'hidden') => void
  }

  let { tab, ontab }: Props = $props()

  let query = $state('')
  let language = $state('all')
  let source = $state('all')
  let sort = $state<CollectionSort>('recent')
  let limit = $state(ROWS_PER_PAGE)

  const entries = $derived(tab === 'saved' ? triage.saved : triage.hidden)
  const languages = $derived(languageOptions(entries))
  const sources = $derived(sourceOptions(entries))
  // A filter whose option has vanished with its last row falls back to "All".
  const filter = $derived({
    query,
    language: languages.some((option) => option.id === language) ? language : 'all',
    source: sources.some((option) => option.id === source) ? source : 'all',
    sort,
  })
  const matched = $derived(applyFilters(entries, filter))
</script>

<div class="head">
  <h1 tabindex="-1">{tab === 'saved' ? 'Saved' : 'Hidden'}</h1>
  <div class="pills" role="group" aria-label="List">
    <button type="button" class="pill" aria-pressed={tab === 'saved'} onclick={() => ontab('saved')}>
      Saved {triage.saved.length}
    </button>
    <button type="button" class="pill" aria-pressed={tab === 'hidden'} onclick={() => ontab('hidden')}>
      Hidden {triage.hidden.length}
    </button>
  </div>
</div>

{#if entries.length}
  <div class="tools">
    <input
      type="search"
      class="field"
      placeholder="Search name, description or tag"
      aria-label="Search"
      bind:value={query}
    />
    <div>
      <Select value={filter.language} options={languages} onchange={(id) => (language = id)} ariaLabel="Language" />
    </div>
    {#if sources.length > 1}
      <div>
        <Select value={filter.source} options={sources} onchange={(id) => (source = id)} ariaLabel="Period" />
      </div>
    {/if}
    <div>
      <Select
        value={sort}
        options={COLLECTION_SORTS}
        onchange={(id) => (sort = id as CollectionSort)}
        ariaLabel="Sort"
        align="end"
      />
    </div>
  </div>
{/if}

{#if matched.length}
  <RowList context={tab}>
    <ul>
      {#each matched.slice(0, limit) as entry, index (`${tab}|${entry.repo.full_name}`)}
        <RepoRow repo={entry.repo} period={entry.repo.period_key} rank={index + 1} context={tab} />
      {/each}
    </ul>
  </RowList>
  {#if matched.length > limit}
    {#key limit}
      <div class="sentinel" {@attach nearEnd(() => (limit += ROWS_PER_PAGE))}></div>
    {/key}
  {/if}
{:else}
  <p class="empty">
    {#if !triage.ready}
      Loading…
    {:else if isFiltered(filter)}
      No matches.
    {:else if tab === 'saved'}
      Nothing saved yet.
    {:else}
      Nothing hidden.
    {/if}
  </p>
{/if}

<style>
  .head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 8px 24px;
    padding: 32px 16px 20px;
  }

  .tools {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    padding: 0 16px;
  }

  .tools .field {
    flex: 1 1 220px;
  }

  @media (max-width: 719px) {
    .tools .field {
      flex-basis: 100%;
    }
  }

  .tools > div {
    display: flex;
    min-width: 0;
  }
</style>
