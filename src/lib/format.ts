import type { Timeframe } from './types'

const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR
const NEW_REPO_DAYS = 30

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

const shortMonth = (index: number): string => MONTHS[index].slice(0, 3)

// GitHub linguist colours for the languages offered in the filter.
const LANGUAGE_COLORS = new Map<string, string>([
  ['python', '#3572A5'],
  ['typescript', '#3178c6'],
  ['javascript', '#f1e05a'],
  ['rust', '#dea584'],
  ['go', '#00ADD8'],
  ['c++', '#f34b7d'],
  ['c', '#555555'],
  ['java', '#b07219'],
  ['c#', '#178600'],
  ['ruby', '#701516'],
  ['php', '#4F5D95'],
  ['swift', '#F05138'],
  ['kotlin', '#A97BFF'],
  ['dart', '#00B4AB'],
  ['zig', '#ec915c'],
])
const NEUTRAL_COLOR = '#8b949e'

function compact(value: number, suffix: string): string {
  const digits = value < 10 ? 1 : 0
  return `${value.toFixed(digits).replace(/\.0$/, '')}${suffix}`
}

export function formatCount(n: number): string {
  if (!Number.isFinite(n)) return '0'
  if (n < 0) return `-${formatCount(-n)}`
  if (n < 1000) return String(Math.round(n))
  // Values from 999 500 round up to "1000k", so they are promoted to millions.
  if (n < 999_500) return compact(n / 1000, 'k')
  return compact(n / 1_000_000, 'M')
}

export function formatGain(n: number): string {
  return `${n < 0 ? '-' : '+'}${formatCount(Math.abs(n))}`
}

function ageMs(iso: string, now: number): number | null {
  const created = Date.parse(iso)
  return Number.isNaN(created) ? null : Math.max(0, now - created)
}

export function formatAge(iso: string, now: number = Date.now()): string {
  const age = ageMs(iso, now)
  if (age === null) return ''
  if (age < HOUR) return 'now'
  if (age < DAY) return `${Math.floor(age / HOUR)}h`
  const days = Math.floor(age / DAY)
  if (days < 7) return `${days}d`
  if (days < 60) return `${Math.floor(days / 7)}w`
  if (days < 365) return `${Math.floor(days / 30)}mo`
  return `${Math.floor(days / 365)}y`
}

export function isNewRepo(iso: string, now: number = Date.now()): boolean {
  const age = ageMs(iso, now)
  return age !== null && age < NEW_REPO_DAYS * DAY
}

const isoDate = (date: Date): string => date.toISOString().slice(0, 10)

/** Today in the viewer's own time zone, as the date input expects it. */
export function today(now: Date = new Date()): string {
  return isoDate(new Date(now.getTime() - now.getTimezoneOffset() * 60_000))
}

/** ISO 8601 week key ("2026-W42") of a "YYYY-MM-DD" date. */
function weekKey(date: string): string {
  const day = new Date(`${date}T00:00:00Z`)
  // The Thursday of a week decides which year the week belongs to.
  day.setUTCDate(day.getUTCDate() + 4 - (day.getUTCDay() || 7))
  const year = day.getUTCFullYear()
  const week = Math.ceil(((day.getTime() - Date.UTC(year, 0, 1)) / DAY + 1) / 7)
  return `${year}-W${String(week).padStart(2, '0')}`
}

/** The period key that a "YYYY-MM-DD" date falls in. */
export function keyFor(timeframe: Timeframe, date: string): string {
  if (timeframe === 'daily') return date
  if (timeframe === 'weekly') return weekKey(date)
  if (timeframe === 'monthly') return `${date.slice(0, 4)}-M${date.slice(5, 7)}`
  return date.slice(0, 4)
}

function weekRange(year: number, week: number): [Date, Date] {
  const jan4 = new Date(Date.UTC(year, 0, 4))
  const monday = jan4.getTime() - ((jan4.getUTCDay() || 7) - 1) * DAY + (week - 1) * 7 * DAY
  return [new Date(monday), new Date(monday + 6 * DAY)]
}

export interface PeriodName {
  /** Large heading. */
  title: string
  /** Line beside the heading. */
  sub: string
  /** For buttons, pills and the timeline. */
  short: string
}

const dayMonth = (date: Date): string => `${date.getUTCDate()} ${shortMonth(date.getUTCMonth())}`

/** Unrecognised keys fall back to the raw key so a schema change stays visible. */
export function periodName(
  key: string,
  timeframe: Timeframe,
  currentYear: number = new Date().getUTCFullYear(),
): PeriodName {
  const raw = { title: key, sub: '', short: key }
  if (timeframe === 'daily') {
    const date = new Date(`${key}T00:00:00Z`)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key) || Number.isNaN(date.getTime())) return raw
    const year = date.getUTCFullYear()
    return {
      title: `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]}`,
      sub: year === currentYear ? WEEKDAYS[date.getUTCDay()] : `${WEEKDAYS[date.getUTCDay()]}, ${year}`,
      short: `${dayMonth(date)} ${year}`,
    }
  }
  if (timeframe === 'weekly') {
    const match = /^(\d{4})-W(\d{2})$/.exec(key)
    if (!match) return raw
    const [from, to] = weekRange(Number(match[1]), Number(match[2]))
    return {
      title: `Week ${Number(match[2])}`,
      sub: `${dayMonth(from)} – ${dayMonth(to)} ${to.getUTCFullYear()}`,
      short: `W${Number(match[2])} ${match[1]}`,
    }
  }
  if (timeframe === 'monthly') {
    const match = /^(\d{4})-M(\d{2})$/.exec(key)
    const month = match ? Number(match[2]) - 1 : -1
    if (!match || !MONTHS[month]) return raw
    return { title: MONTHS[month], sub: match[1], short: `${shortMonth(month)} ${match[1]}` }
  }
  return /^\d{4}$/.test(key) ? { title: key, sub: 'The whole year', short: key } : raw
}

export function languageColor(language: string): string {
  const name = language.trim().toLowerCase()
  if (name === '') return NEUTRAL_COLOR
  const known = LANGUAGE_COLORS.get(name)
  if (known !== undefined) return known

  let hash = 0
  for (const char of name) {
    hash = (Math.imul(hash, 31) + (char.codePointAt(0) ?? 0)) | 0
  }
  return `hsl(${(hash >>> 0) % 360} 65% 60%)`
}
