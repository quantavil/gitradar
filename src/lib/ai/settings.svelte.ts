import { isRecord } from '../repo-schema'
import { browserStorage, readRecord, writeJson } from '../storage'
import { PROVIDER_IDS, type ProviderId } from './providers'

// Kept apart from the other preferences and from backups: it holds API keys.
const STORAGE_KEY = 'gr:ai'

type PerProvider = Partial<Record<ProviderId, string>>

const strings = (value: unknown): PerProvider => {
  const result: PerProvider = {}
  if (isRecord(value)) {
    for (const id of PROVIDER_IDS) if (typeof value[id] === 'string') result[id] = value[id]
  }
  return result
}

export class AiSettings {
  readonly #storage: Storage | null
  #provider = $state<ProviderId>('openrouter')
  #keys = $state<PerProvider>({})
  #models = $state<PerProvider>({})
  #interests = $state('')

  constructor(storage: Storage | null = browserStorage()) {
    this.#storage = storage
    const stored = readRecord(storage, STORAGE_KEY)
    this.#provider = PROVIDER_IDS.find((id) => id === stored.provider) ?? 'openrouter'
    this.#keys = strings(stored.keys)
    this.#models = strings(stored.models)
    this.#interests = typeof stored.interests === 'string' ? stored.interests : ''
  }

  get provider(): ProviderId {
    return this.#provider
  }

  set provider(provider: ProviderId) {
    this.#provider = provider
    this.#save()
  }

  /** The verified key of the current provider, or "". */
  get key(): string {
    return this.#keys[this.#provider] ?? ''
  }

  get model(): string {
    return this.#models[this.#provider] ?? ''
  }

  set model(model: string) {
    this.#models = { ...this.#models, [this.#provider]: model }
    this.#save()
  }

  get interests(): string {
    return this.#interests
  }

  set interests(interests: string) {
    this.#interests = interests
    this.#save()
  }

  get ready(): boolean {
    return this.key !== '' && this.model !== ''
  }

  saveKey(provider: ProviderId, key: string): void {
    this.#keys = { ...this.#keys, [provider]: key }
    this.#save()
  }

  forgetKey(provider: ProviderId): void {
    const { [provider]: _removed, ...rest } = this.#keys
    this.#keys = rest
    this.#save()
  }

  #save(): void {
    writeJson(this.#storage, STORAGE_KEY, {
      provider: this.#provider,
      keys: this.#keys,
      models: this.#models,
      interests: this.#interests,
    })
  }
}

export const ai = new AiSettings()
