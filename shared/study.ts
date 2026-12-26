import { type Concept, type Lang, type Profile, type Skill, paths, titles, tr } from './course.ts'
import { lesson } from './lessons.ts'
export interface PlanInput {
  topic: string
  level: Profile['level']
  hours: number
  weeks: number
  goal: string
  language: Lang
}
export interface Phase {
  title: string
  objective: string
  body: string
  practice: string
  reflection: string
  pitfall: string
  concept?: Concept
  evidence: string
}
export interface Roadmap extends PlanInput {
  id: string
  created: number
  source: 'local' | 'template' | 'sarvam'
  notes: string
  steps: Phase[]
}
export interface Advice {
  source: 'local' | 'sarvam'
  answer: string
  question: string
  next: number
}
export function course(topic: string): Skill | undefined {
  const key = topic.trim().toLowerCase()
  if (['dsa', 'algorithms', 'data structures and algorithms', 'data structures & algorithms'].includes(key))
    return 'dsa'
  if (['python', 'python 3'].includes(key)) return 'python'
  if (['web', 'web development', 'html and css'].includes(key)) return 'web'
}
export function classroomPhase(c: Concept, l: Lang): Phase {
  const unit = lesson(c, l)
  return {
    concept: c,
    title: titles(l)[c],
    objective: unit.objective,
    body: unit.body,
    practice: unit.ask,
    reflection: unit.nextQuestion,
    pitfall: unit.failure + ' ' + unit.counterexample,
    evidence: '',
  }
}
export function localPlan(input: PlanInput): Pick<Roadmap, 'source' | 'steps'> {
  const { topic, goal, level, language: l } = input
  const skill = course(topic)
  if (skill) return { source: 'local', steps: paths[skill].map((c) => classroomPhase(c, l)) }
  const t = tr(l)
  const action =
    level === 'beginner'
      ? 'Copy a worked example by hand.'
      : level === 'intermediate'
        ? 'Rebuild an example from memory.'
        : 'Pick two competing approaches. Defend one under a deadline.'
  const steps = [
    {
      title: t('Build foundations'),
      objective: 'Find a starting point for ' + topic,
      body: `Choose a short example of ${topic}. ${action} Mark the first step you cannot explain.`,
      practice: `Describe what you saw, what you tried and what changed. Keep a baseline for “${goal}”.`,
      reflection: 'Which choice made the biggest difference?',
      pitfall: 'Watching a demonstration is easy to confuse with doing the work. Try it once without the guide.',
    },
    {
      title: t('Daily practice'),
      objective: 'Repeat one difficult step',
      body: `Practise the same ${topic} task twice. Change one condition on the second run and compare the results.`,
      practice: 'Save two samples and write down one change a peer can check.',
      reflection: 'Did the change affect the result as expected?',
      pitfall: 'Changing too many things together makes it hard to tell what helped.',
    },
    {
      title: t('Review'),
      objective: 'Demonstrate progress toward ' + goal,
      body: `Make a small independent example of ${topic}. Compare it with your baseline and invite one peer to test it.`,
      practice: 'Collect a concrete observation and revise your example.',
      reflection: 'What would you do differently next time?',
      pitfall: 'Ask for a specific observation instead of a general score.',
    },
  ]
  return { source: 'template', steps: steps.map((step) => ({ ...step, evidence: '' })) }
}
export function progress(p: Roadmap) {
  const count = p.steps.filter((s) => s.evidence).length
  const next = p.steps.findIndex((s) => !s.evidence)
  return { count, next, percent: Math.round((count * 100) / p.steps.length), total: p.hours * p.weeks }
}
export function weeksFor(p: Roadmap, index: number) {
  const start = 1 + Math.floor((index * p.weeks) / p.steps.length)
  const end = Math.floor(((index + 1) * p.weeks) / p.steps.length)
  return end <= start ? String(start) : start + '–' + end
}
// Spreadsheet programs can treat a user-provided cell as a formula even inside quotes.
export function csvText(rows: string[][]) {
  return rows
    .map((row) =>
      row
        .map((cell) => '"' + (/^[\s\uFEFF]*[+\-=@]/.test(cell) ? "'" : '') + cell.replaceAll('"', '""') + '"')
        .join(','),
    )
    .join('\r\n')
}
