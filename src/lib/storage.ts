import { isRecord } from './repo-schema'

/** localStorage, or null where it is missing or blocked. */
export function browserStorage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

/** A stored JSON object, or an empty one when it is missing or unreadable. */
export function readRecord(storage: Storage | null, key: string): Record<string, unknown> {
  try {
    const value: unknown = JSON.parse(storage?.getItem(key) ?? 'null')
    return isRecord(value) ? value : {}
  } catch {
    return {}
  }
}

/** Blocked or full storage is ignored: the value then lasts for this session only. */
export function writeJson(storage: Storage | null, key: string, value: unknown): void {
  try {
    storage?.setItem(key, JSON.stringify(value))
  } catch {
    // Nothing to do: the caller still holds the value.
  }
}
