import { useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  BookOpen,
  ChevronRight,
  CircleCheck,
  FileText,
  GraduationCap,
  LayoutDashboard,
  Lock,
  Route as MapIcon,
  Settings2,
  UserRound,
  UsersRound,
} from 'lucide-react'
import { Link, NavLink, Route, Routes, Navigate, useLocation, useNavigate } from 'react-router'
import { api } from './api'
import { Brand, Mode, Setup, Theme, skillTitles } from './Setup'
import { Classroom } from './Classroom'
import { ChallengePage, Peers } from './Peers'
import { Notes } from './Notes'
import { focus, plan } from '../shared/lessons'
import { names, nextConcept, paths, titles, tr, type Profile, type State } from '../shared/course'

export function App() {
  const state = useQuery({ queryKey: ['state'], queryFn: ({ signal }) => api<State>('state', undefined, signal) })
  const nav = useNavigate()
  const { pathname } = useLocation()
  const p = state.data?.profile
  const l = p?.language ?? 'en'
  const t = tr(l)
  useEffect(() => {
    document.documentElement.lang = l
  }, [l])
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
        <p role="alert">Could not load your learning plan.</p>
        <button className="primary" onClick={() => void state.refetch()}>
          Retry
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
  const home = t('Dashboard', 'डैशबोर्ड', 'डॅशबोर्ड')
  const classroom = t('Classroom', 'कक्षा', 'वर्ग')
  const roadmap = t('My roadmap', 'मेरी योजना', 'माझी योजना')
  const peers = t('Peer challenges', 'साथियों की चुनौतियाँ', 'मित्रांसोबत आव्हाने')
  const notes = t('Study notes', 'अध्ययन नोट्स', 'अभ्यासाच्या नोंदी')
  const settings = t('Edit plan', 'योजना बदलें', 'योजना बदला')
  const room = '/class/' + (next ?? path[0])
  return (
    <div className="workspace">
      <a className="skip" href="#content">
        {t('Skip to content', 'सीधे पाठ पर जाएँ', 'थेट धड्यावर जा')}
      </a>
      <aside className="side">
        <Brand />
        <nav aria-label={t('Main', 'मुख्य', 'मुख्य')}>
          <NavLink to="/" end>
            <LayoutDashboard />
            <span>{home}</span>
            <span className="short">{t('Home', 'होम', 'मुख्य')}</span>
          </NavLink>
          <NavLink to={pathname.startsWith('/class/') ? pathname : room}>
            <BookOpen />
            <span>{classroom}</span>
            <span className="short">{t('Class', 'कक्षा', 'वर्ग')}</span>
          </NavLink>
          <NavLink to="/roadmap">
            <MapIcon />
            <span>{roadmap}</span>
            <span className="short">{t('Path', 'योजना', 'योजना')}</span>
          </NavLink>
          <NavLink to="/peers">
            <UsersRound />
            <span>{peers}</span>
            <span className="short">{t('Peers', 'साथी', 'मित्र')}</span>
          </NavLink>
          <NavLink to="/notes">
            <FileText />
            <span>{notes}</span>
            <span className="short">{t('Notes', 'नोट्स', 'नोंदी')}</span>
          </NavLink>
          <NavLink to="/setup">
            <Settings2 />
            <span>{settings}</span>
            <span className="short">{t('Plan', 'सेटिंग', 'बदल')}</span>
          </NavLink>
        </nav>
        <div className="side-user row">
          <UserRound />
          <div>
            {t('Guest learner', 'अतिथि विद्यार्थी', 'अतिथी विद्यार्थी')}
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
            <Mode mode={mode} l={l} />
            <Theme l={l} />
          </div>
        </header>
        <main id="content">
          <Routes>
            <Route path="/" element={<Dashboard p={p} state={state.data} room={room} />} />
            <Route path="/roadmap" element={<Dashboard p={p} state={state.data} room={room} detail />} />
            <Route path="/peers" element={<Peers state={state.data} p={p} />} />
            <Route path="/notes" element={<Notes l={l} demo={mode === 'demo'} />} />
            <Route
              path="/class/:id"
              element={<Classroom key={pathname} p={p} state={state.data} reload={reload} />}
            />
            <Route path="*" element={<Navigate replace to="/" />} />
          </Routes>
          <div className="footer row spread">
            <span>
              {mode === 'demo'
                ? t('Demo · scripted feedback, no live AI', 'डेमो · पहले से तैयार सुझाव', 'डेमो · पूर्वनियोजित अभिप्राय')
                : t('Powered by Sarvam', 'Sarvam द्वारा संचालित', 'Sarvam च्या साहाय्याने')}
            </span>
            <span>
              {t('Mastered', 'सीखे हुए', 'पूर्ण')}{' '}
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
  const mastery = t('Mastered', 'सीखे हुए', 'पूर्ण')
  const title = titles(l)
  return (
    <div className="dashboard">
      <h1>
        {detail
          ? t('My roadmap', 'मेरी योजना', 'माझी योजना')
          : t('My learning space', 'मेरा अध्ययन कक्ष', 'माझा अभ्यास')}
      </h1>
      {!detail && (
        <section className="feature">
          <div className="row">
            <GraduationCap size={21} />
            {skillTitles(l)[p.skill]}
          </div>
          <h2>{next ? title[next] : t('Path complete', 'योजना पूरी हुई', 'अभ्यासक्रम पूर्ण')}</h2>
          <p>
            {current?.retry
              ? current.activity
              : next
                ? focus(p)
                : t(
                    'Try a peer challenge or switch skills in Edit plan.',
                    'साथी को चुनौती दें या अपनी योजना बदलें।',
                    'मित्राला आव्हान द्या किंवा योजना बदला.',
                  )}
          </p>
          <Link to={room} className="primary">
            {current?.retry
              ? t('Practice again', 'फिर अभ्यास करें', 'पुन्हा सराव करा')
              : next
                ? t('Start lesson', 'पाठ शुरू करें', 'धडा सुरू करा')
                : t('Review', 'दोहराएँ', 'उजळणी करा')}{' '}
            <ChevronRight size={18} />
          </Link>
        </section>
      )}
      <div className="columns">
        <section className="panel path">
          <h2>{detail ? skillTitles(l)[p.skill] : t('Your roadmap', 'आपकी योजना', 'तुमची योजना')}</h2>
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
                    {status === 'locked' && (
                      <small>
                        {t('After ', 'के बाद · ', 'पूर्वअट · ')}
                        {title[after]}
                      </small>
                    )}
                    {(detail || (!retry && id === next)) && <small>{activity}</small>}
                  </div>
                </li>
              )
            })}
          </ol>
        </section>
        <section className="panel activity">
          <h2>{t('Recent practice', 'हाल का अभ्यास', 'अलीकडचा सराव')}</h2>
          {!attempts.length ? (
            <p className="muted">
              {t(
                'Answer a lesson check to start your timeline.',
                'समयरेखा शुरू करने के लिए पाठ के प्रश्न को हल करें।',
                'तुमची प्रगती पाहण्यासाठी धड्यातील प्रश्न सोडवा.',
              )}
            </p>
          ) : (
            <ol>
              {attempts.slice(0, detail ? undefined : 3).map((item, i) => (
                <li key={i}>
                  <b>{title[item.conceptId]}</b> ·{' '}
                  {item.passed ? t('Mastered', 'पूरा', 'पूर्ण') : t('Review', 'दोहराएँ', 'उजळणी करा')}
                  <small>
                    {item.probe === 'pointer'
                      ? t('Pointer move', 'पॉइंटर की चाल', 'पॉइंटरची चाल')
                      : t('Method', 'तरीका', 'पद्धत')}{' '}
                    {item.decision ? '✓' : '✗'} · {t('Value', 'मान', 'संख्या')} {item.calculation ? '✓' : '✗'}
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
