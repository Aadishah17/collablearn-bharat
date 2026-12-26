import { tr, type Lang } from './i18n.ts'
export { tr, names, languages, type Lang } from './i18n.ts'
export const paths = {
  dsa: ['pair', 'binary', 'sort'],
  python: ['range', 'lists', 'loops'],
  web: ['html', 'css', 'events'],
} as const
export type Skill = keyof typeof paths
export interface RecallCard {
  passage: number
  excerpt: string
  gap: string
}
// Use the same boundaries for verifying, highlighting and hiding source terms.
export function termParts(text: string, term: string) {
  const word = /[\p{L}\p{N}\p{M}_\u200c\u200d]/u
  const parts: string[] = []
  let from = 0
  for (let i = text.indexOf(term); term && i !== -1; i = text.indexOf(term, Math.max(from, i + 1))) {
    if (word.test(text[i - 1] ?? '') || word.test(text[i + term.length] ?? '')) continue
    parts.push(text.slice(from, i))
    from = i + term.length
  }
  return [...parts, text.slice(from)]
}
export function passages(text: string) {
  return text
    .split(/\n+|(?<=[.!?।])\s+/u)
    .map((s) => s.trim())
    .filter(Boolean)
}
export type Concept = (typeof paths)[Skill][number]
export const concepts = [...paths.dsa, ...paths.python, ...paths.web] as const
export interface Profile {
  language: Lang
  skill: Skill
  level: 'beginner' | 'intermediate' | 'advanced'
  goal: 'basics' | 'interview' | 'practice'
}
export type Evidence = { conceptId: Concept; passed: boolean }
export type Probe = 'core' | 'pointer'
export type Attempt = Evidence & { time: number; decision: boolean; calculation: boolean; probe: Probe }
export interface Solution {
  method: string
  value: number
  work: string
}
export interface State {
  campus?: import('./campus.ts').CampusInfo
  mode: 'demo' | 'live'
  profile: Profile | null
  history: Attempt[]
}
export interface Check {
  question: string
  input: string
  options: string[]
}
export interface Invite {
  id: string
  conceptId: Concept
  language: Lang
  created: number
  canRevoke: boolean
}
export interface PeerAttempt {
  choice: number
  value: number
  text: string | null
  passed: boolean
  decision: boolean
  calculation: boolean
}
export interface Challenge extends Invite {
  rubric: string[]
  problem: Check
  mine: PeerAttempt | null
  others: PeerAttempt[]
}
export function nextConcept(skill: Skill, history: Evidence[]) {
  return paths[skill].find((id) => !history.some((a) => a.conceptId === id && a.passed))
}
export function prerequisite(skill: Skill, concept: Concept, history: Evidence[]) {
  const path: readonly Concept[] = paths[skill]
  return path.slice(0, path.indexOf(concept)).find((id) => !history.some((a) => a.conceptId === id && a.passed))
}
export function titles(l: Lang) {
  const t = tr(l)
  return {
    pair: t('Two pointers'),
    binary: t('Binary search'),
    sort: t('Bubble sort'),
    range: 'range()',
    lists: t('List indexing'),
    loops: t('Loop accumulators'),
    html: t('Semantic HTML'),
    css: t('The CSS box model'),
    events: t('Click events'),
  }
}
export function pairLesson(l: Lang) {
  const t = tr(l)
  return {
    objective: t('Find two values that add up to a target without checking every pair.'),
    body: t(
      'Start at opposite ends of an ascending array. If the sum is too small, even the largest partner cannot help the left value. Move L right. If it is too large, move R left.',
    ),
    ask: t('When is it safe to discard one end? Why?'),
    criteria: [t('Order of values'), t('Choice of pointer'), t('Reason for eliminating a value')],
    failure: t(
      'The array must be sorted in ascending order for this pair-sum rule. Without that order, a pointer can skip a valid pair.',
    ),
    counterexample: t('In [4, 1, 5, 3], the search for 6 drops 5 before it meets 1.'),
    nextQuestion: t('How could you put the values in an order where each move is safe?'),
  }
}
