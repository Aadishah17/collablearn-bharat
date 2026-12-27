import type { Byline } from './library.ts'
export const levels = ['beginner', 'intermediate', 'advanced', 'expert'] as const
export const lengths = [30, 45, 60, 90] as const
export type Slot = { day: number; open: number; close: number }
export interface Block {
  id: string
  start: number
  end: number
  label: string
}
export interface Schedule {
  hours: Slot[]
  blocks: Block[]
}
export interface Offer {
  id: string
  kind: 'teach' | 'learn'
  title: string
  category: string
  rate: number
  level: (typeof levels)[number]
  description: string
  author: Byline
  listed: boolean
  available: boolean
  rating: number | null
  reviews: number
  mine: boolean
  reason?: string
}
export interface Session {
  id: string
  title: string
  listing: string | null
  mentor: string
  student: string
  mentorName: string
  studentName: string
  start: number
  end: number
  minutes: number
  objective: string
  fee: number
  status: 'pending' | 'confirmed' | 'declined' | 'cancelled' | 'completed'
  updated: number
}
export type Resource = { id: string; title: string; member: string; mime: string; created: number }
export type Thread = Session & {
  notes: { id: string; member: string; body: string; created: number }[]
  resources: Resource[]
  review: { rating: number; body: string } | null
}
export const minute = 60_000,
  dayMs = 1440 * minute
export function requestExpired(s: Session) {
  return s.status === 'pending' && s.start <= Date.now()
}
export function dateIST(stamp = Date.now()) {
  return new Date(stamp + 330 * minute).toISOString().slice(0, 10)
}
export function timeIST(stamp: number) {
  return new Date(stamp + 330 * minute).toISOString().slice(11, 16)
}
export function midnight(date: string) {
  return Date.parse(date + 'T00:00:00+05:30')
}
export function slotDay(start: number) {
  return new Date(start + 330 * minute).getUTCDay()
}
export function clockText(minutes: number) {
  return String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0')
}
export function price(rate: number, minutes: number) {
  return Math.round((rate * minutes) / 60)
}
export function overlap(start: number, end: number, busy: { start: number; end: number }[]) {
  return busy.some((b) => b.start < end && b.end > start)
}
export function openSlots(
  date: string,
  minutes: number,
  times: Slot[],
  busy: { start: number; end: number }[],
  now = Date.now(),
) {
  const base = midnight(date)
  if (!Number.isFinite(base) || base > now + 60 * dayMs || base + dayMs <= now) return []
  const shift = times.find((s) => s.day === slotDay(base))
  const available: number[] = []
  if (shift)
    for (let t = shift.open; t + minutes <= shift.close; t += 30) {
      const a = base + t * minute,
        b = a + minutes * minute
      if (a > now && !overlap(a, b, busy)) available.push(a)
    }
  return available
}
export function recommend(items: Offer[], skill?: string) {
  const goals = items.filter((s) => s.mine && s.kind === 'learn')
  const normalize = (s: string) =>
    s
      .normalize('NFKC')
      .toLowerCase()
      .split(/[^\p{L}\p{M}\p{N}+#]+/u)
      .filter(Boolean)
  const words = new Set(goals.flatMap((x) => normalize(x.title)))
  const focus = normalize(skill ?? '')
  return items
    .filter((s) => s.kind === 'teach' && !s.mine)
    .map((s) => {
      const name = normalize(s.title)
      const keyword = name.find((v) => words.has(v)),
        related = goals.some((g) => g.category === s.category),
        plan = focus.some((v) => name.includes(v))
      const score =
        (keyword ? 10 : 0) +
        (plan ? 6 : 0) +
        (related ? 3 : 0) +
        (s.available ? 2 : 0) +
        (s.author.verified ? 1 : 0) +
        (s.rating ?? 0) / 5
      const reason = keyword
        ? 'Learning goal · ' + keyword
        : plan
          ? 'Current classroom'
          : related
            ? 'Related category'
            : s.available
              ? 'Offers weekly sessions'
              : 'Explore a new skill'
      return { ...s, score, reason }
    })
    .sort((a, b) => b.score - a.score || a.title.localeCompare(b.title))
}
