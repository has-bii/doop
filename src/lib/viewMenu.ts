const VIEW_COMMANDS = [
  'rulers',
  'ui',
  'layers',
  'agents',
  'zoom-in',
  'zoom-out',
  'zoom-reset',
  'zoom-fit',
  'zoom-selection',
] as const

export type ViewCommand = (typeof VIEW_COMMANDS)[number]

const handlers = new Set<(command: ViewCommand) => void>()

/** Subscribe to commands from the browser's canvas menus. */
export function onViewCommand(handler: (command: ViewCommand) => void): () => void {
  handlers.add(handler)
  return () => handlers.delete(handler)
}

export function runViewCommand(command: ViewCommand) {
  for (const handler of handlers) handler(command)
}
