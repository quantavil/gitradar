import type { Attachment } from 'svelte/attachments'

/** Calls `load` when the node, placed after a list, comes within about a screen of view. */
export const nearEnd =
  (load: () => void): Attachment =>
  (node) => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) load()
      },
      { rootMargin: '900px' },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }
