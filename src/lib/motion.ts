import { flushSync } from 'svelte'

export function reduced(): boolean {
  return typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** Cross-fades a state change where the browser can; otherwise just applies it. */
export function transition(change: () => void): void {
  if (reduced() || typeof document === 'undefined' || !document.startViewTransition) change()
  else document.startViewTransition(() => flushSync(change))
}
