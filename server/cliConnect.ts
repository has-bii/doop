import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { eq } from 'drizzle-orm'
import type { Express, Request, Response } from 'express'
import { CLI_EXCHANGE_PATH, CLI_SIGN_OUT_PATH, cliCallbackURL, parseCliConnect } from '../shared/cliConnect.ts'
import * as agentKeys from './agentKeys.ts'
import { isBanned } from './auth.ts'
import { user } from './db/auth-schema.ts'
import { db } from './db/index.ts'

/* The server half of the doop CLI's browser sign-in (shared/cliConnect.ts):

   - POST /api/cli/connect (signed in): the person approved the CLI on the page. Answers a
     two-minute exchange code: as the loopback address to go to when the CLI is listening,
     else as the code itself, for the person to paste into the terminal.
   - POST /cli/exchange: the CLI trades the code, once, for an agent key named after its
     machine. It must send the verifier whose hash came with the approval, so the key goes to
     the program that started the sign-in and to nothing that merely saw the code. The key is
     minted there, not at approval.
   - POST /cli/sign-out (Bearer agent key): `doop logout` deletes the key it was handed. */

const CODE_TTL_MS = 2 * 60_000
const MAX_PENDING = 10_000

interface Code {
  userId: string
  expires: number
  /** the key's name: the machine it is for */
  name: string
  challenge: string
}

const codes = new Map<string, Code>()

function rememberCode(entry: Code): string {
  const now = Date.now()
  for (const [id, pending] of codes) {
    if (pending.expires > now && codes.size < MAX_PENDING) break
    codes.delete(id)
  }
  const id = randomBytes(24).toString('base64url')
  codes.set(id, entry)
  return id
}

function takeCode(id: unknown): Code | null {
  if (typeof id !== 'string') return null
  const entry = codes.get(id)
  codes.delete(id)
  return entry && entry.expires > Date.now() ? entry : null
}

async function answerWithKey(res: Response, { userId, name }: Code): Promise<void> {
  if (await isBanned(userId)) return void res.status(403).json({ error: 'account suspended' })
  const [account] = await db.select({ name: user.name, email: user.email }).from(user).where(eq(user.id, userId))
  if (!account) return void res.status(400).json({ error: 'account not found' })
  const key = await agentKeys.createAgentKey(userId, name)
  if (!key) return void res.status(409).json({ error: 'too many agent keys — remove one in Settings → Connect AI' })
  res.json({ key: key.secret, user: account })
}

async function deleteOwnKey(req: Request, res: Response): Promise<void> {
  const header = req.get('authorization') ?? ''
  const bearer = header.toLowerCase().startsWith('bearer ') ? header.slice(7).trim() : ''
  const key = await agentKeys.verifyAgentKey(bearer)
  if (key) await agentKeys.deleteAgentKey(key.userId, key.keyId)
  res.status(204).end()
}

function proves(verifier: unknown, challenge: string): boolean {
  if (typeof verifier !== 'string' || verifier.length < 43 || verifier.length > 128) return false
  const hashed = Buffer.from(createHash('sha256').update(verifier).digest('base64url'))
  const expected = Buffer.from(challenge)
  return hashed.length === expected.length && timingSafeEqual(hashed, expected)
}

/** Routes the session gate must not cover: mounted before it. */
export function mountCliPublicRoutes(app: Express): void {
  app.post(CLI_EXCHANGE_PATH, async (req: Request, res: Response) => {
    /* taken before it is checked: a wrong verifier uses the code up */
    const entry = takeCode(req.body?.code)
    if (!entry || !proves(req.body?.verifier, entry.challenge))
      return res.status(400).json({ error: 'this sign-in expired — run `doop login` again' })
    await answerWithKey(res, entry)
  })

  app.post(CLI_SIGN_OUT_PATH, deleteOwnKey)
}

/** Behind the session gate: the signed-in browser approves the CLI. */
export function mountCliSessionRoutes(app: Express): void {
  app.post('/api/cli/connect', (req: Request, res: Response) => {
    const request = parseCliConnect(req.body ?? {})
    if (!request) return res.status(400).json({ error: 'this link is not from the doop CLI' })
    const code = rememberCode({
      userId: req.user!.id,
      name: `doop CLI on ${request.name}`,
      challenge: request.challenge,
      expires: Date.now() + CODE_TTL_MS,
    })
    const url = cliCallbackURL(request, code)
    res.json(url ? { url } : { code })
  })
}
