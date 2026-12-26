import type { Byline } from './library.ts'
export type Writer = Byline & { listed: boolean }
export interface Discussion {
  id: string
  title: string
  body: string
  category: string
  tags: string[]
  created: number
  writer: Writer
  likes: number
  liked: boolean
  count: number
  active: number
}
export interface Reply {
  id: string
  writer: Writer
  body: string
  created: number
}
export type Post = Discussion & { replies: Reply[] }
export type Alert = { id: string; event: string; name: string; path: string; created: number; seen: boolean }
export type Peer = Byline & { photo: string | null }
export type Contact = Peer & { unread: number; updated: number; preview: string }
export type Conversation = {
  peer: Peer
  blockedByMe: boolean
  allowed: boolean
  messages: { seq: number; id: string; sender: string; body: string; created: number; seen: number }[]
}
export type Description = { type: 'offer' | 'answer'; sdp: string }
export type RoomView = { host: boolean; peer: string; name: string; remote: Description | null }
export function byActivity(post: Discussion, now: number) {
  return (post.likes + 2 * post.count) / (1 + Math.max(0, now - post.active) / 86400000)
}
export function trending(posts: Discussion[]) {
  const authors = new Map<string, { writer: Writer; count: number }>()
  const tags = new Map<string, number>()
  for (const p of posts) {
    const key = p.writer.id
    authors.set(key, { writer: p.writer, count: 1 + (authors.get(key)?.count ?? 0) })
    for (const t of p.tags) tags.set(t, 1 + (tags.get(t) ?? 0))
  }
  return {
    authors: [...authors.values()].sort((a, b) => b.count - a.count).slice(0, 5),
    tags: [...tags].sort((a, b) => b[1] - a[1]).slice(0, 10),
  }
}
