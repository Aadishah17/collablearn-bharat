import { DatabaseSync } from 'node:sqlite'
import { randomUUID } from 'node:crypto'
import type { Attempt, Profile, Concept, Invite, Lang, PeerAttempt, Probe } from '../shared/course.ts'
import { grade } from './checks.ts'

export const guestLifetime = 30 * 24 * 60 * 60 * 1000

export class Store {
  database: DatabaseSync
  constructor(filename: string) {
    this.database = new DatabaseSync(filename)
    this.database.exec(`
      PRAGMA foreign_keys=ON;
      PRAGMA secure_delete=ON;
      CREATE TABLE IF NOT EXISTS guests(id TEXT PRIMARY KEY, profile TEXT,expires INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS tickets(
        id TEXT PRIMARY KEY, guest TEXT REFERENCES guests(id) ON DELETE CASCADE,
        concept TEXT NOT NULL, variant INTEGER NOT NULL, created INTEGER NOT NULL,
        probe TEXT NOT NULL DEFAULT 'core' CHECK(probe IN ('core','pointer')));
      CREATE TABLE IF NOT EXISTS attempts(
        ticket TEXT PRIMARY KEY REFERENCES tickets(id) ON DELETE CASCADE,
        decision INTEGER NOT NULL, calculation INTEGER NOT NULL, time INTEGER NOT NULL);
      CREATE INDEX IF NOT EXISTS by_guest ON tickets(guest,concept);
      CREATE TABLE IF NOT EXISTS challenges(
        id TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES guests(id) ON DELETE CASCADE,
        concept TEXT NOT NULL, variant INTEGER NOT NULL, language TEXT NOT NULL, created INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS responses(
        challenge TEXT REFERENCES challenges(id) ON DELETE CASCADE,
        guest TEXT REFERENCES guests(id) ON DELETE CASCADE,
        choice INTEGER NOT NULL, value INTEGER NOT NULL, shared_text TEXT,
        PRIMARY KEY(challenge,guest));
    `)
    if (
      !this.database
        .prepare('PRAGMA table_info(tickets)')
        .all()
        .some((r) => r.name === 'probe')
    ) {
      this.database.exec("ALTER TABLE tickets ADD COLUMN probe TEXT NOT NULL DEFAULT 'core'")
    }
    if (
      !this.database
        .prepare('PRAGMA table_info(guests)')
        .all()
        .some((r) => r.name === 'expires')
    ) {
      this.database.exec('ALTER TABLE guests ADD COLUMN expires INTEGER NOT NULL DEFAULT 0')
      this.database.prepare('UPDATE guests SET expires=?').run(Date.now() + guestLifetime)
    }
    this.database.exec('CREATE INDEX IF NOT EXISTS guest_expiry ON guests(expires)')
    this.purge()
  }
  close() {
    this.database.close()
  }
  purge() {
    this.database.prepare('DELETE FROM guests WHERE expires<=?').run(Date.now())
  }
  has(guest: string) {
    return !!this.database.prepare('SELECT 1 FROM guests WHERE id=? AND expires>?').get(guest, Date.now())
  }
  add(guest: string) {
    this.database.prepare('INSERT INTO guests(id,expires) VALUES(?,?)').run(guest, Date.now() + guestLifetime)
  }
  remove(guest: string) {
    this.database.prepare('DELETE FROM guests WHERE id=?').run(guest)
  }
  createChallenge(owner: string, id: Concept, l: Lang) {
    const challenge = randomUUID()
    const variant =
      Number(
        this.database.prepare('SELECT COUNT(*) AS n FROM challenges WHERE owner=? AND concept=?').get(owner, id)
          ?.n,
      ) + 1
    this.database
      .prepare('INSERT INTO challenges VALUES(?,?,?,?,?,?)')
      .run(challenge, owner, id, variant, l, Date.now())
    return challenge
  }
  invites(guest: string): Invite[] {
    return this.database
      .prepare(
        `SELECT id,concept,language,created,owner=? AS mine FROM challenges
      WHERE owner=? OR id IN (SELECT challenge FROM responses WHERE guest=?) ORDER BY created DESC LIMIT 50`,
      )
      .all(guest, guest, guest)
      .map((r) => ({
        id: String(r.id),
        conceptId: r.concept as Concept,
        language: r.language as Lang,
        created: Number(r.created),
        canRevoke: !!r.mine,
      }))
  }
  revoke(guest: string, id: string) {
    return this.database.prepare('DELETE FROM challenges WHERE id=? AND owner=?').run(id, guest).changes
  }
  respond(guest: string, id: string, choice: number, value: number, text: string | null) {
    this.database
      .prepare(
        `INSERT INTO responses VALUES(?,?,?,?,?)
      ON CONFLICT(challenge,guest) DO UPDATE SET choice=excluded.choice,value=excluded.value,shared_text=excluded.shared_text`,
      )
      .run(id, guest, choice, value, text)
  }
  withdraw(guest: string, id: string) {
    this.database.prepare('DELETE FROM responses WHERE challenge=? AND guest=?').run(id, guest)
  }
  challenge(guest: string, id: string) {
    const challenge = this.database.prepare('SELECT * FROM challenges WHERE id=?').get(id)
    if (!challenge) return null
    const variant = Number(challenge.variant)
    const conceptId = challenge.concept as Concept
    function attempt(r: Record<string, unknown>): PeerAttempt {
      const choice = Number(r.choice),
        value = Number(r.value)
      return { choice, value, text: r.shared_text as string | null, ...grade(conceptId, variant, choice, value) }
    }
    const me = this.database.prepare('SELECT * FROM responses WHERE challenge=? AND guest=?').get(id, guest)
    const others = me
      ? this.database
          .prepare(
            `SELECT choice,value,shared_text FROM responses
      WHERE challenge=? AND guest<>? AND shared_text IS NOT NULL ORDER BY rowid DESC LIMIT 12`,
          )
          .all(id, guest)
          .map(attempt)
      : []
    return {
      id,
      variant,
      conceptId,
      language: challenge.language as Lang,
      created: Number(challenge.created),
      canRevoke: challenge.owner === guest,
      mine: me ? attempt(me) : null,
      others,
    }
  }
  profile(guest: string): Profile | null {
    const value = this.database.prepare('SELECT profile FROM guests WHERE id=?').get(guest)?.profile
    return typeof value === 'string' ? JSON.parse(value) : null
  }
  save(guest: string, p: Profile) {
    this.database.prepare('UPDATE guests SET profile=? WHERE id=?').run(JSON.stringify(p), guest)
  }
  history(guest: string): Attempt[] {
    const rows = this.database
      .prepare(
        `SELECT concept,probe,decision,calculation,time FROM tickets
      JOIN attempts ON tickets.id=attempts.ticket WHERE guest=? ORDER BY time DESC, attempts.rowid DESC`,
      )
      .all(guest)
    return rows.map((r) => ({
      conceptId: r.concept as Attempt['conceptId'],
      probe: r.probe as Probe,
      decision: !!r.decision,
      calculation: !!r.calculation,
      passed: !!(r.decision && r.calculation),
      time: Number(r.time),
    }))
  }
  issue(guest: string, id: Concept, probe: Probe) {
    this.database
      .prepare(
        `DELETE FROM tickets WHERE guest=? AND created<? AND
      NOT EXISTS (SELECT 1 FROM attempts WHERE ticket=tickets.id)`,
      )
      .run(guest, Date.now() - 3600000)
    const variant = Number(
      this.database
        .prepare(
          `SELECT COUNT(*) AS n FROM tickets
      JOIN attempts ON tickets.id=attempts.ticket WHERE guest=? AND concept=?`,
        )
        .get(guest, id)?.n,
    )
    const ticket = randomUUID()
    this.database
      .prepare('INSERT INTO tickets VALUES(?,?,?,?,?,?)')
      .run(ticket, guest, id, variant, Date.now(), probe)
    return { variant, ticket }
  }
  check(guest: string, ticket: string, choice: number, value: number) {
    const row = this.database
      .prepare('SELECT concept,variant,probe FROM tickets WHERE id=? AND guest=? AND created>=?')
      .get(ticket, guest, Date.now() - 3600000)
    if (!row) return null
    const conceptId = row.concept as Concept
    const probe = row.probe as Probe
    const variant = Number(row.variant)
    const result = grade(conceptId, variant, choice, value, probe)
    const saved = this.database
      .prepare('INSERT OR IGNORE INTO attempts VALUES(?,?,?,?)')
      .run(ticket, Number(result.decision), Number(result.calculation), Date.now())
    return saved.changes ? { ...result, conceptId, probe, variant } : null
  }
}
