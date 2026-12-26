import { mkdir, writeFile } from 'node:fs/promises'
import { SarvamAIClient } from 'sarvamai'
import { SdkTutor } from './sdk.ts'
import { runBenchmark } from './evaluate.ts'
import { cases } from './cases.ts'

const live = process.argv.includes('--live')
if (live && !process.env.SARVAM_API_KEY?.trim()) {
  console.error('BLOCKED · SARVAM_API_KEY is missing. No requests were sent.')
  process.exit(2)
}
const results = await runBenchmark(
  live ? new SdkTutor(new SarvamAIClient({ apiSubscriptionKey: process.env.SARVAM_API_KEY?.trim() })) : undefined,
)
await mkdir('output', { recursive: true })
const file = 'output/benchmark-' + results.mode + '.json'
await writeFile(file, JSON.stringify(results, null, 2) + '\n')
console.log(file, results.summary)
if (results.rows.length !== cases.length || results.summary.guided.errors || results.summary.oneShot.errors)
  process.exitCode = 1
