import express from 'express'
import type { Buffer } from 'node:buffer'
import { rateLimit, ipKeyGenerator, MemoryStore, type Options } from 'express-rate-limit'
import { createHash, randomUUID } from 'node:crypto'
import { z, ZodError } from 'zod'
import { answer, explanation, language, profile, conceptId as topic } from '../shared/contracts.ts'
import { paths, prerequisite, type Concept, type Lang, type Probe } from '../shared/course.ts'
import { maxBytes } from '../shared/audio.ts'
import { lesson, sampleClaim } from '../shared/lessons.ts'
import { Playback, wav } from './audio.ts'
import { note, clean, extractText, scan, studyCards } from './notes.ts'
import { Fault } from './fault.ts'
import { Sarvam } from './sarvam.ts'
import { ask, assess, demoHint, generateLesson } from './tutor.ts'
import { demoAssess } from './demo.ts'
import { problem, solution, selectProbe } from './checks.ts'
import { guestLifetime, type LearningStore } from './repository.ts'

// Workers cannot schedule global cleanup timers. Reset each isolate on the first hit of a new window.
class EdgeLimits extends MemoryStore {
  private end = 0
  override init({ windowMs }: Options) {
    this.windowMs = windowMs
  }
  override async increment(key: string) {
    if (Date.now() >= this.end) {
      this.end = Date.now() + this.windowMs
      await this.resetAll()
    }
    const { totalHits } = await super.increment(key)
    return { totalHits, resetTime: new Date(this.end) }
  }
}

export function sendMedia(req: express.Request, res: express.Response, clip: Buffer) {
  res.set({ 'Cross-Origin-Resource-Policy': 'same-origin', 'Accept-Ranges': 'bytes' })
  const ranges = req.range(clip.length)
  if (!ranges) return res.send(clip)
  if (typeof ranges === 'number' || ranges.type !== 'bytes' || ranges.length !== 1)
    return res
      .status(416)
      .set('Content-Range', 'bytes */' + clip.length)
      .end()
  const { start, end } = ranges[0]
  return res
    .status(206)
    .set('Content-Range', `bytes ${start}-${end}/${clip.length}`)
    .send(clip.subarray(start, end + 1))
}

function requestSignal(res: express.Response) {
  const controller = new AbortController()
  res.once('close', () => controller.abort())
  return controller.signal
}
export function createApp({
  db,
  mode,
  origin,
  edge = false,
  ai = new Sarvam(),
  limit = 180,
}: {
  db: LearningStore
  mode: 'demo' | 'live'
  origin?: string
  edge?: boolean
  ai?: Sarvam
  limit?: number
}) {
  const app = express()
  const client = () =>
    edge
      ? {
          store: new EdgeLimits(),
          keyGenerator: (req: express.Request) => ipKeyGenerator(req.get('cf-connecting-ip') ?? '127.0.0.1'),
        }
      : {}
  const playback = new Playback()
  app.disable('x-powered-by')
  app.use((_req, res, next) => {
    res.set({
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'Permissions-Policy':
        db.campus && !edge
          ? 'camera=(self), geolocation=(), microphone=(self)'
          : 'camera=(), geolocation=(), microphone=(self)',
      'X-Frame-Options': 'DENY',
    })
    next()
  })
  const api = express.Router()
  app.use('/api', api)
  api.get('/health', (_req, res) => {
    res.json({ ok: true, mode })
  })
  api.use(
    rateLimit({
      ...client(),
      windowMs: 60000,
      limit,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      message: { error: 'rate' },
    }),
  )
  api.use((req, res, next) => {
    res.set('Cache-Control', 'no-store')
    // The worker verifies the request URL before bridging it to the Node HTTP handler.
    if (edge) return next()
    const source = req.get('origin')
    const host = req.get('host')?.toLowerCase() ?? ''
    const validHost = origin
      ? host === new URL(origin).host
      : /^(?:localhost|127\.0\.0\.1)(?::\d{1,5})?$/.test(host)
    if (!validHost || (source && source !== (origin ?? 'http://' + host))) throw new Fault(403, 'origin')
    next()
  })
  api.get('/playback/:id', (req, res) => {
    if (req.get('Sec-Fetch-Site') === 'cross-site') throw new Fault(403, 'origin')
    sendMedia(req, res.type('audio/wav'), playback.get(req.params.id))
  })
  api.use((req, _res, next) => {
    if (req.get('x-bharat') !== '1') throw new Fault(403, 'origin')
    next()
  })
  api.use(express.json({ limit: '32kb', inflate: false }))
  const campus = edge ? undefined : db.campus
  const cookieName = campus?.sandbox ? 'bharat_sandbox' : 'bharat'
  const tokenPattern = new RegExp('(?:^|; *)' + cookieName + '=([a-f0-9-]{36})(?:;|$)')
  api.use(async (req, res, next) => {
    await db.purge()
    let token = tokenPattern.exec(req.get('cookie') ?? '')?.[1]
    const hash = (raw: string) => createHash('sha256').update(raw).digest('hex')
    let owner = token
      ? campus
        ? campus.session(hash(token))
        : (await db.has(hash(token)))
          ? hash(token)
          : null
      : null
    if (!token || !owner) {
      if (req.path !== '/state' || req.method !== 'GET') throw new Fault(401, 'session')
      token = randomUUID()
      owner = hash(token)
      await db.add(owner)
      res.cookie(cookieName, token, {
        httpOnly: true,
        secure: edge || origin?.startsWith('https://'),
        sameSite: 'lax',
        maxAge: guestLifetime,
        path: '/',
      })
    }
    res.locals.digest = hash(token)
    res.locals.guest = owner
    next()
  })
  campus?.install(api, {
    cookieName,
    mode,
    origin,
    ai,
    store: db,
    clearAudio: () => playback.clear(),
    removeAudio: (owner) => playback.remove(owner),
  })
  async function verifySession(res: express.Response) {
    const { digest, guest } = res.locals
    if (campus ? campus.session(digest) !== guest : !(await db.has(guest))) throw new Fault(401, 'session')
  }
  api.get('/state', async (_req, res) => {
    const guest = res.locals.guest
    const [profile, history] = await Promise.all([db.profile(guest), db.history(guest)])
    res.json({ mode, profile, history, campus: campus?.info(guest) })
  })
  api.post('/profile', async (req, res) => {
    const p = profile.parse(req.body)
    await db.save(res.locals.guest, p)
    res.json(p)
  })
  api.delete('/state', async (_req, res) => {
    if (campus && res.locals.member) {
      campus.clearLearning(res.locals.guest)
      playback.remove(res.locals.guest)
      res.json({ deleted: true })
      return
    }
    await db.remove(res.locals.guest)
    playback.remove(res.locals.guest)
    res.clearCookie(cookieName, { path: '/' }).json({ deleted: true })
  })
  const limited = rateLimit({
    ...client(),
    windowMs: 60000,
    limit: mode === 'live' ? 18 : 90,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: 'rate' },
  })
  async function current(guest: string, id?: Concept) {
    const p = await db.profile(guest)
    if (!p || (id && !paths[p.skill].some((c) => c === id))) throw new Fault(400, 'profile')
    return p
  }
  api.post('/lesson', limited, async (req, res) => {
    const { conceptId: id } = z.strictObject({ conceptId: topic }).parse(req.body)
    const p = await current(res.locals.guest, id)
    const { objective, body } =
      mode === 'live' ? await generateLesson(ai, id, p, requestSignal(res)) : lesson(id, p.language)
    if (mode === 'live') {
      if (res.destroyed) return
      await verifySession(res)
    }
    res.json({ objective, body })
  })
  api.post('/ask', limited, async (req, res) => {
    const { conceptId: id, text } = explanation.parse(req.body)
    const p = await current(res.locals.guest, id)
    const reply =
      mode === 'live' ? await ask(ai, id, p, text, requestSignal(res)) : { answer: demoHint(id, p, text) }
    if (mode === 'live') {
      if (res.destroyed) return
      await verifySession(res)
    }
    res.json(reply)
  })
  const consent: express.RequestHandler = (req, _res, next) => {
    if (req.get('X-Consent') !== 'yes') throw new Fault(403, 'consent')
    next()
  }
  api.post(
    '/extract',
    limited,
    consent,
    express.raw({ type: 'text/plain', limit: '16kb', inflate: false }),
    express.raw({ type: 'image/png', limit: '2mb', inflate: false }),
    async (req, res) => {
      const p = await current(res.locals.guest)
      if (req.is('text/plain')) {
        res.json({ text: extractText(req.body) })
        return
      }
      if (!req.is('image/png') || mode !== 'live') throw new Fault(415, 'extraction')
      if (req.get('X-Scan-Consent') !== 'yes') throw new Fault(403, 'consent')
      const text = await ai.parsePage(scan(req.body), p.language, requestSignal(res))
      if (res.destroyed) return
      await verifySession(res)
      res.json({ text: clean(text) })
    },
  )
  api.post('/notes', limited, consent, async (req, res) => {
    await current(res.locals.guest)
    const { text } = note.parse(req.body)
    const cards = await studyCards(text, mode === 'live' ? ai : undefined, requestSignal(res))
    if (mode === 'live') {
      if (res.destroyed) return
      await verifySession(res)
    }
    res.json(cards)
  })
  api.post(
    '/transcribe',
    limited,
    consent,
    express.raw({ type: 'audio/wav', limit: maxBytes, inflate: false }),
    async (req, res) => {
      const query = z
        .strictObject({ conceptId: topic.optional(), question: z.literal('1').optional() })
        .parse(req.query)
      const { language: l, skill } = await current(res.locals.guest, query.conceptId)
      const id = query.conceptId ?? paths[skill][0]
      const file = wav(req.body)
      const transcript =
        mode === 'live'
          ? await ai.transcribe(file, l, requestSignal(res), id)
          : query.question
            ? lesson(id, l).ask
            : sampleClaim(id, l)
      if (mode === 'live') {
        if (res.destroyed) return
        await verifySession(res)
      }
      res.json({ transcript, fixture: mode === 'demo' })
    },
  )
  api.post('/speak', limited, consent, async (req, res) => {
    const {
      text,
      conceptId: id,
      delivery,
    } = z
      .strictObject({
        text: z.string().trim().min(1).max(750),
        conceptId: topic,
        delivery: z.literal('media').optional(),
      })
      .parse(req.body)
    const { language: l } = await current(res.locals.guest, id)
    if (mode === 'live') {
      const audio = await ai.speak(text, l, requestSignal(res))
      if (res.destroyed) return
      await verifySession(res)
      res.json(delivery === 'media' ? { playback: playback.put(res.locals.guest, audio) } : { audio })
    } else {
      const unit = lesson(id, l)
      const part = (['body', 'failure'] as const).find((key) => unit[key] === text)
      if (!part) throw new Fault(400, 'speech')
      res.json({ fixture: '/spoken/' + l + '-' + id + '-' + part + '.mp3' })
    }
  })
  async function issue(guest: string, id: Concept, l: Lang, probe: Probe) {
    const { ticket, variant } = await db.issue(guest, id, probe)
    return { ticket, probe, problem: problem(id, variant, l, probe) }
  }
  api.post('/assess', limited, async (req, res) => {
    const guest = res.locals.guest
    const { conceptId, text } = explanation.parse(req.body)
    const p = await current(guest, conceptId)
    if (prerequisite(p.skill, conceptId, await db.history(guest))) throw new Fault(409, 'prerequisite')
    const feedback =
      mode === 'live'
        ? (await assess(ai, conceptId, p, text, requestSignal(res))).value
        : demoAssess(conceptId, p.language, text)
    if (res.destroyed) return
    await verifySession(res)
    const check = await issue(guest, conceptId, p.language, selectProbe(feedback))
    res.json({ feedback, ...check })
  })
  api.post('/check', async (req, res) => {
    const { ticket, choice, value } = answer.parse(req.body)
    const result = await db.check(res.locals.guest, ticket, choice, value)
    if (!result) throw new Fault(409, 'expired')
    const p = await current(res.locals.guest)
    const { conceptId, variant, probe, ...evidence } = result
    res.json({
      ...evidence,
      conceptId,
      probe,
      solution: solution(conceptId, variant, p.language, probe),
      retry: !result.passed ? await issue(res.locals.guest, conceptId, p.language, probe) : null,
    })
  })
  api.get('/challenges', async (_req, res) => {
    res.json(await db.invites(res.locals.guest))
  })
  api.post('/challenges', async (req, res) => {
    const { conceptId: id } = z.strictObject({ conceptId: topic }).parse(req.body)
    const p = await current(res.locals.guest, id)
    res.status(201).json({ id: await db.createChallenge(res.locals.guest, id, p.language) })
  })
  async function challenge(guest: string, id: string, requested?: Lang) {
    const c = await db.challenge(guest, z.uuid().parse(id))
    if (!c) throw new Fault(404, 'not_found')
    const { variant, ...publicData } = c
    const l = requested ?? c.language
    return {
      ...publicData,
      language: l,
      problem: problem(c.conceptId, variant, l),
      rubric: lesson(c.conceptId, l).criteria,
    }
  }
  api.get('/challenges/:id', async (req, res) => {
    const requested = language.optional().parse(req.query.language)
    res.json(await challenge(res.locals.guest, req.params.id, requested))
  })
  api.delete('/challenges/:id', async (req, res) => {
    if (!(await db.revoke(res.locals.guest, z.uuid().parse(req.params.id)))) throw new Fault(404, 'not_found')
    res.json({ deleted: true })
  })
  api.post('/challenges/:id/attempt', async (req, res) => {
    const guest = res.locals.guest
    const { id } = await challenge(guest, req.params.id)
    const attempt = answer
      .omit({ ticket: true })
      .extend({ text: z.string().trim().min(3).max(600).optional(), share: z.boolean() })
      .refine((a) => !a.share || !!a.text)
      .parse(req.body)
    await db.respond(guest, id, attempt.choice, attempt.value, attempt.share ? (attempt.text ?? null) : null)
    res.json(await challenge(guest, id))
  })
  api.delete('/challenges/:id/attempt', async (req, res) => {
    const guest = res.locals.guest
    await db.withdraw(guest, z.uuid().parse(req.params.id))
    res.json(await challenge(guest, req.params.id))
  })
  api.use((_req, res) => {
    res.status(404).json({ error: 'not_found' })
  })
  const errors: express.ErrorRequestHandler = (err, _req, res, _next) => {
    if (err instanceof Fault) res.status(err.status).json({ error: err.message })
    else if (err instanceof ZodError || err.type === 'entity.parse.failed')
      res.status(400).json({ error: 'invalid' })
    else if (err.status === 413) res.status(413).json({ error: 'large' })
    else if (err.status === 415) res.status(415).json({ error: 'audio' })
    else res.status(500).json({ error: 'internal' })
  }
  api.use(errors)
  return app
}
