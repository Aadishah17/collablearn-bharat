import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { guard, id, line, paragraph, required, signed, type Install, type TableRow } from './hub.ts'
import { safeSource, chapters, categories } from '../shared/library.ts'
import { paths } from '../shared/course.ts'
import { profile } from '../shared/contracts.ts'
const draft = z.strictObject({
  title: line(96, 2),
  summary: line(260, 3),
  category: z.enum(categories),
  tags: z.array(line(28)).max(6),
  source: line(500, 0).refine(safeSource),
  content: paragraph(8000, 3),
  visibility: z.enum(['private', 'link', 'public']),
})
function valid(input: z.infer<typeof draft>) {
  const list = chapters(input.title, input.content)
  guard(
    list.length && list.length <= 30 && list.every((c) => c.title.length <= 120 && c.body.length > 0),
    400,
    'invalid',
  )
  return [
    input.title,
    input.summary,
    input.category,
    JSON.stringify(input.tags),
    input.content,
    input.source,
    input.visibility,
    Date.now(),
  ]
}
const progress = z.strictObject({
  course: z.union([id, profile.shape.skill]),
  chapter: z.int().min(0).max(29),
  complete: z.boolean(),
})
export const library: Install = (r, h) => {
  function visible<T extends TableRow>(row: T, member?: string) {
    const { author, name, verified, tags, ...rest } = row
    return {
      ...rest,
      tags: JSON.parse(String(tags)),
      mine: author === member,
      author: { id: author, name, verified: !!verified },
    }
  }
  const fields =
    'm.id,m.author,m.title,m.summary,m.category,m.tags,m.visibility,m.revision,m.updated,a.name,a.verified'
  const from = ' FROM modules m JOIN members a ON m.author=a.id AND a.blocked=0 '
  function one(key: string, member?: string) {
    const row = required(
      h.one<TableRow & { content: string; title: string }>(
        'SELECT ' +
          fields +
          ',m.content,m.source' +
          from +
          "WHERE m.id=? AND (m.visibility!='private' OR m.author=?)",
        id.parse(key),
        member ?? '',
      ),
    )
    return visible(row, member)
  }
  function owned(key: string, user: string) {
    const existing = required(h.one('SELECT author,revision FROM modules WHERE id=?', id.parse(key)))
    guard(existing.author === user)
    return existing
  }
  r.get('/modules', (_req, res) => {
    const user = res.locals.member?.id
    const items = h.all(
      'SELECT ' + fields + from + "WHERE m.visibility='public' OR m.author=? ORDER BY m.updated DESC LIMIT 200",
      user ?? '',
    )
    res.json(items.map((row) => visible(row, user)))
  })
  r.get('/modules/:id', (req, res) => res.json(one(req.params.id, res.locals.member?.id)))
  r.post('/modules', (req, res) => {
    const user = signed(res).id
    const key = randomUUID()
    const values = valid(draft.parse(req.body))
    guard(Number(h.one('SELECT COUNT(*) AS n FROM modules WHERE author=?', user)?.n) < 100, 409, 'full')
    h.run(
      'INSERT INTO modules (id,author,title,summary,category,tags,content,source,visibility,updated) VALUES (?,?,?,?,?,?,?,?,?,?)',
      key,
      user,
      ...values,
    )
    res.status(201).json(one(key, user))
  })
  r.post('/modules/:id', (req, res) => {
    const user = signed(res).id
    const key = req.params.id
    const current = owned(key, user)
    const input = draft.extend({ revision: z.int().positive() }).parse(req.body)
    guard(current.revision === input.revision, 409, 'conflict')
    h.atomic(() => {
      const previous = required(h.one('SELECT content FROM modules WHERE id=?', key))
      if (previous.content !== input.content) h.run('DELETE FROM read_chapters WHERE course=?', key)
      h.run(
        'UPDATE modules SET title=?,summary=?,category=?,tags=?,content=?,source=?,visibility=?,updated=?,revision=revision+1 WHERE id=?',
        ...valid(input),
        key,
      )
    })
    res.json(one(key, user))
  })
  r.delete('/modules/:id', (req, res) => {
    owned(req.params.id, signed(res).id)
    h.run('DELETE FROM modules WHERE id=?', req.params.id)
    res.json({ deleted: true })
  })
  r.get('/completion', (_req, res) => {
    const grouped: Record<string, number[]> = {}
    const rows = h.all(
      'SELECT course,chapter FROM read_chapters c LEFT JOIN modules m ON m.id=c.course LEFT JOIN members a ON a.id=m.author WHERE c.owner=? AND (course IN (?,?,?) OR (a.blocked=0 AND (m.visibility!=? OR m.author=?))) ORDER BY chapter',
      res.locals.guest,
      ...Object.keys(paths),
      'private',
      res.locals.member?.id ?? '',
    )
    for (const row of rows) (grouped[String(row.course)] ??= []).push(Number(row.chapter))
    res.json(grouped)
  })
  r.post('/completion', (req, res) => {
    const { course, chapter, complete } = progress.parse(req.body)
    const builtin = profile.shape.skill.safeParse(course)
    let length: number
    if (builtin.success) length = paths[builtin.data].length
    else {
      const item = one(course, res.locals.member?.id)
      length = chapters(String(item.title), String(item.content)).length
    }
    guard(chapter < length, 400, 'invalid')
    if (complete)
      h.run('INSERT OR IGNORE INTO read_chapters VALUES (?,?,?,?)', res.locals.guest, course, chapter, Date.now())
    else
      h.run(
        'DELETE FROM read_chapters WHERE owner=? AND course=? AND chapter=?',
        res.locals.guest,
        course,
        chapter,
      )
    res.json({ complete })
  })
}
