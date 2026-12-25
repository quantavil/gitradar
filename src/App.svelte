<script lang="ts">
  import { onMount, tick } from 'svelte'
  import { feed } from './lib/feed.svelte'
  import FeedView from './lib/FeedView.svelte'
  import Header from './lib/Header.svelte'
  import { transition } from './lib/motion'
  import { scopeFor } from './lib/scope'
  import { selection } from './lib/selection.svelte'
  import Toast from './lib/Toast.svelte'
  import { toast } from './lib/toast.svelte'
  import type { View } from './lib/types'

  let view = $state<View>('feed')
  let listTab = $state<'saved' | 'hidden'>('saved')
  let feedScroll = 0

  const scope = $derived(scopeFor(feed, selection.items))

  onMount(() => {
    void feed.load()
  })

  // The feed comes back where it was left; other views start at the top.
  function show(next: View) {
    if (next === view) return
    if (view === 'feed') feedScroll = window.scrollY
    selection.clear()
    transition(() => (view = next))
    void tick().then(() => window.scrollTo({ top: next === 'feed' ? feedScroll : 0 }))
  }

  function openList(tab: 'saved' | 'hidden') {
    listTab = tab
    show('saved')
  }

  function home() {
    if (view !== 'feed') return show('feed')
    selection.clear()
    feed.show(0)
    window.scrollTo({ top: 0 })
  }
</script>

<Header
  {view}
  {scope}
  onhome={home}
  onview={(next) => (next === view ? show('feed') : next === 'saved' ? openList('saved') : show(next))}
/>

<main class="page">
  {#if view === 'feed'}
    <FeedView {scope} onsettings={() => show('settings')} onhidden={() => openList('hidden')} />
  {:else if view === 'saved'}
    <!-- Saved and Settings load on first visit, outside the first bundle. -->
    {#await import('./lib/LibraryView.svelte') then { default: Library }}
      <Library tab={listTab} ontab={(tab) => (listTab = tab)} onback={() => show('feed')} />
    {/await}
  {:else}
    {#await import('./lib/SettingsView.svelte') then { default: Settings }}
      <Settings onback={() => show('feed')} />
    {/await}
  {/if}
</main>

{#if toast.current}
  {#key toast.current.id}
    <Toast message={toast.current.message} action={toast.current.action} ondismiss={() => toast.clear()} />
  {/key}
{/if}
