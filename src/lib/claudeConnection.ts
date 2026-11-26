import { canUsePublicMcpEndpoint } from './mcpConnection'

/** Claude's cloud must be able to reach this URL. Don't offer a broken install
 * link for localhost, private IPs or the usual internal-only hostnames. */
export function claudeConnectorInstallUrl(mcpUrl: string): string | null {
  if (!canUsePublicMcpEndpoint(mcpUrl)) return null
  const install = new URL('https://claude.ai/customize/connectors')
  install.searchParams.set('modal', 'add-custom-connector')
  install.searchParams.set('connectorName', 'Doop')
  install.searchParams.set('connectorUrl', new URL(mcpUrl).href)
  return install.href
}
