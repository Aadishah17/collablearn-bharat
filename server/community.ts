import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { guard, id, line, paragraph, required, signed, type Install } from './hub.ts'
import { categories } from '../shared/library.ts'
import { canManage } from '../shared/campus.ts'
const draft = z.strictObject({
  title: line(112, 4),
  body: paragraph(3000, 4),
  category: z.enum(categories),
  tags: z.array(line(28)).max(6),
})
const author = 'm.id author,m.name,m.verified,m.listed'
type Author = { author: string; name: string; verified: number; listed: number }
function by<T extends Author>(row: T) {
  const { author: id, name, verified, listed, ...rest } = row
  return { ...rest, writer: { id, name, verified: !!verified, listed: !!listed } }
}
type Row = Author & { id: string; tags: string; liked: number }
function encode(row: Row) {
  return { ...by(row), tags: JSON.parse(row.tags), liked: !!row.liked }
}
const query = `SELECT p.id,p.title,p.category,p.tags,p.body,p.created,${author},
 (SELECT count(*) FROM likes WHERE post=p.id) likes,
 EXISTS(SELECT 1 FROM likes WHERE post=p.id AND member=?) liked,
 (SELECT count(*) FROM replies r JOIN members u ON u.id=r.author AND u.blocked=0 WHERE r.post=p.id) count,
 COALESCE((SELECT max(created) FROM replies WHERE post=p.id),p.created) active
 FROM posts p JOIN members m ON m.id=p.author AND m.blocked=0`
export const community: Install = (r, h) => {
  function post(key: string, me?: string) {
    const row = required(h.one<Row>(query + ' WHERE p.id=?', me ?? '', id.parse(key)))
    return encode(row)
  }
  r.get('/posts', (_req, res) =>
    res.json(h.all<Row>(query + ' ORDER BY p.created DESC LIMIT 200', res.locals.member?.id ?? '').map(encode)),
  )
  r.get('/posts/:id', (req, res) => {
    const item = post(req.params.id, res.locals.member?.id)
    const replies = h
      .all<Author>(
        `SELECT r.id,r.body,r.created,${author} FROM replies r JOIN members m ON m.id=r.author AND m.blocked=0 WHERE r.post=? ORDER BY r.created`,
        item.id,
      )
      .map(by)
    res.json({ ...item, replies })
  })
  r.post('/posts', (req, res) => {
    const me = signed(res)
    const data = draft.parse(req.body)
    const key = randomUUID()
    h.run(
      'INSERT INTO posts VALUES(?,?,?,?,?,?,?)',
      key,
      me.id,
      data.title,
      data.body,
      data.category,
      JSON.stringify([...new Set(data.tags)]),
      Date.now(),
    )
    res.status(201).json(post(key, me.id))
  })
  r.delete('/posts/:id', (req, res) => {
    const me = signed(res)
    guard(
      h.run(
        'DELETE FROM posts WHERE id=? AND (author=? OR ?=1)',
        id.parse(req.params.id),
        me.id,
        Number(canManage(me.role)),
      ),
    )
    res.json({ deleted: true })
  })
  r.post('/posts/:id/like', (req, res) => {
    const me = signed(res).id
    const item = post(req.params.id, me)
    const { liked } = z.strictObject({ liked: z.boolean() }).parse(req.body)
    if (liked) {
      if (h.run('INSERT OR IGNORE INTO likes VALUES(?,?,?)', item.id, me, Date.now()))
        h.notify(item.writer.id, me, 'liked your discussion', '/post/' + item.id)
    } else h.run('DELETE FROM likes WHERE post=? AND member=?', item.id, me)
    res.json(post(item.id, me))
  })
  r.post('/posts/:id/replies', (req, res) => {
    const me = signed(res).id
    const item = post(req.params.id, me)
    const { body } = z.strictObject({ body: paragraph(1500) }).parse(req.body)
    const key = randomUUID()
    h.run('INSERT INTO replies VALUES(?,?,?,?,?)', key, item.id, me, body, Date.now())
    h.notify(item.writer.id, me, 'replied to your discussion', '/post/' + item.id)
    res.status(201).json({ id: key })
  })
  r.delete('/posts/:id/replies/:reply', (req, res) => {
    const me = signed(res)
    guard(
      h.run(
        'DELETE FROM replies WHERE id=? AND post=? AND (author=? OR ?=1)',
        id.parse(req.params.reply),
        id.parse(req.params.id),
        me.id,
        Number(canManage(me.role)),
      ),
    )
    res.json({ deleted: true })
  })
  r.post('/posts/:id/report', (req, res) => {
    const me = signed(res).id
    const item = post(req.params.id, me)
    const { reason } = z.strictObject({ reason: paragraph(360, 3) }).parse(req.body)
    guard(
      h.run(
        'INSERT OR IGNORE INTO reports(id,post,member,reason,created) VALUES(?,?,?,?,?)',
        randomUUID(),
        item.id,
        me,
        reason,
        Date.now(),
      ),
      409,
      'conflict',
    )
    res.status(201).json({ received: true })
  })
  r.get('/notices', (_req, res) => {
    const items = h.all(
      'SELECT n.id,n.event,m.name,n.path,n.created,n.seen FROM notices n JOIN members m ON n.actor=m.id AND m.blocked=0 WHERE n.member=? ORDER BY n.created DESC LIMIT 80',
      signed(res).id,
    )
    res.json(items.map((x) => ({ ...x, seen: !!x.seen })))
  })
  r.post('/notices', (_req, res) => {
    h.run('UPDATE notices SET seen=1 WHERE member=?', signed(res).id)
    res.json({ updated: true })
  })
  r.get('/people', (_req, res) => {
    const people = h.all(
      'SELECT id,name,bio,role,verified,allowMessages FROM members WHERE listed=1 AND blocked=0 ORDER BY name COLLATE NOCASE LIMIT 300',
    )
    res.json(people.map((p) => ({ ...p, verified: !!p.verified, allowMessages: !!p.allowMessages })))
  })
}
