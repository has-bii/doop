import { expect, it } from 'vitest'
import { claudeConnectorInstallUrl } from '../src/lib/claudeConnection'

it('uses Claude’s documented install link and preserves the exact server URL', () => {
  const server = 'https://design.example.com/mcp?workspace=design&team=a'
  const link = new URL(claudeConnectorInstallUrl(server)!)
  expect(link.origin + link.pathname).toBe('https://claude.ai/customize/connectors')
  expect(link.searchParams.get('connectorUrl')).toBe(server)
  expect(link.searchParams.get('connectorName')).toBe('Doop')
  expect(link.searchParams.get('modal')).toBe('add-custom-connector')
})

it.each([
  'https://10.design.example.com/mcp',
  'https://127.design.example.com/mcp',
  'https://192.168.design.example.com/mcp',
  'https://8.8.8.8/mcp',
  'https://[2606:4700:4700::1111]/mcp',
  'https://[::ffff:8.8.8.8]/mcp',
])('keeps online setup available for a public host: %s', (server) => {
  const link = new URL(claudeConnectorInstallUrl(server)!)
  expect(link.searchParams.get('connectorUrl')).toBe(new URL(server).href)
})

it.each([
  'http://localhost:4301/mcp',
  'https://127.0.0.1/mcp',
  'https://192.168.1.5/mcp',
  'https://172.20.1.1/mcp',
  'https://[::1]/mcp',
  'https://[0:0:0:0:0:0:0:1]/mcp',
  'https://[::]/mcp',
  'https://[fc00::1]/mcp',
  'https://[fd12:3456::1]/mcp',
  'https://[fe80::1]/mcp',
  'https://[febf::1]/mcp',
  'https://[::ffff:192.168.1.5]/mcp',
  'https://[::ffff:7f00:1]/mcp',
  'https://100.64.0.1/mcp',
  'https://localhost./mcp',
  'https://design.home.arpa/mcp',
  'https://design.local/mcp',
  'http://design.example.com/mcp',
])('does not send an unreachable local URL to Claude’s cloud: %s', (url) => {
  expect(claudeConnectorInstallUrl(url)).toBeNull()
})
