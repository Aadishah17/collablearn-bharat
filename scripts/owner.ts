import { existsSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { z } from 'zod'
const file = process.env.DATABASE_PATH ?? 'data/bharat.sqlite'
if (!existsSync(file) || process.argv.length !== 3 || !z.uuid().safeParse(process.argv[2]).success) {
  console.error('Run against an existing local database with one profile ID. See the Campus section of README.')
  process.exit(1)
}
const db = new DatabaseSync(file)
try {
  const result = db.prepare("UPDATE members SET role='owner' WHERE id=? AND blocked=0").run(process.argv[2])
  if (!result.changes) {
    console.error('No active account matched that profile ID.')
    process.exitCode = 1
  } else console.log('Local profile promoted. Reload the browser to see the administration menu.')
} finally {
  db.close()
}
