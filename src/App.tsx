import { useEffect, lazy, Suspense } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  BookOpen,
  Compass,
  ChevronRight,
  CircleCheck,
  FileText,
  GraduationCap,
  LayoutDashboard,
  Lock,
  NotepadText,
  Route as MapIcon,
  Settings2,
  UserRound,
  UsersRound,
} from 'lucide-react'
import { Link, NavLink, Route, Routes, Navigate, useLocation, useNavigate } from 'react-router'
import { api } from './api'
import { Brand, Mode, Setup, Theme, preferredLanguage, skillTitles, usePageLanguage } from './Setup'
import { Classroom } from './Classroom'
import { ChallengePage, Peers } from './Peers'
import { Notes } from './Notes'
import { focus, plan } from '../shared/lessons'
import { names, nextConcept, paths, titles, tr, type Profile, type State } from '../shared/course'

import { label, sandboxNotice } from './campus/labels'
const Campus = lazy(() => import('./Campus'))
const campusPaths = new Set(
  'campus login career competitions achievements get-premium payment admin status dashboard community post messages people notifications video-call videocall browse-skills teach skill-recommendations calendar book-session skill-sessions courses modules signup profile settings ai-learning notebooks reading'.split(
    ' ',
  ),
)
export function App() {
  const state = useQuery({ queryKey: ['state'], queryFn: ({ signal }) => api<State>('state', undefined, signal) })
  useEffect(() => {
    function switched(e: StorageEvent) {
      if (e.key === 'accountChanged') window.location.replace('/')
    }
    window.addEventListener('storage', switched)
    return () => window.removeEventListener('storage', switched)
  }, [])
  const nav = useNavigate()
  const { pathname } = useLocation()
  const p = state.data?.profile
  const l = p?.language ?? preferredLanguage()
  const t = tr(l)
  const localChoice = !p || pathname === '/setup' || pathname.startsWith('/challenge/')
  usePageLanguage(state.data && localChoice ? undefined : l)
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname, p?.skill])
  const reload = async () => {
    await state.refetch({ throwOnError: true })
  }
  if (state.isPending)
    return (
      <main aria-busy="true" className="skeleton">
        <div />
        <div />
        <div />
      </main>
    )
  if (!state.data)
    return (
      <main className="skeleton">
        <p role="alert">{t('Could not load your learning plan.')}</p>
        <button className="primary" onClick={() => void state.refetch()}>
          {t('Retry')}
        </button>
      </main>
    )
  if (pathname.startsWith('/challenge/'))
    return (
      <Routes>
        <Route path="/challenge/:id" element={<ChallengePage state={state.data} key={pathname} />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    )
  if (state.data.campus && campusPaths.has(pathname.split('/')[1]))
    return (
      <Suspense
        fallback={
          <main aria-busy="true" className="skeleton">
            <div />
            <div />
          </main>
        }
      >
        <Campus state={state.data} l={l} reload={reload} />
      </Suspense>
    )
  if (!p || pathname === '/setup')
    return (
      <Setup
        state={state.data}
        done={async () => {
          await reload()
          nav('/')
        }}
        cancel={p ? () => nav('/') : undefined}
      />
    )
  const { mode, history } = state.data
  const path = paths[p.skill]
  const next = nextConcept(p.skill, history)
  const total = path.filter((id) => history.some((a) => a.conceptId === id && a.passed)).length
  const home = t('Dashboard')
  const classroom = t('Classroom')
  const roadmap = t('My roadmap')
  const peers = t('Peer challenges')
  const notes = t('Study notes')
  const settings = t('Edit plan')
  const room = '/class/' + (next ?? path[0])
  return (
    <div className="workspace">
      <a className="skip" href="#content">
        {t('Skip to content')}
      </a>
      <aside className="side">
        <Brand />
        <nav aria-label={t('Main')}>
          <NavLink to="/" end>
            <LayoutDashboard />
            <span>{home}</span>
            <span className="short">{t('Home')}</span>
          </NavLink>
          <NavLink to={pathname.startsWith('/class/') ? pathname : room}>
            <BookOpen />
            <span>{classroom}</span>
            <span className="short">{t('Class')}</span>
          </NavLink>
          <NavLink to="/roadmap">
            <MapIcon />
            <span>{roadmap}</span>
            <span className="short">{t('Path')}</span>
          </NavLink>
          <NavLink to="/peers">
            <UsersRound />
            <span>{peers}</span>
            <span className="short">{t('Peers')}</span>
          </NavLink>
          <NavLink to="/notes">
            <FileText />
            <span>{notes}</span>
            <span className="short">{t('Notes')}</span>
          </NavLink>
          <NavLink to="/setup">
            <Settings2 />
            <span>{settings}</span>
            <span className="short">{t('Plan')}</span>
          </NavLink>
          {state.data.campus && (
            <>
              <NavLink className="campus-nav" to="/notebooks">
                <NotepadText />
                <span>{label(l, 'Notebooks')}</span>
              </NavLink>
              <NavLink className="campus-nav" to="/campus">
                <Compass />
                <span>{label(l, 'Explore campus')}</span>
              </NavLink>
            </>
          )}
        </nav>
        <div className="side-user row">
          <UserRound />
          <div>
            {state.data.campus?.me?.name ?? t('Guest learner')}
            <small>{names[l]}</small>
          </div>
        </div>
      </aside>
      <div className="surface">
        <header className="top row spread">
          <div className="breadcrumb row">
            <span>{p.skill === 'dsa' ? 'DSA' : skillTitles(l)[p.skill]}</span>
            <ChevronRight size={15} />
            {({ '/': home, '/roadmap': roadmap, '/peers': peers, '/notes': notes } as Record<string, string>)[
              pathname
            ] ?? classroom}
          </div>
          <Brand />
          <div className="row">
            {state.data.campus && (
              <>
                <Link className="icon campus-mobile" to="/notebooks" aria-label={label(l, 'Notebooks')}>
                  <NotepadText size={19} />
                </Link>
                <Link className="icon campus-mobile" to="/campus" aria-label={label(l, 'Explore campus')}>
                  <Compass size={19} />
                </Link>
              </>
            )}
            <Mode mode={mode} l={l} />
            <Theme l={l} />
          </div>
        </header>
        <main id="content">
          <Routes>
            <Route path="/" element={<Dashboard p={p} state={state.data} room={room} />} />
            <Route path="/roadmap" element={<Dashboard p={p} state={state.data} room={room} detail />} />
            <Route path="/peers" element={<Peers state={state.data} p={p} />} />
            <Route path="/notes" element={<Notes l={l} demo={mode === 'demo'} canStore={!!state.data.campus} />} />
            <Route
              path="/class/:id"
              element={<Classroom key={pathname} p={p} state={state.data} reload={reload} />}
            />
            <Route path="*" element={<Navigate replace to="/" />} />
          </Routes>
          <div className="footer row spread">
            <span>{mode === 'demo' ? t('Demo · scripted feedback, no live AI') : t('Powered by Sarvam')}</span>
            {state.data.campus?.sandbox && <span>{sandboxNotice(l, !!state.data.campus.me)}</span>}
            <span>
              {t('Mastered')}{' '}
              <b>
                {total} / {path.length}
              </b>
            </span>
          </div>
        </main>
      </div>
    </div>
  )
}
function Dashboard({
  p,
  room,
  state,
  detail = false,
}: {
  p: Profile
  room: string
  state: State
  detail?: boolean
}) {
  const l = p.language
  const t = tr(l)
  const path = plan(p, state.history)
  const current = path.find((m) => m.status === 'current')
  const next = current?.id
  const attempts = state.history.filter((a) => path.some((m) => m.id === a.conceptId))
  const mastery = t('Mastered')
  const title = titles(l)
  return (
    <div className="dashboard">
      <h1>{detail ? t('My roadmap') : t('My learning space')}</h1>
      {!detail && (
        <section className="feature">
          <div className="row">
            <GraduationCap size={21} />
            {skillTitles(l)[p.skill]}
          </div>
          <h2>{next ? title[next] : t('Path complete')}</h2>
          <p>
            {current?.retry
              ? current.activity
              : next
                ? focus(p)
                : t('Try a peer challenge or switch skills in Edit plan.')}
          </p>
          <Link to={room} className="primary">
            {current?.retry ? t('Practice again') : next ? t('Start lesson') : t('Review')}{' '}
            <ChevronRight size={18} />
          </Link>
        </section>
      )}
      <div className="columns">
        <section className="panel path">
          <h2>{detail ? skillTitles(l)[p.skill] : t('Your roadmap')}</h2>
          {detail && <p className="muted mt-3">{focus(p)}</p>}
          <div
            className="meter"
            role="progressbar"
            aria-label={mastery}
            aria-valuenow={path.filter((m) => m.status === 'done').length}
            aria-valuemin={0}
            aria-valuemax={path.length}
          >
            {path.map((m) => (
              <span key={m.id} className={m.status} />
            ))}
          </div>
          <ol>
            {path.map(({ id, status, after, activity, retry }, i) => {
              const done = status === 'done'
              return (
                <li key={id} className={'row ' + status} aria-current={id === next ? 'step' : undefined}>
                  <span>{done ? <CircleCheck /> : id === next ? i + 1 : <Lock size={16} />}</span>
                  <div>
                    <Link to={'/class/' + id}>{title[id]}</Link>
                    {done && <small>{mastery}</small>}
                    {status === 'locked' && <small>{t('After {lesson}').replace('{lesson}', title[after])}</small>}
                    {(detail || (!retry && id === next)) && <small>{activity}</small>}
                  </div>
                </li>
              )
            })}
          </ol>
        </section>
        <section className="panel activity">
          <h2>{t('Recent practice')}</h2>
          {!attempts.length ? (
            <p className="muted">{t('Answer a lesson check to start your timeline.')}</p>
          ) : (
            <ol>
              {attempts.slice(0, detail ? undefined : 3).map((item, i) => (
                <li key={i}>
                  <b>{title[item.conceptId]}</b> · {item.passed ? t('Mastered') : t('Review')}
                  <small>
                    {item.probe === 'pointer' ? t('Pointer move') : t('Method')} {item.decision ? '✓' : '✗'} ·{' '}
                    {t('Value')} {item.calculation ? '✓' : '✗'}
                  </small>
                  <small>
                    {new Date(item.time).toLocaleString(l + '-IN', { dateStyle: 'medium', timeStyle: 'short' })}
                  </small>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </div>
  )
}
