import { req } from './api'

/** Start provider OAuth in the current browser. */
export async function connectIntegration(provider: string, onStarted?: () => void): Promise<void> {
  const { url } = await req<{ url: string }>(`/api/integrations/${provider}/start`, { method: 'POST' })
  onStarted?.()
  location.assign(url)
}
