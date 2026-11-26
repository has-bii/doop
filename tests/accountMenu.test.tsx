// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
vi.mock('../src/lib/auth', () => ({
  authClient: { useSession: () => ({ data: { user: { id: 'alice', name: 'Alice Doe' } } }), signOut: vi.fn() },
}))
vi.mock('../src/lib/me', () => ({ useMe: () => null, offersUpgrade: () => false }))
import { AccountMenu } from '../src/components/DashShell'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let root: Root
let container: HTMLDivElement
beforeEach(() => {
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
})
afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

/* render the menu and open it from the keyboard, as Radix expects */
async function openMenu(): Promise<Map<string, string | null>> {
  await act(async () => root.render(<AccountMenu />))
  const trigger = container.querySelector('button')!
  await act(async () => {
    trigger.focus()
    trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
  })
  const links = [...document.querySelectorAll<HTMLAnchorElement>('[role="menuitem"]')].filter((a) => a.tagName === 'A')
  return new Map(links.map((a) => [a.textContent?.trim() ?? '', a.getAttribute('href')]))
}

it('links the website without offering a desktop download', async () => {
  const links = await openMenu()
  expect(links.has('Get desktop app')).toBe(false)
  expect(links.get('Doop website')).toBe('https://doop.design/?site')
})
