import { generate as callModel } from './ai/providers'
import { buildPrompt, parsePicks } from './ai/picks'
import { ai, type AiSettings } from './ai/settings.svelte'
import type { Repo } from './types'

/** What one press of Highlight looks at. */
export interface Scope {
  id: string
  /** Period keys whose rows are affected. */
  periods: string[]
  repos: Repo[]
  /** Most repos to pick. */
  max: number
  label: string
}

export interface Mark {
  id: string
  periods: ReadonlySet<string>
  names: ReadonlySet<string>
  /** full_name to reason; empty while the model is still reading. */
  picks: ReadonlyMap<string, string>
  busy: boolean
}

const SELECTION = 'selection:'
export const selectionId = (repos: Repo[]): string => SELECTION + repos.map((repo) => repo.full_name).join(',')

export class Highlighter {
  readonly #settings: AiSettings
  readonly #generate: typeof callModel
  #marks = $state.raw<ReadonlyMap<string, Mark>>(new Map())
  #running = new Map<string, AbortController>()
  // Asking for the same repos again costs nothing.
  #cache = new Map<string, ReadonlyMap<string, string>>()

  constructor(settings: AiSettings = ai, generate: typeof callModel = callModel) {
    this.#settings = settings
    this.#generate = generate
  }

  get(id: string): Mark | undefined {
    return this.#marks.get(id)
  }

  /** The marks a Highlight button stands for: its own, plus any made from a selection inside it. */
  active(scope: Scope): Mark[] {
    return [...this.#marks.values()].filter(
      (mark) =>
        mark.id === scope.id ||
        (mark.id.startsWith(SELECTION) &&
          !scope.id.startsWith(SELECTION) &&
          scope.periods.some((key) => mark.periods.has(key))),
    )
  }

  /** `reason` is null for a row that was not picked; `covered` says a finished highlight looked at it. */
  row(period: string, name: string): { reason: string | null; covered: boolean } {
    let reason: string | null = null
    let covered = false
    for (const mark of this.#marks.values()) {
      if (mark.busy || !mark.periods.has(period) || !mark.names.has(name)) continue
      covered = true
      reason = mark.picks.get(name) ?? reason
    }
    return { reason, covered }
  }

  clear(ids: string[]): void {
    const next = new Map(this.#marks)
    for (const id of ids) {
      this.#running.get(id)?.abort()
      this.#running.delete(id)
      next.delete(id)
    }
    this.#marks = next
  }

  /** Throws an AiError with a message for the reader; resolves quietly when stopped. */
  async run(scope: Scope): Promise<void> {
    if (this.#marks.has(scope.id) || scope.repos.length === 0) return
    const { provider, key, model, interests } = this.#settings
    const base: Mark = {
      id: scope.id,
      periods: new Set(scope.periods),
      names: new Set(scope.repos.map((repo) => repo.full_name)),
      picks: new Map(),
      busy: true,
    }
    const cacheKey = [provider, model, interests, scope.max, ...base.names].join('\n')
    const cached = this.#cache.get(cacheKey)
    if (cached) return this.#put({ ...base, picks: cached, busy: false })

    const controller = new AbortController()
    this.#running.set(scope.id, controller)
    this.#put(base)
    try {
      const prompt = buildPrompt(scope.repos, scope.max, interests)
      const answer = await this.#generate(provider, key, model, prompt, controller.signal)
      if (controller.signal.aborted) return
      const picks = parsePicks(answer, scope.repos, scope.max)
      this.#cache.set(cacheKey, picks)
      this.#put({ ...base, picks, busy: false })
    } catch (error) {
      if (controller.signal.aborted) return
      this.clear([scope.id])
      throw error
    } finally {
      if (this.#running.get(scope.id) === controller) this.#running.delete(scope.id)
    }
  }

  #put(mark: Mark): void {
    this.#marks = new Map(this.#marks).set(mark.id, mark)
  }
}

export const highlighter = new Highlighter()
