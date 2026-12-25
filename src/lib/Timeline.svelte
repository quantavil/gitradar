<script lang="ts">
  import { feed, MAX_RANGE } from './feed.svelte'
  import { toast } from './toast.svelte'

  const count = $derived(feed.all.length)
  const tallest = $derived(Math.max(1, ...feed.weights))
  const label = (index: number) => feed.nameAt(index).short

  // Oldest on the left.
  const bars = $derived(feed.weights.map((weight, index) => ({ weight, index })).reverse())

  let ruler = $state<HTMLElement>()
  let drag = $state<{ from: number; to: number } | null>(null)
  let tip = $state<{ x: number; text: string } | null>(null)
  let tipWidth = $state(0)
  let width = $state(0)

  const chosen = $derived.by((): [number, number] => {
    if (drag) return [Math.min(drag.from, drag.to), Math.max(drag.from, drag.to)]
    if (feed.isRange) return [feed.start, feed.last]
    return [feed.viewing, feed.viewing]
  })

  function indexAt(x: number): number {
    const box = ruler!.getBoundingClientRect()
    const slot = Math.floor(((x - box.left) / box.width) * count)
    return count - 1 - Math.max(0, Math.min(count - 1, slot))
  }

  function showTip(x: number) {
    const box = ruler!.getBoundingClientRect()
    const size = drag ? Math.abs(drag.to - drag.from) + 1 : 1
    tip = { x: x - box.left, text: size > 1 ? `${size} reports` : label(indexAt(x)) }
  }

  function onpointerdown(event: PointerEvent) {
    if (event.button !== 0) return
    event.preventDefault()
    ruler!.setPointerCapture(event.pointerId)
    const index = indexAt(event.clientX)
    drag = { from: index, to: index }
    showTip(event.clientX)
  }

  function onpointermove(event: PointerEvent) {
    if (drag) drag = { from: drag.from, to: indexAt(event.clientX) }
    showTip(event.clientX)
  }

  function onpointerup() {
    if (!drag) return
    const { from, to } = drag
    drag = null
    tip = null
    if (!feed.selectRange(from, to)) toast.show(`Kept the newest ${MAX_RANGE} reports`)
    window.scrollTo({ top: 0 })
  }

  function onkeydown(event: KeyboardEvent) {
    const step = event.key === 'ArrowLeft' ? 1 : event.key === 'ArrowRight' ? -1 : 0
    if (!step) return
    event.preventDefault()
    feed.show(feed.viewing + step)
  }
</script>

{#if count > 1}
  <div class="timeline">
    <div
      class="ruler"
      bind:this={ruler}
      bind:clientWidth={width}
      role="slider"
      tabindex="0"
      aria-label="Timeline of reports. Arrows move; drag to choose a stretch."
      aria-valuemin={1}
      aria-valuemax={count}
      aria-valuenow={count - chosen[0]}
      aria-valuetext={label(chosen[0])}
      {onpointerdown}
      {onpointermove}
      {onpointerup}
      {onkeydown}
      onpointercancel={() => ((drag = null), (tip = null))}
      onpointerleave={() => !drag && (tip = null)}
    >
      {#each bars as bar (bar.index)}
        <i
          class={{ in: bar.index >= chosen[0] && bar.index <= chosen[1] }}
          style:height="{Math.max(12, Math.sqrt(bar.weight / tallest) * 100)}%"
        ></i>
      {/each}
    </div>
    {#if tip}
      <div
        class="tip"
        bind:offsetWidth={tipWidth}
        style:left="{Math.max(tipWidth / 2, Math.min(width - tipWidth / 2, tip.x))}px"
      >
        {tip.text}
      </div>
    {/if}
    <div class="ends">
      <span>{label(count - 1)}</span>
      <span>{label(0)}</span>
    </div>
  </div>
{/if}

<style>
  .timeline {
    position: relative;
    padding: 22px 16px 0;
  }

  .ruler {
    display: flex;
    align-items: flex-end;
    height: 52px;
    touch-action: none;
    user-select: none;
    cursor: ew-resize;
  }

  /* A year of daily bars must still fit a phone. */
  .ruler:focus-visible {
    outline-offset: 6px;
  }

  /* Each slot takes an equal share of the width; the bar drawn in it stays slim. */
  i {
    flex: 1;
    min-width: 0;
    display: flex;
    justify-content: center;
  }

  i::before {
    content: '';
    /* The space between bars shrinks with them, so hundreds of weeks stay visible on a phone. */
    width: min(70%, 12px);
    border-radius: 99px;
    background: var(--bar);
    transition: background-color 0.15s;
  }

  i:hover::before {
    background: var(--ink);
  }

  i.in::before {
    background: var(--mark);
  }

  .tip {
    position: absolute;
    top: 0;
    translate: -50% 0;
    margin-left: 16px;
    padding: 3px 10px;
    border-radius: 99px;
    background: var(--ink);
    color: var(--bg);
    font-size: 12px;
    font-weight: 600;
    white-space: nowrap;
    pointer-events: none;
  }

  .ends {
    display: flex;
    justify-content: space-between;
    margin-top: 8px;
    color: var(--ink-3);
    font-size: 12px;
  }

  @media (max-width: 719px) {
    .timeline {
      padding-inline: 14px;
    }

    .tip {
      margin-left: 14px;
    }

    .ruler {
      gap: 1px;
    }
  }
</style>
