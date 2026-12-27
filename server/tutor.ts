import { z } from 'zod'
import { tr, names, titles, type Concept, type Profile } from '../shared/course.ts'
import { lesson, focus, movementExample } from '../shared/lessons.ts'
import { feedback } from '../shared/contracts.ts'
import { deniesOrder } from './checks.ts'
import { phrase } from '../shared/notebookLabels.ts'
import type { Sarvam } from './sarvam.ts'

const verdict = z.enum(['met', 'missing', 'wrong'])
const judgment = z.strictObject({
  first: verdict,
  second: verdict,
  third: verdict,
  explanation: feedback.shape.explanation,
  nextQuestion: feedback.shape.nextQuestion,
})
const lessonOutput = z.strictObject({
  objective: z.string().trim().min(1).max(240),
  body: feedback.shape.explanation,
})
const hint = z.strictObject({ answer: feedback.shape.explanation })

function context(id: Concept, p: Profile) {
  const ref = lesson(id, p.language)
  const boundary =
    id === 'pair'
      ? ' With equal values the sum can stay the same. Moving L right cannot decrease it. Moving R left cannot increase it.'
      : ''
  return `Tutor in ${names[p.language]} for ${p.level} students. Use native script except code and conventional English terms. Topic: ${titles(p.language)[id]}. Study goal: ${focus(p)}. Trusted material: ${ref.body}${boundary} Prompt: ${ref.ask}`
}
export async function assess(ai: Sarvam, id: Concept, p: Profile, text: string, signal: AbortSignal) {
  const unit = lesson(id, p.language)
  const movement = id === 'pair' ? movementExample(p.language) : undefined
  const [first, second, third] = movement
    ? [
        'Requires sorted input. Claiming any order works is wrong.',
        'Moves L on a small sum or R on a large sum. Moving the other pointer or both is wrong.',
        'Explains why even the extreme partner cannot work.',
      ]
    : unit.criteria
  const system = `${context(id, p)}
Assess only studentExplanation, including code-mixed speech. Evaluate each criterion independently. Use met for a correct claim, wrong for a false claim, missing when the learner provides no evidence. If they state only the prerequisite and ask what comes next, mark first met and the others missing.
first: ${first}
second: ${second}
third: ${third}
In explanation address the student's actual reasoning in two short sentences. Only discuss a gap if a criterion is missing or wrong. If all are met, affirm the reasoning. In nextQuestion ask one targeted question. Do not invent a trace. Write both in ${names[p.language]}.`
  const { value: v, usage } = await ai.chat('assessment', judgment, system, { studentExplanation: text }, signal)
  const decisions = [v.first, v.second, v.third]
  const rejectsOrder = (id === 'pair' || id === 'binary') && deniesOrder(text)
  if (rejectsOrder) decisions[0] = 'wrong'
  const correctElements = unit.criteria.filter((_, i) => decisions[i] === 'met')
  const misconceptions = unit.criteria.filter((_, i) => decisions[i] === 'wrong')
  if (rejectsOrder) misconceptions[0] = tr(p.language)('The rule works for every array.')
  const evidenceStatus = misconceptions.length
    ? 'incorrect'
    : correctElements.length === 3
      ? 'correct'
      : correctElements.length
        ? 'partial'
        : 'confused'
  const result = feedback.parse({
    conceptId: id,
    studentClaims: [text],
    rubricCriteria: unit.criteria,
    correctElements,
    missingPrerequisites: unit.criteria.filter((_, i) => decisions[i] !== 'met'),
    misconceptions,
    // Keep the displayed and spoken guidance consistent with the order decision.
    ...(rejectsOrder && v.first !== 'wrong'
      ? {
          lessonRuleLabel: phrase(p.language, 'Lesson rule') ?? 'Lesson rule',
          explanation: unit.failure,
          nextQuestion: unit.nextQuestion,
        }
      : { explanation: v.explanation, nextQuestion: v.nextQuestion }),
    counterexample: movement && decisions[0] === 'met' ? movement.counterexample : unit.counterexample,
    evidenceStatus,
    recommendedAction:
      evidenceStatus === 'correct' ? 'practice' : evidenceStatus === 'confused' ? 'clarify' : 'review',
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
  if (/example|उदाहरण|मिसाल|உதாரண|எடுத்துக்கா|ఉదాహరణ|উদাহরণ|ઉદાહરણ|ಉದಾಹರಣ|ഉദാഹരണ|ਉਦਾਹਰ|ଉଦାହରଣ/i.test(text))
    return unit.counterexample
  if (/why|assum|order|sort|क्यों|क्रम|का\?|kyu|कशा|ஏன்|ఎందుకు|কেন|કેમ|શા માટે|ಏಕೆ|ಯಾಕೆ|എന്തുകൊണ്ട്|കാരണ|ਕਿਉਂ|କାହିଁକି/i.test(text))
    return unit.failure
  if (/how|step|कसे|कैसे|kaise|எப்படி|ఎలా|কীভাবে|কিভাবে|કેવી રીતે|ಹೇಗೆ|എങ്ങനെ|ਕਿਵੇਂ|କିପରି/i.test(text)) return unit.body
  return t('Practice hint · {question}').replace('{question}', unit.nextQuestion)
}
