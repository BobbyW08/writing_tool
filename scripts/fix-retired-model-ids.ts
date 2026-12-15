/**
 * One-off fix for the "model claude-sonnet-4-5 was retired" error (error log, 2026-12-01).
 *
 * `ai_settings` persists a model per task on first use, so changing DEFAULT_MODELS in
 * lib/ai/types.ts does nothing for a task that already has a row in the live database —
 * getModelForTask() reads the stored row and never looks at the default again. This script
 * calls setModelForTask() directly to push the current model onto every task that still
 * points at a retired id.
 *
 * Run against the real database:
 *   npx tsx --env-file=.env.local scripts/fix-retired-model-ids.ts
 */

import { setModelForTask, listAiSettings } from '../lib/ai/settings'
import type { AiTask } from '../lib/ai/types'

const FIXED_MODEL = 'claude-sonnet-5'
const TASKS_TO_FIX: AiTask[] = ['deep_suggestions', 'writing_review', 'interview']

async function main() {
  console.log('Before:', await listAiSettings())
  for (const task of TASKS_TO_FIX) {
    await setModelForTask(task, FIXED_MODEL)
  }
  console.log('After:', await listAiSettings())
}

main().then(() => process.exit(0)).catch((err) => {
  console.error(err)
  process.exit(1)
})
