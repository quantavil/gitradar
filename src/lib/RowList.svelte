<script lang="ts">
  import type { Snippet } from 'svelte'
  import { tick } from 'svelte'
  import { openRepo, rowActions, selectionActions, type ListContext, type RowAction } from './actions'
  import {
    gestures,
    rowData,
    rowOf,
    rowsBetween,
    rowsIn,
    type GestureHandlers,
    type RowItem,
    type Side,
  } from './gestures'
  import { selection } from './selection.svelte'
  import { toast } from './toast.svelte'

  interface Props {
    context: ListContext
    children: Snippet
  }

  let { context, children }: Props = $props()

  // Only the feed has a selection, because only the feed can Highlight.
  const selectable = $derived(context === 'feed')

  let root = $state<HTMLElement>()
  let menu = $state<HTMLElement>()
  let menuItem = $state.raw<RowItem | null>(null)
  let swallowClick = false
  let pointerDown = false
  let lastClicked: HTMLElement | null = null

  // The tip about selecting more has done its job once there are two.
  $effect(() => {
    if (selection.size > 1 && toast.current?.message.startsWith('Tap more')) toast.clear()
  })

  const items = (list: HTMLElement[]) => list.map((row) => rowData.get(row)).filter((item) => item !== undefined)

  function actionFor(row: HTMLElement, side: Side): RowAction | null {
    const item = rowData.get(row)
    return item ? rowActions(context, item.repo)[side] : null
  }

  function handlers(): GestureHandlers {
    return {
      select: selectable
        ? (list, at) => {
            selection.set(items(list), at)
          }
        : null,
      hold: (row) => {
        selection.add(items([row]))
        if (selection.size === 1) toast.show('Tap more repos to select them')
      },
      label: (row, side) => actionFor(row, side)?.label ?? null,
      commit: (row, side) => actionFor(row, side)?.run(),
      swallow: () => {
        swallowClick = true
        setTimeout(() => (swallowClick = false), 350)
      },
    }
  }

  // Runs before the row's own click, which opens its details.
  function onclickcapture(event: MouseEvent) {
    const row = rowOf(event.target)
    if (!row) return
    if (swallowClick) {
      event.preventDefault()
      event.stopPropagation()
      return
    }
    if (event.target instanceof Element && event.target.closest('a')) return
    const extend = event.shiftKey && lastClicked?.isConnected
    if (selectable && (selection.size > 0 || event.ctrlKey || event.metaKey || extend)) {
      event.preventDefault()
      event.stopPropagation()
      const at =
        event.detail > 0 && matchMedia('(pointer: fine)').matches ? { x: event.clientX, y: event.clientY } : null
      const item = rowData.get(row)
      if (extend && lastClicked) selection.set(items(rowsBetween(root, lastClicked, row)), at)
      else if (item) selection.toggle(item, at)
    }
    lastClicked = row
  }

  async function openMenu(x: number, y: number) {
    await tick()
    if (!menu) return
    menu.showPopover()
    menu.style.left = `${Math.min(x, innerWidth - menu.offsetWidth - 8)}px`
    menu.style.top = `${Math.min(y, innerHeight - menu.offsetHeight - 8)}px`
    menu.querySelector('button')?.focus()
  }

  function oncontextmenu(event: MouseEvent) {
    const row = rowOf(event.target)
    // Links keep the browser's own menu ("open in new tab"), and so does everything outside a row.
    if (!row || (event.target instanceof Element && event.target.closest('a'))) return
    event.preventDefault()
    // On touch this event is the long press, which already selects.
    if (matchMedia('(pointer: coarse)').matches) return
    menuItem = rowData.get(row) ?? null
    const { clientX: x, clientY: y } = event
    // Opened while the button is still down, the popover would be dismissed by its release.
    if (pointerDown) window.addEventListener('pointerup', () => void openMenu(x, y), { once: true })
    else void openMenu(x, y)
  }

  function runFromMenu(run: () => void) {
    menu?.hidePopover()
    run()
  }

  function focusRow(row: HTMLElement | undefined) {
    row?.focus()
    row?.scrollIntoView({ block: 'nearest' })
  }

  // Hiding a row removes it, so the next key press needs a neighbour to act on.
  async function runAndAdvance(row: HTMLElement, run: () => void) {
    const list = rowsIn(root)
    const at = list.indexOf(row)
    const neighbours = [list[at + 1], list[at - 1]]
    run()
    await tick()
    if (!row.isConnected) focusRow(neighbours.find((next) => next?.isConnected))
  }

  function onkeydown(event: KeyboardEvent) {
    if (event.metaKey || event.ctrlKey || event.altKey) return
    // A dialog, dropdown or menu owns the keyboard while it is open.
    if (document.querySelector('dialog[open], [role="listbox"], [popover]:popover-open')) return
    const target = event.target
    if (target instanceof HTMLElement && (target.isContentEditable || target.closest('input, textarea'))) return

    if (event.key === 'Escape') return selection.clear()

    const focused = rowOf(document.activeElement)
    const list = rowsIn(root)

    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      // Elsewhere on the page the arrows keep scrolling; on a row they move between rows.
      if (!focused && (document.activeElement !== document.body || window.scrollY > 0)) return
      event.preventDefault()
      const step = event.key === 'ArrowDown' ? 1 : -1
      const next = focused ? list[list.indexOf(focused) + step] : list[0]
      if (!next) return
      if (event.shiftKey && selectable && focused) {
        selection.add(items([focused, next]))
      }
      return focusRow(next)
    }

    const key = event.key.toLowerCase()
    if (selection.size > 1 && (key === 's' || key === 'd')) {
      const bulk = selectionActions(selection.items.map((item) => item.repo))
      if (key === 's') bulk.save()
      else bulk.hide()
      return selection.clear()
    }

    const item = focused ? rowData.get(focused) : undefined
    if (!focused || !item || !root?.contains(focused)) return
    const actions = rowActions(context, item.repo)

    if (key === 's') void runAndAdvance(focused, (actions.right ?? actions.left).run)
    else if (key === 'd') void runAndAdvance(focused, actions.left.run)
    else if (key === 'o' || (key === 'enter' && target === focused)) openRepo(item.repo)
    else if (key === ' ' && target === focused) {
      event.preventDefault()
      if (selectable) selection.toggle(item)
      else focused.click()
    }
  }
</script>

<svelte:window
  {onkeydown}
  onpointerdowncapture={() => (pointerDown = true)}
  onpointerupcapture={() => (pointerDown = false)}
/>

<!-- Pointer handling only: every action here is also reachable from a focused row's keys. -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="rows" bind:this={root} {@attach gestures(handlers)} {onclickcapture} {oncontextmenu}>
  {@render children()}
</div>

<div class="menu" popover="auto" role="menu" bind:this={menu}>
  {#if menuItem}
    {const actions = $derived(rowActions(context, menuItem.repo))}
    {const repo = $derived(menuItem.repo)}
    {#if actions.right}
      {const right = $derived(actions.right)}
      <button type="button" role="menuitem" onclick={() => runFromMenu(right.run)}>{right.label}</button>
    {/if}
    <button type="button" role="menuitem" onclick={() => runFromMenu(actions.left.run)}>{actions.left.label}</button>
    <button type="button" role="menuitem" onclick={() => runFromMenu(() => openRepo(repo))}>Open on GitHub</button>
  {/if}
</div>

<style>
  .menu {
    position: fixed;
    inset: auto;
    margin: 0;
    min-width: 190px;
    padding: 6px;
    border: 1px solid var(--hair);
    border-radius: 14px;
    background: var(--panel);
    color: var(--ink);
    box-shadow: var(--shadow);
  }

  .menu button {
    display: block;
    width: 100%;
    padding: 8px 10px;
    border-radius: 9px;
    text-align: left;
  }

  .menu button:hover,
  .menu button:focus-visible {
    background: var(--hover);
  }
</style>
