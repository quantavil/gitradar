import type { Feed } from './feed.svelte'
import { selectionId, type Scope } from './highlight.svelte'
import type { Picked } from './selection.svelte'

const PICKS_PER_REPORT = 5
const PICKS_PER_RANGE = 8
const SELECTION_LIMIT = 60

/** What the header button looks at: the selection, else the chosen range, else the report on screen. */
export function scopeFor(feed: Feed, selected: Picked[]): Scope {
  const prefix = `${feed.shownTimeframe}|${feed.shownLanguage}`

  if (selected.length > 1) {
    const picked = selected.slice(0, SELECTION_LIMIT)
    const repos = picked.map((item) => item.repo)
    return {
      id: selectionId(repos),
      periods: [...new Set(picked.map((item) => item.period))],
      repos,
      max: Math.max(1, Math.min(PICKS_PER_REPORT, Math.ceil(repos.length / 3))),
      label: `${selected.length} selected`,
    }
  }

  if (feed.isRange) {
    const periods = feed.all.slice(feed.start, feed.last + 1).map((report) => report.key)
    return {
      id: `${prefix}|${feed.start}-${feed.last}`,
      periods,
      repos: feed.rollup,
      max: PICKS_PER_RANGE,
      label: `${periods.length} reports`,
    }
  }

  const report = feed.reports[feed.viewing - feed.start] ?? feed.reports[0]
  return {
    id: `${prefix}|${report?.key ?? ''}`,
    periods: report ? [report.key] : [],
    repos: report?.repos ?? [],
    max: PICKS_PER_REPORT,
    label: report ? feed.nameAt(feed.viewing).short : '',
  }
}
