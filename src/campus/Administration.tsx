import { useState } from 'react'
import { Link, NavLink, useParams } from 'react-router'
import { Activity, RefreshCcw, ShieldCheck } from 'lucide-react'
import { canManage } from '../../shared/campus'
import type { Analytics, Health, Account, Report } from '../../shared/operations'
import type { Discussion } from '../../shared/social'
import { Confirm, SignIn, Title, readForm, useDesk, useLoad, useSend } from './common'
export function Service() {
  const { me, info } = useDesk()
  const q = useLoad<Health>('status')
  const { send, busy, notice } = useSend()
  const [result, show] = useState('')
  if (!q.data) return q.fallback
  const data = q.data
  return (
    <>
      <Title
        title="Service status"
        description="This snapshot comes from the current server. A configured provider still needs a live request to verify access."
      >
        <button className="outline" onClick={() => void q.refetch()} disabled={q.isFetching}>
          <RefreshCcw size={17} />
          Refresh status
        </button>
      </Title>
      <section className="panel stack">
        <h2 className="row">
          <Activity />
          {data.maintenance ? 'Maintenance in progress' : 'Server responding'}
        </h2>
        <div className="row wrap spread">
          <span>Database</span>
          <b>SQLite · {data.storage === 'memory' ? 'temporary' : 'on disk'}</b>
        </div>
        <div className="row wrap spread">
          <span>Server uptime</span>
          <b>{data.uptime} seconds</b>
        </div>
        <div className="row wrap spread">
          <span>Google sign-in</span>
          <b>{info.googleClient ? 'Configured' : 'Off'}</b>
        </div>
        <div className="row wrap spread">
          <span>Sarvam</span>
          <b>
            {data.ai === 'demo'
              ? 'Demo fixtures'
              : data.ai === 'configured'
                ? 'Live · configured'
                : 'Live · missing credentials'}
          </b>
        </div>
        <small>
          Chat, transcription, speech and page extraction use the server configuration. This page makes no
          automatic provider requests.
        </small>
        {canManage(me?.role) && (
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault()
              show('')
              void send<{ source: string; ms: number }>(
                'admin/diagnose',
                {},
                (x) =>
                  show(
                    x.source === 'demo'
                      ? 'Demo is active. No provider request was made.'
                      : 'Sarvam 105B returned valid JSON in ' + x.ms + ' ms.',
                  ),
                '',
                data.mode === 'live',
              )
            }}
          >
            {data.mode === 'live' && (
              <label className="row">
                <input type="checkbox" required />
                Send a synthetic chat check to Sarvam. This can consume credits, including a bounded network retry.
              </label>
            )}
            <button disabled={busy || data.ai === 'missing'} className="outline">
              {data.mode === 'demo' ? 'Check demo mode' : 'Run live chat check'}
            </button>
            {notice}
            {result && (
              <p className="positive" role="status">
                {result}
              </p>
            )}
          </form>
        )}
      </section>
    </>
  )
}
const sections = [
  ['', 'Overview'],
  ['manage-users', 'Members'],
  ['manage-posts', 'Moderation'],
  ['analytics', 'Analytics'],
  ['settings', 'Platform settings'],
]
export function Admin() {
  const { section } = useParams()
  const { me } = useDesk()
  if (!me) return <SignIn />
  if (!canManage(me.role))
    return (
      <p className="caution" role="alert">
        An administrator account is required.
      </p>
    )
  return (
    <>
      <Title title="Administration">
        <Link to="/status" className="outline">
          Service status
        </Link>
      </Title>
      <div className="row wrap">
        {sections.map(([path, name]) => (
          <NavLink key={path} className="outline" end to={path ? '/admin/' + path : '/admin'}>
            {name}
          </NavLink>
        ))}
      </div>
      {section === 'manage-users' ? (
        <Members />
      ) : section === 'manage-posts' ? (
        <Moderate />
      ) : section === 'settings' ? (
        <Settings />
      ) : (
        <Stats detail={section === 'analytics'} />
      )}
    </>
  )
}
function Stats({ detail }: { detail: boolean }) {
  const q = useLoad<Analytics>('admin/analytics')
  if (!q.data) return q.fallback
  const a = q.data
  return (
    <>
      <div className="metric-grid">
        {[
          ['Registered members', a.members],
          ['Practised this week', a.active],
          ['Instructors', a.mentors],
          ['Open reports', a.reports],
          ['Discussions', a.posts],
          ['Completed sessions', a.completed],
          ['Verified members', a.verified],
          ['Blocked accounts', a.blocked],
        ].map(([name, value]) => (
          <div className="panel stat" key={name}>
            <b>{value}</b>
            <small>{name}</small>
          </div>
        ))}
      </div>
      <small>
        Activity counts members who attempted a classroom check in the last seven days. No individual answers or
        messages are included.
      </small>
      {detail ? (
        <div className="split">
          <article className="panel stack">
            <h2>Monthly registrations · UTC</h2>
            {a.months.map((row) => (
              <div key={row.month}>
                <div className="row spread">
                  {row.month}
                  <b>{row.n}</b>
                </div>
                <progress aria-label={row.month} value={row.n} max={Math.max(...a.months.map((m) => m.n))} />
              </div>
            ))}
          </article>
          <article className="panel stack">
            <h2>Account roles</h2>
            {a.roles.map((row) => (
              <div key={row.role}>
                <div className="row spread">
                  {row.role}
                  <b>{row.n}</b>
                </div>
                <progress aria-label={row.role} value={row.n} max={a.members} />
              </div>
            ))}
          </article>
        </div>
      ) : (
        <Link className="link" to="/admin/manage-posts">
          Review reports
        </Link>
      )}
      <button className="outline" disabled={q.isFetching} onClick={() => void q.refetch()}>
        Refresh data
      </button>
    </>
  )
}
function Members() {
  const q = useLoad<Account[]>('admin/users')
  const { me } = useDesk()
  const { notice, busy, send } = useSend()
  const [filter, search] = useState('')
  const [role, choose] = useState('')
  if (!q.data) return q.fallback
  return (
    <>
      <div className="filters">
        <label>
          Find an account
          <input type="search" value={filter} onChange={(e) => search(e.target.value)} />
        </label>
        <label>
          Role
          <select value={role} onChange={(e) => choose(e.target.value)}>
            <option value="">All roles</option>
            {['owner', 'admin', 'instructor', 'learner'].map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </label>
      </div>
      {notice}
      {q.data
        .filter(
          (x) =>
            (!role || x.role === role) &&
            [x.email, x.name].join(' ').toLowerCase().includes(filter.toLowerCase().trim()),
        )
        .map((x) => {
          const path = 'admin/users/' + x.id
          const pro = x.proUntil > Date.now()
          return (
            <article key={x.id} className="panel stack">
              <div className="row wrap spread">
                <div>
                  <h2>{x.name}</h2>
                  <small>
                    {x.email} · {new Date(x.created).toLocaleDateString()}
                  </small>
                </div>
                <span className="chip">
                  {x.role} · {x.blocked ? 'blocked' : 'active'}
                </span>
              </div>
              {x.id !== me?.id && (me?.role === 'owner' || !canManage(x.role)) && (
                <div className="row wrap">
                  <button
                    className="outline"
                    disabled={busy}
                    onClick={() => void send(path, { verified: !x.verified })}
                  >
                    <ShieldCheck size={17} />
                    {x.verified ? 'Remove verification' : 'Verify member'}
                  </button>
                  <button className="outline" disabled={busy} onClick={() => void send(path, { pro: !pro })}>
                    {pro ? 'Remove practice Pro' : 'Grant practice Pro'}
                  </button>
                  {me?.role === 'owner' && <ChangeRole key={x.role} account={x} />}
                  <Confirm
                    prompt={x.blocked ? 'Allow sign-in again?' : 'Revoke all sessions and block this member?'}
                    action={() => void send(path, { blocked: !x.blocked })}
                  >
                    {x.blocked ? 'Unblock' : 'Block member'}
                  </Confirm>
                </div>
              )}
            </article>
          )
        })}
    </>
  )
}
function ChangeRole({ account }: { account: Account }) {
  const { send, notice } = useSend()
  const [role, change] = useState<string>(account.role)
  return (
    <>
      <select
        className="short-select"
        aria-label={'Role for ' + account.name}
        value={role}
        onChange={(e) => change(e.target.value)}
      >
        {['learner', 'instructor', 'admin', 'owner'].map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
      {role !== account.role && (
        <Confirm
          key={role}
          prompt={'Give ' + account.name + ' the ' + role + ' role?'}
          action={() => void send('admin/users/' + account.id, { role })}
        >
          Apply role
        </Confirm>
      )}
      {notice}
    </>
  )
}
function Moderate() {
  const q = useLoad<Report[]>('admin/reports')
  const posts = useLoad<Discussion[]>('posts')
  const { send, notice } = useSend()
  const [filter, search] = useState('')
  if (!q.data) return q.fallback
  return (
    <>
      <section className="panel stack">
        <h2>Reports</h2>
        {q.data.length ? (
          q.data.map((r) => (
            <div className="booking" key={r.id}>
              <Link className="link" to={'/post/' + r.post}>
                {r.title}
              </Link>
              <p>{r.reason}</p>
              <div className="row wrap">
                <button className="outline" onClick={() => void send('admin/reports/' + r.id, {})}>
                  Dismiss report
                </button>
                <Confirm
                  prompt="Remove the discussion and replies?"
                  action={() => void send('posts/' + r.post, null)}
                >
                  Delete discussion
                </Confirm>
              </div>
            </div>
          ))
        ) : (
          <p>No open reports.</p>
        )}
      </section>
      {notice}
      <label>
        Find a discussion
        <input type="search" value={filter} onChange={(e) => search(e.target.value)} />
      </label>
      {posts.data
        ? posts.data
            .filter((p) => (p.title + ' ' + p.writer.name).toLowerCase().includes(filter.toLowerCase()))
            .map((p) => (
              <article key={p.id} className="panel stack">
                <Link className="link" to={'/post/' + p.id}>
                  {p.title}
                </Link>
                <p>{p.body}</p>
                <small>{p.writer.name}</small>
                <Confirm prompt="Permanently remove this post?" action={() => void send('posts/' + p.id, null)}>
                  Delete discussion
                </Confirm>
              </article>
            ))
        : posts.fallback}
    </>
  )
}
function Settings() {
  const { me, reload, info } = useDesk()
  const { send, busy, notice } = useSend()
  const [result, show] = useState('')
  const status = useLoad<Health>('status')
  if (me?.role !== 'owner')
    return <p className="caution">Only the site owner can edit policies or manage backups.</p>
  return (
    <div className="split">
      <form
        className="panel stack"
        onSubmit={(e) => {
          e.preventDefault()
          const d = readForm(e.currentTarget)
          void send(
            'admin/settings',
            { platform: d.platform, passwordLength: Number(d.passwordLength), maintenance: !!d.maintenance },
            reload,
            'Settings saved',
          )
        }}
      >
        <h2>Platform policies</h2>
        <label>
          Platform name
          <input name="platform" minLength={3} maxLength={60} required defaultValue={info.platform} />
        </label>
        <label>
          Minimum password length
          <input
            type="number"
            name="passwordLength"
            min={12}
            max={64}
            defaultValue={info.passwordLength}
            required
          />
        </label>
        <label className="row">
          <input type="checkbox" name="maintenance" defaultChecked={info.maintenance} />
          Maintenance mode
        </label>
        <small>
          This pauses learning and registration. Existing members can sign in or delete an account. Administrators
          retain access.
        </small>
        <button className="primary" disabled={busy}>
          Save settings
        </button>
        {notice}
      </form>
      <section className="panel stack">
        <h2>Server utilities</h2>
        <p>Provider credentials stay in the server environment. The service page shows the configured mode.</p>
        <Link className="link" to="/status">
          Check providers
        </Link>
        <Confirm
          prompt="This stops cached playback and clears expired sign-ins."
          action={() =>
            void send<{ clips: number; expired: number }>('admin/cache', {}, (x) =>
              show('Cleared ' + x.clips + ' clips and ' + x.expired + ' expired sessions.'),
            )
          }
        >
          Clear audio cache
        </Confirm>
        {status.data?.storage === 'persistent' ? (
          <Confirm
            prompt="Create a private copy of all member data on the server? Secure it and delete it according to your retention policy."
            action={() =>
              void send<{ file: string }>('admin/backup', {}, (x) =>
                show('Saved in the server’s backups folder · ' + x.file),
              )
            }
          >
            Create SQLite backup
          </Confirm>
        ) : (
          <small>Disk backups require a persistent database.</small>
        )}
        {result && (
          <p className="positive" role="status">
            {result}
          </p>
        )}
      </section>
    </div>
  )
}
