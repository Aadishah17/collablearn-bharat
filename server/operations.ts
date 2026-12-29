import { randomUUID } from 'node:crypto'
import { performance } from 'node:perf_hooks'
import { backup } from 'node:sqlite'
import { mkdir, chmod } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { rateLimit } from 'express-rate-limit'
import { z } from 'zod'
import { canManage } from '../shared/campus.ts'
import { dateIST, dayMs, type Session } from '../shared/market.ts'
import { milestones, type Overview } from '../shared/operations.ts'
import { guard, id, line, required, signal, signed, type Hub, type Install } from './hub.ts'
import { Fault } from './fault.ts'

const manager = ['owner', 'admin'] as const
const controls = z.union([
  z.strictObject({ blocked: z.boolean() }),
  z.strictObject({ role: z.enum(['owner', 'admin', 'instructor', 'learner']) }),
  z.strictObject({ pro: z.boolean() }),
  z.strictObject({ verified: z.boolean() }),
])
const preferences = z.strictObject({
  platform: line(60, 3),
  maintenance: z.boolean(),
  passwordLength: z.int().min(12).max(64),
})
const checkout = z.strictObject({
  cycle: z.enum(['annual', 'monthly']),
  channel: z.enum(['practice', 'google-test']),
})
function overview(h: Hub, owner: string, user: string): Overview {
  const n = (sql: string, ...args: (string | number)[]) =>
    Number(h.one('SELECT COUNT(*) AS n FROM ' + sql, ...args)?.n)
  const totals = required(
    h.one(
      `SELECT COUNT(*) n,COALESCE(ROUND(AVG(
  (CASE WHEN json_extract(plan,'$.steps[0].evidence')!='' THEN 1 ELSE 0 END+
  CASE WHEN json_extract(plan,'$.steps[1].evidence')!='' THEN 1 ELSE 0 END+
  CASE WHEN json_extract(plan,'$.steps[2].evidence')!='' THEN 1 ELSE 0 END)*100.0/3)),0) pct FROM roadmaps WHERE owner=?`,
      owner,
    ),
  )
  return {
    notebooks: n('notebooks WHERE owner=?', owner),
    recent: h.one<{ id: string; title: string }>(
      'SELECT id,title FROM notebooks WHERE owner=? ORDER BY updated DESC,rowid DESC LIMIT 1',
      owner,
    ),
    learners: Number(
      h.one(
        "SELECT COUNT(DISTINCT student) n FROM sessions WHERE mentor=? AND status IN ('confirmed','completed')",
        user,
      )?.n,
    ),
    read: n('read_chapters WHERE owner=?', owner),
    completed: n("sessions WHERE (student=? OR mentor=?) AND status='completed'", user, user),
    mentored: n("sessions WHERE mentor=? AND status='completed'", user),
    offers: n("listings WHERE author=? AND kind='teach'", user),
    goals: n("listings WHERE author=? AND kind='learn'", user),
    posts: n('posts WHERE author=?', user),
    replies: n('replies WHERE author=?', user),
    published: n("modules WHERE author=? AND visibility='public'", user),
    challenges: n('challenges WHERE owner=?', owner),
    plans: Number(totals.n),
    progress: Number(totals.pct),
    next: h.one<Session>(
      `SELECT s.*,m.name mentorName,u.name studentName FROM sessions s JOIN members m ON s.mentor=m.id JOIN members u ON u.id=s.student WHERE (mentor=? OR student=?) AND s.end>? AND s.status='confirmed' ORDER BY s.start LIMIT 1`,
      user,
      user,
      Date.now(),
    ),
    pending: n("sessions WHERE mentor=? AND status='pending' AND start>?", user, Date.now()),
    unread: n('messages WHERE recipient=? AND seen=0', user),
    alerts: n('notices WHERE member=? AND seen=0', user),
  }
}
function analytics(h: Hub) {
  const count = (query: string) => Number(h.one('SELECT count(*) n FROM ' + query)?.n)
  return {
    members: count('members'),
    active: Number(
      h.one(
        'SELECT count(DISTINCT guest) n FROM tickets JOIN attempts ON ticket=tickets.id JOIN members ON guest=members.owner WHERE time>=?',
        Date.now() - 7 * dayMs,
      )?.n,
    ),
    reports: count('reports WHERE reviewed=0'),
    blocked: count('members WHERE blocked=1'),
    posts: count('posts'),
    completed: count("sessions WHERE status='completed'"),
    mentors: count("members WHERE role='instructor'"),
    verified: count('members WHERE verified=1'),
    roles: h.all('SELECT role,count(*) n FROM members GROUP BY role ORDER BY n DESC'),
    months: h
      .all(
        "SELECT strftime('%Y-%m',created/1000,'unixepoch') AS month,count(*) AS n FROM members GROUP BY month ORDER BY month DESC LIMIT 12",
      )
      .reverse(),
  }
}
export const operations: Install = (r, h, { mode, ai, clearAudio, store }) => {
  const limited = rateLimit({
    windowMs: 60000,
    limit: 6,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: 'rate' },
  })
  r.get('/status', (_req, res) => {
    required(h.one('SELECT 1'))
    res.json({
      mode,
      storage: h.db.location() ? 'persistent' : 'memory',
      database: 'ready',
      uptime: Math.round(process.uptime()),
      maintenance: h.settings().maintenance,
      ai: mode === 'demo' ? 'demo' : ai.configured() ? 'configured' : 'missing',
    })
  })
  r.get('/overview', (_req, res) => res.json(overview(h, res.locals.guest, res.locals.member?.id ?? '')))
  r.get('/achievements', async (_req, res) => {
    const owner = res.locals.guest,
      user = res.locals.member?.id ?? ''
    const attempts = await store.history(owner)
    const mastered = new Set(attempts.filter((a) => a.passed).map((a) => a.conceptId)).size
    const days = h.all(
      'SELECT completed stamp FROM read_chapters WHERE owner=? UNION SELECT updated stamp FROM sessions WHERE (mentor=? OR student=?) AND status=?',
      owner,
      user,
      user,
      'completed',
    )
    const active = new Set([...attempts.map((a) => dateIST(a.time)), ...days.map((d) => dateIST(Number(d.stamp)))])
    const today = Date.now()
    let streak = 0
    const offset = active.has(dateIST(today)) ? 0 : 1
    while (active.has(dateIST(today - (streak + offset) * dayMs))) streak++
    res.json(milestones(overview(h, owner, user), mastered, streak))
  })
  r.get('/receipts', (_req, res) =>
    res.json(
      h.all(
        'SELECT id,cycle,channel,created,until,0 AS charged FROM receipts WHERE member=? ORDER BY created DESC LIMIT 20',
        signed(res).id,
      ),
    ),
  )
  r.post('/checkout', limited, (req, res) => {
    const me = signed(res)
    const { cycle, channel } = checkout.parse(req.body)
    const created = Date.now(),
      until = created + (cycle === 'annual' ? 365 : 30) * dayMs,
      key = randomUUID()
    guard(me.proUntil <= created, 409, 'conflict')
    h.atomic(() => {
      h.run('INSERT INTO receipts VALUES(?,?,?,?,?,?)', key, me.id, cycle, channel, created, until)
      h.run('UPDATE members SET proUntil=? WHERE id=?', until, me.id)
    })
    res.status(201).json({ id: key, cycle, channel, created, until, charged: 0 })
  })
  r.delete('/checkout', (_req, res) => {
    h.run('UPDATE members SET proUntil=0 WHERE id=?', signed(res).id)
    res.json({ cancelled: true })
  })
  r.use('/admin', (_req, res, next) => {
    signed(res, [...manager])
    next()
  })
  r.get('/admin/analytics', (_req, res) => res.json(analytics(h)))
  r.get('/admin/users', (_req, res) => {
    const rows = h.all(
      'SELECT id,name,email,role,blocked,verified,proUntil,created FROM members ORDER BY created DESC',
    )
    res.json(rows.map((m) => ({ ...m, blocked: !!m.blocked, verified: !!m.verified })))
  })
  r.post('/admin/users/:id', (req, res) => {
    const me = signed(res)
    const key = id.parse(req.params.id)
    const account = required(h.one('SELECT role FROM members WHERE id=?', key))
    guard(me.id !== key)
    guard(me.role === 'owner' || (account.role !== 'admin' && account.role !== 'owner'))
    const data = controls.parse(req.body)
    h.atomic(() => {
      if ('role' in data) {
        guard(me.role === 'owner')
        h.run('UPDATE members SET role=? WHERE id=?', data.role, key)
      } else if ('blocked' in data) {
        h.run('UPDATE members SET blocked=? WHERE id=?', Number(data.blocked), key)
        if (data.blocked) h.run('DELETE FROM signins WHERE member=?', key)
      } else if ('pro' in data)
        h.run('UPDATE members SET proUntil=? WHERE id=?', data.pro ? Date.now() + dayMs * 30 : 0, key)
      else h.run('UPDATE members SET verified=? WHERE id=?', Number(data.verified), key)
    })
    res.json({ updated: true })
  })
  r.get('/admin/reports', (_req, res) =>
    res.json(
      h.all(
        'SELECT r.id,r.post,p.title,r.reason,r.created FROM reports r JOIN posts p ON p.id=r.post WHERE reviewed=0 ORDER BY r.created',
      ),
    ),
  )
  r.post('/admin/reports/:id', (req, res) => {
    guard(h.run('UPDATE reports SET reviewed=1 WHERE id=?', id.parse(req.params.id)), 404, 'not_found')
    res.json({ reviewed: true })
  })
  r.post('/admin/settings', (req, res) => {
    signed(res, ['owner'])
    const { platform, maintenance, passwordLength } = preferences.parse(req.body)
    h.run(
      'UPDATE preferences SET platform=?,maintenance=?,passwordLength=? WHERE id=1',
      platform,
      Number(maintenance),
      passwordLength,
    )
    res.json(h.settings())
  })
  r.post('/admin/cache', (_req, res) => {
    signed(res, ['owner'])
    const clips = clearAudio()
    const expired = h.run('DELETE FROM signins WHERE expires<=?', Date.now())
    res.json({ clips, expired })
  })
  let backing = false
  r.post('/admin/backup', limited, async (_req, res) => {
    signed(res, ['owner'])
    const location = h.db.location()
    guard(location && !backing, 409, 'conflict')
    const dir = join(dirname(location), 'backups')
    const file = 'classroom-' + randomUUID() + '.sqlite'
    const name = join(dir, file)
    backing = true
    try {
      await mkdir(dir, { recursive: true, mode: 0o700 })
      await backup(h.db, name)
      await chmod(name, 0o600)
      res.status(201).json({ file })
    } catch {
      throw new Fault(503, 'backup')
    } finally {
      backing = false
    }
  })
  r.post('/admin/diagnose', limited, async (req, res) => {
    if (mode === 'demo') {
      res.json({ source: 'demo' })
      return
    }
    guard(req.get('x-consent') === 'yes', 403, 'consent')
    const start = performance.now()
    const output = await ai.chat(
      'status',
      z.strictObject({ ready: z.boolean() }),
      'Set ready to true for a service availability check.',
      { check: 'availability' },
      signal(res),
    )
    guard(output.value.ready, 502, 'response')
    if (res.destroyed) return
    guard(h.session(res.locals.digest) === res.locals.guest, 401, 'session')
    guard(canManage(h.member(res.locals.guest)?.role))
    res.json({ source: 'sarvam', ms: Math.round(performance.now() - start) })
  })
}
