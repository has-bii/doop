import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Client, startServer, type Server } from './harness.ts'

let server: Server

beforeAll(async () => {
  server = await startServer({ APPLE_CLIENT_ID: 'design.doop.web', APPLE_CLIENT_SECRET: 'web-secret' })
}, 90_000)

afterAll(() => server?.stop())

describe('web Sign in with Apple', () => {
  it('advertises the configured browser provider', async () => {
    const client = new Client(server)
    expect(await (await client.get('/api/oidc-config')).json()).toMatchObject({ apple: true })
  })

  it('does not create a session from a direct identity token', async () => {
    const client = new Client(server)
    const res = await client.post('/api/auth/sign-in/social', { provider: 'apple', idToken: { token: 'unused' } })
    expect(res.status).toBeGreaterThanOrEqual(400)
    expect(client.cookies.has('better-auth.session_token')).toBe(false)
  })
})
