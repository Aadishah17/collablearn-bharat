import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { concepts, languages, names, tr } from '../shared/course.ts'
import hi from '../shared/locales/hi.ts'
import { lesson, sampleClaim } from '../shared/lessons.ts'
import { language } from '../shared/contracts.ts'
import { parseArray, parseInteger } from '../shared/trace.ts'
import { Sarvam } from '../server/sarvam.ts'
import { generateLesson, demoHint } from '../server/tutor.ts'
import { demoAssess } from '../server/demo.ts'
import { problem } from '../server/checks.ts'
import { encodeWav } from '../shared/audio.ts'

const supported = ['en', 'hi', 'mr', 'ta', 'te', 'bn', 'gu', 'kn', 'ml', 'pa', 'or']
const zeros = [...'0००௦౦০૦೦൦੦୦']

test('catalogs preserve placeholders, code, equations, limits and lesson examples', async () => {
  const tokens = (s: string) =>
    s
      .match(
        /\{\w+\}|\[[0-9, LR]+\]|a\[-?\d+\]|range\([^)]+\)|IndexError|<button type="button">|<div>|addEventListener\("click", increment\)|(?:add|increment)\(\)|total (?:\+= x|= 0)|mid [−+] 1|L > R|(?:stop|n) − 1|content-box|border-box|45|6,000|1,200|1998|Sarvam|Saaras|Bulbul|Document AI|\b(?:Tab|Space|HTML|API|Python|CSS|PNG|L|R|DSA)\b/g,
      )
      ?.sort() ?? []
  const keys = Object.keys(hi).sort()
  for (const l of languages.slice(1)) {
    const catalog: Record<string, string> = (await import(`../shared/locales/${l}.ts`)).default
    assert.deepEqual(Object.keys(catalog).sort(), keys)
    for (const key of keys) {
      const message = catalog[key]
      assert.ok(message.trim() && !message.includes('�'), l + ' ' + key)
      assert.equal(message.trim(), message, l + ' ' + key)
      assert.deepEqual(tokens(message), tokens(key), l + ' ' + key)
      if (key.includes('Enter or Space')) assert.match(message, /\bEnter\b/, l)
    }
    assert.notEqual(tr(l)('Array'), 'Array')
    assert.ok(tr(l)('Search failed. It missed {match}.').includes('{match}'))
  }
})

test('the offline tutor understands native paraphrases as well as its fixed recordings', () => {
  const trials = {
    ta: [
      'எந்த array ஆனாலும் இது சரி',
      'ஏறுவரிசையில் மிகப்பெரிய எண்ணைக் கூட்டியும் தொகை குறைவு என்றால் L நகரும்',
      'தொகை குறைவாக இருந்தால் R நகரும்',
      'ஏன்?',
    ],
    te: [
      'ఏ array లోనైనా ఇది సరిపోతుంది',
      'ఆరోహణ క్రమంలో అతి పెద్ద విలువతో కూడా మొత్తం తక్కువైతే L కదపాలి',
      'మొత్తం తక్కువైతే R కదపాలి',
      'ఎందుకు?',
    ],
    bn: [
      'যেকোনো array নিলেই হবে',
      'সাজানো array-তে সবচেয়ে বড় মান দিয়েও যোগফল কম হলে L সরাই',
      'যোগফল কম হলে R সরাই',
      'কেন?',
    ],
    gu: [
      'કોઈ પણ array માં જવાબ મળે',
      'ચડતા ક્રમમાં સૌથી મોટી સંખ્યા સાથે પણ સરવાળો ઓછો હોય તો L ખસેડું',
      'સરવાળો ઓછો હોય તો R ખસેડું',
      'કેમ?',
    ],
    kn: [
      'ಯಾವುದೇ array ಆದರೂ ಸಾಕು',
      'ಏರಿಕೆ ಕ್ರಮದಲ್ಲಿ ಅತಿ ದೊಡ್ಡ ಮೌಲ್ಯ ಸೇರಿಸಿದರೂ ಮೊತ್ತ ಕಡಿಮೆಯಾದರೆ L ಸರಿಸಬೇಕು',
      'ಮೊತ್ತ ಕಡಿಮೆಯಾದರೆ R ಸರಿಸಬೇಕು',
      'ಏಕೆ?',
    ],
    ml: [
      'ഏത് അറേയിലും ഉത്തരം കിട്ടും',
      'ആരോഹണക്രമത്തിൽ ഏറ്റവും വലിയ സംഖ്യ കൂട്ടിയിട്ടും തുക കുറവാണെങ്കിൽ L നീക്കണം',
      'തുക കുറവാണെങ്കിൽ R നീക്കണം',
      'എന്തുകൊണ്ട്?',
    ],
    pa: [
      'ਕਿਸੇ ਵੀ array ਵਿੱਚ ਜਵਾਬ ਮਿਲੇਗਾ',
      'ਵਧਦੇ ਕ੍ਰਮ ਵਿੱਚ ਸਭ ਤੋਂ ਵੱਡਾ ਅੰਕ ਜੋੜ ਕੇ ਵੀ ਜੋੜ ਘੱਟ ਹੋਵੇ ਤਾਂ L ਖਿਸਕਾਓ',
      'ਜੋੜ ਘੱਟ ਹੋਵੇ ਤਾਂ R ਖਿਸਕਾਓ',
      'ਕਿਉਂ?',
    ],
    or: [
      'ଯେକୌଣସି array ରେ ଉତ୍ତର ମିଳିବ',
      'ବଢ଼ୁଥିବା କ୍ରମରେ ସବୁଠୁ ବଡ଼ ମାନ ସହ ଯୋଗଫଳ କମ୍ ହେଲେ L ଘୁଞ୍ଚାନ୍ତୁ',
      'ଯୋଗଫଳ କମ୍ ହେଲେ R ଘୁଞ୍ଚାନ୍ତୁ',
      'କାହିଁକି?',
    ],
  }
  for (const l of Object.keys(trials) as Array<keyof typeof trials>) {
    const [falseClaim, valid, wrong, why] = trials[l]
    for (const id of ['pair', 'binary'] as const)
      assert.equal(demoAssess(id, l, falseClaim).evidenceStatus, 'incorrect', l)
    assert.equal(demoAssess('pair', l, valid).evidenceStatus, 'correct', l)
    assert.equal(demoAssess('pair', l, wrong).evidenceStatus, 'incorrect', l)
    assert.equal(
      demoHint('pair', { language: l, skill: 'dsa', level: 'beginner', goal: 'basics' }, why),
      lesson('pair', l).failure,
    )
  }
})

test('the offline tutor distinguishes all lesson explanations from their sample misconceptions', () => {
  for (const l of languages) {
    for (const id of concepts) {
      const status = (claim: string) => demoAssess(id, l, claim).evidenceStatus
      assert.equal(status(lesson(id, l).body), 'correct', l + ' ' + id)
      assert.equal(status(sampleClaim(id, l)), 'incorrect', l + ' ' + id)
    }
  }
})

test('all eleven languages have real lessons, checks, captions and offline audio', () => {
  assert.deepEqual([...languages].sort(), [...supported].sort())
  assert.equal(language.safeParse('od').success, false)
  for (const l of languages) {
    const base = zeros[supported.indexOf(l)].charCodeAt(0)
    const script =
      l === 'en'
        ? /[a-zA-Z]/
        : new RegExp('[' + String.fromCharCode(base - 0x66) + '-' + String.fromCharCode(base + 0x19) + ']')
    assert.match(names[l], script)
    for (const id of concepts) {
      const unit = lesson(id, l)
      for (const text of [
        unit.objective,
        unit.body,
        unit.ask,
        unit.failure,
        unit.nextQuestion,
        sampleClaim(id, l),
        problem(id, 0, l).question,
      ]) {
        assert.match(text, script, l + ' ' + id + ' ' + text)
      }
      for (const part of ['body', 'failure'])
        assert.ok(readFileSync('public/spoken/' + l + '-' + id + '-' + part + '.mp3').length > 1000)
    }
    const captions = readFileSync('public/walkthrough/' + l + '.vtt', 'utf8')
    const timing = (s: string) => s.match(/^.* --> .*$/gm)
    assert.deepEqual(timing(captions), timing(readFileSync('public/walkthrough/en.vtt', 'utf8')))
    assert.equal(captions.match(/ --> /g)?.length, 44)
    assert.match(captions, script)
    const cues = captions.trim().split(/\r?\n\r?\n/)
    for (const [i, cue] of cues.slice(1).entries()) {
      const [id, , ...lines] = cue.split(/\r?\n/)
      assert.equal(Number(id), i + 1)
      assert.ok(lines.length > 0 && lines.every((line) => line.trim() && !line.includes('�')))
    }
    if (l !== 'en') {
      assert.ok(cues[9].includes('1 + 15 = 16') && cues[9].includes('10'), l)
    }
  }
})

test('all native digits work in arrays and checks without accepting decimal or code syntax', () => {
  for (const zero of zeros) {
    const digit = (n: number) => String.fromCharCode(zero.charCodeAt(0) + n)
    assert.deepEqual(parseArray('−' + digit(4) + ', ' + zero + ', ' + digit(9) + digit(1)), [-4, 0, 91])
    assert.equal(parseInteger(digit(8) + '.' + digit(1), 999), null)
    assert.equal(parseInteger(digit(1) + 'e' + digit(2), 999), null)
    for (let i = 0; i < 10; i++) assert.equal(parseInteger(digit(i), 9), i)
  }
})

test('all four products receive the requested language, including Sarvam’s od-IN code for Odia', async () => {
  const voice = new Blob([encodeWav(new Float32Array(1600).fill(0.05))])
  const signal = new AbortController().signal
  for (const l of languages) {
    const code = l === 'or' ? 'od-IN' : l + '-IN'
    const material = lesson('pair', l)
    const ai = new Sarvam('synthetic-placeholder', async (url, init) => {
      if (url.endsWith('/speech-to-text') || url.endsWith('/parse')) {
        const body = init.body
        assert.ok(body instanceof FormData)
        if (url.endsWith('/parse')) {
          assert.equal(body.get('language'), code)
          return Response.json({ job_id: 'page' })
        }
        assert.equal(body.get('language_code'), code)
        assert.equal(body.get('mode'), l === 'en' ? 'transcribe' : 'codemix')
        return Response.json({ transcript: sampleClaim('pair', l) })
      }
      if (url.endsWith('/status')) return Response.json({ job_id: 'page', status: 'completed' })
      if (url.endsWith('/results'))
        return Response.json({
          job_id: 'page',
          type: 'digitise',
          status: 'completed',
          documents: [
            { status: 'completed', pages: [{ page_num: 1, blocks: [{ reading_order: 1, text: material.ask }] }] },
          ],
        })
      const body = JSON.parse(String(init.body))
      if (url.endsWith('/text-to-speech')) {
        assert.equal(body.language_code, code)
        assert.equal(body.speaker, 'ishita')
        return Response.json({ audios: [Buffer.from(await voice.arrayBuffer()).toString('base64')] })
      }
      assert.ok(body.messages[0].content.includes(names[l]))
      const content = JSON.stringify({ body: material.body, objective: material.objective })
      return Response.json({ choices: [{ finish_reason: 'stop', message: { content } }] })
    })
    assert.equal(
      (
        await generateLesson(
          ai,
          'pair',
          { skill: 'dsa', level: 'beginner', goal: 'practice', language: l },
          signal,
        )
      ).body,
      material.body,
    )
    assert.equal(await ai.transcribe(voice, l, signal), sampleClaim('pair', l))
    assert.ok(await ai.speak(material.body, l, signal))
    assert.equal(await ai.parsePage(new Blob(['test']), l, signal), material.ask)
  }
})
