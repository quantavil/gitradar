<script lang="ts">
  import { selectionActions } from './actions'
  import HighlightButton from './HighlightButton.svelte'
  import Icon from './Icon.svelte'
  import { selection } from './selection.svelte'
  import type { Scope } from './highlight.svelte'

  interface Props {
    scope: Scope
    onsettings: () => void
  }

  let { scope, onsettings }: Props = $props()

  let width = $state(0)

  const bulk = $derived(selectionActions(selection.items.map((item) => item.repo)))
  const position = $derived.by(() => {
    const at = selection.at
    if (!at) return ''
    const left = Math.max(12, Math.min(at.x - 90, window.innerWidth - width - 12))
    const top = Math.max(84, Math.min(at.y + 16, window.innerHeight - 70))
    return `left:${left}px;top:${top}px;bottom:auto;translate:none`
  })

  function run(action: () => void) {
    action()
    selection.clear()
  }
</script>

{#if selection.size > 1}
  <div class="bar" role="toolbar" aria-label="Selected repos" style={position} bind:offsetWidth={width}>
    <span>{selection.size} selected</span>
    <HighlightButton {scope} {onsettings} />
    <button type="button" class="pill" onclick={() => run(bulk.save)}>Save</button>
    <button type="button" class="pill" onclick={() => run(bulk.hide)}>Hide</button>
    <button type="button" class="pill" aria-label="Clear selection" onclick={() => selection.clear()}>
      <Icon name="close" size={15} />
    </button>
  </div>
{/if}

<style>
  .bar {
    position: fixed;
    bottom: calc(20px + env(safe-area-inset-bottom));
    left: 50%;
    translate: -50% 0;
    z-index: var(--z-pop);
    display: flex;
    align-items: center;
    gap: 2px;
    max-width: calc(100vw - 16px);
    padding: 5px;
    border: 1px solid var(--hair);
    border-radius: 99px;
    background: var(--panel);
    box-shadow: var(--shadow);
    white-space: nowrap;
    animation: rise 0.18s ease-out;
  }

  span {
    padding: 0 8px 0 12px;
    color: var(--ink-2);
    font-size: 13px;
    font-weight: 600;
  }

  @keyframes rise {
    from {
      opacity: 0;
      transform: translateY(6px);
    }
  }

  @media (max-width: 420px) {
    span {
      display: none;
    }
  }
</style>
