import type { Repo } from './types'

export interface Picked {
  period: string
  repo: Repo
}

const key = (period: string, name: string): string => `${period}|${name}`
const idOf = ({ period, repo }: Picked): string => key(period, repo.full_name)

/** Rows the reader has selected, by report and repo. */
class Selection {
  #items = $state.raw<ReadonlyMap<string, Picked>>(new Map())
  /** Where the pointer let go, for the floating bar; null puts it at the bottom. */
  at = $state<{ x: number; y: number } | null>(null)

  get size(): number {
    return this.#items.size
  }

  get items(): Picked[] {
    return [...this.#items.values()]
  }

  has(period: string, name: string): boolean {
    return this.#items.has(key(period, name))
  }

  set(items: Picked[], at: { x: number; y: number } | null = null): void {
    this.#items = new Map(items.map((item) => [idOf(item), item]))
    this.at = at
  }

  add(items: Picked[]): void {
    this.set([...this.items, ...items])
  }

  toggle(item: Picked, at: { x: number; y: number } | null = null): void {
    const next = new Map(this.#items)
    if (!next.delete(idOf(item))) next.set(idOf(item), item)
    this.#items = next
    this.at = at
  }

  clear(): void {
    if (this.#items.size > 0) this.#items = new Map()
    this.at = null
  }
}

export const selection = new Selection()
