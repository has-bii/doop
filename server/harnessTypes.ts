import type Anthropic from '@anthropic-ai/sdk'

export interface HarnessRequest {
  canvasId: string
  prompt: string
  system: string
  tools: Anthropic.Tool[]
  maxTurns: number
  isCanceled?: () => boolean
  signal?: AbortSignal
  execute: (block: Anthropic.ToolUseBlockParam) => Promise<Anthropic.ToolResultBlockParam>
}

export interface HarnessResult {
  success: boolean
  text: string
  /** The worker stopped at its turn limit rather than reporting an error. */
  limitReached?: boolean
  /** Doop reported the failure, rather than the model. */
  fromDoop?: boolean
}
