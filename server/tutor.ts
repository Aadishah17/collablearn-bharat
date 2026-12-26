import { z } from 'zod'
import { tr, names, titles, type Concept, type Profile } from '../shared/course.ts'
import { lesson, focus, movementExample } from '../shared/lessons.ts'
import { feedback } from '../shared/contracts.ts'
import { Fault } from './fault.ts'
import type { Sarvam } from './sarvam.ts'

const judgment = z.strictObject({
  studentClaims: feedback.shape.studentClaims,
  met: z.array(z.int().min(0).max(2)).max(3),
  misconceptions: feedback.shape.misconceptions,
  explanation: feedback.shape.explanation,
  nextQuestion: feedback.shape.nextQuestion,
  evidenceStatus: feedback.shape.evidenceStatus,
})
const lessonOutput = z.strictObject({
  objective: z.string().trim().min(1).max(240),
  body: feedback.shape.explanation,
})
const hint = z.strictObject({ answer: feedback.shape.explanation })

function context(id: Concept, p: Profile) {
  const ref = lesson(id, p.language)
  return `Tutor in ${names[p.language]} for ${p.level} students. Use native script except code and conventional English terms. Topic: ${titles(p.language)[id]}. Study goal: ${focus(p)}. Trusted material: ${ref.body} Prompt: ${ref.ask}`
}
export async function assess(ai: Sarvam, id: Concept, p: Profile, text: string, signal: AbortSignal) {
  const unit = lesson(id, p.language)
  const movement = id === 'pair' ? movementExample(p.language) : undefined
  const system =
    context(id, p) +
    `
Evaluate only evidence in the learner’s explanation, including mixed language. Criteria in order (0-based): ${JSON.stringify(unit.criteria)}.
Quote at least one exact nonempty substring as studentClaims. Only list supported criterion indices in met. List specific incorrect claims in misconceptions. Identify missing assumptions and explain the most important gap in 2 sentences. Give a short Socratic nextQuestion about that gap, without solving a check. "correct" requires all three supported; "incorrect" means an explicit central false claim; "partial" means some correct reasoning; "confused" means irrelevant or unclear. A verified counterexample is supplied separately: ${unit.counterexample} Do not invent a trace.` +
    (movement
      ? ` If criterion 0 is met, focus on the pointer choice with this example instead: ${movement.counterexample}`
      : '')
  const { value: v, usage } = await ai.chat('assessment', judgment, system, { studentExplanation: text }, signal)
  const met = new Set(v.met)
  if (
    v.studentClaims.some((quote) => !text.includes(quote)) ||
    met.size !== v.met.length ||
    (v.evidenceStatus === 'correct' && (met.size !== 3 || v.misconceptions.length)) ||
    (v.evidenceStatus === 'incorrect' && !v.misconceptions.length)
  )
    throw new Fault(502, 'response')
  const result = feedback.parse({
    conceptId: id,
    studentClaims: v.studentClaims,
    rubricCriteria: unit.criteria,
    correctElements: unit.criteria.filter((_, i) => met.has(i)),
    missingPrerequisites: unit.criteria.filter((_, i) => !met.has(i)),
    misconceptions: v.misconceptions,
    explanation: v.explanation,
    counterexample: movement && met.has(0) ? movement.counterexample : unit.counterexample,
    nextQuestion: v.nextQuestion,
    evidenceStatus: v.evidenceStatus,
    recommendedAction:
      v.evidenceStatus === 'correct' ? 'practice' : v.evidenceStatus === 'confused' ? 'clarify' : 'review',
  })
  return { value: result, usage }
}
export async function generateLesson(ai: Sarvam, id: Concept, p: Profile, signal: AbortSignal) {
  const system =
    context(id, p) +
    ' Write one learning objective and a concise lesson of at most four sentences adapted to this level and goal. Stick to the trusted rule. Do not produce an algorithm trace or add exercises.'
  return (await ai.chat('lesson', lessonOutput, system, { topic: id }, signal)).value
}
export async function ask(ai: Sarvam, id: Concept, p: Profile, text: string, signal: AbortSignal) {
  const system =
    context(id, p) +
    ' Answer the question with a short reasoning hint. If it is unrelated, redirect to the topic. Never give the learner a final answer or execute code.'
  return (await ai.chat('hint', hint, system, { question: text }, signal)).value
}
export function demoHint(id: Concept, p: Profile, text: string) {
  const unit = lesson(id, p.language)
  const t = tr(p.language)
  if (/example|उदाहरण|मिसाल/i.test(text)) return unit.counterexample
  if (/why|assum|order|sort|क्यों|क्रम|का\?|kyu|कशा/i.test(text)) return unit.failure
  if (/how|step|कसे|कैसे|kaise/i.test(text)) return unit.body
  return t('Practice hint · ', 'अभ्यास संकेत · ', 'सरावासाठी सूचना · ') + unit.nextQuestion
}
