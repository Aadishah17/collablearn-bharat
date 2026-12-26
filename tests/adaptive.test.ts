import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { serve } from './http.ts'
import { Store } from '../server/store.ts'
import { grade, problem, solution } from '../server/checks.ts'
import { trace } from '../shared/trace.ts'
import { plan } from '../shared/lessons.ts'
import { concepts, languages, type Profile } from '../shared/course.ts'

const p: Profile = { language: 'en', skill: 'dsa', goal: 'interview', level: 'advanced' }

test('check includes a worked reason only after submission and keeps the relevant focus on retry', async (t) => {
  const { request } = await serve(t, { mode: 'demo' })
  await request('profile', p)
  const assessed = await (
    await request('assess', {
      conceptId: 'pair',
      text: 'On a sorted array, move the right pointer when the sum is low.',
    })
  ).json()
  assert.match(assessed.problem.question, /next sum/)
  assert.equal(assessed.probe, 'pointer')
  assert.match(assessed.feedback.counterexample, /\[1, 3, 6\]/)
  assert.equal(assessed.solution, undefined)
  assert.deepEqual(Object.keys(assessed.problem).sort(), ['input', 'options', 'question'])
  assert.deepEqual((await (await request('state')).json()).history, [])
  const first = await (await request('check', { ticket: assessed.ticket, choice: 2, value: 11 })).json()
  assert.equal(first.passed, false)
  assert.equal(first.calculation, true)
  assert.match(first.solution.work, /2 \+ 9 = 11/)
  assert.match(first.retry.problem.question, /next sum/)
  assert.equal(first.retry.probe, 'pointer')
  const second = await (
    await request('check', {
      ticket: first.retry.ticket,
      choice: first.retry.problem.options.indexOf('R − 1'),
      value: 9,
    })
  ).json()
  assert.equal(second.passed, true)
  const { history } = await (await request('state')).json()
  assert.deepEqual(
    history.map((a: { probe: string }) => a.probe),
    ['pointer', 'pointer'],
  )
  assert.equal(plan(p, history)[1].status, 'current')
})

test('regular and pointer checks have unambiguous answers in all languages and match the trace', () => {
  for (const lang of languages)
    for (let variant = 0; variant < 12; variant++) {
      for (const id of concepts) {
        const s = solution(id, variant, lang, 'core')
        assert.ok(s.work && s.method)
        assert.equal(
          grade(id, variant, problem(id, variant, lang).options.indexOf(s.method), s.value).passed,
          true,
        )
      }
      const q = problem('pair', variant, lang, 'pointer')
      const input = q.input.match(/\d+/g)!.map(Number)
      const target = input.pop()!
      const [first, second] = trace('pair', input, target)
      const choice = q.options.indexOf(first.action === 'left' ? 'L + 1' : 'R − 1')
      assert.ok(grade('pair', variant, choice, input[second.left] + input[second.right], 'pointer').passed)
    }
})

test('practice plans adapt to level, goal, prerequisites and failed evidence without changing passed lessons', () => {
  const beginner = plan({ ...p, level: 'beginner' }, [])
  const advanced = plan(p, [])
  assert.notEqual(advanced[0].activity, beginner[0].activity)
  assert.notEqual(advanced[1].activity, plan({ ...p, goal: 'practice' }, [])[1].activity)
  assert.deepEqual(
    beginner.map((m) => m.status),
    ['current', 'locked', 'locked'],
  )
  const attempt = {
    conceptId: 'pair',
    time: 3,
    decision: true,
    calculation: false,
    passed: false,
    probe: 'core',
  } as const
  assert.match(plan(p, [attempt])[0].activity, /value/i)
  assert.match(plan(p, [{ ...attempt, decision: false }])[0].activity, /method/i)
  const passed = { ...attempt, time: 2, passed: true, calculation: true }
  assert.deepEqual(
    plan(p, [attempt, passed]).map((m) => m.status),
    ['done', 'current', 'locked'],
  )
  assert.deepEqual(
    plan({ ...p, skill: 'web' }, [passed]).map((m) => m.status),
    ['current', 'locked', 'locked'],
  )
})

test('SQLite restart preserves independent check evidence, expired tickets are purged and deletion cascades', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'bharat-test-'))
  const file = join(dir, 'test.sqlite')
  let db = new Store(file)
  t.after(() => {
    db.close()
    rmSync(dir, { recursive: true, force: true })
  })
  await db.add('learner')
  await db.save('learner', p)
  const ticket = (await db.issue('learner', 'pair', 'pointer')).ticket
  const old = (await db.issue('learner', 'pair', 'core')).ticket
  db.database.prepare('UPDATE tickets SET created=0 WHERE id=?').run(old)
  db.close()
  db = new Store(file)
  assert.deepEqual(await db.profile('learner'), p)
  assert.equal(await db.check('learner', old, 1, 1), null)
  assert.equal((await db.check('learner', ticket, 0, 11))?.passed, true)
  await db.issue('learner', 'binary', 'core')
  assert.equal(db.database.prepare('SELECT id FROM tickets WHERE id=?').get(old), undefined)
  db.close()
  db = new Store(file)
  assert.equal((await db.history('learner'))[0].probe, 'pointer')
  assert.equal((await db.history('learner'))[0].passed, true)
  await db.remove('learner')
  assert.equal(await db.has('learner'), false)
  assert.equal(db.database.prepare('SELECT COUNT(*) AS n FROM tickets').get()?.n, 0)
  assert.deepEqual(await db.history('learner'), [])
})
