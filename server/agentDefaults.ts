/**
 * Which of a person's connections runs work nobody picked one for: an
 * @mention comment, feedback on an old task, an automation. The person marks
 * one in Settings (`agent_defaults`); a mark that names a connection they no
 * longer have, or switched off, is passed over, and so is no mark at all:
 * the account connected first that is on wins.
 */
import { eq } from 'drizzle-orm'
import { db } from './db/index.ts'
import { agentDefaults } from './db/schema.ts'
import { getAccounts, type ModelAccount } from './modelAccounts.ts'
import { isRunnerProvider, type RunnerProvider } from '../shared/agentRunner.ts'

export async function getStoredDefault(userId: string): Promise<RunnerProvider | undefined> {
  const [row] = await db.select().from(agentDefaults).where(eq(agentDefaults.userId, userId))
  return isRunnerProvider(row?.provider) ? row.provider : undefined
}

export async function setStoredDefault(userId: string, provider: RunnerProvider): Promise<void> {
  const row = { userId, provider, updatedAt: Date.now() }
  await db
    .insert(agentDefaults)
    .values(row)
    .onConflictDoUpdate({ target: agentDefaults.userId, set: { provider, updatedAt: row.updatedAt } })
}

/** The default among what is connected and on now (`accounts` oldest first). */
export function resolveDefault(
  stored: RunnerProvider | undefined,
  accounts: readonly ModelAccount[],
): RunnerProvider | undefined {
  const on = accounts.filter((account) => account.enabled)
  if (stored && on.some((account) => account.kind === stored)) return stored
  return on[0]?.kind
}

/** Everything one decision needs, read together. */
export interface Connections {
  accounts: ModelAccount[]
  default: RunnerProvider | undefined
}

export async function readConnections(userId: string): Promise<Connections> {
  const [accounts, stored] = await Promise.all([
    getAccounts(userId),
    /* an unreadable mark is no mark: the fallback order still runs the work */
    getStoredDefault(userId).catch((err: unknown) => {
      console.error('[doop-agent] could not read the default connection', err)
      return undefined
    }),
  ])
  return { accounts, default: resolveDefault(stored, accounts) }
}

/** The account a provider names, when it is connected and on. */
export function usableAccount(connections: Connections, provider: RunnerProvider | undefined): ModelAccount | null {
  if (!provider || provider === 'claude-local') return null
  return connections.accounts.find((account) => account.kind === provider && account.enabled) ?? null
}
