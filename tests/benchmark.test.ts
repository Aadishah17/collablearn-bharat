import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cases } from '../scripts/cases.ts'
import { runBenchmark } from '../scripts/evaluate.ts'
import { Sarvam } from '../server/sarvam.ts'
import { demoAssess } from '../server/demo.ts'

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
