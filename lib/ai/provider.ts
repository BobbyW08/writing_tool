// The one Anthropic provider every AI call uses. It is pinned to Anthropic's own API so a stray
// ANTHROPIC_BASE_URL on the machine (for example one set to route Claude Code through Vercel's AI
// Gateway) can never send the app's calls to the Gateway instead. Never prints the key.

import { createAnthropic } from '@ai-sdk/anthropic'

const ANTHROPIC_API_URL = 'https://api.anthropic.com/v1'

export function checkAnthropicKey(): void {
  const key = process.env.ANTHROPIC_API_KEY
  if (!key) throw new Error('ANTHROPIC_API_KEY is not set')
  if (!key.startsWith('sk-ant-')) {
    // Next.js never overrides a variable already set on the machine, so a system-wide
    // ANTHROPIC_API_KEY (such as a Vercel AI Gateway key) silently wins over .env.local.
    throw new Error(
      'ANTHROPIC_API_KEY is not an Anthropic Console key (it should start with "sk-ant-"). ' +
        'If .env.local has the right key, a system environment variable with the same name is overriding it.',
    )
  }
}

export const anthropic = createAnthropic({ baseURL: ANTHROPIC_API_URL })
