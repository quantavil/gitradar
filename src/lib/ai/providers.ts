import { isRecord } from '../repo-schema'

export type ProviderId = 'openrouter' | 'gemini'

export interface Model {
  id: string
  name: string
  /** Price and context size, when the provider reports them. */
  note: string
}

export const PROVIDERS: Record<ProviderId, { label: string; keyUrl: string; placeholder: string }> = {
  openrouter: { label: 'OpenRouter', keyUrl: 'https://openrouter.ai/settings/keys', placeholder: 'sk-or-…' },
  gemini: { label: 'Gemini', keyUrl: 'https://aistudio.google.com/apikey', placeholder: 'AIza…' },
}

export const PROVIDER_IDS = Object.keys(PROVIDERS) as ProviderId[]

const OPENROUTER = 'https://openrouter.ai/api/v1'
const GEMINI = 'https://generativelanguage.googleapis.com/v1beta'
const TIMEOUT_MS = 90_000

/** An error whose message is safe to show to the reader. It never carries the key. */
export class AiError extends Error {}

const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : [])
const text = (value: unknown): string => (typeof value === 'string' ? value : '')

function explain(status: number, body: unknown): string {
  const error = isRecord(body) && isRecord(body.error) ? body.error : null
  const detail = text(error?.message).slice(0, 160)
  if (status === 401 || status === 403 || /api key not valid/i.test(detail)) return 'That key was rejected.'
  if (status === 402) return 'This account has no credits left.'
  if (status === 404) return 'That model is not available. Pick another one in Settings.'
  if (status === 429) return 'Rate limit reached. Wait a moment and try again.'
  return detail || `The provider answered with HTTP ${status}.`
}

interface Call {
  key?: string
  body?: unknown
  signal?: AbortSignal
}

async function request(provider: ProviderId, url: string, { key, body, signal }: Call): Promise<unknown> {
  const headers: Record<string, string> = {}
  if (key && provider === 'openrouter') headers.authorization = `Bearer ${key}`
  if (key && provider === 'gemini') headers['x-goog-api-key'] = key
  if (body !== undefined) headers['content-type'] = 'application/json'

  const timeout = AbortSignal.timeout(TIMEOUT_MS)
  let response: Response
  let data: unknown
  try {
    response = await fetch(url, {
      method: body === undefined ? 'GET' : 'POST',
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    })
    data = await response.json().catch(() => null)
  } catch (error) {
    if (signal?.aborted) throw error
    if (timeout.aborted) throw new AiError('The model took too long to answer.')
    throw new AiError(`Could not reach ${PROVIDERS[provider].label}. Check your connection.`)
  }
  // Both providers can also report a failure inside a successful response.
  if (!response.ok || (isRecord(data) && isRecord(data.error))) throw new AiError(explain(response.status, data))
  return data
}

const context = (tokens: unknown): string => {
  if (typeof tokens !== 'number' || tokens <= 0) return ''
  return tokens >= 1_000_000 ? `${Math.round(tokens / 100_000) / 10}M context` : `${Math.round(tokens / 1000)}k context`
}

function price(pricing: unknown): string {
  if (!isRecord(pricing)) return ''
  const [input, output] = [Number(pricing.prompt), Number(pricing.completion)]
  if (!Number.isFinite(input) || !Number.isFinite(output) || input < 0 || output < 0) return 'Price varies'
  if (input === 0 && output === 0) return 'Free'
  const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 3 })
  const perMillion = (value: number) => dollars.format(value * 1_000_000)
  return `${perMillion(input)} in · ${perMillion(output)} out per 1M`
}

async function openRouterModels(signal?: AbortSignal): Promise<Model[]> {
  const data = await request('openrouter', `${OPENROUTER}/models`, { signal })
  return list(isRecord(data) ? data.data : null).flatMap((item) => {
    if (!isRecord(item) || !text(item.id)) return []
    const outputs = isRecord(item.architecture) ? list(item.architecture.output_modalities) : ['text']
    if (!outputs.includes('text')) return []
    const note = [price(item.pricing), context(item.context_length)].filter(Boolean).join(' · ')
    return [{ id: text(item.id), name: text(item.name) || text(item.id), note }]
  })
}

// Models that answer generateContent but are not meant for plain text.
const NOT_TEXT = /image|tts|audio|embedding|live|robotics|computer-use|aqa|veo|lyria/i

async function geminiModels(key: string, signal?: AbortSignal): Promise<Model[]> {
  const found: Model[] = []
  let page = ''
  do {
    const query = new URLSearchParams({ pageSize: '1000', ...(page && { pageToken: page }) })
    const data = await request('gemini', `${GEMINI}/models?${query}`, { key, signal })
    if (!isRecord(data)) break
    for (const item of list(data.models)) {
      if (!isRecord(item) || !list(item.supportedGenerationMethods).includes('generateContent')) continue
      const id = text(item.name).replace(/^models\//, '')
      if (!id || NOT_TEXT.test(id)) continue
      found.push({ id, name: text(item.displayName) || id, note: context(item.inputTokenLimit) })
    }
    page = text(data.nextPageToken)
  } while (page)
  // Gemini before the open models, newest version first.
  const rank = (model: Model) => (model.id.startsWith('gemini') ? 0 : 1)
  return found.sort((a, b) => rank(a) - rank(b) || b.id.localeCompare(a.id, 'en', { numeric: true }))
}

/** OpenRouter's list is public; Gemini needs the key. */
export function listModels(provider: ProviderId, key: string, signal?: AbortSignal): Promise<Model[]> {
  return provider === 'openrouter' ? openRouterModels(signal) : geminiModels(key, signal)
}

/** Resolves with a short description of a working key, or throws an AiError. */
export async function verifyKey(provider: ProviderId, key: string, signal?: AbortSignal): Promise<string> {
  if (provider === 'gemini') {
    await request('gemini', `${GEMINI}/models?pageSize=1`, { key, signal })
    return 'Key works.'
  }
  const data = await request('openrouter', `${OPENROUTER}/key`, { key, signal })
  const info = isRecord(data) && isRecord(data.data) ? data.data : {}
  if (typeof info.limit_remaining === 'number') return `Key works. $${info.limit_remaining.toFixed(2)} left on it.`
  return info.is_free_tier === true ? 'Key works. Free tier.' : 'Key works.'
}

function openRouterText(data: unknown): string {
  const choice = isRecord(data) ? list(data.choices)[0] : null
  return isRecord(choice) && isRecord(choice.message) ? text(choice.message.content) : ''
}

function geminiText(data: unknown): string {
  return list(isRecord(data) ? data.steps : null)
    .flatMap((step) => (isRecord(step) && step.type === 'model_output' ? list(step.content) : []))
    .map((part) => (isRecord(part) && part.type === 'text' ? text(part.text) : ''))
    .join('')
}

/** Sends one prompt and resolves with the text of the answer. */
export async function generate(
  provider: ProviderId,
  key: string,
  model: string,
  prompt: string,
  signal?: AbortSignal,
): Promise<string> {
  const data =
    provider === 'openrouter'
      ? await request('openrouter', `${OPENROUTER}/chat/completions`, {
          key,
          signal,
          body: { model, messages: [{ role: 'user', content: prompt }] },
        })
      : await request('gemini', `${GEMINI}/interactions`, {
          key,
          signal,
          body: {
            model,
            input: prompt,
            // Nothing is kept on Google's side once the answer is back.
            store: false,
            // The open models served here have no JSON mode.
            ...(model.startsWith('gemini') && { response_format: { type: 'text', mime_type: 'application/json' } }),
          },
        })
  const answer = provider === 'openrouter' ? openRouterText(data) : geminiText(data)
  if (!answer.trim()) throw new AiError('The model returned an empty answer. Try another model.')
  return answer
}
