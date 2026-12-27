import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { guard, id, line, paragraph, required, signed, type Install, type Hub } from './hub.ts'
import { categories } from '../shared/library.ts'
import { levels, lengths, dayMs, midnight, openSlots, recommend, type Offer, type Slot } from '../shared/market.ts'
const amount = z.int().min(0).max(50000)
const skill = z
  .strictObject({
    kind: z.enum(['teach', 'learn']),
    title: line(70, 2),
    description: paragraph(500, 3),
    category: z.enum(categories),
    rate: amount,
    level: z.enum(levels),
  })
  .refine((s) => s.kind === 'teach' || s.rate === 0)
const wall = z.int().min(0).max(1440).multipleOf(15)
const hours = z
  .array(
    z.strictObject({ day: z.int().min(0).max(6), open: wall, close: wall }).refine((s) => s.close - s.open >= 30),
  )
  .max(7)
  .refine((rows) => new Set(rows.map((s) => s.day)).size === rows.length)
export const minutes = z.int().refine((x) => lengths.some((n) => x === n))
const offers =
  "SELECT l.*,m.name,m.verified,m.listed,EXISTS(SELECT 1 FROM weekly w WHERE w.member=l.author) available, (SELECT ROUND(AVG(r.rating),1) FROM reviews r JOIN sessions s ON s.id=r.session WHERE s.listing=l.id) rating,(SELECT COUNT(*) FROM reviews r JOIN sessions s ON s.id=r.session WHERE s.listing=l.id) reviews FROM listings l JOIN members m ON l.author=m.id AND m.blocked=0 WHERE (l.kind='learn' OR m.role!='learner') "
type Row = Omit<Offer, 'author' | 'mine'> & { name: string; author: string; verified: number }
function listing(row: Row, own?: string): Offer {
  const { author, name, verified, ...s } = row
  return {
    ...s,
    author: { id: author, name, verified: !!verified },
    available: !!s.available,
    listed: !!s.listed,
    mine: own === author,
  }
}
export function offer(h: Hub, key: string, member?: string) {
  return listing(required(h.one<Row>(offers + 'AND l.id=?', id.parse(key))), member)
}
function windows(h: Hub, user: string) {
  return h.all<Slot>('SELECT day,open,close FROM weekly WHERE member=? ORDER BY day', user)
}
function busy(h: Hub, user: string, start: number, end: number) {
  return h.all<{ start: number; end: number }>(
    `SELECT start,end FROM sessions WHERE (mentor=? OR student=?) AND (status='confirmed' OR (status='pending' AND start>?)) AND start<? AND end>?
 UNION ALL SELECT start,end FROM busy_times WHERE member=? AND start<? AND end>?`,
    user,
    user,
    Date.now(),
    end,
    start,
    user,
    end,
    start,
  )
}
export function slots(h: Hub, entry: Offer, member: string, date: string, duration: number) {
  const uid = entry.author.id
  guard(!entry.mine && entry.kind === 'teach' && !h.blocked(uid, member))
  const start = midnight(date),
    end = start + dayMs
  return openSlots(date, duration, windows(h, uid), [...busy(h, uid, start, end), ...busy(h, member, start, end)])
}
export const market: Install = (r, h, { store }) => {
  function update(user: string, role: string, body: unknown, key?: string) {
    const data = skill.parse(body)
    if (key) {
      const prev = required(h.one('SELECT author,kind FROM listings WHERE id=?', key))
      guard(prev.author === user && prev.kind === data.kind)
    }
    guard(data.kind === 'learn' || role !== 'learner')
    const args = [data.title, data.description, data.category, data.level, data.rate, Date.now()]
    const uid = key ?? randomUUID()
    const result = key
      ? h.run(
          'UPDATE OR IGNORE listings SET title=?,description=?,category=?,level=?,rate=?,updated=? WHERE id=?',
          ...args,
          key,
        )
      : h.run(
          'INSERT OR IGNORE INTO listings (id,author,kind,title,description,category,level,rate,updated) VALUES (?,?,?,?,?,?,?,?,?)',
          uid,
          user,
          data.kind,
          ...args,
        )
    guard(result, 409, 'conflict')
    return offer(h, uid, user)
  }
  function all(user?: string) {
    return h.all<Row>(offers + ' ORDER BY l.updated DESC LIMIT 500').map((x) => listing(x, user))
  }
  r.get('/listings', (_req, res) => res.json(all(res.locals.member?.id)))
  r.get('/listings/:id', (req, res) => res.json(offer(h, req.params.id, res.locals.member?.id)))
  r.get('/listings/:id/reviews', (req, res) => {
    const entry = offer(h, req.params.id)
    res.json(
      h.all(
        'SELECT r.body,r.rating,r.created FROM sessions s JOIN reviews r ON r.session=s.id WHERE s.listing=? ORDER BY r.created DESC LIMIT 50',
        entry.id,
      ),
    )
  })
  r.get('/recommendations', async (_req, res) => {
    const user = signed(res)
    const current = await store.profile(res.locals.guest)
    res.json(
      recommend(
        all(user.id).filter((x) => !h.blocked(user.id, x.author.id)),
        current?.skill,
      ),
    )
  })
  r.post('/listings', (req, res) => {
    const me = signed(res)
    res.status(201).json(update(me.id, me.role, req.body))
  })
  r.post('/listings/:id', (req, res) => {
    const me = signed(res)
    res.json(update(me.id, me.role, req.body, id.parse(req.params.id)))
  })
  r.delete('/listings/:id', (req, res) => {
    guard(h.run('DELETE FROM listings WHERE author=? AND id=?', signed(res).id, id.parse(req.params.id)))
    res.json({ deleted: true })
  })
  r.get('/hours', (_req, res) => {
    const user = signed(res).id
    res.json({
      hours: windows(h, user),
      blocks: h.all(
        'SELECT id,start,end,label FROM busy_times WHERE member=? AND end>? ORDER BY start',
        user,
        Date.now(),
      ),
    })
  })
  r.post('/hours', (req, res) => {
    const user = signed(res).id
    const data = z.strictObject({ hours }).parse(req.body)
    h.atomic(() => {
      h.run('DELETE FROM weekly WHERE member=?', user)
      for (const row of data.hours) h.run('INSERT INTO weekly VALUES(?,?,?,?)', user, row.day, row.open, row.close)
    })
    res.json(data)
  })
  r.post('/blocks', (req, res) => {
    const me = signed(res).id
    const { start, end, label } = z.strictObject({ start: z.int(), end: z.int(), label: line(80) }).parse(req.body)
    guard(
      start >= Date.now() && end > start && end - start <= dayMs * 31 && end < Date.now() + dayMs * 366,
      400,
      'invalid',
    )
    guard(!busy(h, me, start, end).length, 409, 'unavailable')
    const key = randomUUID()
    h.run('INSERT INTO busy_times VALUES(?,?,?,?,?)', key, me, start, end, label)
    res.status(201).json({ id: key })
  })
  r.delete('/blocks/:id', (req, res) => {
    guard(
      h.run('DELETE FROM busy_times WHERE id=? AND member=?', id.parse(req.params.id), signed(res).id),
      404,
      'not_found',
    )
    res.json({ deleted: true })
  })
  r.get('/slots/:id', (req, res) => {
    const me = signed(res).id
    const { date, minutes: n } = z
      .strictObject({ date: z.iso.date(), minutes: z.coerce.number().pipe(minutes) })
      .parse(req.query)
    res.json(slots(h, offer(h, req.params.id, me), me, date, n))
  })
}
