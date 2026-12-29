import { transition } from './motion'
import { toast } from './toast.svelte'
import { triage } from './triage.svelte'
import type { Repo } from './types'

export type ListContext = 'feed' | 'saved' | 'hidden'

export interface RowAction {
  label: string
  run: () => void
}

const shortName = (repo: Repo): string => repo.full_name.split('/')[1] ?? repo.full_name

const undoable = (message: string) => toast.show(message, { label: 'Undo', run: () => triage.undo() })

function save(repo: Repo): void {
  transition(() => triage.save(repo))
  undoable(`Saved ${shortName(repo)}`)
}

function unsave(repo: Repo): void {
  transition(() => triage.unsave(repo.full_name))
  undoable(`Removed ${shortName(repo)} from Saved`)
}

function hide(repo: Repo): void {
  const saved = triage.isSaved(repo.full_name)
  transition(() => triage.hide(repo))
  // Saved repos stay in the feed, so hiding one has to say what else it did.
  undoable(saved ? `Hid ${shortName(repo)} and removed it from Saved` : `Hid ${shortName(repo)}`)
}

function unhide(repo: Repo): void {
  transition(() => triage.unhide(repo.full_name))
  undoable(`${shortName(repo)} is back in the feed`)
}

/** `right` is a swipe to the right or S; `left` is a swipe to the left or D. */
export function rowActions(context: ListContext, repo: Repo): { right: RowAction | null; left: RowAction } {
  const action = (label: string, run: (repo: Repo) => void): RowAction => ({ label, run: () => run(repo) })
  if (context === 'saved') return { right: null, left: action('Remove', unsave) }
  if (context === 'hidden') return { right: action('Save', save), left: action('Unhide', unhide) }
  return {
    right: triage.isSaved(repo.full_name) ? action('Unsave', unsave) : action('Save', save),
    left: action('Hide', hide),
  }
}

export function openRepo(repo: Repo): void {
  window.open(repo.github_url, '_blank', 'noopener')
}

const count = (repos: Repo[]): string => (repos.length === 1 ? '1 repo' : `${repos.length} repos`)

export function selectionActions(repos: Repo[]): { save: () => void; hide: () => void } {
  return {
    save: () => {
      transition(() => triage.saveMany(repos))
      undoable(`Saved ${count(repos)}`)
    },
    // A sweep over many rows never takes anything out of Saved.
    hide: () => {
      const loose = repos.filter((repo) => !triage.isSaved(repo.full_name))
      const kept = repos.length - loose.length
      if (loose.length === 0) return toast.show('Saved repos stay. Hide them one at a time.')
      transition(() => triage.hideMany(loose))
      undoable(kept ? `Hid ${count(loose)}, kept ${kept} saved` : `Hid ${count(loose)}`)
    },
  }
}
