import express from 'express'
import type { Router } from 'express'
import { readFileSync } from 'node:fs'
import type { DatabaseSync } from 'node:sqlite'
import { Hub, guard, type Config } from './hub.ts'
import { seed } from './seed.ts'
import { notebooks } from './notebooks.ts'
import { operations } from './operations.ts'
import { community } from './community.ts'
import { messaging } from './messaging.ts'
import { market } from './market.ts'
import { sessions } from './sessions.ts'
import { library } from './library.ts'
import { studio } from './studio.ts'
import { accounts } from './accounts.ts'
import { canManage, type CampusInfo } from '../shared/campus.ts'

export class Campus extends Hub {
  constructor(db: DatabaseSync, options: { sandbox?: boolean; googleClient?: string } = {}) {
    super(db, options.sandbox, options.googleClient)
    db.exec(readFileSync(new URL('./campus.sql', import.meta.url), 'utf8'))
    if (options.sandbox) seed(this)
  }
  clearLearning(owner: string) {
    this.atomic(() => {
      for (const [table, key] of [
        ['tickets', 'guest'],
        ['read_chapters', 'owner'],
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
    studio(hub, this, config)
    library(hub, this, config)
    market(hub, this, config)
    sessions(hub, this, config)
    community(hub, this, config)
    messaging(hub, this, config)
    operations(hub, this, config)
    notebooks(hub, this, config)
    router.use('/hub', hub)
  }
}
