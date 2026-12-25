import { describe, expect, it, vi } from 'vite-plus/test'
import { AiSettings } from './ai/settings.svelte'
import { Highlighter, selectionId, type Scope } from './highlight.svelte'
import { testRepo as repo } from './test-repo'

const REPOS = [repo('a/one'), repo('b/two')]
const report: Scope = { id: 'daily|all|d1', periods: ['d1'], repos: REPOS, max: 2, label: 'today' }
const picked: Scope = { id: selectionId(REPOS), periods: ['d1'], repos: REPOS, max: 1, label: '2 selected' }
const ANSWER = '[{"repo":"a/one","why":"new idea"}]'

const settings = () => {
  const value = new AiSettings(null)
  value.saveKey('openrouter', 'k')
  value.model = 'm'
  return value
}

describe('Highlighter', () => {
  it('marks the picked rows, dims the rest and answers a repeat from memory', async () => {
    const generate = vi.fn(async () => ANSWER)
    const highlighter = new Highlighter(settings(), generate)

    const running = highlighter.run(report)
    expect(highlighter.active(report)[0]?.busy).toBe(true)
    await running

    expect(highlighter.row('d1', 'a/one')).toEqual({ reason: 'new idea', covered: true })
    expect(highlighter.row('d1', 'b/two')).toEqual({ reason: null, covered: true })
    expect(highlighter.row('d0', 'a/one')).toEqual({ reason: null, covered: false })

    highlighter.clear([report.id])
    expect(highlighter.row('d1', 'a/one').covered).toBe(false)
    await highlighter.run(report)
    expect(generate).toHaveBeenCalledTimes(1)
  })

  it('lets the report button clear a highlight made from a selection', async () => {
    const highlighter = new Highlighter(settings(), async () => ANSWER)
    await highlighter.run(picked)
    expect(highlighter.active(report).map((mark) => mark.id)).toEqual([picked.id])
    expect(highlighter.active({ ...report, periods: ['d2'] })).toEqual([])
  })

  it('drops the mark and passes the reason on when the model fails', async () => {
    const highlighter = new Highlighter(settings(), async () => 'nonsense')
    await expect(highlighter.run(report)).rejects.toThrow('not readable')
    expect(highlighter.get(report.id)).toBeUndefined()
  })

  it('stops quietly when cleared while the model is reading', async () => {
    const highlighter = new Highlighter(
      settings(),
      (_provider, _key, _model, _prompt, signal) =>
        new Promise((_resolve, reject) => signal?.addEventListener('abort', () => reject(signal.reason))),
    )
    const running = highlighter.run(report)
    highlighter.clear([report.id])
    await expect(running).resolves.toBeUndefined()
    expect(highlighter.get(report.id)).toBeUndefined()
  })
})
