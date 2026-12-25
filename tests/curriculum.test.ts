import test from 'node:test'
import assert from 'node:assert/strict'
import { concepts, languages, paths, nextConcept, type Skill, type Evidence } from '../shared/course.ts'
import { lesson, sampleClaim } from '../shared/lessons.ts'
import { grade, problem } from '../server/checks.ts'
import { demoAssess } from '../server/demo.ts'
import { trace } from '../shared/trace.ts'

test('all tracks have localized teaching material and independent, unambiguous checks', () => {
  for (const skill of Object.keys(paths) as Skill[]) {
    const completed: Evidence[] = []
    for (const id of paths[skill]) {
      assert.equal(nextConcept(skill, completed), id)
      completed.push({ conceptId: id, passed: true })
    }
    assert.equal(nextConcept(skill, completed), undefined)
  }
  for (const concept of concepts) {
    for (const l of languages) {
      const unit = lesson(concept, l)
      assert.ok(unit.objective && unit.nextQuestion && unit.counterexample && unit.ask)
      assert.equal(unit.criteria.length, 3)
      const assessment = demoAssess(concept, l, 'I need help')
      assert.equal(assessment.conceptId, concept)
      assert.equal(assessment.evidenceStatus, 'confused')
      assert.deepEqual(assessment.correctElements, [])
      for (const k of [0, 1, 2, 3, 4, 8, 25]) {
        const p = problem(concept, k, l)
        assert.ok(p.input && p.question)
        assert.equal(new Set(p.options).size, 3)
        assert.equal('value' in p, false)
        assert.notEqual(p.input, problem(concept, k + 1, l).input)
        let passes = 0
        for (let n = -1; n <= 250; n++) for (let c = 0; c < 3; c++) if (grade(concept, k, c, n).passed) passes++
        assert.equal(passes, 1, concept)
      }
    }
  }
})

test('sorted searches and sorting agree with exhaustive oracles across duplicates and negative numbers', () => {
  for (let i = 0; i < 256; i++) {
    const a = [0, 1, 2, 3].map((k) => ((i >> (2 * k)) & 3) - 2)
    const ordered = [...a].sort((x, y) => x - y)
    assert.deepEqual(trace('sort', a, 0).at(-1)?.values, ordered)
    for (let target = -5; target <= 4; target++) {
      const pair = ordered.some((x, j) => ordered.slice(j + 1).includes(target - x))
      assert.equal(trace('pair', ordered, target).at(-1)?.action === 'found', pair)
      assert.equal(trace('binary', ordered, target).at(-1)?.action === 'found', ordered.includes(target))
    }
  }
})

test('demo recognizes Hinglish and does not treat an unsorted array as a sorted one', () => {
  for (const text of [
    'two pointer kisi bhi array pe chalta hai',
    'array sorted hona zaroori nahi hai',
    'unsorted array also works',
    'कोणत्याही क्रमात चालते',
    'हर array में चलता है',
  ]) {
    assert.equal(demoAssess('pair', 'en', text).evidenceStatus, 'incorrect', text)
  }
  assert.notEqual(demoAssess('pair', 'en', 'unsorted').evidenceStatus, 'correct')
  assert.notEqual(
    demoAssess('pair', 'en', 'It does not work on any array, it needs sorted values').evidenceStatus,
    'incorrect',
  )
})

test('every demo explanation sample has localized remedial feedback', () => {
  for (const id of concepts)
    for (const l of languages) {
      const r = demoAssess(id, l, sampleClaim(id, l))
      assert.equal(r.evidenceStatus, 'incorrect', id + ' ' + l)
      assert.ok(r.misconceptions.length)
      assert.ok(r.missingPrerequisites.length)
      assert.equal(r.explanation, lesson(id, l).failure)
    }
})

test('wrong direction invalidates a pointer claim even when it includes rubric vocabulary', () => {
  for (const text of [
    'Use a sorted array and move right pointer when the sum is too low, even for the largest.',
    'Sorted array mein sum low ho to right ko move karo, largest hata do.',
    'चढत्या क्रमात बेरीज कमी असेल तर मोठा उजवा पॉइंटर सरकवा.',
    'बढ़ते क्रम में योग कम हो तो दाएँ वाला हटाएँ।',
  ]) {
    const r = demoAssess('pair', 'en', text)
    assert.equal(r.evidenceStatus, 'incorrect', text)
    assert.equal(r.correctElements.includes('Choice of pointer'), false)
    assert.match(r.misconceptions[0], /wrong|direction/i)
  }
})
