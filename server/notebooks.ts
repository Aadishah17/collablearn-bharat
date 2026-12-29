import express from 'express'
import { maxBytes } from '../shared/audio.ts'
import { sampleClaim } from '../shared/lessons.ts'
import { wav } from './audio.ts'
import { clean, scan } from './notes.ts'
import { randomUUID } from 'node:crypto'
import { rateLimit } from 'express-rate-limit'
import type { Request, Response } from 'express'
import { z } from 'zod'
import { conceptId, language, profile } from '../shared/contracts.ts'
import { concepts } from '../shared/course.ts'
import { lesson } from '../shared/lessons.ts'
import {
  activities,
  materialTypes,
  starter,
  selectSources,
  type Book,
  type Entry,
  type Notebook,
  type Source,
  type SourceDraft,
  type Selected,
} from '../shared/notebook.ts'
import { guard, id, line, paragraph, required, signal, type Hub, type Install } from './hub.ts'
import { generate } from './grounding.ts'
const title = line(96)
const create = z.strictObject({ title, language })
const rev = z.int().positive()
const input = z.strictObject({ title, kind: z.enum(materialTypes), text: paragraph(8000, 3) })
const note = z.strictObject({ title, body: paragraph(6000) })
const selected = z
  .array(z.strictObject({ id, revision: rev }))
  .min(1)
  .max(10)
  .refine((items) => new Set(items.map((x) => x.id)).size === items.length)
const action = z
  .strictObject({
    selected,
    kind: z.enum(activities),
    question: paragraph(1200, 2).optional(),
    context: id.optional(),
    explain: z.literal(true).optional(),
  })
  .refine((d) =>
    d.kind === 'ask' ? !!d.question && !(d.explain && d.context) : !d.question && !d.context && !d.explain,
  )
const bookFields = `SELECT b.id,b.title,b.created,b.updated,b.language,b.starred,(SELECT COUNT(*) FROM sources WHERE book=b.id) sourceCount,(SELECT COUNT(*) FROM memos WHERE book=b.id) noteCount FROM notebooks b WHERE owner=?`
function consent(req: Request) {
  guard(req.get('X-Consent') === 'yes', 403, 'consent')
}
function privateBook(h: Hub, res: Response, key: unknown) {
  const row = required(h.one<Book>(bookFields + ' AND id=?', res.locals.guest, id.parse(key)))
  return { ...row, starred: !!row.starred }
}
function sources(h: Hub, book: string) {
  return h.all<Source>(
    'SELECT id,title,kind,text,revision,created FROM sources WHERE book=? ORDER BY created,rowid',
    book,
  )
}
function picked(h: Hub, book: string, selection: Selected[]) {
  const items = sources(h, book)
  return selection.map(({ id, revision }) => {
    const item = items.find((s) => s.id === id && s.revision === revision)
    guard(item, 409, 'conflict')
    return item
  })
}
function insert(h: Hub, book: string, data: SourceDraft) {
  guard(Number(h.one('SELECT COUNT(*) n FROM sources WHERE book=?', book)?.n) < 10, 409, 'full')
  const source = { ...data, id: randomUUID(), created: Date.now(), revision: 1 }
  h.run(
    'INSERT INTO sources(id,book,title,kind,text,created) VALUES(?,?,?,?,?,?)',
    source.id,
    book,
    data.title,
    data.kind,
    data.text,
    source.created,
  )
  return source
}
function add(h: Hub, owner: string, data: z.infer<typeof create>, docs: SourceDraft[] = []) {
  const key = randomUUID(),
    now = Date.now()
  h.atomic(() => {
    guard(Number(h.one('SELECT COUNT(*) n FROM notebooks WHERE owner=?', owner)?.n) < 24, 409, 'full')
    h.run(
      'INSERT INTO notebooks(id,owner,title,language,created,updated) VALUES(?,?,?,?,?,?)',
      key,
      owner,
      data.title,
      data.language,
      now,
      now,
    )
    for (const doc of docs) insert(h, key, doc)
  })
  return { id: key }
}
function touch(h: Hub, book: string) {
  h.run('UPDATE notebooks SET updated=? WHERE id=?', Date.now(), book)
}
function clearReferences(h: Hub, book: string, source: string) {
  h.run(
    "DELETE FROM study_entries WHERE book=? AND EXISTS(SELECT 1 FROM json_each(payload,'$.selected') j WHERE json_extract(j.value,'$.id')=?)",
    book,
    source,
  )
  h.run(
    "DELETE FROM reading_links WHERE book=? AND EXISTS(SELECT 1 FROM json_each(selected) j WHERE json_extract(j.value,'$.id')=?)",
    book,
    source,
  )
  touch(h, book)
}
function entry(h: Hub, book: string, key: unknown) {
  const row = required(
    h.one('SELECT payload,answers FROM study_entries WHERE book=? AND id=?', book, id.parse(key)),
  )
  return { value: JSON.parse(String(row.payload)) as Entry, answers: JSON.parse(String(row.answers)) as string[] }
}
function shared(h: Hub, key: string) {
  const row = required(
    h.one<Book & { selected: string }>(
      'SELECT b.id,b.title,b.language,r.selected FROM reading_links r JOIN notebooks b ON b.id=r.book LEFT JOIN members m ON m.owner=b.owner WHERE r.id=? AND COALESCE(m.blocked,0)=0',
      id.parse(key),
    ),
  )
  const items = picked(h, row.id, JSON.parse(row.selected)).map(({ title, text, kind }) => ({ title, text, kind }))
  return { title: row.title, language: row.language, sources: items }
}
export const notebooks: Install = (r, h, { ai, mode }) => {
  const limit = rateLimit({
    windowMs: 60000,
    limit: mode === 'live' ? 15 : 90,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: 'rate' },
  })
  r.post(
    '/capture',
    limit,
    express.raw({ type: 'audio/wav', limit: maxBytes, inflate: false }),
    async (req, res) => {
      consent(req)
      const {
        language: l,
        question,
        conceptId: topic,
      } = z
        .strictObject({ language, conceptId: conceptId.default('pair'), question: z.literal('1').optional() })
        .parse(req.query)
      const clip = wav(req.body)
      const transcript =
        mode === 'live'
          ? await ai.transcribe(clip, l, signal(res), null)
          : question
            ? lesson(topic, l).ask
            : sampleClaim(topic, l)
      if (mode === 'live') {
        if (res.destroyed) return
        guard(h.session(res.locals.digest) === res.locals.guest, 401, 'session')
      }
      res.json({ transcript, fixture: mode === 'demo' })
    },
  )
  r.post('/scan', limit, express.raw({ type: 'image/png', limit: '2mb', inflate: false }), async (req, res) => {
    consent(req)
    guard(mode === 'live', 415, 'extraction')
    guard(req.get('x-scan-consent') === 'yes', 403, 'consent')
    const l = language.parse(req.query.language)
    const text = await ai.parsePage(scan(req.body), l, signal(res))
    if (res.destroyed) return
    guard(h.session(res.locals.digest) === res.locals.guest, 401, 'session')
    res.json({ text: clean(text) })
  })
  const bookPath = '/books/:book'
  r.get('/books', (_req, res) =>
    res.json(
      h
        .all<Book>(bookFields + ' ORDER BY starred DESC,updated DESC', res.locals.guest)
        .map((row) => ({ ...row, starred: !!row.starred })),
    ),
  )
  r.post('/books', (req, res) => {
    const { source, ...data } = create.extend({ source: input.optional() }).parse(req.body)
    if (source) consent(req)
    res.status(201).json(add(h, res.locals.guest, data, source ? [source] : []))
  })
  r.post('/books/sample', (req, res) => {
    const { skill, language: l } = z.strictObject({ skill: profile.shape.skill, language }).parse(req.body)
    const set = starter(skill, l)
    res.status(201).json(add(h, res.locals.guest, set, set.sources))
  })
  r.get(bookPath, (req, res) => {
    const b = privateBook(h, res, req.params.book)
    const share = h.one('SELECT id,selected FROM reading_links WHERE book=?', b.id)
    const record: Notebook = {
      ...b,
      sources: sources(h, b.id),
      entries: h
        .all('SELECT payload FROM study_entries WHERE book=? ORDER BY created,rowid', b.id)
        .map((item) => JSON.parse(String(item.payload))),
      notes: h.all(
        'SELECT id,title,body,revision,entry,updated FROM memos WHERE book=? ORDER BY updated DESC',
        b.id,
      ),
      share: share ? { id: String(share.id), selected: JSON.parse(String(share.selected)) } : undefined,
    }
    res.json(record)
  })
  r.post(bookPath, (req, res) => {
    const b = privateBook(h, res, req.params.book)
    const data = create.extend({ starred: z.boolean() }).parse(req.body)
    h.run(
      'UPDATE notebooks SET title=?,language=?,starred=?,updated=? WHERE id=?',
      data.title,
      data.language,
      Number(data.starred),
      Date.now(),
      b.id,
    )
    if (data.title !== b.title) h.run('DELETE FROM reading_links WHERE book=?', b.id)
    res.json({ ...b, ...data })
  })
  r.delete(bookPath, (req, res) => {
    const b = privateBook(h, res, req.params.book)
    h.run('DELETE FROM notebooks WHERE id=?', b.id)
    res.json({ deleted: true })
  })
  r.post(bookPath + '/sources', (req, res) => {
    consent(req)
    const b = privateBook(h, res, req.params.book)
    const doc = insert(h, b.id, input.parse(req.body))
    touch(h, b.id)
    res.status(201).json(doc)
  })
  r.post(bookPath + '/sources/:source', (req, res) => {
    consent(req)
    const b = privateBook(h, res, req.params.book),
      key = id.parse(req.params.source)
    const data = input.extend({ revision: rev }).parse(req.body)
    h.atomic(() => {
      guard(
        h.run(
          'UPDATE sources SET title=?,kind=?,text=?,revision=revision+1 WHERE id=? AND book=? AND revision=?',
          data.title,
          data.kind,
          data.text,
          key,
          b.id,
          data.revision,
        ),
        409,
        'conflict',
      )
      clearReferences(h, b.id, key)
    })
    res.json({ id: key, revision: data.revision + 1 })
  })
  r.delete(bookPath + '/sources/:source', (req, res) => {
    const b = privateBook(h, res, req.params.book),
      key = id.parse(req.params.source)
    h.atomic(() => {
      guard(h.run('DELETE FROM sources WHERE id=? AND book=?', key, b.id), 404, 'not_found')
      clearReferences(h, b.id, key)
    })
    res.json({ deleted: true })
  })
  r.post(bookPath + '/generate', limit, async (req, res) => {
    consent(req)
    const b = privateBook(h, res, req.params.book)
    const data = action.parse(req.body)
    const docs = picked(h, b.id, data.selected)
    let previous = ''
    if (data.context) {
      const prior = entry(h, b.id, data.context).value
      guard(
        prior.kind === 'ask' &&
          !prior.explain &&
          prior.language === b.language &&
          JSON.stringify(prior.selected) === JSON.stringify(selectSources(docs)),
        409,
        'conflict',
      )
      previous = prior.question
    }
    function space() {
      guard(Number(h.one('SELECT COUNT(*) n FROM study_entries WHERE book=?', b.id)?.n) < 80, 409, 'full')
    }
    space()
    const result = await generate(
      mode === 'live' ? ai : undefined,
      docs,
      data.kind,
      b.language,
      data.question ?? '',
      previous,
      signal(res),
      data.explain,
    )
    if (res.destroyed) return
    guard(h.session(res.locals.digest) === res.locals.guest, 401, 'session')
    h.atomic(() => {
      guard(privateBook(h, res, b.id).language === b.language, 409, 'conflict')
      picked(h, b.id, data.selected)
      if (data.context)
        guard(h.one('SELECT 1 FROM study_entries WHERE book=? AND id=?', b.id, data.context), 409, 'conflict')
      space()
      const value: Entry = { ...result.entry, id: randomUUID(), created: Date.now() }
      h.run(
        'INSERT INTO study_entries VALUES(?,?,?,?,?,?)',
        value.id,
        b.id,
        data.kind,
        JSON.stringify(value),
        JSON.stringify(result.answers),
        value.created,
      )
      touch(h, b.id)
      res.locals.newEntry = value
    })
    res.status(201).json(res.locals.newEntry)
  })
  const target = bookPath + '/entries/:entry'
  r.post(target + '/listen', limit, async (req, res) => {
    consent(req)
    const b = privateBook(h, res, req.params.book)
    const { value } = entry(h, b.id, req.params.entry)
    const { index } = z.strictObject({ index: z.int().min(0).max(5) }).parse(req.body)
    const point = required(value.points[index])
    if (mode === 'demo') {
      for (const c of concepts) {
        const unit = lesson(c, value.language)
        for (const part of ['body', 'failure'] as const) {
          if (unit[part] === point.text) {
            res.json({ fixture: '/spoken/' + value.language + '-' + c + '-' + part + '.mp3' })
            return
          }
        }
      }
      res.json({ local: true })
      return
    }
    const text = value.kind === 'audio' ? point.question + ' ' + point.text : point.text
    const audio = await ai.speak(text, value.language, signal(res))
    if (res.destroyed) return
    guard(h.session(res.locals.digest) === res.locals.guest, 401, 'session')
    res.json({ audio })
  })
  r.post(target + '/check', (req, res) => {
    const b = privateBook(h, res, req.params.book)
    const { value, answers } = entry(h, b.id, req.params.entry)
    const { index, answer } = z.strictObject({ index: z.int().min(0).max(5), answer: line(80) }).parse(req.body)
    guard((value.kind === 'quiz' || value.explain) && value.questions[index] && answers[index], 400, 'invalid')
    const attempt = { passed: answer.normalize() === answers[index].normalize(), answer, expected: answers[index] }
    value.questions[index].attempt = attempt
    h.run('UPDATE study_entries SET payload=? WHERE id=? AND book=?', JSON.stringify(value), value.id, b.id)
    touch(h, b.id)
    res.json(attempt)
  })
  r.delete(target, (req, res) => {
    const b = privateBook(h, res, req.params.book)
    guard(
      h.run('DELETE FROM study_entries WHERE book=? AND id=?', b.id, id.parse(req.params.entry)),
      404,
      'not_found',
    )
    res.json({ removed: true })
  })
  r.delete(bookPath + '/chat', (req, res) => {
    const b = privateBook(h, res, req.params.book)
    h.run("DELETE FROM study_entries WHERE book=? AND kind='ask'", b.id)
    res.json({ removed: true })
  })
  r.post(bookPath + '/notes', (req, res) => {
    consent(req)
    const b = privateBook(h, res, req.params.book)
    const data = note.extend({ entry: id.optional() }).parse(req.body)
    if (data.entry) entry(h, b.id, data.entry)
    guard(Number(h.one('SELECT COUNT(*) n FROM memos WHERE book=?', b.id)?.n) < 100, 409, 'full')
    const key = randomUUID()
    h.run(
      'INSERT INTO memos(id,book,title,body,entry,updated) VALUES(?,?,?,?,?,?)',
      key,
      b.id,
      data.title,
      data.body,
      data.entry ?? null,
      Date.now(),
    )
    touch(h, b.id)
    res.status(201).json({ id: key, revision: 1 })
  })
  r.post(bookPath + '/notes/:memo', (req, res) => {
    consent(req)
    const b = privateBook(h, res, req.params.book)
    const data = note.extend({ revision: rev }).parse(req.body)
    guard(
      h.run(
        'UPDATE memos SET title=?,body=?,updated=?,revision=revision+1 WHERE book=? AND id=? AND revision=?',
        data.title,
        data.body,
        Date.now(),
        b.id,
        id.parse(req.params.memo),
        data.revision,
      ),
      409,
      'conflict',
    )
    touch(h, b.id)
    res.json({ revision: data.revision + 1 })
  })
  r.delete(bookPath + '/notes/:memo', (req, res) => {
    const b = privateBook(h, res, req.params.book)
    guard(h.run('DELETE FROM memos WHERE book=? AND id=?', b.id, id.parse(req.params.memo)), 404, 'not_found')
    res.json({ deleted: true })
  })
  r.post(bookPath + '/share', (req, res) => {
    consent(req)
    const b = privateBook(h, res, req.params.book)
    const data = z.strictObject({ selected }).parse(req.body)
    picked(h, b.id, data.selected)
    const key = randomUUID()
    h.run(
      'INSERT INTO reading_links VALUES (?,?,?) ON CONFLICT(book) DO UPDATE SET id=excluded.id,selected=excluded.selected',
      key,
      b.id,
      JSON.stringify(data.selected),
    )
    res.status(201).json({ id: key })
  })
  r.delete(bookPath + '/share', (req, res) => {
    const b = privateBook(h, res, req.params.book)
    h.run('DELETE FROM reading_links WHERE book=?', b.id)
    res.json({ revoked: true })
  })
  r.get('/reading/:link', (req, res) => res.json(shared(h, req.params.link)))
  r.post('/reading/:link/copy', (req, res) => {
    consent(req)
    const data = shared(h, req.params.link)
    res.status(201).json(add(h, res.locals.guest, data, data.sources))
  })
}
