import { randomUUID } from 'node:crypto'
import type { Attempt, Profile, Concept, Invite, Lang, PeerAttempt, Probe } from '../shared/course.ts'
import { grade } from './checks.ts'

export const guestLifetime = 30 * 24 * 60 * 60 * 1000

type Row = Record<string, unknown>
type Query = (sql: string, ...values: (string | number | null)[]) => Promise<Row[]>

// SQLite and D1 return rows for reads and for writes with RETURNING.
export class LearningStore {
  declare campus?: import('./campus.ts').Campus
  private query: Query
  constructor(query: Query) {
    this.query = query
  }
  async purge() {
    await this.query('DELETE FROM guests WHERE expires<=?', Date.now())
  }
  async has(guest: string) {
    const [row] = await this.query('SELECT 1 FROM guests WHERE id=? AND expires>?', guest, Date.now())
    return !!row
  }
  async add(guest: string) {
    await this.query('INSERT INTO guests(id,expires) VALUES(?,?)', guest, Date.now() + guestLifetime)
  }
  async remove(guest: string) {
    await this.query('DELETE FROM guests WHERE id=?', guest)
  }
  async createChallenge(owner: string, id: Concept, l: Lang) {
    const challenge = randomUUID()
    await this.query(
      `INSERT INTO challenges (id,owner,concept,variant,language,created)
       SELECT ?,?,?,COUNT(*)+1,?,? FROM challenges WHERE owner=? AND concept=?`,
      challenge,
      owner,
      id,
      l,
      Date.now(),
      owner,
      id,
    )
    return challenge
  }
  async invites(guest: string): Promise<Invite[]> {
    const rows = await this.query(
      `SELECT id,concept,language,created,owner=? AS mine FROM challenges
       WHERE owner=? OR id IN (SELECT challenge FROM responses WHERE guest=?) ORDER BY created DESC LIMIT 50`,
      guest,
      guest,
      guest,
    )
    return rows.map((r) => ({
      id: String(r.id),
      conceptId: r.concept as Concept,
      language: r.language as Lang,
      created: Number(r.created),
      canRevoke: !!r.mine,
    }))
  }
  async revoke(guest: string, id: string) {
    const [row] = await this.query('DELETE FROM challenges WHERE id=? AND owner=? RETURNING id', id, guest)
    return !!row
  }
  async respond(guest: string, id: string, choice: number, value: number, text: string | null) {
    await this.query(
      `INSERT INTO responses VALUES(?,?,?,?,?)
       ON CONFLICT(challenge,guest) DO UPDATE SET choice=excluded.choice,value=excluded.value,shared_text=excluded.shared_text`,
      id,
      guest,
      choice,
      value,
      text,
    )
  }
  async withdraw(guest: string, id: string) {
    await this.query('DELETE FROM responses WHERE challenge=? AND guest=?', id, guest)
  }
  async challenge(guest: string, id: string) {
    const [c] = await this.query('SELECT * FROM challenges WHERE id=?', id)
    if (!c) return null
    const variant = Number(c.variant)
    const conceptId = c.concept as Concept
    function attempt(r: Row): PeerAttempt {
      const choice = Number(r.choice),
        value = Number(r.value)
      return { choice, value, text: r.shared_text as string | null, ...grade(conceptId, variant, choice, value) }
    }
    // Gate shared responses on the reader's attempt in this same query.
    const rows = await this.query(
      `SELECT choice,value,shared_text,guest=? AS mine FROM responses
       WHERE challenge=? AND (guest=? OR (shared_text IS NOT NULL AND
         EXISTS (SELECT 1 FROM responses WHERE challenge=? AND guest=?)))
       ORDER BY mine DESC,rowid DESC LIMIT 13`,
      guest,
      id,
      guest,
      id,
      guest,
    )
    return {
      id,
      variant,
      conceptId,
      language: c.language as Lang,
      created: Number(c.created),
      canRevoke: c.owner === guest,
      mine: rows[0]?.mine ? attempt(rows[0]) : null,
      others: rows.slice(1).map(attempt),
    }
  }
  async profile(guest: string): Promise<Profile | null> {
    const [row] = await this.query('SELECT profile FROM guests WHERE id=?', guest)
    return typeof row?.profile === 'string' ? JSON.parse(row.profile) : null
  }
  async save(guest: string, p: Profile) {
    await this.query('UPDATE guests SET profile=? WHERE id=?', JSON.stringify(p), guest)
  }
  async history(guest: string): Promise<Attempt[]> {
    const rows = await this.query(
      `SELECT concept,probe,decision,calculation,time FROM tickets
       JOIN attempts ON tickets.id=attempts.ticket WHERE guest=? ORDER BY time DESC, attempts.rowid DESC`,
      guest,
    )
    return rows.map((r) => ({
      conceptId: r.concept as Concept,
      probe: r.probe as Probe,
      decision: !!r.decision,
      calculation: !!r.calculation,
      passed: !!(r.decision && r.calculation),
      time: Number(r.time),
    }))
  }
  async issue(guest: string, id: Concept, probe: Probe) {
    await this.query(
      `DELETE FROM tickets WHERE guest=? AND created<? AND
       NOT EXISTS (SELECT 1 FROM attempts WHERE ticket=tickets.id)`,
      guest,
      Date.now() - 3600000,
    )
    const ticket = randomUUID()
    const [row] = await this.query(
      `INSERT INTO tickets (id,guest,concept,variant,created,probe)
       SELECT ?,?,?,COUNT(*),?,? FROM tickets JOIN attempts ON tickets.id=attempts.ticket
       WHERE guest=? AND concept=? RETURNING variant`,
      ticket,
      guest,
      id,
      Date.now(),
      probe,
      guest,
      id,
    )
    return { variant: Number(row.variant), ticket }
  }
  async check(guest: string, ticket: string, choice: number, value: number) {
    const [row] = await this.query(
      'SELECT concept,variant,probe FROM tickets WHERE id=? AND guest=? AND created>=?',
      ticket,
      guest,
      Date.now() - 3600000,
    )
    if (!row) return null
    const conceptId = row.concept as Concept
    const probe = row.probe as Probe
    const variant = Number(row.variant)
    const result = grade(conceptId, variant, choice, value, probe)
    const [saved] = await this.query(
      `INSERT OR IGNORE INTO attempts
       SELECT id,?,?,? FROM tickets WHERE id=? AND guest=? AND created>=? RETURNING ticket`,
      Number(result.decision),
      Number(result.calculation),
      Date.now(),
      ticket,
      guest,
      Date.now() - 3600000,
    )
    return saved ? { ...result, conceptId, probe, variant } : null
  }
}
