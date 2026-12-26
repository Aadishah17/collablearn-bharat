import { useRef, useState, type ChangeEvent } from 'react'
import { Link, Navigate } from 'react-router'
import { ArrowRight, CheckCircle, LockKeyhole, Shield, UserRound } from 'lucide-react'
import { MySkills } from './Market'
import { Theme } from '../Setup'
import { Avatar, Title, useSend, useDesk, guestDone, loginDone, readForm, SignIn } from './common'

interface GoogleID {
  initialize(settings: {
    client_id: string
    callback: (result: { credential: string }) => void
    auto_select: boolean
  }): void
  renderButton(element: HTMLElement, config: { theme: string; size: string }): void
}
function Identity({ remove = false, alias }: { remove?: boolean; alias?: () => string }) {
  const { info } = useDesk()
  const container = useRef<HTMLDivElement>(null)
  const { send, notice } = useSend()
  const [status, change] = useState<'idle' | 'pending' | 'ready' | 'error'>('idle')
  if (!info.googleClient) return null
  function init() {
    const google = (window as Window & { google?: { accounts?: { id?: GoogleID } } }).google?.accounts?.id
    if (!google || !container.current) {
      change('error')
      return
    }
    google.initialize({
      client_id: info.googleClient,
      auto_select: false,
      callback: ({ credential }) => {
        const name = alias?.().trim()
        void send(
          remove ? 'delete' : 'google',
          { credential, ...(name ? { name } : {}) },
          remove ? guestDone : loginDone,
        )
      },
    })
    google.renderButton(container.current, { theme: 'outline', size: 'large' })
    change('ready')
  }
  return (
    <div className="stack">
      {status !== 'ready' && (
        <button
          className="outline"
          type="button"
          disabled={status === 'pending'}
          onClick={() => {
            const script = document.createElement('script')
            script.src = 'https://accounts.google.com/gsi/client'
            change('pending')
            script.onerror = () => change('error')
            script.onload = init
            document.head.appendChild(script)
          }}
        >
          {remove ? 'Verify with Google to delete' : 'Load Google sign-in'}
        </button>
      )}
      {status === 'error' && <p role="alert">Google sign-in did not load. Please retry.</p>}
      <div ref={container} />
      {notice}
    </div>
  )
}
export function Access({ register = false }: { register?: boolean }) {
  const { info, me, w, state } = useDesk()
  const { send, busy, notice } = useSend()
  const alias = useRef<HTMLInputElement>(null)
  if (me) return <Navigate replace to="/campus" />
  const action = w(register ? 'Create account' : 'Sign in')
  return (
    <div className="access-card split">
      <div className="stack">
        <Title
          title={action}
          description={
            register
              ? 'Keep your current classroom and return from another browser.'
              : 'Open your saved learning space.'
          }
        />
        <form
          className="panel stack"
          onSubmit={(e) => {
            e.preventDefault()
            void send(register ? 'register' : 'login', readForm(e.currentTarget), loginDone)
          }}
        >
          {register && (
            <label>
              {w('Display name')}
              <input ref={alias} name="name" autoComplete="nickname" required minLength={2} maxLength={48} />
            </label>
          )}
          <label>
            {w('Email')}
            <input name="email" type="email" autoComplete="email" required maxLength={254} />
          </label>
          <label>
            {w('Password')}
            <input
              name="password"
              type="password"
              autoComplete={register ? 'new-password' : 'current-password'}
              required
              maxLength={128}
              minLength={register ? info.passwordLength : 1}
            />
          </label>
          {register && (
            <small>Use at least {info.passwordLength} characters. Use a new password for this server.</small>
          )}
          {!register && state.profile && (
            <p className="caution">
              Signing in switches to your saved account. This guest’s work will not transfer. To keep it, create a
              new account.
            </p>
          )}
          <button className="primary" disabled={busy}>
            {action}
            <ArrowRight size={17} />
          </button>
          {notice}
          <Identity alias={register ? () => alias.current?.value ?? '' : undefined} />
          <Link className="link" to={register ? '/login' : '/signup'}>
            {w(register ? 'Sign in' : 'Create account')}
          </Link>
        </form>
      </div>
      <aside className="intro-panel">
        <LockKeyhole size={25} />
        <h2>Learn at your own pace.</h2>
        <p>
          Only you can see your practice attempts. A display name appears when you publish a lesson, join a
          conversation or request a session.
        </p>
        <Link className="primary" to="/">
          Continue as a guest
        </Link>
      </aside>
    </div>
  )
}
async function avatar(file: File) {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || !file.size || file.size > 2 * 1024 * 1024)
    throw Error()
  const image = await createImageBitmap(file, { resizeWidth: 256 })
  try {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 72
    const size = Math.min(image.width, image.height)
    const ctx = canvas.getContext('2d')!
    ctx.drawImage(image, (image.width - size) / 2, (image.height - size) / 2, size, size, 0, 0, 72, 72)
    return canvas.toDataURL('image/png').split(',')[1]
  } finally {
    image.close()
  }
}
export function ProfilePage() {
  const { me, reload, w } = useDesk()
  const { send, notice, busy } = useSend()
  const [photoError, set] = useState(false)
  if (!me) return <SignIn />
  const upload = async (e: ChangeEvent<HTMLInputElement>) => {
    set(false)
    const file = e.target.files?.[0]
    e.target.value = ''
    if (file)
      try {
        await send('avatar', { png: await avatar(file) }, reload, 'Photo saved')
      } catch {
        set(true)
      }
  }
  return (
    <>
      <Title title={w('My profile')}>
        <Link to="/settings" className="outline">
          {w('Settings')}
        </Link>
      </Title>
      <div className="split">
        <form
          className="panel stack"
          onSubmit={(e) => {
            e.preventDefault()
            const data = readForm(e.currentTarget)
            void send(
              'profile',
              { name: data.name, bio: data.bio, listed: !!data.listed, allowMessages: !!data.allowMessages },
              reload,
              'Profile saved',
            )
          }}
        >
          <div className="row">
            <Avatar person={me} size={69} />
            <div>
              <h2>{me.name}</h2>
              <small>{me.email}</small>
            </div>
          </div>
          <label>
            {w('Display name')}
            <input required name="name" defaultValue={me.name} maxLength={48} minLength={2} />
          </label>
          <label>
            About me
            <textarea name="bio" rows={3} defaultValue={me.bio} maxLength={360} />
          </label>
          <label className="row">
            <input type="checkbox" name="listed" defaultChecked={me.listed} />
            Show my profile in the member directory
          </label>
          <label className="row">
            <input type="checkbox" name="allowMessages" defaultChecked={me.allowMessages} />
            Allow direct messages from other members
          </label>
          <p className="muted">
            Your email and classroom progress stay private. Your display name and photo accompany posts and public
            listings. A mentor and learner can open a conversation for an accepted session.
          </p>
          <button className="primary" disabled={busy}>
            Save profile
          </button>
          {notice}
        </form>
        <div className="stack">
          <aside className="panel stack" aria-label="Picture">
            <h2>Profile picture</h2>
            <label>
              Choose a photo
              <input type="file" accept="image/png,image/jpeg,image/webp" onChange={upload} disabled={busy} />
            </label>
            <small>PNG, JPEG or WebP up to 2 MB. The browser crops a square thumbnail before upload.</small>
            {photoError && <p role="alert">Choose a readable image up to 2 MB.</p>}
            {me.photo && (
              <button
                className="link danger"
                disabled={busy}
                onClick={() => {
                  set(false)
                  void send('avatar', { png: null }, reload, 'Photo removed')
                }}
              >
                Remove photo
              </button>
            )}
          </aside>
          <aside className="panel stack" aria-label="Account details">
            <h2>Account</h2>
            <small>Profile ID · {me.id}</small>
            <div className="row">
              <Shield />
              {me.role}
              {me.verified && <span className="chip">Verified</span>}
            </div>
            <p>
              {me.proUntil > Date.now() ? 'Practice Pro' : 'Free membership'} · Joined{' '}
              {new Date(me.created).toLocaleDateString()}
            </p>
          </aside>
        </div>
      </div>
      <div className="row wrap spread">
        <h2>My skills</h2>
        <div className="row wrap">
          <Link className="outline" to="/teach">
            Offer a skill
          </Link>
          <Link className="outline" to="/browse-skills">
            Learning goals
          </Link>
          <Link className="outline" to="/calendar">
            Availability
          </Link>
        </div>
      </div>
      <MySkills />
    </>
  )
}
export function Settings() {
  const { me, l, w } = useDesk()
  const { send, busy, notice } = useSend()
  const [show, set] = useState(false)
  return (
    <>
      <Title title={w('Settings')} />
      <div className="split">
        <section className="panel stack">
          <h2>Preferences</h2>
          <Link to="/status" className="link">
            Service status
          </Link>
          <Link to="/messages" className="link">
            {w('Messages')}
          </Link>
          <Link to="/calendar" className="link">
            {w('Calendar')}
          </Link>
          <Link to="/ai-learning" className="link">
            {w('Study studio')}
          </Link>
          <div className="row spread">
            Appearance <Theme l={l} />
          </div>
          <Link className="outline" to="/setup">
            Learning language and goals
            <ArrowRight size={16} />
          </Link>
          {me && (
            <Link to="/profile" className="outline">
              <UserRound size={18} />
              {w('My profile')}
            </Link>
          )}
        </section>
        {me ? (
          <section className="panel stack">
            <h2>Session control</h2>
            <p className="row">
              <CheckCircle size={17} />
              {me.email}
            </p>
            <button className="outline" disabled={busy} onClick={() => void send('logout', {}, guestDone)}>
              {w('Sign out')}
            </button>
            <button className="link" disabled={busy} onClick={() => void send('logout-all', {}, guestDone)}>
              Sign out on all devices
            </button>
            <hr />
            {!show ? (
              <button className="link danger" onClick={() => set(true)}>
                Delete account
              </button>
            ) : (
              <form
                className="stack"
                onSubmit={(e) => {
                  e.preventDefault()
                  if (!me.google) void send('delete', readForm(e.currentTarget), guestDone)
                }}
              >
                <p className="caution">
                  Deleting your account removes saved plans, progress, authored content, shared sessions and
                  messages. This cannot be undone.
                </p>
                {me.google ? (
                  <Identity remove />
                ) : (
                  <>
                    <label>
                      Confirm your password
                      <input
                        required
                        name="password"
                        type="password"
                        autoComplete="current-password"
                        maxLength={128}
                      />
                    </label>
                    <button className="outline danger" disabled={busy}>
                      Delete permanently
                    </button>
                  </>
                )}
                <button type="button" className="link" onClick={() => set(false)}>
                  Cancel
                </button>
              </form>
            )}
            {notice}
          </section>
        ) : (
          <SignIn />
        )}
      </div>
    </>
  )
}
