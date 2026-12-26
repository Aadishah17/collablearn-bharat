import { Campus } from './campus.ts'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { LearningStore, guestLifetime } from './repository.ts'

export class Store extends LearningStore {
  database: DatabaseSync
  override campus: Campus
  constructor(filename: string, options: { sandbox?: boolean; googleClient?: string } = {}) {
    if (options.sandbox && filename !== ':memory:') throw Error('Practice roles need an isolated store')
    const database = new DatabaseSync(filename)
    super(async (sql, ...args) => database.prepare(sql).all(...args))
    this.database = database
    database.exec('PRAGMA foreign_keys=ON; PRAGMA secure_delete=ON;')
    database.exec(readFileSync(new URL('../drizzle/0000_classroom.sql', import.meta.url), 'utf8'))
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
    database.exec(readFileSync(new URL('../drizzle/0001_guest_expiry.sql', import.meta.url), 'utf8'))
    database.prepare('DELETE FROM guests WHERE expires<=?').run(Date.now())
    this.campus = new Campus(database, options)
  }
  close() {
    this.database.close()
  }
}
