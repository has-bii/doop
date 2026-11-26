import { expect, it, vi } from 'vitest'
import { onViewCommand, runViewCommand } from '../src/lib/viewMenu'

it('hands each command to every subscriber until it unsubscribes', () => {
  const first = vi.fn()
  const second = vi.fn()
  const offFirst = onViewCommand(first)
  const offSecond = onViewCommand(second)
  runViewCommand('zoom-in')
  offFirst()
  runViewCommand('layers')
  offSecond()
  runViewCommand('agents')
  expect(first.mock.calls).toEqual([['zoom-in']])
  expect(second.mock.calls).toEqual([['zoom-in'], ['layers']])
})
