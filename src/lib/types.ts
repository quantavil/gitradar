export type Timeframe = 'daily' | 'weekly' | 'monthly' | 'yearly'

export const TIMEFRAMES: { id: Timeframe; label: string }[] = [
  { id: 'daily', label: 'Day' },
  { id: 'weekly', label: 'Week' },
  { id: 'monthly', label: 'Month' },
  { id: 'yearly', label: 'Year' },
]

/** One choice in a dropdown. */
export interface Option {
  id: string
  label: string
  /** Trigger text under 720px; the popup keeps the full label. */
  short?: string
}

export const LANGUAGES: Option[] = [
  { id: 'all', label: 'All languages' },
  { id: 'python', label: 'Python' },
  { id: 'rust', label: 'Rust' },
  { id: 'typescript', label: 'TypeScript' },
  { id: 'go', label: 'Go' },
  { id: 'javascript', label: 'JavaScript' },
  { id: 'cpp', label: 'C++' },
  { id: 'c', label: 'C' },
  { id: 'java', label: 'Java' },
  { id: 'csharp', label: 'C#' },
  { id: 'ruby', label: 'Ruby' },
  { id: 'php', label: 'PHP' },
  { id: 'swift', label: 'Swift' },
  { id: 'kotlin', label: 'Kotlin' },
  { id: 'dart', label: 'Dart' },
  { id: 'zig', label: 'Zig' },
]

export type SortKey = 'trending' | 'gained' | 'newest'

export const SORTS: (Option & { id: SortKey })[] = [
  { id: 'trending', label: 'Trending' },
  { id: 'gained', label: 'Most stars gained', short: 'Stars gained' },
  { id: 'newest', label: 'Newest repos', short: 'Newest' },
]

export type View = 'feed' | 'saved' | 'settings'
export type Theme = 'system' | 'light' | 'dark' | 'nord' | 'dracula' | 'solarized' | 'rosepine'

export interface ThemeMeta {
  id: Theme
  label: string
  /** Page background, text and marker colours for the Settings swatch and the browser chrome. */
  swatch: [bg: string, ink: string, mark: string]
}

export const THEMES: ThemeMeta[] = [
  { id: 'system', label: 'System', swatch: ['#fdfdfc', '#121211', '#ffdc57'] },
  { id: 'light', label: 'Light', swatch: ['#fdfdfc', '#121211', '#ffdc57'] },
  { id: 'dark', label: 'Dark', swatch: ['#0f0f0e', '#f1f0ea', '#f5cf45'] },
  { id: 'nord', label: 'Nord', swatch: ['#2e3440', '#eceff4', '#ebcb8b'] },
  { id: 'dracula', label: 'Dracula', swatch: ['#282a36', '#f8f8f2', '#f1fa8c'] },
  { id: 'solarized', label: 'Solarized', swatch: ['#fdf6e3', '#073642', '#f2cf63'] },
  { id: 'rosepine', label: 'Rosé Pine', swatch: ['#191724', '#e0def4', '#f6c177'] },
]

export interface Repo {
  period_key: string
  rank: number
  score: number
  full_name: string
  github_url: string
  description: string
  language: string
  stars_total: number
  stars_gained: number
  forks_total: number
  forks_gained: number
  created_at: string
  tags: string[]
  social_mention_platforms: string[]
}

/** One dated trending report. */
export interface Report {
  key: string
  repos: Repo[]
}

export interface Entry {
  repo: Repo
  at: number
}
