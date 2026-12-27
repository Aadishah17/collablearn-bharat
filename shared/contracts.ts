import { z } from 'zod'
import { concepts, languages } from './course.ts'

export const language = z.enum(languages)
export const conceptId = z.enum(concepts)
export const profile = z.strictObject({
  language,
  skill: z.enum(['dsa', 'python', 'web']),
  level: z.enum(['beginner', 'intermediate', 'advanced']),
  goal: z.enum(['basics', 'practice', 'interview']),
})
export const explanation = z.strictObject({ conceptId, text: z.string().trim().min(3).max(1200) })
export const answer = z.strictObject({
  ticket: z.uuid(),
  choice: z.int().min(0).max(2),
  value: z.int().min(-99999).max(99999),
})
const phrase = z.string().trim().min(1).max(300)
const points = z.array(phrase).max(5)
export const feedback = z.strictObject({
  conceptId,
  rubricCriteria: points.min(1),
  studentClaims: z.array(z.string().trim().min(1).max(1200)).min(1).max(4),
  correctElements: points,
  misconceptions: points,
  missingPrerequisites: points,
  lessonRuleLabel: phrase.optional(),
  explanation: z.string().trim().min(1).max(750),
  counterexample: phrase,
  nextQuestion: phrase,
  evidenceStatus: z.enum(['correct', 'partial', 'confused', 'incorrect']),
  recommendedAction: z.enum(['practice', 'review', 'clarify']),
})
export type Feedback = z.infer<typeof feedback>
