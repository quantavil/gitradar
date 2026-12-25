import type { Repo } from './types'

/** A repository for tests; pass only the fields the test is about. */
export const testRepo = (full_name: string, overrides: Partial<Repo> = {}): Repo => ({
  period_key: '2026-10-18',
  rank: 1,
  score: 1,
  full_name,
  github_url: `https://github.com/${full_name}`,
  description: '',
  language: '',
  stars_total: 1,
  stars_gained: 1,
  forks_total: 0,
  forks_gained: 0,
  created_at: '',
  tags: [],
  social_mention_platforms: [],
  ...overrides,
})
