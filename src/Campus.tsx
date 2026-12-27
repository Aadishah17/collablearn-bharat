import { lazy } from 'react'
import { Link, NavLink, Route, Routes, useLocation } from 'react-router'
import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  Compass,
  LibraryBig,
  Trophy,
  BriefcaseBusiness,
  Award,
  Star,
  Shield,
  MessageSquareText,
  Mail,
  Bell,
  Search,
  CalendarDays,
  GraduationCap,
  BookCopy,
  NotebookPen,
  Menu,
  Settings2,
  UserRound,
  type LucideIcon,
} from 'lucide-react'
import { type State, tr } from '../shared/course'
import { Brand, Mode, Theme, usePageLanguage } from './Setup'
import { Catalog, ModuleEditor, Viewer, CoursePlayer } from './campus/Library'
import { Market, Teach, Booking } from './campus/Market'
import { Calendar, MySessions, SessionPage } from './campus/Calendar'
import { Community, PostPage, Notifications, Directory } from './campus/Community'
import { Messages } from './campus/Messages'
import { VideoCall } from './campus/VideoCall'
import { canManage } from '../shared/campus'
import { Admin, Service } from './campus/Administration'
import { Discover, Achievements, DashboardSummary } from './campus/Explore'
import { Membership, Payment } from './campus/Membership'
import { Studio, Mentor } from './campus/Studio'
import { Access, ProfilePage, Settings } from './campus/Account'
import { DeskContext, Avatar, Title, useDesk, useSend, loginDone, type Desk } from './campus/common'
import './campus/campus.css'
const Notebooks = lazy(() => import('./notebook/Notebooks'))

export default function Campus({ state, l, reload }: Pick<Desk, 'l' | 'reload'> & { state: State }) {
  const info = state.campus!
  usePageLanguage(l)
  return (
    <DeskContext.Provider value={{ state, info, me: info.me, l, reload }}>
      <Shell />
    </DeskContext.Provider>
  )
}
type Entry = [string, string, LucideIcon]
function Nav() {
  const { me, w } = useDesk()
  const entries: Entry[] = [
    ['campus', 'Campus', Compass],
    ['notebooks', 'Notebooks', NotebookPen],
    ['ai-learning', 'Study studio', LibraryBig],
  ]
  entries.push(['courses', 'Courses', BookCopy], ['modules', 'Modules', NotebookPen])
  entries.push(
    ['browse-skills', 'Find skills', Search],
    ['teach', 'Teach', GraduationCap],
    ['calendar', 'Calendar', CalendarDays],
  )
  entries.push(['community', 'Community', MessageSquareText], ['messages', 'Messages', Mail])
  if (canManage(me?.role)) entries.push(['admin', 'Administration', Shield])
  entries.push(
    ['achievements', 'Achievements', Award],
    ['career', 'Career tracks', BriefcaseBusiness],
    ['competitions', 'Competitions', Trophy],
    ['get-premium', 'Membership', Star],
  )
  if (me) entries.push(['notifications', 'Notifications', Bell])
  if (me) entries.push(['profile', 'My profile', UserRound])
  entries.push(['settings', 'Settings', Settings2])
  return (
    <nav aria-label={w('Campus')}>
      <Link to="/">
        <ArrowLeft size={18} />
        {w('Back to classroom')}
      </Link>
      {entries.map(([path, label, Icon]) => (
        <NavLink
          key={path}
          to={'/' + path}
          className={
            ['browse-skills', 'community', 'achievements', 'get-premium'].includes(path) ? 'nav-start' : ''
          }
        >
          <Icon size={18} />
          {w(label)}
        </NavLink>
      ))}
    </nav>
  )
}
function Shell() {
  const { me, w, l, info, state } = useDesk()
  const { pathname } = useLocation()
  if (/^\/(notebooks|reading)(\/|$)/.test(pathname)) return <Notebooks key={pathname} />
  return (
    <div className="campus">
      <a className="skip" href="#desk">
        {tr(l)('Skip to content')}
      </a>
      <aside aria-label="Campus navigation" className="rail">
        <Brand />
        <Nav />
      </aside>
      <div className="desk">
        <header className="bar row spread">
          <details className="compact" key={pathname}>
            <summary className="row">
              <Menu size={21} />
              {w('Campus')}
            </summary>
            <Nav />
          </details>
          <span className="bar-title">{info.platform}</span>
          <div className="row">
            <Mentor key={pathname + location.search} />
            <Mode l={l} mode={state.mode} />
            <Theme l={l} />
            {me ? (
              <Link to="/profile" aria-label={me.name}>
                <Avatar person={me} size={36} />
              </Link>
            ) : (
              <Link className="link" to="/login">
                {w('Sign in')}
              </Link>
            )}
          </div>
        </header>
        <main id="desk" key={pathname}>
          {info.sandbox && (
            <div className="caution">
              Local sandbox · synthetic accounts. All changes disappear when the server stops.
            </div>
          )}
          {info.maintenance && (
            <div className="caution">
              Maintenance in progress. Members can still sign in and manage their sessions.
            </div>
          )}
          <Routes>
            <Route path="/campus" element={<Home />} />
            <Route path="/ai-learning" element={<Studio />} />
            <Route path="/courses" element={<Catalog />} />
            <Route path="/courses/:id/learn" element={<CoursePlayer />} />
            <Route path="/modules" element={<Catalog modules />} />
            <Route path="/modules/create" element={<ModuleEditor />} />
            <Route path="/modules/:id" element={<ModuleEditor />} />
            <Route path="/modules/:id/view" element={<Viewer />} />
            <Route path="/browse-skills" element={<Market />} />
            <Route path="/skill-recommendations" element={<Market recommended />} />
            <Route path="/teach" element={<Teach />} />
            <Route path="/book-session" element={<Booking />} />
            <Route path="/calendar" element={<Calendar />} />
            <Route path="/skill-sessions" element={<MySessions />} />
            <Route path="/skill-sessions/:id" element={<SessionPage />} />
            <Route path="/community" element={<Community />} />
            <Route path="/post/:id" element={<PostPage />} />
            <Route path="/notifications" element={<Notifications />} />
            <Route path="/people/:id?" element={<Directory />} />
            <Route path="/messages/:id?" element={<Messages />} />
            <Route path="/video-call/:roomID?" element={<VideoCall />} />
            <Route path="/videocall/:roomID?" element={<VideoCall />} />
            <Route path="/status" element={<Service />} />
            <Route path="/admin/:section?" element={<Admin />} />
            <Route path="/dashboard" element={<Home />} />
            <Route path="/achievements" element={<Achievements />} />
            <Route path="/career/:slug?" element={<Discover career />} />
            <Route path="/competitions/:slug?" element={<Discover />} />
            <Route path="/get-premium" element={<Membership />} />
            <Route path="/payment" element={<Payment />} />
            <Route path="/signup" element={<Access register />} />
            <Route path="/login" element={<Access />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/settings" element={<Settings />} />
            <Route
              path="*"
              element={
                <Title title="Page unavailable">
                  <Link className="link" to="/campus">
                    {w('Campus')}
                  </Link>
                </Title>
              }
            />
          </Routes>
        </main>
      </div>
    </div>
  )
}
function Home() {
  const { me, w, l, state, info } = useDesk()
  const { send, notice, busy } = useSend()
  return (
    <>
      <Title title={w('Campus')} />
      <section className="intro-panel">
        <BookOpen size={25} />
        <h2>{me ? me.name : tr(l)('Learn together.')}</h2>
        <p>
          {me && info.sandbox
            ? 'Anyone using this practice account can see its work. Use synthetic material only.'
            : me
              ? 'Your notebooks and progress are saved to your account on this server.'
              : 'Try a lesson as a guest or create a free account to study with others.'}
        </p>
        <div className="row wrap">
          {me ? (
            <>
              <Link className="primary" to="/notebooks">
                <NotebookPen size={17} />
                {w('Open notebooks')}
              </Link>
              <Link className="link" to="/">
                {w('Back to classroom')}
                <ArrowUpRight size={17} />
              </Link>
            </>
          ) : (
            <>
              <Link to="/signup" className="primary">
                {w('Create account')}
              </Link>
              <Link className="link" to="/">
                {state.profile ? w('Back to classroom') : tr(l)('Start learning')}
              </Link>
            </>
          )}
        </div>
      </section>
      <DashboardSummary />
      <div className="cards">
        <Link className="panel stack card-link" to="/notebooks">
          <NotebookPen />
          <h2>{w('Notebooks')}</h2>
          <p>Ask about your sources, trace a citation and practice with a quiz.</p>
        </Link>
        <Link className="panel stack card-link" to="/community">
          <MessageSquareText />
          <h2>{w('Community')}</h2>
          <p>Ask a question or compare two ways to solve it.</p>
        </Link>
        <Link className="panel stack card-link" to="/browse-skills">
          <Search />
          <h2>{w('Find skills')}</h2>
          <p>Compare mentors or publish a learning goal.</p>
        </Link>
        <Link className="panel stack card-link" to="/courses">
          <BookCopy />
          <h2>{w('Courses')}</h2>
          <p>Read a lesson or explore a course by another learner.</p>
        </Link>
        <Link className="panel stack card-link" to="/ai-learning">
          <LibraryBig />
          <h2>{w('Study studio')}</h2>
          <p>Build a plan and turn milestones into flashcards, audio and a quiz.</p>
        </Link>
      </div>
      {info.sandbox && !me && (
        <section className="panel stack">
          <h2>Try a synthetic account</h2>
          <p>
            These roles are shared. Switching to one replaces access to this browser’s guest work. Use a separate
            browser profile to keep your guest session.
          </p>
          <div className="row wrap">
            {['learner', 'instructor', 'owner'].map((role) => (
              <button
                key={role}
                className="outline"
                disabled={busy}
                onClick={() => void send('sandbox', { role }, loginDone)}
              >
                Enter as {role}
              </button>
            ))}
          </div>
          {notice}
        </section>
      )}
    </>
  )
}
