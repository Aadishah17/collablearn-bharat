import { useState } from 'react'
import { Link, useParams } from 'react-router'
import {
  ArrowRight,
  BookOpen,
  CheckCircle,
  Code2,
  Compass,
  Flag,
  GraduationCap,
  Layers3,
  Medal,
  RefreshCcw,
  Trophy,
} from 'lucide-react'
import { paths, titles, type Skill } from '../../shared/course'
import type { Achievement, Overview } from '../../shared/operations'
import type { Offer } from '../../shared/market'
import { BookingRow } from './Calendar'
import { Share, Title, useDesk, useLoad } from './common'

const careers = [
  {
    slug: 'frontend',
    title: 'Frontend developer',
    skill: 'web',
    stack: ['Semantic HTML', 'CSS', 'JavaScript', 'Accessibility'],
    goal: 'Build a keyboard-friendly study timer',
    what: 'Build interfaces that remain usable with a keyboard, a small screen and a slow connection.',
    tasks: [
      'Sketch the actions and navigation order.',
      'Build a timer with labelled controls and useful focus states.',
      'Test it at 320 px and with the mouse unplugged.',
    ],
    advice: 'Bring a before-and-after screen recording and explain the navigation choice you changed.',
  },
  {
    slug: 'data-analyst',
    title: 'Data analyst',
    skill: 'python',
    stack: ['Python', 'Lists', 'Aggregation', 'Communication'],
    goal: 'Summarise a week of practice logs',
    what: 'Turn a question into a measurable definition, check the input and explain what the result can support.',
    tasks: [
      'Write three rows of synthetic practice history.',
      'Count attempts and completions separately. Test an empty week.',
      'Share a table and document one limitation of the comparison.',
    ],
    advice: 'Show one case where a plausible average would be misleading. Explain which denominator you used.',
  },
  {
    slug: 'software-developer',
    title: 'Software developer',
    skill: 'dsa',
    stack: ['Algorithms', 'Testing', 'Complexity', 'Debugging'],
    goal: 'Build a pair search with a test for each assumption',
    what: 'Decide which algorithm fits an input, explain the invariant and prove a change with tests.',
    tasks: [
      'Define the input contract, including duplicates.',
      'Implement a simple pair finder and compare it with two pointers.',
      'Test an unsorted array, a duplicate pair and an empty input.',
    ],
    advice: 'Talk through how you found a counterexample and which representation preserved the original indices.',
  },
] as const
const contests = [
  {
    slug: 'missing-pair',
    title: 'Find the missing pair',
    skill: 'dsa',
    goal: 'Teach a counterexample to a classmate',
    duration: '45 minutes',
    what: 'An unsorted array hides a pair that adds up to six. Document the exact move where the search loses a valid answer.',
    requirements: [
      'Use [4, 1, 5, 3] and target 6.',
      'Trace both pointers and the running comparison.',
      'Propose a correction and one fresh input.',
    ],
    judging: ['Correct trace · 4', 'Clear assumption · 3', 'Independent test · 3'],
  },
  {
    slug: 'loop-audit',
    title: 'The empty week',
    skill: 'python',
    goal: 'Write an accurate activity summary',
    duration: '60 minutes',
    what: 'A group wants to count practice attempts without dropping the last value. Test a one-day list and a week with no activity.',
    requirements: [
      'Include a zero and a repeated value.',
      'Show the accumulator after each step.',
      'Explain what should happen on empty input.',
    ],
    judging: ['Boundary cases · 4', 'Working code · 4', 'Explanation · 2'],
  },
  {
    slug: 'no-mouse',
    title: 'No mouse allowed',
    skill: 'web',
    goal: 'Build an accessible quiz card',
    duration: '90 minutes',
    what: 'Create a study card that can be flipped and read using the keyboard alone.',
    requirements: [
      'Use a native interactive control.',
      'Provide a visible focus indicator.',
      'Show the interaction at phone width.',
    ],
    judging: ['Keyboard workflow · 4', 'Accessible text · 3', 'Mobile layout · 3'],
  },
] as const
const topics: Record<Skill, string> = { dsa: 'DSA', python: 'Python', web: 'Web development' }
function planLink(skill: Skill, goal: string) {
  return '/ai-learning?' + new URLSearchParams({ topic: topics[skill], goal })
}
function Resources({ skill, goal, track }: { skill: Skill; goal: string; track: boolean }) {
  const { l } = useDesk()
  return (
    <section className="panel stack">
      <h2>Study materials</h2>
      <p>{paths[skill].map((n) => titles(l)[n]).join(' · ')}</p>
      <div className="row wrap">
        <Link className="primary" to={planLink(skill, goal)}>
          {track ? 'Plan this track' : 'Make a practice plan'}
          <ArrowRight size={17} />
        </Link>
        <Link className="outline" to={'/courses/' + skill + '/learn'}>
          <BookOpen size={16} />
          Read the lesson
        </Link>
        <Link className="outline" to="/modules/create">
          Write up my solution
        </Link>
      </div>
    </section>
  )
}
export function Discover({ career = false }: { career?: boolean }) {
  const { slug } = useParams()
  const { w } = useDesk()
  const title = w(career ? 'Career tracks' : 'Competitions')
  const path = career ? '/career' : '/competitions'
  const [q, filter] = useState('')
  const items = career ? careers : contests
  const category = career ? 'Career guide' : 'Practice brief'
  if (!slug)
    return (
      <>
        <Title
          title={title}
          description={
            career
              ? 'Explore a role through a concrete portfolio project. These tracks are local study guides.'
              : 'Try an original practice brief with a peer. Each one is self-paced, with no entry fee, external submission or cash prize.'
          }
        />
        <div className="filters">
          <label>
            Search {career ? 'tracks' : 'briefs'}
            <input type="search" value={q} onChange={(e) => filter(e.target.value)} />
          </label>
        </div>
        <div className="cards">
          {items
            .filter((x) =>
              [x.title, x.goal, topics[x.skill]].join(' ').toLowerCase().includes(q.toLowerCase().trim()),
            )
            .map((item) => (
              <Link key={item.slug} to={path + '/' + item.slug} className="panel stack card-link">
                <div className="row spread">
                  {career ? <Compass /> : <Trophy />}
                  <span className="chip">{topics[item.skill]}</span>
                </div>
                <h2>{item.title}</h2>
                <p>{item.what}</p>
                <b className="row">
                  {category}
                  <ArrowRight size={16} />
                </b>
              </Link>
            ))}
        </div>
        {career && <Advisers />}
      </>
    )
  const track = career ? careers.find((x) => x.slug === slug) : undefined
  const brief = career ? undefined : contests.find((x) => x.slug === slug)
  const item = track ?? brief
  if (!item) return <Title title="Guide unavailable" back={[path, title]} />
  return (
    <>
      <Title title={item.title} description={item.what} back={[path, title]}>
        <Share />
      </Title>
      {track ? (
        <div className="split">
          <section className="panel stack">
            <h2>Portfolio project</h2>
            <h3>{track.goal}</h3>
            <ol className="numbered">
              {track.tasks.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ol>
          </section>
          <section className="panel stack">
            <h2>Skills</h2>
            <div className="row wrap">
              {track.stack.map((x) => (
                <span key={x} className="chip">
                  {x}
                </span>
              ))}
            </div>
            <h3>Interview practice</h3>
            <p>{track.advice}</p>
          </section>
        </div>
      ) : (
        brief && (
          <div className="split">
            <section className="panel stack">
              <h2>Requirements</h2>
              <ol className="numbered">
                {brief.requirements.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ol>
              <h3>Timeline · {brief.duration}</h3>
              <p>
                Start any time. Spend the first quarter predicting results and half the time testing. Reserve the
                final quarter for peer review.
              </p>
            </section>
            <section className="panel stack">
              <h2>Judging</h2>
              {brief.judging.map((rule) => (
                <p key={rule}>{rule}</p>
              ))}
              <p className="caution">
                Local practice only. Swap write-ups, compare the reasoning behind each score and keep one
                improvement to try next time.
              </p>
              <Link to="/peers" className="link">
                Create a peer challenge
              </Link>
            </section>
          </div>
        )
      )}
      <Resources skill={item.skill} goal={item.goal} track={!!track} />
      {career && <Advisers />}
    </>
  )
}
function Advisers() {
  const q = useLoad<Offer[]>('listings')
  const results = q.data?.filter((x) => !x.mine && x.kind === 'teach' && x.category === 'Career')
  return (
    <section className="panel stack">
      <h2>Career mentors</h2>
      {!results ? (
        q.fallback
      ) : !results.length ? (
        <p>There are no career offers yet. Publish a learning goal so a mentor can find you.</p>
      ) : (
        results.map((x) => (
          <Link className="link" key={x.id} to={'/book-session?skill=' + x.id}>
            {x.author.name} · {x.title}
            <ArrowRight size={16} />
          </Link>
        ))
      )}
      <Link to="/browse-skills" className="link">
        Explore all skills
      </Link>
    </section>
  )
}
const badgeIcons = [Code2, Flag, Layers3, GraduationCap, BookOpen, Compass, CheckCircle, Medal]
export function Achievements() {
  const { w } = useDesk()
  const stats = useLoad<Achievement>('achievements')
  if (!stats.data) return stats.fallback
  const a = stats.data
  return (
    <>
      <Title
        title={w('Achievements')}
        description="Your activity is private. XP reflects current practice and contributions. Only classroom checks update mastery."
      >
        <Link className="outline" to="/roadmap">
          Resume roadmap
        </Link>
      </Title>
      <div className="metric-grid">
        {[
          [a.rank, 'Current rank'],
          [a.xp, 'Experience points'],
          [a.streak, 'Study days in a row'],
          [a.badges.filter((b) => b.count >= b.goal).length + ' / ' + a.badges.length, 'Badges earned'],
        ].map(([value, name]) => (
          <div className="panel stat" key={name}>
            <b>{value}</b>
            <small>{name}</small>
          </div>
        ))}
      </div>
      <section className="cards">
        {a.badges.map((b, i) => {
          const Icon = badgeIcons[i],
            achieved = b.count >= b.goal
          return (
            <article className="panel stack" key={b.title}>
              <div className="row spread">
                <Icon />
                <span className={achieved ? 'chip' : 'muted'}>{achieved ? 'Earned' : 'In progress'}</span>
              </div>
              <h2>{b.title}</h2>
              <p>
                {b.count} / {b.goal} {b.unit}
              </p>
              <progress aria-label={b.title} max={b.goal} value={Math.min(b.goal, b.count)} />
            </article>
          )
        })}
      </section>
      <details className="panel">
        <summary>How this is calculated</summary>
        <p className="mt-3">
          Each mastered concept earns 60 XP, each completed session 30, each published module 20 and each chapter
          5. The first ten challenges earn 10 each and the first ten posts or replies earn 5 each. Study days count
          classroom attempts, chapter completions or finished sessions in IST, including a run that ended
          yesterday.
        </p>
      </details>
    </>
  )
}
export function DashboardSummary() {
  const { me, w } = useDesk()
  const stats = useLoad<Overview>('overview', !!me)
  if (!stats.data) return stats.fallback
  const a = stats.data
  return (
    <>
      <div className="row wrap spread">
        <h2>At a glance</h2>
        {a.recent && (
          <Link className="link" to={'/notebooks/' + a.recent.id}>
            <BookOpen size={17} />
            {w('Notebooks')} · {a.recent.title}
            <ArrowRight size={16} />
          </Link>
        )}
        <button className="link" onClick={() => void stats.refetch()} disabled={stats.isFetching}>
          <RefreshCcw size={15} />
          Refresh
        </button>
      </div>
      <div className="metric-grid">
        {(
          [
            [a.notebooks, 'Notebooks', '/notebooks'],
            [a.plans, 'Saved plans', '/ai-learning'],
            [a.progress + '%', 'Average plan progress', '/ai-learning'],
            [a.read, 'Chapters read', '/courses'],
            ...(me
              ? [
                  [a.goals, 'Learning goals', '/profile'],
                  [a.offers, 'Teaching offers', '/teach'],
                  [a.learners, 'Learners', '/skill-sessions'],
                  [a.pending, 'Booking requests', '/calendar'],
                  [a.unread, 'Unread messages', '/messages'],
                  [a.alerts, 'Notifications', '/notifications'],
                ]
              : []),
          ] as [number | string, string, string][]
        )
          .filter(([value], i) => i < 4 || !!value)
          .map(([value, label, path]) => (
            <Link to={path} className="panel stat" key={label}>
              <b>{value}</b>
              <small>{w(label)}</small>
            </Link>
          ))}
      </div>
      {me && (
        <section className="panel stack">
          <div className="row wrap spread">
            <h2>Next session</h2>
            <Link className="link" to="/calendar">
              {w('Calendar')}
              <ArrowRight size={15} />
            </Link>
          </div>
          {a.next ? (
            <BookingRow s={a.next} />
          ) : (
            <p>
              No confirmed session yet.{' '}
              <Link className="link" to="/browse-skills">
                Explore mentors
              </Link>
            </p>
          )}
        </section>
      )}
    </>
  )
}
