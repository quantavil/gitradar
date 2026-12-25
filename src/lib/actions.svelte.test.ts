import { describe, expect, it, vi } from 'vite-plus/test'
import { rowActions, selectionActions } from './actions'
import { testRepo as repo } from './test-repo'
import { toast } from './toast.svelte'
import { triage } from './triage.svelte'
import type { Repo } from './types'

const names = (entries: { repo: Repo }[]) => entries.map((entry) => entry.repo.full_name).sort()

describe('hiding saved repos', () => {
  it('keeps them in a bulk hide and says so when one is hidden alone', async () => {
    await vi.waitFor(() => expect(triage.ready).toBe(true))
    const [kept, loose] = [repo('a/kept'), repo('b/loose')]
    triage.save(kept)

    selectionActions([kept, loose]).hide()
    expect(names(triage.saved)).toEqual(['a/kept'])
    expect(names(triage.hidden)).toEqual(['b/loose'])
    expect(toast.current?.message).toBe('Hid 1 repo, kept 1 saved')

    rowActions('feed', kept).left.run()
    expect(toast.current?.message).toBe('Hid kept and removed it from Saved')

    toast.current?.action?.run()
    expect(names(triage.saved)).toEqual(['a/kept'])
  })
})
