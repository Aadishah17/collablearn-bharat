import { randomUUID } from 'node:crypto'
import type { DatabaseSync, SQLInputValue } from 'node:sqlite'
import type { Response, Router } from 'express'
import { z } from 'zod'
import { Fault } from './fault.ts'
import type { Member, Person, Role } from '../shared/campus.ts'
import type { Sarvam } from './sarvam.ts'
import type { LearningStore } from './repository.ts'

export type Config = {
  cookieName: string
  clearAudio: () => number
  removeAudio: (owner: string) => void
  mode: 'live' | 'demo'
  ai: Sarvam
  origin?: string
  store: LearningStore
}
export type TableRow = Record<string, string | number | null>
export const id = z.uuid()
export const line = (max = 80, min = 1) =>
  z
    .string()
    .trim()
    .min(min)
    .max(max)
    .regex(/^[^\p{Cc}]*$/u)
export const paragraph = (max = 1600, min = 1) =>
  z
    .string()
    .trim()
    .min(min)
    .max(max)
    .refine((s) => !/[\p{Cc}]/u.test(s.replace(/[\r\n\t]/g, '')))
export function required<T>(value: T, code = 'not_found'): NonNullable<T> {
  if (value == null) throw new Fault(404, code)
  return value
}
export function guard(value: unknown, status = 403, code = 'denied'): asserts value {
  if (!value) throw new Fault(status, code)
}
export function signed(res: Response, roles?: Role[]): Member {
  const member = res.locals.member as Member | null
  guard(member, 401, 'signin')
  guard(!roles || roles.includes(member.role))
  return member
}
export const signal = (res: Response) => {
  const controller = new AbortController()
  res.once('close', () => controller.abort())
  return controller.signal
}
export class Hub {
  db: DatabaseSync
  sandbox: boolean
  googleClient: string
  constructor(db: DatabaseSync, sandbox = false, googleClient = '') {
    this.db = db
    this.sandbox = sandbox
    this.googleClient = googleClient
  }
  one<T = TableRow>(sql: string, ...values: SQLInputValue[]) {
    return this.db.prepare(sql).get(...values) as T | undefined
  }
  all<T = TableRow>(sql: string, ...values: SQLInputValue[]) {
    return this.db.prepare(sql).all(...values) as T[]
  }
  run(sql: string, ...values: SQLInputValue[]) {
    return this.db.prepare(sql).run(...values).changes
  }
  atomic<T>(write: () => T): T {
    this.db.exec('BEGIN IMMEDIATE')
    try {
      const result = write()
      this.db.exec('COMMIT')
      return result
    } catch (error) {
      this.db.exec('ROLLBACK')
      throw error
    }
  }
  session(digest: string): string | null {
    const row = this.one(
      `SELECT m.owner FROM signins s JOIN members m ON m.id=s.member
   WHERE s.digest=? AND s.expires>? AND m.blocked=0
   UNION ALL SELECT g.id FROM guests g WHERE g.id=? AND g.expires>? AND NOT EXISTS(SELECT 1 FROM members m WHERE m.owner=g.id)`,
      digest,
      Date.now(),
      digest,
      Date.now(),
    )
    return row ? String(row.owner) : null
  }
  blocked(a: string, b: string) {
    return !!this.one(
      'SELECT 1 FROM blocked_pairs WHERE (member=? AND peer=?) OR (member=? AND peer=?)',
      a,
      b,
      b,
      a,
    )
  }
  notify(member: string, actor: string, event: string, path: string) {
    if (member === actor || this.blocked(member, actor)) return
    this.run(
      'INSERT INTO notices(id,member,actor,event,path,created) VALUES(?,?,?,?,?,?)',
      randomUUID(),
      member,
      actor,
      event,
      path,
      Date.now(),
    )
  }
  settings() {
    const r = required(this.one('SELECT * FROM preferences WHERE id=1'))
    return { platform: String(r.platform), maintenance: !!r.maintenance, passwordLength: Number(r.passwordLength) }
  }
  person(id: string, publicOnly = false): Person {
    const row = required(
      this.one<Person>(
        'SELECT id,name,bio,photo,role,verified,allowMessages FROM members WHERE id=? AND blocked=0 AND (listed=1 OR ?=0)',
        id,
        Number(publicOnly),
      ),
    )
    return { ...row, verified: !!row.verified, allowMessages: !!row.allowMessages }
  }
  member(owner: string): Member | null {
    const row = this.one<Member>(
      'SELECT id,email,listed,google IS NOT NULL AS google,proUntil,created FROM members WHERE owner=? AND blocked=0',
      owner,
    )
    return row ? { ...row, ...this.person(row.id), listed: !!row.listed, google: !!row.google } : null
  }
}
export type Install = (router: Router, hub: Hub, config: Config) => void
