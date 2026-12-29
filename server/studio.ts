import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { rateLimit } from 'express-rate-limit'
import { language, profile } from '../shared/contracts.ts'
import { localPlan, progress, classroomPhase, type Roadmap } from '../shared/study.ts'
import { names, nextConcept, paths } from '../shared/course.ts'
import { guard, id, line, paragraph, required, signal, type Install } from './hub.ts'
const planInput = z.strictObject({
  topic: line(72, 2),
  level: profile.shape.level,
  language,
  hours: z.int().min(1).max(40),
  weeks: z.int().min(3).max(26),
  goal: line(170, 3),
})
const text = z.string().trim().min(3).max(480)
const phase = z.strictObject({
  title: text.max(100),
  objective: text,
  body: text,
  practice: text,
  reflection: text,
  pitfall: text,
})
const generated = z.strictObject({ steps: z.array(phase).length(3) })
const advice = z.strictObject({ answer: text.max(1100), question: text })
const index = z.int().min(0).max(2)
const change = z.union([
  z.strictObject({ notes: paragraph(5500, 0) }),
  z.strictObject({ index, evidence: paragraph(700, 0) }),
])
export const studio: Install = (r, h, { ai, mode, store }) => {
  const limit = rateLimit({
    windowMs: 60_000,
    limit: mode === 'demo' ? 90 : 10,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: 'rate' },
  })
  function load(owner: string, planId: unknown): Roadmap {
    const row = required(h.one('SELECT plan FROM roadmaps WHERE owner=? AND id=?', owner, id.parse(planId)))
    return JSON.parse(String(row.plan))
  }
  function room(owner: string) {
    guard(Number(h.one('SELECT COUNT(*) AS n FROM roadmaps WHERE owner=?', owner)?.n) < 20, 409, 'full')
  }
  r.get('/plans', (_req, res) => {
    const plans = h
      .all('SELECT plan FROM roadmaps WHERE owner=? ORDER BY created DESC', res.locals.guest)
      .map((row) => JSON.parse(String(row.plan)) as Roadmap)
    res.json(plans)
  })
  r.post('/plans', limit, async (req, res) => {
    const input = planInput.parse(req.body)
    const owner = res.locals.guest
    room(owner)
    let draft: Pick<Roadmap, 'steps' | 'source'>
    if (mode === 'live') {
      guard(req.get('X-Consent') === 'yes', 403, 'consent')
      const answer = await ai.chat(
        'roadmap',
        generated,
        `Write a three-milestone curriculum in ${names[input.language]} for this skill, level, time budget and goal. Use three distinct concise titles. Each phase needs one specific outcome, a short explanation with an example, an observable practice exercise, a reflection question and a pitfall. No links.`,
        input,
        signal(res),
      )
      guard(new Set(answer.value.steps.map((x) => x.title)).size === 3, 502, 'response')
      draft = { source: 'sarvam', steps: answer.value.steps.map((step) => ({ ...step, evidence: '' })) }
    } else draft = localPlan(input)
    if (res.destroyed) return
    guard(h.session(res.locals.digest) === owner, 401, 'session')
    room(owner)
    const plan: Roadmap = { ...input, ...draft, notes: '', id: randomUUID(), created: Date.now() }
    h.run('INSERT INTO roadmaps VALUES(?,?,?,?)', plan.id, owner, plan.created, JSON.stringify(plan))
    res.status(201).json(plan)
  })
  r.get('/plans/:id', (req, res) => res.json(load(res.locals.guest, req.params.id)))
  r.post('/plans/:id', (req, res) => {
    const plan = load(res.locals.guest, req.params.id)
    const input = change.parse(req.body)
    if ('notes' in input) plan.notes = input.notes
    else plan.steps[input.index].evidence = input.evidence
    h.run('UPDATE roadmaps SET plan=? WHERE id=? AND owner=?', JSON.stringify(plan), plan.id, res.locals.guest)
    res.json(plan)
  })
  r.delete('/plans/:id', (req, res) => {
    guard(
      h.run('DELETE FROM roadmaps WHERE id=? AND owner=?', id.parse(req.params.id), res.locals.guest),
      404,
      'not_found',
    )
    res.json({ deleted: true })
  })
  r.post('/plans/:id/listen', limit, async (req, res) => {
    const plan = load(res.locals.guest, req.params.id)
    const part = plan.steps[z.strictObject({ index }).parse(req.body).index]
    if (mode === 'demo' || h.sandbox) {
      res.json(part.concept ? { fixture: `/spoken/${plan.language}-${part.concept}-body.mp3` } : { local: true })
      return
    }
    guard(req.get('X-Consent') === 'yes', 403, 'consent')
    const audio = await ai.speak(part.body, plan.language, signal(res))
    if (res.destroyed) return
    guard(h.session(res.locals.digest) === res.locals.guest, 401, 'session')
    res.json({ audio })
  })
  r.post('/mentor', limit, async (req, res) => {
    const {
      language: l,
      plan,
      question,
      previous,
    } = z
      .strictObject({
        language,
        plan: id.optional(),
        question: paragraph(800, 2),
        previous: paragraph(1100, 0).optional(),
      })
      .parse(req.body)
    if (mode === 'live') guard(req.get('X-Consent') === 'yes', 403, 'consent')
    const owner = res.locals.guest
    const selected = plan ? load(owner, plan) : null
    const p = await store.profile(owner)
    const skill = p?.skill ?? 'dsa'
    const history = (await store.history(owner)).filter((x) => paths[skill].some((c) => c === x.conceptId))
    const verified = new Set(history.filter((x) => x.passed).map((x) => x.conceptId)).size
    const concept = nextConcept(skill, history)
    const next = selected ? progress(selected).next : concept ? paths[skill].findIndex((c) => c === concept) : -1
    const step = selected ? selected.steps[next === -1 ? 2 : next] : classroomPhase(concept ?? paths[skill][2], l)
    if (mode === 'demo') {
      const idea = /why|error|mistake|wrong|fail|चूक|क्यों|गलत|का\?/iu.test(question)
        ? step.pitfall
        : /example|how|कैसे|कसे|उदाहरण/iu.test(question)
          ? step.body
          : step.practice
      res.json({ source: 'local', next, answer: step.title + ' · ' + idea, question: step.reflection })
      return
    }
    const context = {
      topic: selected?.topic ?? skill,
      goal: selected?.goal ?? p?.goal,
      level: selected?.level ?? p?.level,
      weeklyHours: selected?.hours,
      focus: step.title,
      objective: step.objective,
      stepsCompleted: selected ? progress(selected).count : undefined,
      classroom: {
        skill,
        verified,
        attempts: history.length,
        lastWeek: history.filter((x) => x.time > Date.now() - 604800000).length,
        lastPassed: history[0]?.passed,
      },
    }
    const data = await ai.chat(
      'mentor',
      advice,
      `Answer the study question in ${names[l]}. Use the skill, pace and focus. Suggest one realistic next step and ask a guiding question. Do not solve checks or certify mastery.`,
      { context, question, previous },
      signal(res),
    )
    if (res.destroyed) return
    guard(h.session(res.locals.digest) === owner, 401, 'session')
    res.json({ source: 'sarvam', next, ...data.value })
  })
}
