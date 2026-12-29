import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { clearArchiveCache } from './client'
import { Feed } from './feed.svelte'
import { testRepo } from './test-repo'
import { createMemoryAdapter, Triage } from './triage.svelte'
import type { Repo } from './types'

const BASE = 'https://quantavil.github.io/trendshift/data/'

function repo(fullName: string, periodKey: string, rank: number, overrides: Partial<Repo> = {}): Repo {
  const base = { period_key: periodKey, rank, language: 'TypeScript', created_at: '2026-01-01T00:00:00Z' }
  return testRepo(fullName, { ...base, ...overrides })
}

// Newest-first archive: "A/One" is an older appearance of a/one and must be dropped.
const DAILY: Repo[] = [
  repo('a/one', '2026-10-18', 1, { stars_gained: 10, created_at: '2026-10-10T00:00:00Z' }),
  repo('b/two', '2026-10-18', 2, { stars_gained: 500 }),
  repo('c/three', '2026-10-18', 3, { stars_gained: 50, created_at: '2026-10-15T00:00:00Z' }),
  repo('A/One', '2026-10-17', 1),
  repo('d/four', '2026-10-17', 2),
  repo('e/five', '2026-10-16', 1),
]

const WEEKLY: Repo[] = [repo('x/y', '2026-W42', 1), repo('z/w', '2026-W41', 1)]

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status })
}

function fakeLocalStorage(): Storage {
  const values = new Map<string, string>()
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
  } as unknown as Storage
}

// Polls on real timers: vi.waitFor would advance faked Date time on every check.
async function until(condition: () => boolean): Promise<void> {
  for (let attempt = 0; attempt < 100 && !condition(); attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
  expect(condition()).toBe(true)
}

const summary = (feed: Feed) => feed.reports.map((report) => [report.key, report.repos.map((item) => item.full_name)])

describe('Feed', () => {
  let triage: Triage
  let fetchMock: ReturnType<typeof vi.fn>

  beforeEach(async () => {
    clearArchiveCache()
    vi.stubGlobal('localStorage', fakeLocalStorage())
    triage = new Triage(createMemoryAdapter(), null)
    await until(() => triage.ready)

    const archives: Record<string, Repo[]> = {
      'daily/daily-all.json': DAILY,
      'weekly/weekly-all.json': WEEKLY,
    }
    fetchMock = vi.fn(async (url: string) => {
      const body = archives[url.slice(BASE.length)]
      return body ? json(body) : json({ error: 'missing' }, 404)
    })
    vi.stubGlobal('fetch', fetchMock)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('is empty until a load completes', () => {
    const feed = new Feed(triage)
    expect(feed.status).toBe('idle')
    expect(feed.reports).toEqual([])
    expect(feed.all).toEqual([])
  })

  it('starts with the newest report and adds older ones without repeating repos', async () => {
    const feed = new Feed(triage)
    await feed.load()

    expect(fetchMock).toHaveBeenCalledWith(`${BASE}daily/daily-all.json`, expect.any(Object))
    expect(feed.status).toBe('ready')
    expect(summary(feed)).toEqual([['2026-10-18', ['a/one', 'b/two', 'c/three']]])
    expect(feed.hasMore).toBe(true)

    feed.more()
    expect(summary(feed)).toEqual([
      ['2026-10-18', ['a/one', 'b/two', 'c/three']],
      ['2026-10-17', ['d/four']],
      ['2026-10-16', ['e/five']],
    ])
    expect(feed.hasMore).toBe(false)
  })

  it('shows a past report whole when it is opened by date', async () => {
    const feed = new Feed(triage)
    await feed.load()

    feed.jump('2026-10-17')
    expect(feed.missing).toBeNull()
    expect(summary(feed)).toEqual([['2026-10-17', ['A/One', 'd/four']]])
  })

  it('reports a date without a report and stays where it was', async () => {
    const feed = new Feed(triage)
    await feed.load()

    feed.jump('2025-11-23')
    expect(feed.missing).toBe('2025-11-23')
    expect(summary(feed)[0]?.[0]).toBe('2026-10-18')

    feed.show(1)
    expect(feed.missing).toBeNull()
  })

  it('opens a date in another timeframe once that archive has loaded', async () => {
    const feed = new Feed(triage)
    await feed.load()

    feed.jumpIn('weekly', '2026-10-07')
    await until(() => feed.status === 'ready')
    expect(summary(feed)).toEqual([['2026-W41', ['z/w']]])
  })

  it('selects a range and rolls it up with the most frequent repos first', async () => {
    const feed = new Feed(triage)
    await feed.load()

    expect(feed.selectRange(2, 0)).toBe(true)
    expect(feed.isRange).toBe(true)
    expect(feed.hasMore).toBe(false)
    expect(summary(feed)).toHaveLength(3)
    expect(feed.rollup.map((item) => item.full_name)).toEqual(['a/one', 'b/two', 'c/three', 'd/four', 'e/five'])

    expect(feed.selectRange(1, 1)).toBe(true)
    expect(feed.isRange).toBe(false)
  })

  it('leaves saved and hidden repos out of reports and rollup', async () => {
    const feed = new Feed(triage)
    await feed.load()

    triage.save(DAILY[0])
    triage.hide(DAILY[1])
    expect(summary(feed)).toEqual([['2026-10-18', ['c/three']]])

    feed.selectRange(2, 0)
    expect(feed.rollup.map((item) => item.full_name)).toEqual(['c/three', 'd/four', 'e/five'])

    triage.unsave(DAILY[0].full_name)
    feed.show(0)
    expect(summary(feed)).toEqual([['2026-10-18', ['a/one', 'c/three']]])
  })

  it('sorts within each report without refetching', async () => {
    const feed = new Feed(triage)
    await feed.load()
    const names = () => feed.reports[0]?.repos.map((item) => item.full_name)

    feed.setSort('gained')
    expect(names()).toEqual(['b/two', 'c/three', 'a/one'])

    feed.setSort('newest')
    expect(names()).toEqual(['c/three', 'a/one', 'b/two'])

    feed.setSort('trending')
    expect(names()).toEqual(['a/one', 'b/two', 'c/three'])
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('aborts a superseded load without letting it overwrite the newer one', async () => {
    const feed = new Feed(triage)
    fetchMock.mockImplementationOnce(
      (_url: string, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          const signal = init?.signal
          if (signal) signal.addEventListener('abort', () => reject(signal.reason), { once: true })
        }),
    )

    const superseded = feed.load()
    feed.setTimeframe('weekly')
    await superseded

    expect(fetchMock.mock.calls[0]?.[1]?.signal?.aborted).toBe(true)
    await until(() => feed.status === 'ready')
    expect(feed.error).toBeNull()
    expect(feed.shownTimeframe).toBe('weekly')
  })

  it('keeps the last good archive on screen when a load fails and recovers on retry', async () => {
    const feed = new Feed(triage)
    await feed.load()

    feed.setLanguage('python')
    await until(() => feed.status === 'error')
    expect(feed.error).toBe('HTTP 404')
    expect(summary(feed)[0]).toEqual(['2026-10-18', ['a/one', 'b/two', 'c/three']])

    feed.setLanguage('all')
    await until(() => feed.status === 'ready')
    expect(feed.error).toBeNull()
  })

  it('filters repos by query across reports and rollup', async () => {
    const feed = new Feed(triage)
    await feed.load()

    feed.setQuery('two')
    expect(summary(feed)).toEqual([['2026-10-18', ['b/two']]])

    feed.selectRange(2, 0)
    expect(feed.rollup.map((item) => item.full_name)).toEqual(['b/two'])

    feed.setQuery('')
    feed.show(0)
    expect(summary(feed)).toEqual([['2026-10-18', ['a/one', 'b/two', 'c/three']]])
  })

  it('persists timeframe, language and sort and restores them for a new feed', () => {
    const feed = new Feed(triage)
    feed.setTimeframe('monthly')
    feed.setLanguage('rust')
    feed.setSort('newest')

    const restored = new Feed(triage)
    expect([restored.timeframe, restored.language, restored.sort]).toEqual(['monthly', 'rust', 'newest'])
  })
})
