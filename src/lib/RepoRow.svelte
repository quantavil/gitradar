<script lang="ts">
  import { rowActions, type ListContext } from './actions'
  import { formatAge, formatCount, formatGain, isNewRepo, languageColor } from './format'
  import { rowData } from './gestures'
  import { highlighter } from './highlight.svelte'
  import Icon from './Icon.svelte'
  import { selection } from './selection.svelte'
  import { triage } from './triage.svelte'
  import type { Repo } from './types'

  interface Props {
    repo: Repo
    /** Period key of the report the row is shown in. */
    period: string
    rank: number
    context?: ListContext
  }

  let { repo, period, rank, context = 'feed' }: Props = $props()

  let open = $state(false)

  const owner = $derived(repo.full_name.split('/')[0])
  const name = $derived(repo.full_name.split('/')[1])
  const saved = $derived(context === 'feed' && triage.isSaved(repo.full_name))
  const actions = $derived(rowActions(context, repo))
  const mark = $derived(context === 'feed' ? highlighter.row(period, repo.full_name) : null)
  const reason = $derived(mark?.reason ?? null)
  const details = $derived(
    [
      repo.tags.join(' · '),
      repo.forks_total > 0 ? `${formatCount(repo.forks_total)} forks` : '',
      formatAge(repo.created_at) ? `created ${formatAge(repo.created_at)} ago` : '',
      repo.social_mention_platforms.length ? `seen on ${repo.social_mention_platforms.join(', ')}` : '',
    ].filter(Boolean),
  )
</script>

<!-- The row's keys (arrows, S, D, O, Enter, Space) are handled once by RowList. -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions, a11y_no_noninteractive_tabindex -->
<li
  class={[
    'row',
    {
      hl: reason !== null,
      dim: mark?.covered && reason === null,
      on: context === 'feed' && selection.has(period, repo.full_name),
      open,
    },
  ]}
  tabindex="0"
  data-row
  {@attach (node) => void rowData.set(node, { period, repo })}
  onclick={(event) => {
    if (!(event.target as Element).closest('a')) open = !open
  }}
>
  <div class="lane" aria-hidden="true">
    <span>{actions.right?.label}</span>
    <span>{actions.left.label}</span>
  </div>
  <div class="face">
    <span class="rank">{rank}</span>
    <div class="title">
      <a class="name" href={repo.github_url} target="_blank" rel="noopener noreferrer" draggable="false">{name}</a>
      {#if saved}
        <span class="kept" title="Saved"><Icon name="save" size={13} filled /><span class="sr-only">Saved</span></span>
      {/if}
      <div class="meta">
        <span>{owner}</span>
        {#if repo.language && repo.language !== 'Unknown'}
          <span class="lang"><i style:background={languageColor(repo.language)}></i>{repo.language}</span>
        {/if}
        {#if isNewRepo(repo.created_at)}
          <span class="new">New</span>
        {/if}
      </div>
    </div>
    <div class="body">
      <p class="desc">{repo.description || 'No description'}</p>
      {#if open && details.length}
        <p class="details">{details.join('  ·  ')}</p>
      {/if}
      {#if reason !== null}
        <p class="why"><Icon name="spark" size={13} filled /><span>{reason}</span></p>
      {/if}
    </div>
    <div class="gain">
      <b>{formatGain(repo.stars_gained)}</b>
      <span class="total">
        {formatCount(repo.stars_total)}
        <Icon name="star" size={11} filled /><span class="sr-only">stars</span>
      </span>
    </div>
  </div>
</li>

<style>
  .row {
    position: relative;
    overflow: hidden;
    border-radius: 16px;
    content-visibility: auto;
    contain-intrinsic-size: auto 84px;
  }

  /* The ring goes on the face: on the row itself the face paints over all but its corners. */
  .row:focus-visible {
    outline: none;
  }

  .row:focus-visible .face {
    outline: 2px solid var(--ink);
    outline-offset: -2px;
  }

  .lane {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 24px;
    font-weight: 700;
    opacity: var(--reveal, 0);
  }

  .lane span {
    visibility: hidden;
  }

  :global([data-swipe='right']) .lane {
    background: var(--wash);
  }

  :global([data-swipe='left']) .lane {
    background: var(--hover);
    color: var(--ink-3);
  }

  :global([data-swipe='right']) .lane span:first-child,
  :global([data-swipe='left']) .lane span:last-child {
    visibility: visible;
  }

  .face {
    position: relative;
    display: grid;
    grid-template-columns: 28px minmax(0, 230px) minmax(0, 1fr) 76px;
    gap: 0 20px;
    align-items: start;
    padding: 18px 16px;
    border-radius: 16px;
    background: var(--bg);
    transform: translateX(var(--pull, 0));
    transition:
      transform 0.25s cubic-bezier(0.3, 1.3, 0.5, 1),
      background-color 0.15s;
    touch-action: pan-y;
    user-select: none;
    -webkit-touch-callout: none;
    cursor: default;
  }

  :global([data-swipe]) .face {
    transition: none;
  }

  /* The divider is part of the face, so it moves with a swipe. A border, unlike a
     1px background, is never lost when a row's height is not a whole pixel. */
  .face::after {
    content: '';
    position: absolute;
    inset: auto 16px 1px;
    border-bottom: 1px solid var(--hair);
  }

  /* Filled rows join into one block, and a focused one has its ring: neither carries a divider. */
  .row:is(.on, .hl, :focus-visible) .face::after {
    content: none;
  }

  .row:hover .face {
    background-color: var(--panel);
  }

  .rank {
    padding-top: 2px;
    color: var(--ink-3);
    font-size: 13px;
    font-variant-numeric: tabular-nums;
  }

  .title {
    min-width: 0;
  }

  .name {
    overflow-wrap: anywhere;
    font-size: 17px;
    font-weight: 700;
    line-height: 1.35;
    letter-spacing: -0.015em;
    text-decoration-thickness: 1.5px;
    text-underline-offset: 3px;
    box-decoration-break: clone;
    -webkit-box-decoration-break: clone;
  }

  .name:hover {
    text-decoration: underline;
  }

  .kept {
    display: inline-block;
    margin-left: 6px;
    vertical-align: -1px;
  }

  .meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 2px 10px;
    margin-top: 3px;
    color: var(--ink-3);
    font-size: 13px;
  }

  .lang {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }

  .lang i {
    width: 7px;
    height: 7px;
    border-radius: 50%;
  }

  .new {
    padding: 0 7px;
    border: 1px solid var(--hair-2);
    border-radius: 99px;
    color: var(--ink-2);
    font-size: 11px;
    font-weight: 600;
  }

  .body {
    min-width: 0;
    color: var(--ink-2);
    overflow-wrap: anywhere;
  }

  .desc {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    overflow: hidden;
    text-wrap: pretty;
  }

  .open .desc {
    -webkit-line-clamp: unset;
    line-clamp: unset;
  }

  .body .details {
    margin-top: 8px;
    color: var(--ink-3);
    font-size: 13px;
  }

  .body .why {
    display: flex;
    gap: 6px;
    margin-top: 8px;
    color: var(--ink);
    font-size: 14px;
    font-weight: 600;
  }

  .gain {
    text-align: right;
    line-height: 1.35;
  }

  .gain b {
    display: block;
    font-size: 16px;
  }

  .why :global(.i) {
    margin-top: 4px;
  }

  .total {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    color: var(--ink-3);
    font-size: 13px;
  }

  /* Selected and picked rows; neighbours join into one block. */
  .row.on .face {
    background: var(--sel);
  }

  .row.hl .face {
    background: var(--wash);
  }

  .on + :global(.on),
  .on + :global(.on .face),
  .hl + :global(.hl),
  .hl + :global(.hl .face) {
    border-top-left-radius: 0;
    border-top-right-radius: 0;
  }

  .on:has(+ :global(.on)),
  .on:has(+ :global(.on)) .face,
  .hl:has(+ :global(.hl)),
  .hl:has(+ :global(.hl)) .face {
    border-bottom-left-radius: 0;
    border-bottom-right-radius: 0;
  }

  /* The marker: under the name in light themes, behind it in dark ones. */
  .hl .name {
    background: linear-gradient(var(--mark-top) 58%, var(--mark) 58%) no-repeat 0 0 / 100% 100%;
    color: var(--mark-ink);
    animation: ink 0.5s cubic-bezier(0.3, 0.7, 0.3, 1) both;
  }

  @keyframes ink {
    from {
      background-size: 0 100%;
    }
  }

  .dim .face > * {
    opacity: 0.34;
    transition: opacity 0.25s;
  }

  .dim:hover .face > *,
  .dim:focus-visible .face > * {
    opacity: 1;
  }

  @media (max-width: 719px) {
    .face {
      grid-template-columns: minmax(0, 1fr) auto;
      gap: 8px 12px;
      padding: 16px 14px;
    }

    .rank {
      display: none;
    }

    .body {
      grid-column: 1 / -1;
      grid-row: 2;
    }
  }
</style>
