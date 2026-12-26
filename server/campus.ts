import express from 'express'
import type { Router } from 'express'
import { readFileSync } from 'node:fs'
import type { DatabaseSync } from 'node:sqlite'
import { Hub, guard, type Config } from './hub.ts'
import { accounts } from './accounts.ts'
import { canManage, type CampusInfo } from '../shared/campus.ts'

export class Campus extends Hub {
  constructor(db: DatabaseSync, options: { sandbox?: boolean; googleClient?: string } = {}) {
    super(db, options.sandbox, options.googleClient)
    db.exec(readFileSync(new URL('./campus.sql', import.meta.url), 'utf8'))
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
  clearLearning(owner: string) {
    this.atomic(() => {
      for (const [table, key] of [
        ['tickets', 'guest'],
        ['challenges', 'owner'],
        ['responses', 'guest'],
      ])
        this.run(`DELETE FROM ${table} WHERE ${key}=?`, owner)
      this.run('UPDATE guests SET profile=NULL WHERE id=?', owner)
    })
  }
  info(owner: string): CampusInfo {
    return { ...this.settings(), googleClient: this.googleClient, sandbox: this.sandbox, me: this.member(owner) }
  }
  install(router: Router, config: Config) {
    guard(!this.sandbox || (!config.origin && config.mode === 'demo'))
    router.use((req, res, next) => {
      const member = this.member(res.locals.guest)
      res.locals.member = member
      if (this.settings().maintenance && !canManage(member?.role)) {
        guard(
          [
            '/state',
            '/hub/status',
            '/hub/login',
            '/hub/google',
            '/hub/logout',
            '/hub/logout-all',
            '/hub/delete',
            '/hub/sandbox',
          ].includes(req.path),
          503,
          'maintenance',
        )
      }
      next()
    })
    const hub = express.Router()
    accounts(hub, this, config)
    router.use('/hub', hub)
  }
}
