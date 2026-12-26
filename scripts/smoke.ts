import { readFile } from 'node:fs/promises'
import { Sarvam } from '../server/sarvam.ts'
import { Fault } from '../server/fault.ts'
import { assess } from '../server/tutor.ts'
import { wav } from '../server/audio.ts'
import { lesson, sampleClaim } from '../shared/lessons.ts'
import { generate } from '../server/grounding.ts'
import { excerpt, lessonSources } from '../shared/notebook.ts'

if (!process.env.SARVAM_API_KEY?.trim()) {
  console.error('BLOCKED · SARVAM_API_KEY is missing. No requests were sent.')
  process.exit(2)
}
const signal = AbortSignal.timeout(110000)
const notebook = process.argv.includes('--notebook')
let requests = 0
const ai = new Sarvam(undefined, (url, init) => {
  if (notebook && requests >= 12) throw new Fault(429, 'request_cap')
  requests++
  return fetch(url, init)
})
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

let narration = lesson('pair', 'mr').failure
if (notebook) {
  const sources = lessonSources('pair', 'mr').map((s, i) => ({ ...s, id: String(i), revision: 1, created: 0 }))
  for (const explain of [false, true]) {
    await probe(explain ? 'Source feedback' : 'Source answer', async () => {
      const question = explain ? sampleClaim('pair', 'mr') : lesson('pair', 'mr').ask
      const { entry } = await generate(ai, sources, 'ask', 'mr', question, '', signal, explain)
      if (!entry.points.length || !entry.points.every((p) => sources.some((s) => excerpt(s, p.ref))))
        throw new Fault(502, 'missing_evidence')
      if (!entry.points.some((p) => /\p{Script=Devanagari}/u.test(p.text))) throw new Fault(502, 'language')
      if (explain && !entry.points.some((p) => p.claim && question.includes(p.claim)))
        throw new Fault(502, 'claim')
      if (explain && entry.mode === 'rule' && !entry.aiQuestion) throw new Fault(502, 'followup')
      narration = entry.points[0].text
      return { citations: entry.points.length, recall: entry.questions.length }
    })
  }
} else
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
  const text = await ai.transcribe(audio, 'mr', signal, notebook ? null : 'pair')
  return { transcriptCharacters: text.length }
})
await probe('Bulbul v3', async () => {
  const speech = await ai.speak(narration, 'mr', signal)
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

console.log(JSON.stringify({ requests }))
