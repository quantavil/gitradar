<script lang="ts">
  import { AiError } from './ai/providers'
  import { ai } from './ai/settings.svelte'
  import { highlighter, type Scope } from './highlight.svelte'
  import Icon from './Icon.svelte'
  import { selection } from './selection.svelte'
  import { toast } from './toast.svelte'

  interface Props {
    scope: Scope
    onsettings: () => void
  }

  let { scope, onsettings }: Props = $props()

  const marks = $derived(highlighter.active(scope))
  const busy = $derived(marks.find((mark) => mark.busy))

  async function run() {
    if (!ai.ready) {
      onsettings()
      toast.show(ai.key ? 'Pick a model to use Highlight' : 'Add an API key to use Highlight')
      return
    }
    const target = scope
    try {
      const running = highlighter.run(target)
      selection.clear()
      await running
    } catch (error) {
      const message = error instanceof AiError ? error.message : 'Highlight failed.'
      toast.show(message, { label: 'Retry', run: () => void run() })
    }
  }

  function press() {
    if (marks.length) highlighter.clear(marks.map((mark) => mark.id))
    else void run()
  }
</script>

<button
  type="button"
  class={['go', { busy }]}
  disabled={scope.repos.length === 0}
  title={busy ? 'Stop' : `${marks.length ? 'Clear the highlight on' : 'Highlight what matters in'} ${scope.label}`}
  onclick={press}
>
  {#if busy}
    <span class="spark"><Icon name="spark" size={14} filled /></span>Stop
  {:else if marks.length}
    <!-- One flex item, so the button's gap does not split the words. -->
    <span>Clear<span class="long">&nbsp;highlight</span></span>
  {:else}
    <span class="spark"><Icon name="spark" size={14} filled /></span>Highlight
  {/if}
</button>

<style>
  .go {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    height: 38px;
    padding: 0 18px;
    border-radius: 99px;
    background: var(--ink);
    color: var(--bg);
    font-weight: 600;
    white-space: nowrap;
    transition: translate 0.12s;
  }

  .go:hover:enabled {
    translate: 0 -1px;
  }

  .go:active:enabled {
    translate: none;
  }

  .go:disabled {
    opacity: 0.4;
  }

  .spark {
    display: flex;
    color: var(--mark);
  }

  .busy .spark {
    animation: turn 1s linear infinite;
  }

  @keyframes turn {
    to {
      rotate: 360deg;
    }
  }

  @media (max-width: 719px) {
    .go {
      padding: 0 14px;
    }

    .long {
      display: none;
    }
  }
</style>
