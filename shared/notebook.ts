import { type Lang, type Concept, type Skill, paths, titles, tr } from './course.ts'
import { lesson } from './lessons.ts'

export const materialTypes = ['text', 'pdf', 'png', 'audio', 'lesson', 'module', 'note'] as const
export const activities = [
  'ask',
  'summary',
  'guide',
  'cards',
  'quiz',
  'map',
  'audio',
  'slides',
  'table',
  'visual',
  'faq',
] as const
export type Activity = (typeof activities)[number]
export interface SourceDraft {
  title: string
  text: string
  kind: (typeof materialTypes)[number]
}
export interface Source extends SourceDraft {
  id: string
  revision: number
  created: number
}
export type Selected = Pick<Source, 'id' | 'revision'>
export type Reference = Selected & { start: number; end: number; quote: string; passage: number }
export type Point = { claim?: string; heading: string; text: string; question: string; ref: Reference }
export interface Recall {
  prompt: string
  alternatives: string[]
  attempt?: { passed: boolean; expected: string; answer: string }
}
export interface Entry {
  id: string
  kind: Activity
  question: string
  language: Lang
  explain?: true
  mode: 'demo' | 'live' | 'rule'
  aiQuestion?: true
  created: number
  points: Point[]
  selected: Selected[]
  questions: Recall[]
}
export interface Memo {
  id: string
  title: string
  body: string
  entry: string | null
  revision: number
  updated: number
}
export interface Book {
  id: string
  title: string
  language: Lang
  starred: boolean
  created: number
  updated: number
  sourceCount: number
  noteCount: number
}
export interface Notebook extends Book {
  sources: Source[]
  notes: Memo[]
  entries: Entry[]
  share?: { id: string; selected: Selected[] }
}
export interface Reader {
  title: string
  language: Lang
  sources: SourceDraft[]
}
export function excerpt(s: Source, ref: Reference) {
  return (
    s.id === ref.id &&
    s.revision === ref.revision &&
    ref.start >= 0 &&
    ref.end > ref.start &&
    s.text.slice(ref.start, ref.end) === ref.quote
  )
}
export function selectSources(items: Source[]) {
  return items.map(({ id, revision }) => ({ id, revision }))
}
export function lessonSources(id: Concept, l: Lang): SourceDraft[] {
  const unit = lesson(id, l)
  return [
    { title: titles(l)[id], kind: 'lesson', text: unit.body },
    { title: tr(l)('Review'), kind: 'lesson', text: unit.failure },
    { title: tr(l)('Classroom'), kind: 'lesson', text: unit.counterexample + '\n' + unit.objective },
  ]
}
export function starter(skill: Skill, l: Lang) {
  return { title: titles(l)[paths[skill][0]], language: l, sources: lessonSources(paths[skill][0], l) }
}
// Sources may arrive via a shared notebook. Keep their markup inert in exported study sheets.
function literal(text: string) {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replace(/[\\`*_[\]!#|~]/gu, '\\$&')
}
export function toMarkdown(b: Notebook, entry: Entry) {
  const refs = entry.points.map(
    (p, i) =>
      '[' +
      (i + 1) +
      '] ' +
      literal(b.sources.find((s) => s.id === p.ref.id)?.title ?? '') +
      ' · ' +
      p.ref.passage +
      '\n> ' +
      literal(p.ref.quote).replaceAll('\n', '\n> '),
  )
  return [
    '# ' + literal(b.title),
    literal(entry.question || entry.kind),
    entry.mode === 'rule'
      ? entry.aiQuestion
        ? 'Lesson rule · Sarvam 105B follow-up'
        : 'Lesson rule · Local follow-up'
      : entry.mode === 'live'
        ? 'Sarvam 105B'
        : 'Local demo',
    ...entry.points.map(
      (p, i) => '## ' + [p.heading, p.text, p.question].map(literal).join('\n') + ' [' + (i + 1) + ']',
    ),
    '---',
    ...refs,
  ].join('\n\n')
}
