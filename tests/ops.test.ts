import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { join as path } from 'node:path'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'
import { join, ok } from './campus.ts'
import { serve } from './http.ts'

test('sandbox has isolated synthetic roles, moderation and platform policies', async (t) => {
  const { request: owner, client } = await serve(t, { mode: 'demo', sandbox: true })
  const learner = client(),
    admin = client(),
    staff = client()
  await ok(owner, 'hub/sandbox', { role: 'owner' })
  await ok(learner, 'state')
  const { id } = await ok(learner, 'hub/sandbox', { role: 'learner' })
  const mod = await join(admin, 'Reviewer')
  await ok(staff, 'state')
  await ok(staff, 'hub/admin/analytics', undefined, 401)
  await ok(learner, 'hub/admin/analytics', undefined, 403)
  await ok(owner, 'hub/admin/users/' + mod.id, { role: 'admin' })
  const users = await ok(admin, 'hub/admin/users')
  assert.equal(users.length, 4)
  assert.ok(!JSON.stringify(users).includes('password'))
  const own = users.find((m: { role: string }) => m.role === 'owner')
  await ok(admin, 'hub/admin/users/' + own.id, { blocked: true }, 403)
  await ok(owner, 'hub/admin/users/' + own.id, { role: 'learner' }, 403)
  await ok(admin, 'hub/admin/users/' + id, { role: 'owner' }, 403)
  await ok(admin, 'hub/admin/users/' + id, { pro: true })
  assert.ok((await ok(learner, 'hub/mine')).proUntil > Date.now())
  await ok(admin, 'hub/admin/users/' + id, { verified: true })
  await ok(admin, 'hub/admin/users/' + id, { blocked: true })
  await ok(learner, 'hub/mine', undefined, 401)
  await ok(admin, 'hub/admin/users/' + id, { blocked: false })
  await ok(learner, 'state')
  await ok(learner, 'hub/sandbox', { role: 'learner' })
  const post = await ok(
    learner,
    'hub/posts',
    { title: 'Example', body: 'Example to review.', tags: [], category: 'Other' },
    201,
  )
  await ok(admin, 'hub/posts/' + post.id + '/report', { reason: 'Test report' }, 201)
  const reports = await ok(admin, 'hub/admin/reports')
  assert.equal(reports[0].post, post.id)
  assert.equal((await ok(admin, 'hub/admin/analytics')).reports, 1)
  await ok(admin, 'hub/admin/reports/' + reports[0].id, {})
  await ok(admin, 'hub/posts/' + post.id, null)
  const settings = { platform: 'Test school', maintenance: true, passwordLength: 14 }
  await ok(admin, 'hub/admin/settings', settings, 403)
  await ok(owner, 'hub/admin/settings', { ...settings, passwordLength: 1 }, 400)
  await ok(owner, 'hub/admin/settings', settings)
  await ok(learner, 'hub/posts', undefined, 503)
  assert.equal((await ok(staff, 'hub/status')).maintenance, true)
  await ok(owner, 'hub/admin/settings', { ...settings, maintenance: false })
  await ok(learner, 'hub/posts')
  await ok(owner, 'hub/admin/cache', {})
  await ok(owner, 'hub/admin/backup', {}, 409)
  assert.equal((await ok(admin, 'hub/admin/diagnose', {})).source, 'demo')
})
test('test checkout never grants a paid privilege, records only the chosen plan and rejects payment data', async (t) => {
  const { request, client } = await serve(t, { mode: 'demo' })
  const visitor = client()
  await ok(visitor, 'state')
  await ok(visitor, 'hub/checkout', { cycle: 'monthly', channel: 'practice' }, 401)
  await join(request)
  const plan = { cycle: 'annual', channel: 'practice' }
  await ok(request, 'hub/checkout', { ...plan, token: 'example' }, 400)
  await ok(request, 'hub/checkout', { ...plan, amount: 1 }, 400)
  const receipt = await ok(request, 'hub/checkout', plan, 201)
  assert.equal(receipt.charged, 0)
  await ok(request, 'hub/checkout', plan, 409)
  assert.equal((await ok(request, 'hub/mine')).proUntil, receipt.until)
  assert.equal((await ok(request, 'hub/receipts')).length, 1)
  await ok(request, 'hub/checkout', null)
  assert.equal((await ok(request, 'hub/mine')).proUntil, 0)
  const score = await ok(request, 'hub/achievements')
  assert.equal(score.xp, 0)
  assert.equal((await ok(request, 'hub/overview')).learners, 0)
  await ok(request, 'hub/completion', { course: 'dsa', chapter: 1, complete: true })
  const next = await ok(request, 'hub/achievements')
  assert.ok(next.xp > 0)
  assert.equal(next.streak, 1)
  assert.equal((await ok(request, 'hub/overview')).read, 1)
})
test('normal server has no role shortcut. Local promotion, consistent SQLite backup and mock live diagnostics', async (t) => {
  const temp = mkdtempSync(path(tmpdir(), 'bharat-ops-'))
  const filename = path(temp, 'local.sqlite')
  const { request } = await serve(t, {
    filename,
    transport: async () =>
      Response.json({
        choices: [{ finish_reason: 'stop', message: { content: JSON.stringify({ ready: true }) } }],
      }),
  })
  t.after(() => rmSync(temp, { recursive: true, force: true, maxRetries: 3 }))
  await ok(request, 'hub/sandbox', { role: 'owner' }, 403)
  const owner = await join(request, 'Local owner')
  function promote(id: string) {
    return spawnSync(process.execPath, ['scripts/owner.ts', id], {
      env: { ...process.env, DATABASE_PATH: filename },
      encoding: 'utf8',
    })
  }
  assert.notEqual(promote(randomUUID()).status, 0)
  assert.equal(promote(owner.id).status, 0)
  assert.equal((await ok(request, 'hub/mine')).role, 'owner')
  const status = await ok(request, 'hub/status')
  assert.equal(status.ai, 'configured')
  assert.ok(!JSON.stringify(status).includes('synthetic-placeholder'))
  await ok(request, 'hub/admin/diagnose', {}, 403)
  assert.equal((await request('hub/admin/diagnose', {}, { 'x-consent': 'yes' })).status, 200)
  const info = await ok(request, 'hub/admin/backup', {}, 201)
  assert.ok(!info.file.includes('/'))
  const db = new DatabaseSync(path(temp, 'backups', info.file), { readOnly: true })
  try {
    assert.equal(db.prepare('SELECT COUNT(*) n FROM members').get()?.n, 1)
  } finally {
    db.close()
  }
})

test('sandbox sessions cannot overwrite access to a persistent notebook on the same hostname', async (t) => {
  const normal = await serve(t, { mode: 'demo' })
  const sandbox = await serve(t, { mode: 'demo', sandbox: true })
  const header = { 'x-bharat': '1' }
  const first = await fetch(normal.base + 'state', { headers: header })
  const persistent = first.headers.get('set-cookie')!.split(';')[0]
  const trial = await fetch(sandbox.base + 'state', { headers: { ...header, cookie: persistent } })
  const disposable = trial.headers.get('set-cookie')!.split(';')[0]
  assert.notEqual(disposable.split('=')[0], persistent.split('=')[0])
  const both = persistent + '; ' + disposable
  for (const env of [normal, sandbox]) {
    const r = await fetch(env.base + 'hub/books', { headers: { ...header, cookie: both } })
    assert.equal(r.status, 200)
  }
  const entered = await sandbox.request('hub/sandbox', { role: 'learner' })
  assert.ok(entered.headers.get('set-cookie')!.startsWith('bharat_sandbox='))
  const left = await sandbox.request('hub/logout', {})
  assert.ok(left.headers.get('set-cookie')!.startsWith('bharat_sandbox='))
})
test('a local live launch requires a key and cannot silently publish or enter a sandbox', () => {
  for (const [args, extra] of [
    [[], {}],
    [['--sandbox'], { SARVAM_API_KEY: 'test' }],
    [[], { PUBLIC_ORIGIN: 'https://local.invalid', SARVAM_API_KEY: 'test' }],
  ] as const) {
    const child = spawnSync(process.execPath, ['server/start.ts', '--live', ...args], {
      encoding: 'utf8',
      timeout: 5500,
      env: {
        ...process.env,
        PORT: '4378',
        DATABASE_PATH: ':memory:',
        PUBLIC_ORIGIN: '',
        SARVAM_API_KEY: '',
        ...extra,
      },
    })
    assert.equal(child.status, 1)
    assert.match(child.stderr, /Live mode/)
  }
})
