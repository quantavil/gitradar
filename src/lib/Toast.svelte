<script lang="ts">
  import { fly } from 'svelte/transition'
  import { reduced } from './motion'

  import type { ToastAction } from './toast.svelte'

  interface Props {
    message: string
    action?: ToastAction
    ondismiss: () => void
  }

  let { message, action, ondismiss }: Props = $props()

  function act() {
    // Dismissing empties the props, so the action is taken first.
    const run = action?.run
    ondismiss()
    run?.()
  }

  // A new message mounts a new Toast (the parent keys it), which restarts this timer.
  // Hovering or focusing the toast pauses the countdown so Undo is never snatched away mid-reach.
  let paused = $state(false)

  $effect(() => {
    if (paused) return
    const timer = setTimeout(ondismiss, 5000)
    return () => clearTimeout(timer)
  })
</script>

<div class="toast-wrap">
  <div
    class="toast"
    role="status"
    transition:fly={{ y: 14, duration: reduced() ? 0 : 180 }}
    onpointerenter={() => (paused = true)}
    onpointerleave={() => (paused = false)}
    onfocusin={() => (paused = true)}
    onfocusout={() => (paused = false)}
  >
    <span class="msg">{message}</span>
    {#if action}
      <button type="button" class="btn-action" onclick={act}>{action.label}</button>
    {/if}
  </div>
</div>

<style>
  .toast-wrap {
    position: fixed;
    inset: auto 0 calc(84px + env(safe-area-inset-bottom));
    z-index: var(--z-toast);
    display: flex;
    justify-content: center;
    padding: 0 12px;
    pointer-events: none;
  }

  .toast {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    max-width: 100%;
    min-height: 40px;
    padding: 4px 6px 4px 18px;
    border-radius: 22px;
    background: var(--ink);
    color: var(--bg);
    box-shadow: var(--shadow);
    font-size: 13.5px;
    font-weight: 500;
    pointer-events: auto;
  }

  .msg {
    min-width: 0;
    padding: 4px 0;
  }

  .toast:not(:has(button)) {
    padding-right: 18px;
  }

  .btn-action {
    flex: none;
    padding: 8px 12px;
    border-radius: 99px;
    font-weight: 700;
    text-decoration: underline;
    text-underline-offset: 3px;
  }

  .btn-action:hover {
    background: color-mix(in oklab, var(--bg) 18%, transparent);
  }

  .btn-action:focus-visible {
    outline: 2px solid var(--bg);
  }
</style>
