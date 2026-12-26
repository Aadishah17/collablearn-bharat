import test from 'node:test'
import assert from 'node:assert/strict'
import { trace, example, parseArray } from '../shared/trace.ts'
import { grade, problem } from '../server/checks.ts'
import { nextConcept } from '../shared/course.ts'
import { demoAssess } from '../server/demo.ts'

test('a real counterexample misses a valid pair, sorting repairs it', () => {
  const input = [4, 1, 5, 3]
  const frames = trace('pair', input, 6)
  assert.deepEqual(
    frames.map((f) => f.action),
    ['right', 'right', 'left', 'miss'],
  )
  assert.deepEqual(frames.at(-1)?.witness, [1, 2])
  assert.deepEqual(trace('pair', [1, 3, 4, 5], 6).at(-1)?.action, 'found')
  assert.deepEqual(trace('pair', input, 6), frames)
  assert.deepEqual(input, [4, 1, 5, 3])
})

test('binary search shrinks bounds and sort snapshots do not mutate input', () => {
  assert.equal(trace('binary', [1, 3, 6, 7, 8], 8).at(-1)?.mid, 4)
  assert.equal(trace('binary', [2, 4], 3).at(-1)?.action, 'miss')
  const input = [3, -2, 3, 1]
  const frames = trace('sort', input, 0)
  assert.deepEqual(frames.at(-1)?.values, [-2, 1, 3, 3])
  assert.deepEqual(frames[0].values, input)
  assert.deepEqual(input, [3, -2, 3, 1])
  assert.equal(example.pair.values.length >= 5, true)
})

test('bounded array parser rejects blanks, decimals, oversized inputs and ignores no tokens', () => {
  for (const raw of ['1', '1,,2', '1,2,', '1.5,2', '1,12345', Array(14).fill(1).join(',')])
    assert.equal(parseArray(raw), null)
  assert.deepEqual(parseArray(' -3, 0, 10 '), [-3, 0, 10])
  assert.deepEqual(parseArray(' −३, ०, 1०, ९९९ '), [-3, 0, 10, 999])
  for (const raw of ['१, १e२', '१, २.५', '१, १०००', '३, ४, ']) assert.equal(parseArray(raw), null)
})

test('misconception in Marathi is evidence of a gap, never mastery', () => {
  const assessment = demoAssess('pair', 'mr', 'दोन पॉइंटर्स कोणत्याही array वर चालतात.')
  assert.equal(assessment.evidenceStatus, 'incorrect')
  assert.ok(assessment.missingPrerequisites.length)
  assert.equal(nextConcept('dsa', []), 'pair')
  assert.equal(nextConcept('dsa', [{ conceptId: 'pair', passed: false }]), 'pair')
  assert.equal(nextConcept('dsa', [{ conceptId: 'pair', passed: true }]), 'binary')
})

test('server requires both a correct decision and a computed value', () => {
  const p = problem('pair', 0, 'mr')
  assert.equal(p.options.length, 3)
  assert.equal('answer' in p, false)
  assert.equal(grade('pair', 0, 1, 1).passed, true)
  assert.equal(grade('pair', 0, 0, 1).passed, false)
  assert.equal(grade('pair', 0, 1, 2).passed, false)
})
