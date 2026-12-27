import { randomBytes, randomUUID, scrypt, timingSafeEqual, createHash } from 'node:crypto'
import { Buffer } from 'node:buffer'
import type { Response } from 'express'
import { rateLimit } from 'express-rate-limit'
import { createRemoteJWKSet, jwtVerify } from 'jose'
import { z } from 'zod'
import { Fault } from './fault.ts'
import { guard, required, signed, id, line, paragraph, type Install, type Hub } from './hub.ts'
import { guestLifetime } from './repository.ts'
import { scan } from './notes.ts'
import type { Role } from '../shared/campus.ts'

const email = z.email().max(254).toLowerCase()
const name = line(48, 2)
const password = z.string().min(1).max(128)
const credentials = z.strictObject({ email, password })
const keySet = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'), { timeoutDuration: 5000 })
async function identity(credential: string, client: string) {
  guard(client, 503, 'disabled')
  try {
    const { payload } = await jwtVerify(credential, keySet, {
      audience: client,
      issuer: ['accounts.google.com', 'https://accounts.google.com'],
      algorithms: ['RS256'],
      requiredClaims: ['sub', 'email', 'exp', 'iat'],
      maxTokenAge: 600,
    })
    const valid = z.object({ sub: line(255), email, email_verified: z.literal(true) }).parse(payload)
    return { email: valid.email, google: valid.sub }
  } catch {
    throw new Fault(401, 'login')
  }
}
function derive(pass: string, salt: string) {
  return new Promise<Buffer>((resolve, reject) =>
    scrypt(pass, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 }, (err, k) =>
      err ? reject(err) : resolve(k),
    ),
  )
}
async function hashPassword(pass: string) {
  const salt = randomBytes(20).toString('hex')
  return salt + ':' + (await derive(pass, salt)).toString('hex')
}
async function compare(pass: string, encoded: unknown) {
  const [salt, digest] = typeof encoded === 'string' ? encoded.split(':') : ['unregistered-email-timing', null]
  const key = await derive(pass, salt)
  guard(digest && timingSafeEqual(key, Buffer.from(digest, 'hex')), 401, 'login')
}
export function register(
  h: Hub,
  owner: string,
  input: { name: string; email: string; password?: string; google?: string },
  role: Role = 'learner',
) {
  const uid = randomUUID()
  h.atomic(() => {
    const saved = h.run(
      `INSERT OR IGNORE INTO members(id,owner,name,email,password,google,role,created)
  SELECT ?,?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM guests WHERE id=? AND expires>?)`,
      uid,
      owner,
      input.name,
      input.email,
      input.password ?? null,
      input.google ?? null,
      role,
      Date.now(),
      owner,
      Date.now(),
    )
    guard(saved, 409, 'taken')
    h.run('UPDATE guests SET expires=? WHERE id=?', Number.MAX_SAFE_INTEGER, owner)
  })
  return uid
}
export const accounts: Install = (r, h, config) => {
  const limit = rateLimit({
    windowMs: 60000,
    limit: 12,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: 'rate' },
  })
  function start(res: Response, uid: string, status = 200) {
    const token = randomUUID()
    const digest = createHash('sha256').update(token).digest('hex')
    h.run('DELETE FROM signins WHERE expires<=?', Date.now())
    guard(
      h.run(
        'INSERT INTO signins SELECT ?,id,?,? FROM members WHERE id=? AND blocked=0',
        digest,
        Date.now(),
        Date.now() + guestLifetime,
        uid,
      ),
      401,
      'login',
    )
    res.cookie(config.cookieName, token, {
      secure: !!config.origin,
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: guestLifetime,
    })
    res.status(status).json({ id: uid })
  }
  const signedOut = (res: Response) => guard(!res.locals.member, 409, 'signedin')
  r.post('/register', limit, async (req, res) => {
    signedOut(res)
    const input = credentials.extend({ name }).parse(req.body)
    const { passwordLength } = h.settings()
    guard(input.password.length >= passwordLength && input.password.trim().length > 0, 400, 'invalid')
    const password = await hashPassword(input.password)
    start(res, register(h, res.locals.guest, { ...input, password }), 201)
  })
  r.post('/login', limit, async (req, res) => {
    signedOut(res)
    const input = credentials.parse(req.body)
    const record = h.one('SELECT id,password FROM members WHERE email=? AND blocked=0', input.email)
    await compare(input.password, record?.password)
    start(res, String(required(record).id))
  })
  r.post('/google', limit, async (req, res) => {
    signedOut(res)
    const { credential, name: alias } = z
      .strictObject({ credential: line(8192), name: name.optional() })
      .parse(req.body)
    const account = await identity(credential, h.googleClient)
    const existing = h.one('SELECT id FROM members WHERE google=?', account.google)
    if (existing) return start(res, String(existing.id))
    guard(alias && !h.settings().maintenance, 400, 'signup')
    start(res, register(h, res.locals.guest, { ...account, name: alias }), 201)
  })
  r.post('/sandbox', (req, res) => {
    guard(h.sandbox)
    const { role } = z.strictObject({ role: z.enum(['learner', 'instructor', 'owner']) }).parse(req.body)
    const user = required(h.one('SELECT id FROM members WHERE email=?', role + '@sandbox.invalid'))
    start(res, String(user.id))
  })
  r.post('/logout', (_req, res) => {
    signed(res)
    h.run('DELETE FROM signins WHERE digest=?', res.locals.digest)
    res.clearCookie(config.cookieName, { path: '/' }).json({ done: true })
  })
  r.post('/logout-all', (_req, res) => {
    h.run('DELETE FROM signins WHERE member=?', signed(res).id)
    res.clearCookie(config.cookieName, { path: '/' }).json({ done: true })
  })
  r.get('/mine', (_req, res) => res.json(signed(res)))
  r.get('/people/:id', (req, res) => res.json(h.person(id.parse(req.params.id), true)))
  r.post('/profile', (req, res) => {
    const member = signed(res)
    const data = z
      .strictObject({ name, bio: paragraph(360, 0), listed: z.boolean(), allowMessages: z.boolean() })
      .parse(req.body)
    h.run(
      'UPDATE members SET name=?,bio=?,listed=?,allowMessages=? WHERE id=?',
      data.name,
      data.bio,
      Number(data.listed),
      Number(data.allowMessages),
      member.id,
    )
    res.json(h.member(res.locals.guest))
  })
  r.post('/avatar', async (req, res) => {
    const member = signed(res)
    const { png } = z.strictObject({ png: z.base64().max(26000).nullable() }).parse(req.body)
    let photo: string | null = null
    if (png !== null) {
      const buf = Buffer.from(png, 'base64')
      const file = scan(buf)
      guard(buf.readUInt32BE(16) <= 128 && buf.readUInt32BE(20) <= 128, 413, 'large')
      photo = 'data:image/png;base64,' + Buffer.from(await file.arrayBuffer()).toString('base64')
    }
    h.run('UPDATE members SET photo=? WHERE id=?', photo, member.id)
    res.json({ photo })
  })
  r.post('/become-mentor', (_req, res) => {
    const m = signed(res)
    h.run("UPDATE members SET role='instructor' WHERE id=? AND role='learner'", m.id)
    res.json(h.member(res.locals.guest))
  })
  r.post('/delete', limit, async (req, res) => {
    const member = signed(res)
    const record = required(h.one('SELECT google,password FROM members WHERE id=?', member.id))
    guard(member.role !== 'owner', 409, 'owner')
    if (record.google) {
      const { credential } = z.strictObject({ credential: line(8192) }).parse(req.body)
      guard((await identity(credential, h.googleClient)).google === record.google)
    } else {
      await compare(z.strictObject({ password }).parse(req.body).password, record.password)
    }
    guard(h.session(res.locals.digest) === res.locals.guest, 401, 'session')
    guard(
      h.run(
        "DELETE FROM guests WHERE id=? AND NOT EXISTS(SELECT 1 FROM members WHERE owner=? AND role='owner')",
        res.locals.guest,
        res.locals.guest,
      ),
      409,
      'owner',
    )
    config.removeAudio(res.locals.guest)
    res.clearCookie(config.cookieName, { path: '/' }).json({ deleted: true })
  })
}
