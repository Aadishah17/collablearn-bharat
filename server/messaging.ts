import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { guard, id, paragraph, required, signed, type Install } from './hub.ts'
import type { Description } from '../shared/social.ts'
import type { Member } from '../shared/campus.ts'

const direction = '((sender=? AND recipient=?) OR (sender=? AND recipient=?))'
const booked =
  "SELECT 1 FROM sessions WHERE ((student=? AND mentor=?) OR (student=? AND mentor=?)) AND status IN ('confirmed','completed')"
const desc = z.strictObject({
  type: z.enum(['offer', 'answer']),
  sdp: z
    .string()
    .min(15)
    .max(26000)
    .startsWith('v=0')
    .regex(/\r?\nm=(?:video|audio) /u),
})
type Room = {
  id: string
  first: string
  second: string
  expires: number
  offer?: Description
  answer?: Description
}
export const messaging: Install = (r, h) => {
  const rooms = new Map<string, Room>()
  function expire() {
    for (const [key, room] of rooms)
      if (room.expires < Date.now()) {
        rooms.delete(key)
        h.run('DELETE FROM notices WHERE path=?', '/video-call/' + key)
      }
  }
  function details(me: Member, uid: string, invited = false) {
    guard(me.id !== uid)
    const both = [me.id, uid, uid, me.id]
    const prior = !!h.one('SELECT 1 FROM messages WHERE ' + direction + ' LIMIT 1', ...both)
    const session = !!h.one(booked, ...both)
    const row = required(
      h.one('SELECT id,name,photo,listed,verified,allowMessages FROM members WHERE id=? AND blocked=0', uid),
    )
    const recipientListed = invited ? me.listed : !!row.listed
    const direct = (recipientListed || prior) && !!row.allowMessages && me.allowMessages
    const allowed = !h.blocked(me.id, uid) && (session || direct)
    guard(prior || session || direct, 403, 'denied')
    const peer = { id: uid, name: String(row.name), photo: row.photo, verified: !!row.verified }
    return { allowed, peer, both }
  }
  function permit(me: Member, uid: string, invited = false) {
    const info = details(me, uid, invited)
    guard(info.allowed, 403, 'blocked')
    return info.peer
  }
  r.get('/inbox', (_req, res) => {
    const user = signed(res).id
    const rows = h.all(
      `WITH mine AS (
 SELECT CASE WHEN sender=? THEN recipient ELSE sender END peer,created,body,CASE WHEN recipient=? AND seen=0 THEN 1 ELSE 0 END unread,rowid n FROM messages WHERE recipient=? OR sender=?
 ),ranked AS(SELECT peer,created,body,sum(unread) OVER (PARTITION BY peer) unread,row_number() OVER(PARTITION BY peer ORDER BY created DESC,n DESC) pos FROM mine)
 SELECT m.id,m.name,m.photo,m.verified,r.unread,r.body preview,r.created updated FROM ranked r JOIN members m ON m.id=r.peer AND m.blocked=0 WHERE pos=1 ORDER BY r.created DESC LIMIT 100`,
      user,
      user,
      user,
      user,
    )
    res.json(rows.map((x) => ({ ...x, verified: !!x.verified })))
  })
  r.get('/messages/:peer', (req, res) => {
    const me = signed(res),
      uid = id.parse(req.params.peer)
    const { peer, allowed, both } = details(me, uid)
    const before = z.coerce.number().int().positive().optional().parse(req.query.before)
    const messages = h
      .all(
        'SELECT rowid seq,id,sender,body,created,CASE WHEN seen<0 THEN recipient=? ELSE seen END seen FROM messages WHERE ' +
          direction +
          ' AND rowid<? ORDER BY rowid DESC LIMIT 100',
        me.id,
        ...both,
        before ?? Number.MAX_SAFE_INTEGER,
      )
      .reverse()
    const blockedByMe = !!h.one('SELECT 1 FROM blocked_pairs WHERE member=? AND peer=?', me.id, uid)
    res.json({ messages, peer, blockedByMe, allowed })
  })
  r.post('/messages/:peer', (req, res) => {
    const me = signed(res),
      uid = id.parse(req.params.peer)
    permit(me, uid)
    const { body } = z.strictObject({ body: paragraph(1800) }).parse(req.body)
    const key = randomUUID()
    h.run(
      'INSERT INTO messages(id,sender,recipient,body,created) VALUES(?,?,?,?,?)',
      key,
      me.id,
      uid,
      body,
      Date.now(),
    )
    res.status(201).json({ id: key })
  })
  r.post('/messages/:peer/seen', (req, res) => {
    const me = signed(res),
      uid = id.parse(req.params.peer)
    const { through } = z.strictObject({ through: z.int().positive().optional() }).parse(req.body)
    h.run(
      'UPDATE messages SET seen=? WHERE sender=? AND recipient=? AND seen=0 AND rowid<=?',
      // A private read clears the recipient's badge without disclosing a receipt after unblocking.
      h.blocked(me.id, uid) ? -1 : Date.now(),
      uid,
      me.id,
      through ?? Number.MAX_SAFE_INTEGER,
    )
    res.json({ updated: true })
  })
  r.post('/messages/:peer/block', (req, res) => {
    const me = signed(res),
      uid = id.parse(req.params.peer)
    const { blocked } = z.strictObject({ blocked: z.boolean() }).parse(req.body)
    if (blocked) {
      details(me, uid)
      h.run('INSERT OR IGNORE INTO blocked_pairs VALUES(?,?)', me.id, uid)
    } else h.run('DELETE FROM blocked_pairs WHERE member=? AND peer=?', me.id, uid)
    res.json({ blocked })
  })
  function roomFor(key: unknown, me: Member) {
    expire()
    const room = required(rooms.get(id.parse(key)))
    guard(room.first === me.id || room.second === me.id, 404, 'not_found')
    const host = room.first === me.id
    const peer = permit(me, host ? room.second : room.first, !host)
    return { room, host, peer }
  }
  r.post('/rooms', (req, res) => {
    expire()
    const me = signed(res)
    const { peer } = z.strictObject({ peer: id }).parse(req.body)
    permit(me, peer)
    const owned = [...rooms.values()].filter((x) => x.first === me.id)
    guard(owned.length < 3 && rooms.size < 250, 409, 'full')
    const key = randomUUID()
    rooms.set(key, { id: key, first: me.id, second: peer, expires: Date.now() + 2 * 60 * 60_000 })
    h.notify(peer, me.id, 'invited you to a video call', '/video-call/' + key)
    res.status(201).json({ id: key })
  })
  r.get('/rooms/:id', (req, res) => {
    const { room, peer, host } = roomFor(req.params.id, signed(res))
    res.json({ host, peer: peer.id, name: peer.name, remote: (host ? room.answer : room.offer) ?? null })
  })
  r.post('/rooms/:id', (req, res) => {
    const { room, host } = roomFor(req.params.id, signed(res))
    const body = desc.parse(req.body)
    guard(host === (body.type === 'offer'))
    guard(!room[body.type] && (host || room.offer), 409, 'conflict')
    room[body.type] = body
    res.json({ ok: true })
  })
  r.delete('/rooms/:id', (req, res) => {
    const { room } = roomFor(req.params.id, signed(res))
    rooms.delete(room.id)
    h.run('DELETE FROM notices WHERE path=?', '/video-call/' + room.id)
    res.json({ ended: true })
  })
}
