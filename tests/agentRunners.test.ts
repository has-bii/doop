import { afterEach, describe, expect, it, vi } from 'vitest'
import { stubEnv, unstubAllEnvs } from './envStub.ts'
const mocks = vi.hoisted(() => ({
  accounts: vi.fn(),
  stored: vi.fn((): { provider: string }[] => []),
}))
/* the stored default is the only row read straight from the database here */
vi.mock('../server/db/index.ts', () => ({
  db: { select: () => ({ from: () => ({ where: async () => mocks.stored() }) }) },
}))
vi.mock('../server/modelAccounts.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../server/modelAccounts.ts')>()),
  getAccounts: mocks.accounts,
}))
import { accountsView, listRunners } from '../server/agentRunners.ts'
import { accountWithPick, type ModelAccount } from '../server/modelAccounts.ts'
import { resolveDefault } from '../server/agentDefaults.ts'

afterEach(() => {
  vi.clearAllMocks()
  mocks.stored.mockReturnValue([])
  unstubAllEnvs()
})

const chatgpt: ModelAccount = {
  kind: 'chatgpt',
  userId: 'alice',
  email: 'alice@example.com',
  model: 'gpt-5.6-sol',
  effort: 'low',
  enabled: true,
  connectedAt: 1,
}
const claudeKey: ModelAccount = { kind: 'anthropic-key', userId: 'alice', apiKey: 'k', enabled: true, connectedAt: 2 }
const gemini: ModelAccount = { kind: 'gemini-key', userId: 'alice', apiKey: 'AIza', enabled: false, connectedAt: 3 }

describe('resolveDefault', () => {
  it('takes the marked connection while it is connected and on', () => {
    expect(resolveDefault('anthropic-key', [chatgpt, claudeKey])).toBe('anthropic-key')
  })
  it('passes over disabled, missing and retired connections', () => {
    expect(resolveDefault('gemini-key', [chatgpt, gemini])).toBe('chatgpt')
    expect(resolveDefault('openrouter-key', [chatgpt, claudeKey])).toBe('chatgpt')
    expect(resolveDefault('claude-local', [claudeKey])).toBe('anthropic-key')
  })
  it('falls back to the first enabled account', () => {
    expect(resolveDefault(undefined, [gemini, claudeKey])).toBe('anthropic-key')
    expect(resolveDefault(undefined, [gemini])).toBeUndefined()
  })
})

describe('listRunners', () => {
  it('lists enabled accounts and omits switched-off ones', async () => {
    mocks.accounts.mockResolvedValue([chatgpt, claudeKey, gemini])
    const listed = await listRunners('alice')
    expect(listed.default).toBe('chatgpt')
    expect(listed.runners.map((r) => r.provider)).toEqual(['chatgpt', 'anthropic-key'])
    const [gpt, claude] = listed.runners
    expect(gpt).toMatchObject({ name: 'ChatGPT', email: 'alice@example.com', model: 'gpt-5.6-sol', effort: 'low' })
    expect(gpt?.efforts?.map((e) => e.id)).toEqual(['low', 'medium', 'high', 'xhigh'])
    /* a key kind has no reasoning dial */
    expect(claude).toMatchObject({ name: 'Claude API' })
    expect(claude?.efforts).toBeUndefined()
  })
  it('names the marked default', async () => {
    mocks.accounts.mockResolvedValue([chatgpt, claudeKey])
    mocks.stored.mockReturnValue([{ provider: 'anthropic-key' }])
    expect((await listRunners('alice')).default).toBe('anthropic-key')
  })
  it('has nothing to offer with no connection, and names the operator pilot as the default', async () => {
    mocks.accounts.mockResolvedValue([])
    expect(await listRunners('alice')).toEqual({ runners: [] })
    stubEnv(
      'DOOP_GEMINI_CLOUD_WORKERS',
      JSON.stringify({ alice: { url: 'https://worker.example', token: 'x'.repeat(32) } }),
    )
    expect((await listRunners('alice')).default).toBe('gemini-cloud')
  })
})

describe('accountsView', () => {
  it('shows every account to Settings, switched off ones included, with the default and no secrets', async () => {
    mocks.accounts.mockResolvedValue([chatgpt, claudeKey, gemini])
    mocks.stored.mockReturnValue([{ provider: 'anthropic-key' }])
    const view = await accountsView('alice')
    expect(view.default).toBe('anthropic-key')
    expect(view.accounts.map((a) => [a.kind, a.enabled])).toEqual([
      ['chatgpt', true],
      ['anthropic-key', true],
      ['gemini-key', false],
    ])
    expect(JSON.stringify(view)).not.toContain('AIza')
  })
})

describe('accountWithPick', () => {
  const account: ModelAccount = {
    kind: 'chatgpt',
    userId: 'alice',
    model: 'gpt-5.6-terra',
    enabled: true,
    connectedAt: 1,
  }
  it('takes a model the kind knows and an effort where the kind has the dial', () => {
    expect(accountWithPick(account, { provider: 'chatgpt', model: 'gpt-5.6-sol', effort: 'xhigh' })).toMatchObject({
      model: 'gpt-5.6-sol',
      effort: 'xhigh',
    })
  })
  it('ignores an id shaped for another provider, an unknown effort, and another connection’s pick', () => {
    expect(accountWithPick(account, { provider: 'chatgpt', model: 'claude-opus-5-5', effort: 'max' })).toEqual(account)
    expect(accountWithPick(account, { provider: 'claude-local', model: 'opus' })).toBe(account)
    expect(accountWithPick(account, undefined)).toBe(account)
    const key: ModelAccount = { kind: 'anthropic-key', userId: 'alice', enabled: true, connectedAt: 1 }
    expect(accountWithPick(key, { provider: 'anthropic-key', model: 'claude-opus-5-5', effort: 'high' })).toEqual({
      ...key,
      model: 'claude-opus-5-5',
    })
  })
})
