import type { Attachment } from 'svelte/attachments'
import type { Repo } from './types'

export interface RowItem {
  period: string
  repo: Repo
}

export type Side = 'left' | 'right'

/** Which repo each rendered row stands for. */
export const rowData = new WeakMap<Element, RowItem>()

export const rowOf = (target: EventTarget | null): HTMLElement | null =>
  target instanceof Element ? target.closest<HTMLElement>('[data-row]') : null

export const rowsIn = (root: ParentNode | undefined): HTMLElement[] => [
  ...(root?.querySelectorAll<HTMLElement>('[data-row]') ?? []),
]

/** Every row from one to the other, both included, in page order. */
export function rowsBetween(root: ParentNode | undefined, from: HTMLElement, to: HTMLElement): HTMLElement[] {
  const rows = rowsIn(root)
  const [a, b] = [rows.indexOf(from), rows.indexOf(to)]
  return a < 0 || b < 0 ? [] : rows.slice(Math.min(a, b), Math.max(a, b) + 1)
}

export interface GestureHandlers {
  /** Null when rows cannot be selected. */
  select: ((rows: HTMLElement[], at: { x: number; y: number } | null) => void) | null
  /** A long press on touch. */
  hold: (row: HTMLElement) => void
  label: (row: HTMLElement, side: Side) => string | null
  commit: (row: HTMLElement, side: Side) => void
  /** A gesture ended, so the click the browser is about to send must be ignored. */
  swallow: () => void
}

const SLOP = 8
const HOLD_MS = 450
const MAX_PULL = 160
const FLICK_PX_PER_MS = 0.6
const FLICK_MIN = 30

const threshold = (width: number): number => Math.max(56, Math.min(88, width * 0.2))

interface Gesture {
  row: HTMLElement
  id: number
  x: number
  y: number
  time: number
  touch: boolean
  mode: 'none' | 'swipe' | 'select' | 'held'
}

// Sideways swipes a row; downwards with a mouse selects rows; a long press selects on touch.
// Pointer moves are written straight to the DOM so a swipe never waits on a render.
export function gestures(handlers: () => GestureHandlers): Attachment<HTMLElement> {
  return (root) => {
    let current: Gesture | null = null
    let hold: ReturnType<typeof setTimeout> | undefined
    let frame = 0

    function range(from: HTMLElement, to: HTMLElement, at: { x: number; y: number } | null) {
      const rows = rowsBetween(root, from, to)
      if (rows.length) handlers().select?.(rows, at)
    }

    function paint(row: HTMLElement, dx: number) {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const pull = Math.max(-MAX_PULL, Math.min(MAX_PULL, dx))
        row.style.setProperty('--pull', `${pull}px`)
        row.style.setProperty('--reveal', String(Math.min(1, Math.abs(pull) / threshold(row.offsetWidth))))
        row.dataset.swipe = pull > 0 ? 'right' : 'left'
      })
    }

    function release(row: HTMLElement) {
      cancelAnimationFrame(frame)
      delete row.dataset.swipe
      row.style.removeProperty('--pull')
      row.style.removeProperty('--reveal')
    }

    function down(event: PointerEvent) {
      const row = rowOf(event.target)
      if (!row || event.button !== 0 || !event.isPrimary) return
      const touch = event.pointerType !== 'mouse'
      current = {
        row,
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        time: event.timeStamp,
        touch,
        mode: 'none',
      }
      if (touch && handlers().select) {
        hold = setTimeout(() => {
          if (current?.mode !== 'none') return
          current.mode = 'held'
          navigator.vibrate?.(12)
          handlers().hold(current.row)
        }, HOLD_MS)
      }
    }

    function move(event: PointerEvent) {
      if (!current || event.pointerId !== current.id) return
      const dx = event.clientX - current.x
      const dy = event.clientY - current.y
      if (current.mode === 'none') {
        if (Math.hypot(dx, dy) < SLOP) return
        clearTimeout(hold)
        if (Math.abs(dx) > Math.abs(dy)) current.mode = 'swipe'
        else if (!current.touch && handlers().select) current.mode = 'select'
        else {
          current = null
          return
        }
      }
      if (current.mode === 'swipe') {
        const side = dx > 0 ? 'right' : 'left'
        paint(current.row, handlers().label(current.row, side) ? dx : 0)
      } else if (current.mode === 'select') {
        const over = rowOf(document.elementFromPoint(event.clientX, event.clientY))
        if (over && root.contains(over)) range(current.row, over, null)
      }
    }

    function end(event: PointerEvent) {
      if (!current || event.pointerId !== current.id) return
      clearTimeout(hold)
      const { row, mode, x, time } = current
      current = null
      const cancelled = event.type === 'pointercancel'
      if (mode !== 'none' || cancelled) handlers().swallow()

      if (mode === 'swipe') {
        release(row)
        const dx = event.clientX - x
        const flick = Math.abs(dx) > FLICK_MIN && Math.abs(dx) / Math.max(1, event.timeStamp - time) > FLICK_PX_PER_MS
        if (!cancelled && (Math.abs(dx) >= threshold(row.offsetWidth) || flick)) {
          handlers().commit(row, dx > 0 ? 'right' : 'left')
        }
      } else if (mode === 'select') {
        const over = rowOf(document.elementFromPoint(event.clientX, event.clientY))
        range(row, over && root.contains(over) ? over : row, { x: event.clientX, y: event.clientY })
      }
    }

    // A dragged link would start a native drag and steal the gesture.
    const nodrag = (event: DragEvent) => event.preventDefault()

    root.addEventListener('pointerdown', down)
    root.addEventListener('dragstart', nodrag)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
    return () => {
      clearTimeout(hold)
      cancelAnimationFrame(frame)
      root.removeEventListener('pointerdown', down)
      root.removeEventListener('dragstart', nodrag)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
    }
  }
}
