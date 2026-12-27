import { test } from 'node:test'
import assert from 'node:assert/strict'
import { languages, tr } from '../shared/course.ts'
import { sampleClaim, lesson } from '../shared/lessons.ts'
import { type Notebook, type Entry, selectSources, excerpt } from '../shared/notebook.ts'
import { serve } from './http.ts'
import { ok, type Client } from './campus.ts'

async function send(c: Client, path: string, body: unknown, status = 201) {
  const response = await c(path, body, { 'x-consent': 'yes' })
  assert.equal(response.status, status)
  return await response.json()
}
test('explain a starter lesson in all languages, cite its correction and test recall independently', async (t) => {
  const { request } = await serve(t, { mode: 'demo', limit: 500 })
  for (const language of languages) {
    const book = await ok(request, 'hub/books/sample', { skill: 'dsa', language }, 201)
    const path = 'hub/books/' + book.id
    const b: Notebook = await ok(request, path)
    const claim = sampleClaim('pair', language)
    const data = { kind: 'ask', question: claim, explain: true, selected: selectSources(b.sources) }
    const entry: Entry = await send(request, path + '/generate', data)
    const p = entry.points[0]
    assert.equal(entry.explain, true)
    assert.equal(p.heading, tr(language)('Misconception'))
    assert.equal(p.claim, claim)
    assert.ok(excerpt(b.sources[1], p.ref))
    assert.ok(entry.points.some((p) => p.ref.quote === lesson('pair', language).counterexample))
    assert.ok(entry.questions.length >= 1)
    assert.equal(entry.questions[0].attempt, undefined)
    const url = path + '/entries/' + entry.id + '/check'
    const first = await send(request, url, { index: 0, answer: 'unrelated' }, 200)
    assert.equal(first.passed, false)
    assert.ok(p.ref.quote.includes(first.expected))
    const retry = await send(request, url, { index: 0, answer: first.expected }, 200)
    assert.equal(retry.passed, true)
    assert.deepEqual((await ok(request, 'state')).history, [])
    if (language === 'en') {
      const limited: Entry = await send(request, path + '/generate', {
        ...data,
        selected: data.selected.slice(0, 1),
      })
      assert.ok(limited.points.every((p) => excerpt(b.sources[0], p.ref)))
      assert.ok(limited.points.every((p) => p.heading !== tr(language)('Misconception')))
      await send(request, path + '/generate', { ...data, kind: 'cards' }, 400)
      await send(request, path + '/generate', { ...data, context: entry.id }, 400)
      await send(
        request,
        path + '/generate',
        { kind: 'ask', question: 'Tell me more', selected: data.selected, context: entry.id },
        409,
      )
    }
  }
})
test('Sarvam teach-back evaluates the quoted claim. Fabricated claims and references are rejected.', async (t) => {
  const question = 'Turmeric turns dal blue.'
  let mode = 'good'
  const { request } = await serve(t, {
    mode: 'live',
    transport: async (_url, init) => {
      const body = JSON.parse(String(init.body))
      assert.equal(body.model, 'sarvam-105b')
      assert.equal(body.response_format.json_schema.name, 'source_feedback')
      assert.ok(!JSON.stringify(body).includes('Excluded source'))
      assert.equal(JSON.parse(body.messages[1].content).question, question)
      return Response.json({
        choices: [
          {
            finish_reason: 'stop',
            message: {
              content: JSON.stringify({
                points:
                  mode === 'none'
                    ? []
                    : [
                        {
                          claim: mode === 'invent' ? 'made-up claim' : question,
                          verdict: 'conflict',
                          passage: mode === 'bad' ? 5 : 1,
                          text: 'The source says yellow.',
                          question: 'Which colour is supported?',
                        },
                      ],
              }),
            },
          },
        ],
      })
    },
  })
  const { id } = await ok(request, 'hub/books', { title: 'Recipe', language: 'en' }, 201)
  const path = 'hub/books/' + id
  const a = await send(request, path + '/sources', {
    title: 'Colour',
    kind: 'text',
    text: 'Turmeric turns dal yellow.',
  })
  await send(request, path + '/sources', { title: 'Excluded source', kind: 'text', text: 'Never include this.' })
  const data = { kind: 'ask', question, explain: true, selected: selectSources([a]) }
  const e: Entry = await send(request, path + '/generate', data)
  assert.equal(e.points[0].claim, question)
  assert.equal(e.points[0].heading, 'Misconception')
  assert.equal(e.points[0].ref.quote, a.text)
  assert.equal(e.questions.length, 1)
  mode = 'invent'
  await send(request, path + '/generate', data, 502)
  mode = 'bad'
  await send(request, path + '/generate', data, 502)
  mode = 'none'
  const none = await send(request, path + '/generate', data)
  assert.equal(none.points.length, 0)
  assert.equal(none.questions.length, 0)
  assert.equal((await ok(request, path)).entries.length, 2)
})

test('selected ordered-search lessons keep the prerequisite authoritative even when a provider returns a false endorsement', async (t) => {
  let reply: object = {}
  let provider = ''
  const { request } = await serve(t, {
    transport: async (_url, init) => {
      provider = JSON.parse(String(init.body)).response_format.json_schema.name
      return Response.json({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(reply) } }] })
    },
  })
  const { id } = await ok(request, 'hub/books/sample', { skill: 'dsa', language: 'mr' }, 201)
  const path = 'hub/books/' + id
  const book: Notebook = await ok(request, path)
  const question = sampleClaim('pair', 'mr')
  const unit = lesson('pair', 'mr')
  const data = { kind: 'ask', question, explain: true, selected: selectSources(book.sources) }
  const run = async () => (await send(request, path + '/generate', data)) as Entry
  reply = {
    points: [
      {
        claim: question,
        verdict: 'supported',
        passage: 1,
        text: unit.body,
        question: "'explanation': 'चढता क्रम', 'followup': '",
      },
    ],
  }
  const fallback = await run()
  assert.equal(provider, 'source_followup')
  assert.equal(fallback.mode, 'rule')
  assert.equal(fallback.aiQuestion, undefined)
  assert.equal(fallback.points[0].heading, tr('mr')('Misconception'))
  assert.equal(fallback.points[0].text, unit.failure)
  assert.equal(fallback.points[0].question, unit.nextQuestion)
  assert.equal(fallback.points[1].text, unit.counterexample)
  assert.ok(excerpt(book.sources[1], fallback.points[0].ref))
  const other = await send(request, path + '/sources', {
    title: 'My notes',
    kind: 'text',
    text: 'आज ५ मिनिटे सराव करायचा आहे.',
  })
  const withNotes = await send(request, path + '/generate', {
    ...data,
    selected: [...data.selected, ...selectSources([other])],
  })
  assert.equal(withNotes.mode, 'rule')
  assert.equal(withNotes.points[0].text, unit.failure)
  assert.ok(excerpt(book.sources[1], withNotes.points[0].ref))
  const prompt = 'चुकीच्या क्रमामुळे कोणती जोडी सुटू शकते?'
  reply = { question: prompt }
  const guided = await run()
  assert.equal(guided.aiQuestion, true)
  assert.equal(guided.points[0].question, prompt)
  assert.equal(guided.questions.length, 1)
  reply = { points: [] }
  const unmatched = await send(request, path + '/generate', { ...data, selected: data.selected.slice(0, 1) })
  assert.equal(provider, 'source_feedback')
  assert.equal(unmatched.mode, 'live')
  assert.deepEqual(unmatched.points, [])
  reply = {
    points: [
      {
        claim: question,
        verdict: 'conflict',
        passage: 1,
        text: unit.body,
        question: "'explanation': 'चढता क्रम', 'followup': 'का?'",
      },
    ],
  }
  await send(request, path + '/generate', { ...data, selected: data.selected.slice(0, 1) }, 502)
})
