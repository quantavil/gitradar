import { fetchArchive } from './client'
import { matchesQuery, queryTerms } from './collection'
import { keyFor, periodName, today, type PeriodName } from './format'
import { patchPrefs, readPrefs, triage as sharedTriage, type Triage } from './triage.svelte'
import type { Repo, Report, SortKey, Timeframe } from './types'

type FeedStatus = 'idle' | 'loading' | 'ready' | 'error'

interface Archive {
  timeframe: Timeframe
  language: string
  reports: Report[]
}

/** Reports rendered before the scroll sentinel asks for more. */
const FIRST = 1
const STEP = 2
/** Longest stretch the timeline can select. */
export const MAX_RANGE = 26
/** Most repos a rolled-up range hands to Highlight. */
const ROLLUP_LIMIT = 120

const nameOf = (repo: Repo): string => repo.full_name.toLowerCase()

// The archive is newest-first and lists each period's repos together.
function toReports(repos: Repo[]): Report[] {
  const reports: Report[] = []
  const seen = new Set<string>()
  for (const repo of repos) {
    let report = reports.at(-1)
    if (report?.key !== repo.period_key) {
      report = { key: repo.period_key, repos: [] }
      reports.push(report)
      seen.clear()
    }
    if (seen.has(nameOf(repo))) continue
    seen.add(nameOf(repo))
    report.repos.push(repo)
  }
  return reports
}

const createdTime = (repo: Repo): number => Date.parse(repo.created_at) || 0

const SORT_COMPARERS: Record<SortKey, (a: Repo, b: Repo) => number> = {
  trending: (a, b) => a.rank - b.rank,
  gained: (a, b) => b.stars_gained - a.stars_gained || a.rank - b.rank,
  newest: (a, b) => createdTime(b) - createdTime(a) || a.rank - b.rank,
}

export class Feed {
  readonly #triage: Triage
  #timeframe = $state<Timeframe>('daily')
  #language = $state('all')
  #sort = $state<SortKey>('trending')
  #query = $state('')
  #status = $state<FeedStatus>('idle')
  #error = $state<string | null>(null)
  // Kept on failure so the last good archive stays on screen.
  #archive = $state.raw<Archive | null>(null)
  // Index of the newest report shown, and either a fixed last one or a growing count.
  #start = $state(0)
  #end = $state<number | null>(null)
  #count = $state(FIRST)
  #viewing = $state(0)
  #missing = $state<string | null>(null)
  #pendingDate: string | null = null
  #controller: AbortController | null = null

  readonly #all = $derived(this.#archive?.reports ?? [])
  readonly #last = $derived(Math.min(this.#end ?? this.#start + this.#count - 1, this.#all.length - 1))
  // A repo appears once, in the newest report on screen; jumping to a date still shows that report whole.
  readonly #reports = $derived.by((): Report[] => {
    const seen = new Set<string>()
    const compare = SORT_COMPARERS[this.#sort]
    const terms = queryTerms(this.#query)
    return this.#all.slice(this.#start, this.#last + 1).map(({ key, repos }) => {
      const fresh = repos.filter(
        (repo) =>
          !seen.has(nameOf(repo)) &&
          !this.#triage.isHidden(repo.full_name) &&
          !this.#triage.isSaved(repo.full_name) &&
          matchesQuery(repo, terms),
      )
      for (const repo of fresh) seen.add(nameOf(repo))
      return { key, repos: fresh.sort(compare) }
    })
  })
  // Across a selected range: repos that appear most often first, then by stars gained.
  readonly #rollup = $derived.by((): Repo[] => {
    if (this.#end === null) return []
    const terms = queryTerms(this.#query)
    const found = new Map<string, { repo: Repo; times: number; gained: number }>()
    for (const report of this.#all.slice(this.#start, this.#last + 1)) {
      for (const repo of report.repos) {
        if (this.#triage.isHidden(repo.full_name) || this.#triage.isSaved(repo.full_name)) continue
        if (!matchesQuery(repo, terms)) continue
        const entry = found.get(nameOf(repo))
        if (entry) {
          entry.times += 1
          entry.gained += repo.stars_gained
        } else found.set(nameOf(repo), { repo, times: 1, gained: repo.stars_gained })
      }
    }
    return [...found.values()]
      .sort((a, b) => b.times - a.times || b.gained - a.gained)
      .slice(0, ROLLUP_LIMIT)
      .map((entry) => entry.repo)
  })
  // Total stars gained per report, newest first: the height of each timeline bar.
  readonly #weights = $derived(
    this.#all.map((report) => report.repos.reduce((sum, repo) => sum + repo.stars_gained, 0)),
  )

  constructor(triage: Triage = sharedTriage) {
    this.#triage = triage
    const prefs = readPrefs()
    this.#timeframe = prefs.timeframe
    this.#language = prefs.language
    this.#sort = prefs.sort
  }

  get timeframe(): Timeframe {
    return this.#timeframe
  }

  get language(): string {
    return this.#language
  }

  get sort(): SortKey {
    return this.#sort
  }

  get query(): string {
    return this.#query
  }

  get status(): FeedStatus {
    return this.#status
  }

  get error(): string | null {
    return this.#error
  }

  /** Timeframe of the archive on screen, which lags `timeframe` while the next one loads. */
  get shownTimeframe(): Timeframe {
    return this.#archive?.timeframe ?? this.#timeframe
  }

  get shownLanguage(): string {
    return this.#archive?.language ?? this.#language
  }

  /** Every report in the archive, unfiltered, newest first. */
  get all(): Report[] {
    return this.#all
  }

  /** What the report at an index of `all` is called. */
  nameAt(index: number): PeriodName {
    return periodName(this.#all[index]?.key ?? '', this.shownTimeframe)
  }

  get weights(): number[] {
    return this.#weights
  }

  /** Reports to render. */
  get reports(): Report[] {
    return this.#reports
  }

  get rollup(): Repo[] {
    return this.#rollup
  }

  get start(): number {
    return this.#start
  }

  get isRange(): boolean {
    return this.#end !== null
  }

  get last(): number {
    return this.#last
  }

  get hasMore(): boolean {
    return this.#end === null && this.#last < this.#all.length - 1
  }

  /** Index of the report the reader is looking at. */
  get viewing(): number {
    return this.#viewing
  }

  set viewing(index: number) {
    this.#viewing = index
  }

  /** A date that was asked for and has no report. */
  get missing(): string | null {
    return this.#missing
  }

  more(): void {
    this.#count += STEP
  }

  show(index: number): void {
    this.#start = Math.max(0, Math.min(index, this.#all.length - 1))
    this.#viewing = this.#start
    this.#end = null
    this.#count = FIRST
    this.#missing = null
  }

  /** Selects the stretch between two reports; returns false when it had to be shortened. */
  selectRange(a: number, b: number): boolean {
    const newest = Math.min(a, b)
    const oldest = Math.max(a, b)
    if (newest === oldest) {
      this.show(newest)
      return true
    }
    this.show(newest)
    this.#end = Math.min(oldest, newest + MAX_RANGE - 1)
    return oldest === this.#end
  }

  /** Opens the report that contains a "YYYY-MM-DD" date. */
  jump(date: string): void {
    const index = this.#all.findIndex((report) => report.key === keyFor(this.shownTimeframe, date))
    if (index >= 0) this.show(index)
    else this.#missing = date > today() ? today() : date
  }

  jumpIn(timeframe: Timeframe, date: string): void {
    if (timeframe === this.#timeframe) return this.jump(date)
    this.setTimeframe(timeframe)
    this.#pendingDate = date
  }

  async load(): Promise<void> {
    const timeframe = this.#timeframe
    const language = this.#language
    this.#controller?.abort()
    const controller = new AbortController()
    this.#controller = controller
    this.#status = 'loading'
    this.#error = null

    try {
      const repos = await fetchArchive(timeframe, language, { signal: controller.signal })
      if (controller.signal.aborted) return
      this.#archive = { timeframe, language, reports: toReports(repos) }
      this.show(0)
      this.#status = 'ready'
      if (this.#pendingDate) this.jump(this.#pendingDate)
      this.#pendingDate = null
    } catch (error) {
      // A superseded load must not overwrite the status of the load that replaced it.
      if (controller.signal.aborted) return
      this.#status = 'error'
      this.#error = error instanceof Error ? error.message : 'Could not load repositories'
    } finally {
      if (this.#controller === controller) this.#controller = null
    }
  }

  setTimeframe(timeframe: Timeframe): void {
    if (timeframe === this.#timeframe) return
    this.#timeframe = timeframe
    this.#pendingDate = null
    patchPrefs({ timeframe })
    void this.load()
  }

  setLanguage(language: string): void {
    if (language === this.#language) return
    this.#language = language
    patchPrefs({ language })
    void this.load()
  }

  setSort(sort: SortKey): void {
    if (sort === this.#sort) return
    this.#sort = sort
    patchPrefs({ sort })
  }

  setQuery(query: string): void {
    this.#query = query
  }
}

export const feed = new Feed()
