import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { ArrowRight, CalendarDays, CheckCircle, Star, Users } from 'lucide-react'
import { levels, lengths, dateIST, timeIST, dayMs, price, type Offer, type Session } from '../../shared/market'
import { Category } from './Library'
import { Confirm, SignIn, Title, readForm, useDesk, useLoad, useSend } from './common'
const money = (value: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value)

function SkillForm({ offer, kind, done }: { offer?: Offer; kind: Offer['kind']; done?: () => void }) {
  const { send, notice, busy } = useSend()
  const teach = kind === 'teach'
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault()
        const form = e.currentTarget,
          data = readForm(form)
        void send(
          offer ? 'listings/' + offer.id : 'listings',
          { ...data, kind, rate: Number(data.rate ?? 0) },
          () => {
            if (!offer) form.reset()
            done?.()
          },
          offer ? 'Changes saved' : 'Published',
        )
      }}
    >
      <label>
        Skill name
        <input
          minLength={2}
          maxLength={70}
          required
          name="title"
          defaultValue={offer?.title}
          placeholder="Python, public speaking, design…"
        />
      </label>
      <div className="two-fields">
        <Category value={offer?.category} />
        <label>
          {teach ? 'Experience' : 'Current level'}
          <select name="level" defaultValue={offer?.level ?? (teach ? 'advanced' : 'beginner')}>
            {levels.map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
        </label>
      </div>
      <label>
        About this skill
        <textarea
          name="description"
          minLength={3}
          maxLength={500}
          rows={3}
          defaultValue={offer?.description}
          required
          placeholder={
            teach ? 'Describe your session and what to bring.' : 'What would you like to be able to do?'
          }
        />
      </label>
      {teach && (
        <label>
          Hourly rate in ₹ · zero for free
          <input type="number" min={0} max={50000} name="rate" defaultValue={offer?.rate ?? 0} required />
        </label>
      )}
      <small>
        Your name, skill and description will be visible to everyone here. Session estimates are for planning. This
        app never collects a fee.
      </small>
      <button className="primary" disabled={busy}>
        {offer ? 'Save changes' : teach ? 'Publish offer' : 'Publish learning goal'}
      </button>
      {notice}
    </form>
  )
}
function OfferCard({ item: s, detail = false }: { item: Offer; detail?: boolean }) {
  const { send, notice } = useSend()
  return (
    <article className="panel stack">
      <div className="row spread wrap">
        <span className="chip">{s.category}</span>
        <small>
          {s.kind === 'teach' ? 'Teaching' : 'Learning'} · {s.level}
        </small>
      </div>
      <h2>{s.title}</h2>
      <div className="row wrap">
        {s.listed ? (
          <Link className="link" to={'/people/' + s.author.id}>
            {s.author.name}
          </Link>
        ) : (
          s.author.name
        )}
        {s.author.verified && (
          <span className="row chip">
            <CheckCircle size={14} />
            Verified
          </span>
        )}
        {!!s.reviews && (
          <small className="row">
            <Star size={15} />
            {s.rating} ({s.reviews})
          </small>
        )}
      </div>
      <p className="preserve">{s.description}</p>
      {s.reason && <small>{s.reason}</small>}
      {s.kind === 'teach' && (
        <div className="row spread wrap">
          <b>{s.rate ? money(s.rate) + '/hour' : 'Free'}</b>
          <small>{s.available ? 'Weekly hours set' : 'No weekly hours'}</small>
        </div>
      )}
      {s.mine ? (
        <>
          <details>
            <summary>Edit skill</summary>
            <div className="mt-3">
              <SkillForm offer={s} kind={s.kind} />
            </div>
          </details>
          <Confirm
            prompt="Remove this listing? Existing bookings stay on your calendar."
            action={() => void send('listings/' + s.id, null)}
          >
            Remove skill
          </Confirm>
          {notice}
        </>
      ) : s.kind === 'teach' && !detail ? (
        <Link className="outline" to={'/book-session?skill=' + s.id}>
          {s.available ? 'Book a session' : 'View details'}
          <ArrowRight size={16} />
        </Link>
      ) : null}
    </article>
  )
}
export function MySkills({ kind }: { kind?: Offer['kind'] }) {
  const list = useLoad<Offer[]>('listings')
  const items = list.data?.filter((s) => s.mine && (!kind || kind === s.kind))
  return !items ? (
    list.fallback
  ) : !items.length ? (
    <p className="muted">No published {kind === 'teach' ? 'offers' : 'skills'} yet.</p>
  ) : (
    <div className="cards">
      {items.map((s) => (
        <OfferCard item={s} key={s.id} />
      ))}
    </div>
  )
}
export function Market({ recommended = false }: { recommended?: boolean }) {
  const { me, w } = useDesk()
  const list = useLoad<Offer[]>(recommended ? 'recommendations' : 'listings', false, !recommended || !!me)
  const [q, find] = useState(''),
    [category, change] = useState(''),
    [kind, set] = useState('teach')
  const [verified, check] = useState(false),
    [free, budget] = useState(false),
    [rating, rate] = useState(0)
  const [sort, order] = useState('')
  const tags = list.data?.filter(
    (s) =>
      s.kind === kind &&
      (!category || category === s.category) &&
      (!verified || s.author.verified) &&
      (kind !== 'teach' || ((!free || !s.rate) && (s.rating ?? 0) >= rating)) &&
      [s.title, s.author.name, s.description].join(' ').toLowerCase().includes(q.trim().toLowerCase()),
  )
  if (sort === 'rate') tags?.sort((a, b) => a.rate - b.rate)
  if (sort === 'rating') tags?.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))
  return (
    <>
      <Title
        title={recommended ? 'Recommended mentors' : w('Find skills')}
        description={
          recommended
            ? 'Matches use your learning goals, classroom path, availability and ratings.'
            : 'Discover a mentor or share what you want to learn.'
        }
      >
        <Link className="outline" to={recommended ? '/browse-skills' : '/skill-recommendations'}>
          {recommended ? 'All skills' : 'Recommendations'}
        </Link>
      </Title>
      {recommended && !me ? (
        <SignIn />
      ) : (
        <>
          <div className="row wrap spread">
            {!recommended && (
              <div className="row wrap">
                <button className="outline" aria-pressed={kind === 'teach'} onClick={() => set('teach')}>
                  Mentors
                </button>
                <button className="outline" aria-pressed={kind === 'learn'} onClick={() => set('learn')}>
                  Learning requests
                </button>
              </div>
            )}
            <Link to="/teach" className="link">
              Offer a skill
              <ArrowRight size={16} />
            </Link>
          </div>
          <div className="filters">
            <label>
              Search skills
              <input type="search" value={q} onChange={(e) => find(e.target.value)} placeholder="Skill or name" />
            </label>
            <Category value={category} onChange={change} all />
            {kind === 'teach' && (
              <>
                <label>
                  Rating
                  <select value={rating} onChange={(e) => rate(Number(e.target.value))}>
                    <option value="0">Any rating</option>
                    {[3, 4, 4.5, 5].map((x) => (
                      <option key={x} value={x}>
                        {x}+ stars
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Order
                  <select value={sort} onChange={(e) => order(e.target.value)}>
                    <option value="">{recommended ? 'Closest match' : 'Latest'}</option>
                    <option value="rating">Highest rated</option>
                    <option value="rate">Lowest cost</option>
                  </select>
                </label>
              </>
            )}
          </div>
          <div className="row wrap">
            <label className="row">
              <input type="checkbox" checked={verified} onChange={(e) => check(e.target.checked)} />
              Verified only
            </label>
            {kind === 'teach' && (
              <label className="row">
                <input type="checkbox" checked={free} onChange={(e) => budget(e.target.checked)} />
                Free only
              </label>
            )}
          </div>
          {!tags ? (
            list.fallback
          ) : !tags.length ? (
            <p className="panel">
              No matching {kind === 'teach' ? 'mentors' : 'requests'} yet. Broaden your filters or publish a goal
              below.
            </p>
          ) : (
            <div className="cards">
              {tags.map((s) => (
                <OfferCard key={s.id} item={s} />
              ))}
            </div>
          )}
          <details className="panel">
            <summary>Share a learning goal</summary>
            <div className="mt-4">{me ? <SkillForm kind="learn" /> : <SignIn />}</div>
          </details>
        </>
      )}
    </>
  )
}
export function Teach() {
  const { me, reload, w } = useDesk()
  const { busy, send, notice } = useSend()
  const [learners, set] = useState(8),
    [fee, charge] = useState(250),
    [times, setTimes] = useState(2)
  const [mix, format] = useState('Weekly mentoring')
  return (
    <>
      <Title
        title={w('Teach')}
        description="Give a guided session, lead a small group or publish a self-paced course."
      >
        <Link className="outline" to="/calendar">
          <CalendarDays size={17} />
          Set availability
        </Link>
      </Title>
      <div className="split">
        <div className="stack">
          {!me ? (
            <SignIn action="Create an account to teach or publish a module." />
          ) : me.role === 'learner' ? (
            <section className="panel stack">
              <Users />
              <h2>Share a skill</h2>
              <p>
                Become an instructor, publish a session offer and set weekly hours. Verification is a separate
                administrator decision.
              </p>
              <button className="primary" disabled={busy} onClick={() => void send('become-mentor', {}, reload)}>
                Become a mentor
              </button>
              {notice}
            </section>
          ) : (
            <section className="panel stack">
              <h2>Offer a skill</h2>
              <SkillForm kind="teach" />
            </section>
          )}
          <Link to="/modules/create" className="link">
            Create a course module
            <ArrowRight size={16} />
          </Link>
        </div>
        <aside className="panel stack">
          <h2>Creator earnings preview</h2>
          <label>
            Format
            <select value={mix} onChange={(e) => format(e.target.value)}>
              {['Weekly mentoring', 'Small group', 'Recorded course'].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label>
            Learners per month · {learners}
            <input type="range" min="1" max="100" value={learners} onChange={(e) => set(+e.target.value)} />
          </label>
          <label>
            Price per learner per month · {money(fee)}
            <input
              type="range"
              min="0"
              max="10000"
              step="50"
              value={fee}
              onChange={(e) => charge(+e.target.value)}
            />
          </label>
          {mix !== 'Recorded course' && (
            <label>
              Meetings per learner each month · {times}
              <input type="range" min="1" max="12" value={times} onChange={(e) => setTimes(+e.target.value)} />
            </label>
          )}
          <div className="positive">
            <h3>{money(learners * fee)} estimated gross</h3>
            {mix === 'Recorded course'
              ? 'Self-paced study'
              : (mix === 'Small group' ? Math.ceil(learners / 5) : learners) * times +
                ' sessions' +
                (mix === 'Small group' ? ' in groups of up to five' : '')}
          </div>
          <small>
            Planning example before costs. Bookings support individual sessions. No earnings or payouts are
            processed.
          </small>
        </aside>
      </div>
      {me && (
        <>
          <h2>My offers</h2>
          <MySkills kind="teach" />
        </>
      )}
      <details className="panel">
        <summary>How do I start?</summary>
        <p className="mt-3">
          Choose one outcome. Publish an offer, set your weekly hours and accept suitable requests on the calendar.
          Use a module for session prep and ask for a review after the session.
        </p>
      </details>
    </>
  )
}
export function Booking() {
  const [params] = useSearchParams()
  const key = params.get('skill')
  const { me } = useDesk()
  const q = useLoad<Offer>('listings/' + encodeURIComponent(key ?? ''), false, !!key)
  const reviews = useLoad<{ rating: number; body: string; created: number }[]>(
    'listings/' + encodeURIComponent(key ?? '') + '/reviews',
    false,
    !!key,
  )
  if (!key) return <Market />
  if (!q.data) return q.fallback
  const item = q.data
  return (
    <>
      <Title title="Book a session" back={['/browse-skills', 'Find skills']} />
      <div className="split">
        {!me ? (
          <SignIn action="Sign in to check availability and request a private session." />
        ) : item.mine || item.kind !== 'teach' ? (
          <p className="panel">Select an offer by another mentor to book.</p>
        ) : (
          <Request offer={item} />
        )}
        <aside className="stack">
          <OfferCard item={item} detail />
          <section className="panel stack">
            <h2>Learner reviews</h2>
            {!reviews.data ? (
              reviews.fallback
            ) : reviews.data.length ? (
              reviews.data.map((row, i) => (
                <blockquote key={i}>
                  <b>{row.rating} / 5</b> · {row.body}
                </blockquote>
              ))
            ) : (
              <p className="muted">No completed reviews yet.</p>
            )}
          </section>
        </aside>
      </div>
    </>
  )
}
function Request({ offer }: { offer: Offer }) {
  const [date, pick] = useState(dateIST(Date.now() + dayMs)),
    [minutes, set] = useState(60),
    [when, choose] = useState(0),
    [goal, edit] = useState('')
  const url = 'slots/' + offer.id + '?date=' + date + '&minutes=' + minutes
  const slots = useLoad<number[]>(url, false, !!date)
  const { send, notice, busy } = useSend()
  const nav = useNavigate()
  const fee = price(offer.rate, minutes)
  return (
    <form
      className="panel stack"
      onSubmit={(e) => {
        e.preventDefault()
        void send<Session>(
          'sessions',
          { listing: offer.id, start: when, minutes, objective: goal, quote: fee },
          (s) => nav('/skill-sessions/' + s.id),
        )
      }}
    >
      <div className="two-fields">
        <label>
          Date · IST
          <input
            type="date"
            value={date}
            required
            min={dateIST()}
            max={dateIST(Date.now() + 60 * dayMs)}
            onChange={(e) => {
              pick(e.target.value)
              choose(0)
            }}
          />
        </label>
        <label>
          Duration
          <select
            value={minutes}
            onChange={(e) => {
              set(+e.target.value)
              choose(0)
            }}
          >
            {lengths.map((n) => (
              <option value={n} key={n}>
                {n} minutes
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="row wrap spread">
        <h3>Available times · IST</h3>
        <button type="button" className="link" onClick={() => void slots.refetch()} disabled={!date}>
          Refresh
        </button>
      </div>
      {!date ? (
        <p>Choose a date.</p>
      ) : !slots.data ? (
        slots.fallback
      ) : slots.data.length ? (
        <div className="row wrap">
          {slots.data.map((t) => (
            <button key={t} type="button" className="outline" aria-pressed={when === t} onClick={() => choose(t)}>
              {timeIST(t)}
            </button>
          ))}
        </div>
      ) : (
        <p className="caution">No available time here. Choose another date or duration.</p>
      )}
      <div className="row wrap">
        {['Review a project', 'Practise an interview', 'Explain a tricky example'].map((s) => (
          <button key={s} type="button" className="link" onClick={() => edit(s + ' in ' + offer.title)}>
            {s}
          </button>
        ))}
      </div>
      <label>
        Session objective
        <textarea
          rows={3}
          value={goal}
          onChange={(e) => edit(e.target.value)}
          required
          maxLength={500}
          minLength={4}
        />
      </label>
      <div className="positive">
        {minutes} min · {money(fee)} estimate. No charge. Your request needs mentor approval.
      </div>
      <button className="primary" disabled={busy || !slots.data?.includes(when)}>
        Request session
      </button>
      {notice}
    </form>
  )
}
