import type { Person } from './campus.ts'
export type Byline = Pick<Person, 'id' | 'name' | 'verified'>
export const categories = [
  'Programming',
  'Design',
  'Communication',
  'Data',
  'Mathematics',
  'Career',
  'Languages',
  'Other',
] as const
export interface Module {
  id: string
  title: string
  summary: string
  category: string
  tags: string[]
  source: string
  content: string
  author: Byline
  mine: boolean
  updated: number
  revision: number
  visibility: 'private' | 'link' | 'public'
}
export type CatalogItem = Omit<Module, 'content' | 'source'>
export function chapters(title: string, content: string) {
  const blocks = content.trim().split(/^# +/mu)
  return blocks.flatMap((text, i) => {
    if (!text.trim()) return []
    if (i === 0) return [{ title, body: text.trim() }]
    const [topic, ...lines] = text.split('\n')
    return [{ title: topic.trim() || title, body: lines.join('\n').trim() }]
  })
}
export function safeSource(value: string) {
  if (!value) return true
  try {
    const url = new URL(value)
    return (
      url.protocol === 'https:' &&
      ['pretextbook.org', 'runestone.academy', 'www.pretextbook.org'].includes(url.hostname) &&
      !url.port &&
      !url.username &&
      !url.password
    )
  } catch {
    return false
  }
}
export function parseTags(input: string) {
  return [
    ...new Set(
      input
        .split(',')
        .map((s) => s.trim().replace(/^#/, '').toLowerCase())
        .filter(Boolean),
    ),
  ]
}
