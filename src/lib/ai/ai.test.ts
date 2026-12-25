import { afterEach, describe, expect, it, vi } from 'vite-plus/test'
import { testRepo } from '../test-repo'
import type { Repo } from '../types'
import { buildPrompt, parsePicks } from './picks'
import { AiError, generate, listModels, verifyKey } from './providers'
import { AiSettings } from './settings.svelte'

const repo = (full_name: string, description = ''): Repo =>
  testRepo(full_name, { description, language: 'Rust', stars_total: 10, stars_gained: 5 })

function respond(...bodies: [unknown, number?][]) {
  const mock = vi.fn<typeof fetch>()
  for (const [body, status = 200] of bodies) mock.mockResolvedValueOnce(new Response(JSON.stringify(body), { status }))
  vi.stubGlobal('fetch', mock)
  return mock
}

const sent = (mock: ReturnType<typeof respond>, call = 0) => {
  const [url, init] = mock.mock.calls[call] as [string, RequestInit]
  return { url, headers: init.headers as Record<string, string>, body: JSON.parse((init.body as string) ?? 'null') }
}

afterEach(() => vi.unstubAllGlobals())

describe('picks', () => {
  const repos = [repo('a/one', 'line\nbreak'), repo('b/two')]

  it('puts one repo per line and the reader interests in the prompt', () => {
    const prompt = buildPrompt(repos, 3, ' self  hosting ')
    expect(prompt).toContain('a/one | Rust | 10 | 5 | line break')
    expect(prompt).toContain('cares most about: self hosting')
    expect(buildPrompt(repos, 3, '')).not.toContain('cares most about')
  })

  it('reads an array wrapped in prose and keeps only repos that were sent', () => {
    const answer = 'Sure:\n```json\n[{"repo":"A/One","why":"good"},{"repo":"evil/x","why":"no"},{"repo":"b/two"}]\n```'
    expect([...parsePicks(answer, repos, 5)]).toEqual([
      ['a/one', 'good'],
      ['b/two', ''],
    ])
    expect(parsePicks(answer, repos, 1).size).toBe(1)
  })

  it('rejects answers that pick nothing readable', () => {
    expect(() => parsePicks('no idea', repos, 3)).toThrow(AiError)
    expect(() => parsePicks('[{"repo":"x/y"}]', repos, 3)).toThrow('Nothing was picked')
  })
})

describe('providers', () => {
  it('lists public OpenRouter text models with their price', async () => {
    const mock = respond([
      {
        data: [
          {
            id: 'x/chat',
            name: 'Chat',
            context_length: 128000,
            pricing: { prompt: '0.0000001', completion: '0.0000004' },
          },
          { id: 'x/free', pricing: { prompt: '0', completion: '0' } },
          { id: 'x/paint', architecture: { output_modalities: ['image'] } },
        ],
      },
    ])
    await expect(listModels('openrouter', '')).resolves.toEqual([
      { id: 'x/chat', name: 'Chat', note: '$0.10 in · $0.40 out per 1M · 128k context' },
      { id: 'x/free', name: 'x/free', note: 'Free' },
    ])
    expect(sent(mock).headers).toEqual({})
  })

  it('follows Gemini pages, drops non-text models and puts the newest Gemini first', async () => {
    const model = (name: string, methods = ['generateContent']) => ({
      name: `models/${name}`,
      supportedGenerationMethods: methods,
    })
    const mock = respond(
      [{ models: [model('gemma-3'), model('gemini-2.5-flash'), model('gemini-2.5-flash-tts')], nextPageToken: 'p2' }],
      [{ models: [model('gemini-3-flash'), model('text-embedding-004', ['embedContent'])] }],
    )
    const found = await listModels('gemini', 'secret')
    expect(found.map((item) => item.id)).toEqual(['gemini-3-flash', 'gemini-2.5-flash', 'gemma-3'])
    expect(sent(mock).headers['x-goog-api-key']).toBe('secret')
    expect(sent(mock).url).not.toContain('secret')
    expect(sent(mock, 1).url).toContain('pageToken=p2')
  })

  it('verifies an OpenRouter key and explains a rejected one', async () => {
    const mock = respond([{ data: { limit_remaining: 4.5 } }], [{ error: { code: 401, message: 'nope' } }, 401])
    await expect(verifyKey('openrouter', 'k')).resolves.toBe('Key works. $4.50 left on it.')
    expect(sent(mock).headers.authorization).toBe('Bearer k')
    await expect(verifyKey('openrouter', 'bad')).rejects.toThrow('That key was rejected.')
  })

  it('reads an OpenRouter answer', async () => {
    const mock = respond([{ choices: [{ message: { content: '[1]' } }] }])
    await expect(generate('openrouter', 'k', 'x/chat', 'hi')).resolves.toBe('[1]')
    expect(sent(mock).body).toEqual({ model: 'x/chat', messages: [{ role: 'user', content: 'hi' }] })
  })

  it('asks Gemini not to store the request and joins the answer parts', async () => {
    const mock = respond([
      {
        steps: [
          { type: 'thought', content: [{ type: 'text', text: 'hmm' }] },
          {
            type: 'model_output',
            content: [
              { type: 'text', text: '[' },
              { type: 'text', text: ']' },
            ],
          },
        ],
      },
    ])
    await expect(generate('gemini', 'k', 'gemini-3-flash', 'hi')).resolves.toBe('[]')
    expect(sent(mock).url).toMatch(/\/interactions$/)
    expect(sent(mock).body).toMatchObject({ store: false, response_format: { mime_type: 'application/json' } })
  })

  it('turns provider failures into readable errors', async () => {
    respond([{ error: { message: 'slow down' } }, 429], [{ error: { message: 'API key not valid.' } }, 400], [{}])
    await expect(generate('openrouter', 'k', 'm', 'p')).rejects.toThrow('Rate limit')
    await expect(generate('gemini', 'k', 'gemini-x', 'p')).rejects.toThrow('That key was rejected.')
    await expect(generate('openrouter', 'k', 'm', 'p')).rejects.toThrow('empty answer')
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')))
    await expect(generate('gemini', 'k', 'gemini-x', 'p')).rejects.toThrow('Could not reach Gemini')
  })
})

describe('AiSettings', () => {
  const storage = () => {
    const values = new Map<string, string>()
    return {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => void values.set(key, value),
    } as unknown as Storage
  }

  it('keeps a key and model per provider and restores them', () => {
    const store = storage()
    const settings = new AiSettings(store)
    expect(settings.ready).toBe(false)

    settings.saveKey('openrouter', 'or-key')
    settings.model = 'x/chat'
    settings.provider = 'gemini'
    expect(settings.key).toBe('')
    expect(settings.ready).toBe(false)

    settings.provider = 'openrouter'
    const restored = new AiSettings(store)
    expect([restored.provider, restored.key, restored.model, restored.ready]).toEqual([
      'openrouter',
      'or-key',
      'x/chat',
      true,
    ])

    restored.forgetKey('openrouter')
    expect(new AiSettings(store).key).toBe('')
  })

  it('starts clean when storage is unreadable', () => {
    const broken = { getItem: () => '{', setItem: () => {} } as unknown as Storage
    expect(new AiSettings(broken).provider).toBe('openrouter')
  })
})
