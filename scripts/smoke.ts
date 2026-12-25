import { readFile } from 'node:fs/promises'
import { Sarvam } from '../server/sarvam.ts'
import { Fault } from '../server/fault.ts'
import { assess } from '../server/tutor.ts'
import { wav } from '../server/audio.ts'
import { lesson } from '../shared/lessons.ts'

if (!process.env.SARVAM_API_KEY?.trim()) {
  console.error('BLOCKED · SARVAM_API_KEY is missing. No requests were sent.')
  process.exit(2)
}
const signal = AbortSignal.timeout(110000)
const ai = new Sarvam()
async function probe(name: string, work: () => Promise<unknown>) {
  const start = performance.now()
  try {
    const info = await work()
    console.log(JSON.stringify({ name, ok: true, ms: Math.round(performance.now() - start), info }))
  } catch (error) {
    console.error(
      JSON.stringify({
        name,
        ok: false,
        ms: Math.round(performance.now() - start),
        code: error instanceof Fault ? error.message : 'request_failed',
      }),
    )
    process.exitCode = 1
  }
}

await probe('Sarvam 105B', async () => {
  const r = await assess(
    ai,
    'pair',
    { level: 'beginner', goal: 'basics', language: 'mr', skill: 'dsa' },
    'दोन पॉइंटर्स कोणत्याही array वर चालतात.',
    signal,
  )
  return { usage: r.usage, status: r.value.evidenceStatus }
})
await probe('Saaras v4', async () => {
  const audio = wav(await readFile('public/spoken/mr-example.wav'))
  const text = await ai.transcribe(audio, 'mr', signal)
  return { transcriptCharacters: text.length }
})
await probe('Bulbul v3', async () => {
  const speech = await ai.speak(lesson('pair', 'mr').failure, 'mr', signal)
  return { wavBytes: Buffer.byteLength(speech, 'base64') }
})
if (process.argv.includes('--include-scan')) {
  await probe('Sarvam Document AI', async () => {
    const png = await readFile('public/sample-page.png')
    const result = await ai.parsePage(new Blob([png], { type: 'image/png' }), 'en', AbortSignal.timeout(50000))
    if (!/pointer/i.test(result)) throw new Fault(502, 'unexpected_scan_text')
    return { characters: result.length }
  })
}
