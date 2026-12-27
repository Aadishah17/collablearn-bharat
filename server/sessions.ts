import { randomUUID } from 'node:crypto'
import { Buffer } from 'node:buffer'
import { z } from 'zod'
import express from 'express'
import { guard, id, line, paragraph, required, signed, type Install, type Hub } from './hub.ts'
import { minutes, offer, slots } from './market.ts'
import { scan, extractText } from './notes.ts'
import { dateIST, minute, price, requestExpired, type Session } from '../shared/market.ts'
const sessionSql =
  'SELECT s.*,m.name mentorName,u.name studentName FROM sessions s JOIN members m ON m.id=s.mentor JOIN members u ON u.id=s.student WHERE (student=? OR mentor=?)'
const application = z.strictObject({
  listing: id,
  start: z.int().min(0).max(4102444800000),
  minutes,
  objective: paragraph(500, 4),
  quote: z.int().min(0).optional(),
})
const decision = z.strictObject({ status: z.enum(['confirmed', 'declined', 'cancelled', 'completed']) })
function threadOpen(s: Session) {
  return s.status === 'confirmed' || s.status === 'completed'
}
function load(h: Hub, key: unknown, me: string, editable = false) {
  const s = required(h.one<Session>(sessionSql + ' AND s.id=?', me, me, id.parse(key)))
  if (editable) {
    guard(threadOpen(s), 409, 'conflict')
    guard(!h.blocked(s.student, s.mentor), 403, 'blocked')
  }
  return s
}
export const sessions: Install = (r, h) => {
  function alert(s: Session, me: string, event: string) {
    h.notify(s.student === me ? s.mentor : s.student, me, event, '/skill-sessions/' + s.id)
  }
  r.get('/sessions', (_req, res) => {
    const me = signed(res).id
    res.json(h.all(sessionSql + ' ORDER BY s.start DESC', me, me))
  })
  r.get('/sessions/:id', (req, res) => {
    const s = load(h, req.params.id, signed(res).id)
    if (!threadOpen(s)) return res.json({ ...s, notes: [], resources: [], review: null })
    const notes = h.all('SELECT id,member,body,created FROM session_notes WHERE session=? ORDER BY created', s.id)
    const resources = h.all(
      'SELECT id,title,member,mime,created FROM resources WHERE session=? ORDER BY created',
      s.id,
    )
    const review = h.one('SELECT rating,body FROM reviews WHERE session=?', s.id) ?? null
    res.json({ ...s, notes, resources, review })
  })
  r.post('/sessions', (req, res) => {
    const me = signed(res).id
    const data = application.parse(req.body)
    const entry = offer(h, data.listing, me)
    const key = randomUUID()
    const fee = price(entry.rate, data.minutes)
    guard(data.quote === undefined || fee === data.quote, 409, 'conflict')
    h.atomic(() => {
      const times = slots(h, entry, me, dateIST(data.start), data.minutes)
      guard(times.includes(data.start), 409, 'unavailable')
      guard(
        Number(
          h.one("SELECT COUNT(*) n FROM sessions WHERE student=? AND status='pending' AND start>?", me, Date.now())
            ?.n,
        ) < 12,
        409,
        'full',
      )
      h.run(
        'INSERT INTO sessions(id,listing,title,mentor,student,start,end,minutes,objective,fee,updated) VALUES(?,?,?,?,?,?,?,?,?,?,?)',
        key,
        entry.id,
        entry.title,
        entry.author.id,
        me,
        data.start,
        data.start + data.minutes * minute,
        data.minutes,
        data.objective,
        fee,
        Date.now(),
      )
      alert(load(h, key, me), me, 'requested a session')
    })
    res.status(201).json(load(h, key, me))
  })
  r.post('/sessions/:id', (req, res) => {
    const me = signed(res).id
    const s = load(h, req.params.id, me)
    const { status } = decision.parse(req.body)
    if (status !== 'cancelled') guard(s.mentor === me)
    guard(!requestExpired(s), 409, 'conflict')
    if (status === 'completed') guard(s.status === 'confirmed' && s.end <= Date.now(), 409, 'conflict')
    else if (status === 'cancelled')
      guard(s.status === 'pending' || (s.status === 'confirmed' && s.end > Date.now()), 409, 'conflict')
    else
      guard(s.status === 'pending' && (status === 'declined' || !h.blocked(s.student, s.mentor)), 409, 'conflict')
    guard(
      h.run('UPDATE sessions SET updated=?,status=? WHERE id=? AND status=?', Date.now(), status, s.id, s.status),
      409,
      'conflict',
    )
    alert(s, me, status + ' a session')
    res.json(load(h, s.id, me))
  })
  r.post('/sessions/:id/review', (req, res) => {
    const me = signed(res).id
    const s = load(h, req.params.id, me)
    guard(s.student === me)
    guard(s.status === 'completed', 409, 'conflict')
    const { rating, body } = z
      .strictObject({ rating: z.int().min(1).max(5), body: paragraph(500, 3) })
      .parse(req.body)
    guard(h.run('INSERT OR IGNORE INTO reviews VALUES(?,?,?,?)', s.id, rating, body, Date.now()), 409, 'conflict')
    alert(s, me, 'reviewed your session')
    res.status(201).json({ rating, body })
  })
  r.post('/sessions/:id/notes', (req, res) => {
    const me = signed(res).id
    const s = load(h, req.params.id, me, true)
    const { body } = z.strictObject({ body: paragraph(1500) }).parse(req.body)
    const key = randomUUID()
    h.run('INSERT INTO session_notes VALUES(?,?,?,?,?)', key, s.id, me, body, Date.now())
    alert(s, me, 'added a session note')
    res.status(201).json({ id: key })
  })
  const path = '/sessions/:id/resources'
  r.post(
    path,
    express.raw({ type: 'text/plain', limit: '16kb', inflate: false }),
    express.raw({ type: 'image/png', limit: '1mb', inflate: false }),
    async (req, res) => {
      const me = signed(res).id
      const s = load(h, req.params.id, me, true)
      guard(req.get('X-Consent') === 'yes', 403, 'consent')
      const title = line(96).parse(req.query.title)
      const mime = req.is('image/png') ? 'image/png' : 'text/plain'
      const data =
        mime === 'image/png'
          ? Buffer.from(await scan(req.body).arrayBuffer())
          : Buffer.from(extractText(req.body), 'utf8')
      guard(h.session(res.locals.digest) === res.locals.guest, 401, 'session')
      load(h, s.id, me, true)
      const key = randomUUID()
      guard(Number(h.one('SELECT COUNT(*) n FROM resources WHERE session=?', s.id)?.n) < 12, 409, 'full')
      h.run('INSERT INTO resources VALUES(?,?,?,?,?,?,?)', key, s.id, me, title, mime, data, Date.now())
      alert(s, me, 'shared a session resource')
      res.status(201).json({ id: key })
    },
  )
  r.get(path + '/:file', (req, res) => {
    const s = load(h, req.params.id, signed(res).id)
    guard(threadOpen(s), 409, 'conflict')
    const row = required(
      h.one<{ data: Uint8Array; mime: string }>(
        'SELECT data,mime FROM resources WHERE session=? AND id=?',
        s.id,
        id.parse(req.params.file),
      ),
    )
    res.json({ data: Buffer.from(row.data).toString('base64'), mime: row.mime })
  })
  r.delete(path + '/:file', (req, res) => {
    const me = signed(res).id
    const s = load(h, req.params.id, me)
    guard(
      h.run('DELETE FROM resources WHERE session=? AND id=? AND member=?', s.id, id.parse(req.params.file), me),
    )
    res.json({ deleted: true })
  })
}
