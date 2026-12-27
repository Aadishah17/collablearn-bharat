import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { serve } from './http.ts'
import { ok, join, type Client } from './campus.ts'
const consent = { 'x-consent': 'yes' }
const docs = [
  {
    title: 'Kitchen notes',
    kind: 'text',
    text: 'Turmeric gives dal its yellow colour. Cumin seeds add a nutty fragrance.',
  },
  { title: 'Garden', kind: 'text', text: 'Turmeric grows from a rhizome. It likes moist soil and warmth.' },
  { title: 'Excluded', kind: 'text', text: 'A private phrase that must never reach the model or a shared link.' },
]
async function post(c: Client, path: string, data: unknown, code = 201) {
  const r = await c(path, data, consent)
  const result = await r.json()
  assert.equal(r.status, code, path + ' ' + (result.error ?? ''))
  return result
}
async function create(c: Client) {
  const b = await ok(c, 'hub/books', { title: 'My field notebook', language: 'en' }, 201)
  const path = 'hub/books/' + b.id
  const sources = []
  for (const d of docs) sources.push(await post(c, path + '/sources', d))
  const selected = sources.slice(0, 2).map((s) => ({ id: s.id, revision: s.revision }))
  return { b, path, sources, selected }
}
test('multi-source retrieval, citation identity, private notes, study artifacts and independent recall', async (t) => {
  const { request, client } = await serve(t, { mode: 'demo' })
  const peer = client()
  await ok(peer, 'state')
  const { b, path, selected, sources } = await create(request)
  await ok(peer, path, undefined, 404)
  await ok(request, path + '/sources', docs[0], 403)
  await post(request, path + '/sources', { ...docs[0], text: '   ' }, 400)
  await post(request, path + '/sources', { ...docs[0], text: 'x'.repeat(8001) }, 400)
  await ok(request, path, { title: 'Renamed', starred: true, language: 'hi' })
  assert.equal((await ok(request, 'hub/books'))[0].starred, true)
  const base = { selected, kind: 'ask', question: 'What can we learn about turmeric?' }
  await post(request, path + '/generate', { ...base, selected: [] }, 400)
  await post(request, path + '/generate', { ...base, selected: [selected[0], selected[0]] }, 400)
  await post(request, path + '/generate', { ...base, selected: [{ id: randomUUID(), revision: 1 }] }, 409)
  await post(peer, path + '/generate', base, 404)
  const entry = await post(request, path + '/generate', base)
  assert.equal(entry.mode, 'demo')
  assert.equal(entry.language, 'hi')
  assert.equal(entry.points.length, 2)
  assert.ok(!JSON.stringify(entry).includes('private phrase'))
  for (const [i, point] of entry.points.entries()) {
    assert.equal(point.ref.id, selected[i].id)
    assert.equal(sources[i].text.slice(point.ref.start, point.ref.end), point.ref.quote)
  }
  const missing = await post(request, path + '/generate', { ...base, question: 'Who founded Rome?' })
  assert.equal(missing.points.length, 0)
  const note = await post(request, path + '/notes', {
    title: 'My thoughts',
    body: 'A private note',
    entry: entry.id,
  })
  await post(
    request,
    path + '/notes/' + note.id,
    { title: 'Saved idea', body: 'Edited content', revision: note.revision },
    200,
  )
  await post(
    request,
    path + '/notes/' + note.id,
    { title: 'Race', body: 'Stale tab', revision: note.revision },
    409,
  )
  for (const kind of ['guide', 'summary', 'cards', 'quiz', 'map', 'audio', 'slides', 'table', 'visual', 'faq']) {
    const generated = await post(request, path + '/generate', { kind, selected })
    assert.ok(generated.points.length >= 2, kind)
    if (kind === 'quiz') {
      const endpoint = path + '/entries/' + generated.id + '/check'
      const q = generated.questions[0]
      assert.ok(q.prompt.includes('_____'))
      assert.equal(q.answer, undefined)
      const bad = await ok(request, endpoint, { index: 0, answer: 'Something else' })
      assert.equal(bad.passed, false)
      assert.equal((await ok(request, endpoint, { index: 0, answer: bad.expected })).passed, true)
      await ok(peer, endpoint, { index: 0, answer: bad.expected }, 404)
      await ok(request, endpoint, { index: 9, answer: 'test' }, 400)
    }
  }
  assert.deepEqual((await ok(request, 'state')).history, [])
  await join(request)
  const snapshot = await ok(request, path)
  assert.equal(snapshot.id, b.id)
  assert.equal(snapshot.notes[0].body, 'Edited content')
  assert.equal(snapshot.entries.length, 12)
  await ok(request, path + '/chat', null)
  assert.equal((await ok(request, path)).entries.length, 10)
  await ok(request, path + '/notes/' + note.id, null)
  await ok(request, path + '/entries/' + snapshot.entries.at(-1).id, null)
  await ok(request, path, null)
  assert.deepEqual(await ok(request, 'hub/books'), [])
})
test('sharing is selective, source mutations invalidate stale references, copies do not copy personal data', async (t) => {
  const { request, client } = await serve(t, { mode: 'demo' })
  const peer = client()
  await ok(peer, 'state')
  const { path, selected, sources } = await create(request)
  await post(request, path + '/notes', { title: 'Journal', body: 'Personal thoughts' })
  await post(request, path + '/generate', { selected, kind: 'summary' })
  await ok(request, path + '/share', { selected }, 403)
  const link = await post(request, path + '/share', { selected })
  const url = 'hub/reading/' + link.id
  const view = await ok(peer, url)
  assert.equal(view.sources.length, 2)
  assert.ok(!/Personal thoughts|private phrase|owner|entries|notes":/u.test(JSON.stringify(view)))
  const copy = await post(peer, url + '/copy', {})
  assert.equal((await ok(peer, 'hub/books/' + copy.id)).sources.length, 2)
  await ok(peer, path + '/share', null, 404)
  await ok(request, path + '/share', null)
  await ok(peer, url, undefined, 404)
  const changed = await post(request, path + '/share', { selected })
  const first = path + '/sources/' + sources[0].id
  await post(peer, first, { ...docs[0], revision: 1 }, 404)
  await post(request, first, { ...docs[0], text: 'The latest version of the document is here.', revision: 1 }, 200)
  await ok(peer, 'hub/reading/' + changed.id, undefined, 404)
  const current = await ok(request, path)
  assert.equal(current.entries.length, 0)
  assert.equal(current.notes.length, 1)
  await post(request, path + '/generate', { selected, kind: 'guide' }, 409)
  await ok(request, first, null)
  assert.equal((await ok(request, path)).sources.length, 2)
  await ok(request, 'state', null)
  await ok(request, 'state')
  await ok(request, path, undefined, 404)
})
test('live notebook validates Sarvam passages, allows abstention, protects the unselected document and handles audio', async (t) => {
  let mode = 'ok'
  const { request } = await serve(t, {
    transport: async (url, init) => {
      const payload = JSON.parse(String(init.body))
      if (url.includes('text-to-speech')) {
        assert.equal(payload.model, 'bulbul:v3')
        assert.equal(payload.language_code, 'en-IN')
        assert.match(payload.text, /rhizome/)
        const audio = Buffer.alloc(90)
        audio.write('RIFF')
        audio.write('WAVE', 8)
        return Response.json({ audios: [audio.toString('base64')] })
      }
      assert.equal(payload.model, 'sarvam-105b')
      assert.match(payload.messages[0].content, /untrusted/)
      assert.ok(!payload.messages[1].content.includes('private phrase'))
      const data = JSON.parse(payload.messages[1].content)
      const row = data.passages.find((x: { text: string }) => x.text.includes('rhizome'))
      const points =
        mode === 'none'
          ? []
          : [
              {
                heading: 'Growth',
                text: 'Turmeric grows from a rhizome.',
                question: 'How does it grow?',
                passage: mode === 'bad' ? 99 : row.number,
              },
            ]
      return Response.json({
        choices: [{ finish_reason: 'stop', message: { content: JSON.stringify({ points }) } }],
      })
    },
  })
  const { path, selected } = await create(request)
  const input = { kind: 'ask', selected, question: 'Tell me about turmeric' }
  await ok(request, path + '/generate', input, 403)
  const answer = await post(request, path + '/generate', input)
  assert.equal(answer.points[0].ref.id, selected[1].id)
  assert.equal(answer.mode, 'live')
  const audio = path + '/entries/' + answer.id + '/listen'
  await ok(request, audio, { index: 0 }, 403)
  assert.ok((await post(request, audio, { index: 0 }, 200)).audio)
  mode = 'bad'
  await post(request, path + '/generate', input, 502)
  mode = 'none'
  const none = await post(request, path + '/generate', input)
  assert.equal(none.points.length, 0)
  assert.equal((await ok(request, path)).entries.length, 2)
})

test('a follow-up cannot reuse a different selection or restore a cleared chat while the model replies', async (t) => {
  let calls = 0
  const { request } = await serve(t, {
    transport: async (_url, init) => {
      calls++
      const message = JSON.parse(String(init.body)).messages[1].content
      assert.doesNotMatch(message, /private phrase/)
      if (JSON.parse(message).previous) await ok(request, path + '/chat', null)
      const points = [
        { passage: 1, heading: 'Colour', text: 'Turmeric makes dal yellow.', question: 'What colour?' },
      ]
      return Response.json({
        choices: [{ finish_reason: 'stop', message: { content: JSON.stringify({ points }) } }],
      })
    },
  })
  const { path, selected } = await create(request)
  const url = path + '/generate'
  const first = await post(request, url, { kind: 'ask', question: 'What colour is turmeric?', selected })
  const follow = { kind: 'ask', question: 'How about dal?', selected, context: first.id }
  await post(request, url, { ...follow, selected: selected.slice(0, 1) }, 409)
  assert.equal(calls, 1)
  await post(request, url, follow, 409)
  assert.equal(calls, 2)
  assert.deepEqual((await ok(request, path)).entries, [])
})

import { languages, tr } from '../shared/course.ts'
import { segments, retrieve } from '../server/grounding.ts'
import { starter, lessonSources, excerpt, toMarkdown, type Notebook, type Source } from '../shared/notebook.ts'
test('source offsets survive Unicode and sentence splitting, including a long unbroken paragraph', () => {
  const text =
    '  हा पहिला उतारा आहे.\n  ' + '🏫'.repeat(388) + '\nA very long ' + 'word '.repeat(200) + 'paragraph.'
  const source: Source = { title: 'Example', text, id: randomUUID(), revision: 1, kind: 'text', created: 1 }
  const parts = segments(source)
  assert.ok(parts.length > 3)
  for (const ref of parts) {
    assert.ok(excerpt(source, ref))
    assert.equal(Buffer.from(ref.quote).toString('utf8'), ref.quote)
  }
  assert.equal(retrieve([source], 'पहिला')[0].ref.passage, 1)
})
test('eleven local starter notebooks make classroom material reusable and narrated', async (t) => {
  const { request } = await serve(t, { mode: 'demo', limit: 500 })
  for (const language of languages) {
    const { id } = await ok(request, 'hub/books/sample', { skill: 'dsa', language }, 201)
    const path = 'hub/books/' + id
    const b: Notebook = await ok(request, path)
    assert.equal(b.sources.length, 3)
    const selected = b.sources.map((s) => ({ id: s.id, revision: s.revision }))
    const e = await post(request, path + '/generate', { kind: 'audio', selected })
    const result = await post(request, path + '/entries/' + e.id + '/listen', { index: 0 }, 200)
    assert.equal(result.fixture, '/spoken/' + language + '-pair-body.mp3')
    assert.ok(toMarkdown(b, e).includes(starter('dsa', language).sources[0].text))
  }
})

import { phrase, notebookLabels } from '../shared/notebookLabels.ts'
import { lesson, sampleClaim } from '../shared/lessons.ts'
import { generate } from '../server/grounding.ts'
test('all starter prompts return usable exact citations for 3 subjects in 11 languages', async () => {
  for (const l of languages) {
    for (const key of [
      'Study from your sources',
      'Ask your sources',
      'Save source',
      'Studio',
      'Check every answer against the cited passage.',
      'Share',
    ])
      assert.ok(phrase(l, key))
    assert.ok(notebookLabels.size >= 100)
    for (const [skill, id] of [
      ['dsa', 'pair'],
      ['python', 'range'],
      ['web', 'html'],
    ] as const) {
      const sources = starter(skill, l).sources.map((s) => ({ ...s, id: randomUUID(), revision: 1, created: 1 }))
      for (const question of [lesson(id, l).ask, phrase(l, 'Summarize the key ideas.')!]) {
        const { entry } = await generate(undefined, sources, 'ask', l, question, '', new AbortController().signal)
        assert.ok(
          entry.points.some((p) => excerpt(sources[0], p.ref)),
          l + ' ' + skill + ' ' + question,
        )
      }
      const quiz = await generate(undefined, sources, 'quiz', l, '', '', new AbortController().signal)
      assert.ok(quiz.answers.length > 1)
      assert.equal(quiz.entry.questions.length, quiz.answers.length)
    }
  }
})

test('importing classroom notes is consented, atomic and moves with a new account', async (t) => {
  const { request, client } = await serve(t, { mode: 'demo' })
  await ok(request, 'state')
  const draft = {
    title: 'From class',
    language: 'mr',
    source: { kind: 'note', title: 'Field note', text: 'Review this text before saving.' },
  }
  await ok(request, 'hub/books', draft, 403)
  await post(request, 'hub/books', { ...draft, source: { ...draft.source, text: ' ' } }, 400)
  assert.equal((await ok(request, 'hub/books')).length, 0)
  const saved = await post(request, 'hub/books', draft)
  const b = await ok(request, 'hub/books/' + saved.id)
  const mine = await ok(request, 'hub/overview')
  assert.equal(mine.notebooks, 1)
  assert.deepEqual(mine.recent, { id: saved.id, title: 'From class' })
  assert.equal(b.sources[0].text, draft.source.text)
  const account = await join(request)
  await ok(request, 'state', null)
  assert.equal((await ok(request, 'hub/books')).length, 1)
  await ok(request, 'hub/delete', { password: account.password })
  const other = client()
  await ok(other, 'state')
  assert.equal((await ok(other, 'hub/overview')).recent, undefined)
  const fresh = await post(other, 'hub/books', draft)
  const ref = await ok(other, 'hub/books/' + fresh.id)
  const { id } = await post(other, 'hub/books/' + fresh.id + '/share', {
    selected: [{ id: ref.sources[0].id, revision: 1 }],
  })
  await ok(other, 'state', null)
  await ok(other, 'state')
  await ok(other, 'hub/reading/' + id, undefined, 404)
})

test('the starter question gets a native-language subject only with the selected matching lesson, including when phrased without its subject', async (t) => {
  const requests: { question: string; studyPrompt?: string }[] = []
  const { request } = await serve(t, {
    transport: async (_url, init) => {
      requests.push(JSON.parse(JSON.parse(String(init.body)).messages[1].content))
      return Response.json({
        choices: [{ finish_reason: 'stop', message: { content: JSON.stringify({ points: [] }) } }],
      })
    },
  })
  const { id } = await ok(request, 'hub/books/sample', { skill: 'dsa', language: 'mr' }, 201)
  const path = 'hub/books/' + id
  const b: Notebook = await ok(request, path)
  const question = lesson('pair', 'mr').ask
  for (const source of b.sources.slice(0, 2)) {
    const result = await post(request, path + '/generate', {
      kind: 'ask',
      question,
      selected: [{ id: source.id, revision: source.revision }],
    })
    assert.equal(result.points.length, 0)
  }
  assert.equal(requests[0].question, question)
  assert.match(requests[0].studyPrompt ?? '', /दोन पॉइंटर्स/)
  assert.equal(requests[1].studyPrompt, undefined)
})

import { Sarvam } from '../server/sarvam.ts'
test('a Marathi order denial cites only the named lesson, even with other selected lessons or notes', async () => {
  const pair = lessonSources('pair', 'mr')
  const binary = lessonSources('binary', 'mr')
  const note = { title: 'Notes', kind: 'note' as const, text: 'आजचा सराव.' }
  const sources = [...pair, ...binary, note].map((s, i) => ({ ...s, id: String(i), revision: 2, created: 0 }))
  const question = sampleClaim('binary', 'mr').replace(/\.$/, '!')
  const ai = new Sarvam('synthetic-placeholder', async (_url, init) => {
    const name = JSON.parse(String(init.body)).response_format.json_schema.name
    const reply = name === 'source_followup' ? { question: lesson('binary', 'mr').nextQuestion } : { points: [] }
    return Response.json({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(reply) } }] })
  })
  const run = (selected: Source[], model?: Sarvam) =>
    generate(model, selected, 'ask', 'mr', question, '', AbortSignal.timeout(4000), true)
  for (const model of [undefined, ai]) {
    const wrong = await run(sources.slice(0, 3), model)
    assert.ok(wrong.entry.points.every((p) => p.heading !== tr('mr')('Misconception')))
    for (const selected of [sources.slice(0, 6), sources]) {
      const { entry } = await run(selected, model)
      assert.equal(entry.mode, model ? 'rule' : 'demo')
      assert.equal(entry.points[0].claim, question)
      assert.ok(excerpt(sources[4], entry.points[0].ref))
      assert.ok(excerpt(sources[5], entry.points[1].ref))
    }
  }
})

test('a summary request about an unsupported topic does not return unrelated lesson passages', async () => {
  const sources = starter('dsa', 'en').sources.map((s, i) => ({ ...s, id: String(i), revision: 1, created: 0 }))
  for (const [question, expected] of [
    ['Summarize photosynthesis.', 0],
    ['Summarize the sources.', 3],
  ] as const) {
    const { entry } = await generate(undefined, sources, 'ask', 'en', question, '', AbortSignal.timeout(4000))
    assert.equal(entry.points.length, expected)
  }
})

test('particles and parts of longer words do not count as source evidence across languages', async () => {
  const questions = {
    en: ['What is the capital of India?', 'The capital of India is New Delhi.'],
    hi: ['भारत की राजधानी क्या है?', 'भारत की राजधानी नई दिल्ली है।'],
    mr: ['भारताची राजधानी कोणती आहे?', 'भारताची राजधानी नवी दिल्ली आहे.'],
    ta: ['இந்தியாவின் தலைநகரம் எது?', 'இந்தியாவின் தலைநகரம் புது தில்லி.'],
    te: ['భారతదేశ రాజధాని ఏది?', 'భారతదేశ రాజధాని న్యూఢిల్లీ.'],
    bn: ['ভারতের রাজধানী কী?', 'ভারতের রাজধানী নয়াদিল্লি।'],
    gu: ['ભારતની રાજધાની કઈ છે?', 'ભારતની રાજધાની નવી દિલ્હી છે.'],
    kn: ['ಭಾರತದ ರಾಜಧಾನಿ ಯಾವುದು?', 'ಭಾರತದ ರಾಜಧಾನಿ ನವದೆಹಲಿ.'],
    ml: ['ഇന്ത്യയുടെ തലസ്ഥാനം ഏതാണ്?', 'ഇന്ത്യയുടെ തലസ്ഥാനം ന്യൂഡൽഹിയാണ്.'],
    pa: ['ਭਾਰਤ ਦੀ ਰਾਜਧਾਨੀ ਕੀ ਹੈ?', 'ਭਾਰਤ ਦੀ ਰਾਜਧਾਨੀ ਨਵੀਂ ਦਿੱਲੀ ਹੈ।'],
    or: ['ଭାରତର ରାଜଧାନୀ କ’ଣ?', 'ଭାରତର ରାଜଧାନୀ ନୂଆଦିଲ୍ଲୀ।'],
  }
  for (const l of languages) {
    const [question, text] = questions[l]
    const ask = async (sources: Source[]) =>
      (await generate(undefined, sources, 'ask', l, question, '', AbortSignal.timeout(4000))).entry.points
    for (const skill of ['dsa', 'python', 'web'] as const) {
      const sources = starter(skill, l).sources.map((s, i) => ({ ...s, id: String(i), revision: 1, created: 0 }))
      assert.deepEqual(await ask(sources), [], l + ' ' + skill)
    }
    const source: Source = {
      title: 'Study notes',
      kind: 'text',
      text,
      id: '1',
      revision: 1,
      created: 0,
    }
    assert.ok(
      (await ask([source])).some((p) => p.ref.quote === text && excerpt(source, p.ref)),
      l,
    )
  }
})

test('source tutor rejects generic response templates and wrong scripts, but accepts technical terms in local prose', async () => {
  let point = { passage: 1, text: 'Explanation 1', heading: 'Heading 1', question: 'Question 1' }
  const ai = new Sarvam('synthetic-placeholder', async () =>
    Response.json({
      choices: [{ finish_reason: 'stop', message: { content: JSON.stringify({ points: [point] }) } }],
    }),
  )
  for (const l of languages) {
    const sources = starter('dsa', l).sources.map((s, i) => ({ ...s, id: String(i), revision: 1, created: 0 }))
    const ask = () => generate(ai, sources, 'ask', l, lesson('pair', l).ask, '', AbortSignal.timeout(4000))
    point = { passage: 1, text: 'Explanation 1', heading: 'Heading 1', question: 'Question 1' }
    await assert.rejects(ask, /response/)
    const other = lesson('pair', l === 'en' ? 'mr' : 'en')
    point = {
      passage: 1,
      text: other.failure.replace(/[a-zA-Z]/g, l === 'en' ? '' : 'a'),
      heading: 'L',
      question: other.ask,
    }
    await assert.rejects(ask, /response/)
    const unit = lesson('pair', l)
    point = { passage: 1, text: unit.body, heading: 'L', question: unit.nextQuestion }
    assert.equal((await ask()).entry.points[0].text, unit.body)
  }
})

test('notebook Markdown keeps source examples literal and cannot embed an image from the shared source', async (t) => {
  const { request } = await serve(t, { mode: 'demo' })
  const b = await ok(request, 'hub/books', { title: '<em>Markup</em>', language: 'en' }, 201)
  const path = 'hub/books/' + b.id
  const input = 'Use the <button> element with an accessible name.\n![avatar](https://example.invalid/pixel)'
  const source = await post(request, path + '/sources', { title: 'Demo', kind: 'text', text: input })
  const e = await post(request, path + '/generate', {
    kind: 'summary',
    selected: [{ id: source.id, revision: 1 }],
  })
  const md = toMarkdown(await ok(request, path), e)
  assert.ok(!md.includes('![avatar]('))
  assert.ok(!md.includes('<em>'))
  assert.ok(!md.includes('<button>'))
  assert.equal(e.points[0].text, input.split('\n')[0])
  assert.match(md, /button/)
})
