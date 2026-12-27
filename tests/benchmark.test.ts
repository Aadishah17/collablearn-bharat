import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { cases } from '../scripts/cases.ts'
import { runBenchmark } from '../scripts/evaluate.ts'
import { Sarvam } from '../server/sarvam.ts'
import { demoAssess } from '../server/demo.ts'
import { SdkTutor } from '../scripts/sdk.ts'
import { SarvamAIClient } from 'sarvamai'
import { type Feedback, feedback } from '../shared/contracts.ts'
import { assess } from '../server/tutor.ts'
import { selectProbe } from '../server/checks.ts'
import { lesson } from '../shared/lessons.ts'

test('the same distinct cases are graded twice and include all four classes in each language group', async () => {
  const report = await runBenchmark()
  assert.equal(report.rows.length, cases.length)
  assert.ok(new Set(cases.map((c) => c.text)).size >= 16)
  for (const group of ['English', 'Hindi', 'Marathi', 'Mixed']) {
    assert.deepEqual(
      new Set(cases.filter((c) => c.group === group).map((c) => c.expected)),
      new Set(['incorrect', 'correct', 'confused', 'partial']),
    )
  }
  for (const r of report.rows) {
    assert.equal(r.guided.status, demoAssess('pair', r.language, r.text).evidenceStatus)
    assert.ok(r.oneShot.status && r.guided.status)
    assert.ok(r.oneShot.ms >= 0 && r.guided.ms >= 0)
    assert.equal(r.guided.tokens, null)
    assert.equal(r.oneShot.tokens, null)
    assert.equal(typeof r.passed, 'boolean')
    assert.ok(r.guided.feedback?.nextQuestion)
    assert.ok(r.guided.explanation && r.oneShot.explanation)
    assert.equal(r.oneShot.feedback, undefined)
    assert.ok(r.guided.feedback.studentClaims.every((s: string) => r.text.includes(s)))
    assert.equal(
      r.guided.probe,
      r.guided.feedback.correctElements.includes(r.guided.feedback.rubricCriteria[0]) ? 'pointer' : 'core',
    )
  }
  assert.equal(report.mode, 'demo')
})

test('offline replay of the measured rubric decisions redirects two order contradictions', async () => {
  const { rows } = JSON.parse(readFileSync('docs/benchmark-live.json', 'utf8'))
  assert.equal(rows.length, cases.length)
  let matches = 0
  const changed: number[] = []
  for (const [index, example] of cases.entries()) {
    const measured = rows[index].guided
    assert.equal(rows[index].text, example.text)
    const prior: Feedback = feedback.parse(measured.feedback)
    const [first, second, third] = prior.rubricCriteria.map((criterion) =>
      prior.correctElements.includes(criterion)
        ? 'met'
        : prior.misconceptions.includes(criterion)
          ? 'wrong'
          : 'missing',
    )
    const content = JSON.stringify({
      first,
      second,
      third,
      explanation: prior.explanation,
      nextQuestion: prior.nextQuestion,
    })
    const ai = new Sarvam('synthetic-placeholder', async () =>
      Response.json({ choices: [{ finish_reason: 'stop', message: { content } }] }),
    )
    const { value } = await assess(
      ai,
      'pair',
      { language: example.language, skill: 'dsa', level: 'beginner', goal: 'basics' },
      example.text,
      new AbortController().signal,
    )
    const override = [4, 14, 15].includes(index + 1)
    assert.equal(!!value.lessonRuleLabel, override)
    const unit = lesson('pair', example.language)
    assert.equal(value.explanation, override ? unit.failure : prior.explanation)
    assert.equal(value.nextQuestion, override ? unit.nextQuestion : prior.nextQuestion)
    if (value.evidenceStatus !== measured.status || selectProbe(value) !== measured.probe) {
      changed.push(index + 1)
      assert.equal(value.evidenceStatus, 'incorrect')
      assert.equal(selectProbe(value), 'core')
    }
    if (value.evidenceStatus === example.expected) matches++
  }
  assert.deepEqual(changed, [4, 14])
  assert.equal(matches, 16)
})
test('live benchmark collects reported usage without sending labels to the model or substituting fixtures', async () => {
  let calls = 0
  const ai = new Sarvam('synthetic-placeholder', async (_url, init) => {
    calls++
    const req = JSON.parse(String(init.body))
    const user = JSON.parse(req.messages[1].content)
    assert.deepEqual(Object.keys(user), ['studentExplanation'])
    if (req.response_format.json_schema.name === 'assessment') return new Response('broken')
    return Response.json({
      choices: [
        {
          finish_reason: 'stop',
          message: {
            content: JSON.stringify({
              explanation: 'Check whether the input is ordered.',
              evidenceStatus: 'partial',
            }),
          },
        },
      ],
      usage: { prompt_tokens: 33, completion_tokens: 7, total_tokens: 40 },
    })
  })
  const report = await runBenchmark(ai, cases.slice(0, 1))
  assert.equal(calls, 2)
  assert.equal(report.rows[0].oneShot.tokens?.total_tokens, 40)
  assert.equal(report.rows[0].guided.status, 'error')
  assert.equal(report.rows[0].guided.feedback, undefined)
  assert.equal(report.rows[0].guided.probe, undefined)
  assert.ok(report.rows[0].oneShot.explanation)
  assert.equal(report.mode, 'live')
})
test('reported tokens on a truncated generation count even when no grade is usable', async () => {
  const ai = new Sarvam('synthetic-placeholder', async () =>
    Response.json({
      choices: [{ finish_reason: 'length', message: { content: '' } }],
      usage: { prompt_tokens: 20, completion_tokens: 300, total_tokens: 320 },
    }),
  )
  const { summary } = await runBenchmark(ai, cases.slice(0, 1))
  for (const arm of [summary.oneShot, summary.guided]) {
    assert.equal(arm.errors, 1)
    assert.equal(arm.totalTokens, 320)
  }
})

test('the JavaScript SDK sends the classroom schema once per arm, with no retry on failure', async (t) => {
  const messages: string[] = []
  t.mock.method(globalThis, 'fetch', async (input: RequestInfo | URL, init: RequestInit) => {
    const req = new Request(input, init)
    const body = await req.json()
    messages.push(body.response_format.json_schema.name)
    assert.equal(req.url, 'https://api.sarvam.ai/v2/chat/completions')
    assert.equal(req.headers.get('api-subscription-key'), 'synthetic-placeholder')
    assert.equal(body.model, 'sarvam-105b')
    assert.equal(body.response_format.json_schema.strict, true)
    if (messages.length === 1) return new Response(null, { status: 503 })
    return Response.json({
      choices: [
        {
          finish_reason: 'stop',
          message: {
            role: 'assistant',
            content: JSON.stringify({
              first: 'wrong',
              second: 'missing',
              third: 'missing',
              explanation: 'चढता क्रम हवा.',
              nextQuestion: 'का?',
            }),
          },
        },
      ],
    })
  })
  const tutor = new SdkTutor(new SarvamAIClient({ apiSubscriptionKey: 'synthetic-placeholder' }))
  const result = await runBenchmark(tutor, [cases[13]])
  assert.deepEqual(messages, ['single_pass', 'assessment'])
  assert.equal(result.rows[0].oneShot.status, 'error')
  assert.equal(result.rows[0].guided.status, 'incorrect')
  assert.equal(result.rows[0].guided.feedback?.studentClaims[0], cases[13].text)
})
