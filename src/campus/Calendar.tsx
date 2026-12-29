import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { ArrowRight, ChevronLeft, ChevronRight, Download, MessageCircle, Video } from 'lucide-react'
import {
  dateIST,
  slotDay,
  timeIST,
  midnight,
  dayMs,
  clockText,
  requestExpired,
  type Schedule,
  type Slot,
  type Session,
  type Thread,
  type Resource,
} from '../../shared/market'
import { Confirm, ErrorLine, SignIn, Title, readForm, useSend, useLoad, useDesk } from './common'

const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
function initials(s: Session, me: string) {
  return s.mentor === me ? 'Teaching · ' + s.studentName : 'Learning · ' + s.mentorName
}
function statusLabel(s: Session) {
  return requestExpired(s) ? 'Expired' : s.status
}
function When({ s }: { s: Session }) {
  return (
    <div>
      <div className="row spread wrap">
        <b>{s.title}</b>
        <span className="chip">{statusLabel(s)}</span>
      </div>
      <p>
        {dateIST(s.start)} · {timeIST(s.start)}–{timeIST(s.end)} IST
      </p>
    </div>
  )
}
function Decisions({ s }: { s: Session }) {
  const { me } = useDesk()
  const { send, busy, notice } = useSend()
  const mentor = s.mentor === me?.id
  function choice(text: string, status: Session['status']) {
    return (
      <button
        key={status}
        className={status === 'confirmed' || status === 'completed' ? 'primary' : 'outline'}
        disabled={busy}
        onClick={() => void send('sessions/' + s.id, { status })}
      >
        {text}
      </button>
    )
  }
  return (
    <>
      <div className="row wrap">
        {statusLabel(s) === 'pending' &&
          (mentor ? (
            <>
              {choice('Accept', 'confirmed')}
              {choice('Decline', 'declined')}
            </>
          ) : (
            choice('Cancel request', 'cancelled')
          ))}
        {s.status === 'confirmed' &&
          (Date.now() >= s.end ? (
            mentor ? (
              choice('Mark completed', 'completed')
            ) : (
              <small>Waiting for the mentor to mark this complete.</small>
            )
          ) : (
            <Confirm
              prompt="Cancel this session for both of you?"
              action={() => void send('sessions/' + s.id, { status: 'cancelled' })}
            >
              Cancel session
            </Confirm>
          ))}
      </div>
      {notice}
    </>
  )
}
export function BookingRow({ s }: { s: Session }) {
  const { me } = useDesk()
  return (
    <div className="booking">
      <When s={s} />
      <small>
        {initials(s, me!.id)} · ₹{s.fee} estimate
      </small>
      <p>{s.objective}</p>
      <div className="row spread wrap">
        <Decisions s={s} />
        <Link className="link" to={'/skill-sessions/' + s.id}>
          Open session
          <ArrowRight size={16} />
        </Link>
      </div>
    </div>
  )
}
function Availability({ data }: { data: Schedule }) {
  const { send, busy, notice } = useSend()
  const [hours, set] = useState(data.hours)
  function change(day: number, update: Partial<Slot> | null) {
    const slot = hours.find((s) => s.day === day) ?? { day, open: 600, close: 1020 }
    set([...hours.filter((s) => s.day !== day), ...(update ? [{ ...slot, ...update }] : [])])
  }
  const invalid = hours.some((s) => !Number.isFinite(s.open + s.close) || s.close - s.open < 30)
  return (
    <details className="panel">
      <summary>Weekly availability</summary>
      <div className="stack mt-4">
        <p className="muted">
          All times are in India Standard Time. Set hours before accepting bookings. Existing appointments stay on
          the calendar.
        </p>
        <div className="row wrap">
          <button
            type="button"
            className="outline"
            onClick={() => set(weekdays.map((_, day) => ({ day, open: 600, close: 1020 })))}
          >
            Use daily hours
          </button>
          <button className="link" onClick={() => set([])}>
            Clear hours
          </button>
        </div>
        {weekdays.map((name, day) => {
          const row = hours.find((w) => w.day === day)
          return (
            <div className="hours" key={day}>
              <label className="row">
                <input
                  type="checkbox"
                  checked={!!row}
                  onChange={(e) => change(day, e.target.checked ? {} : null)}
                />
                {name}
              </label>
              {row &&
                (['open', 'close'] as const).map((key) => (
                  <label key={key}>
                    <span className="sr-only">
                      {name} {key}
                    </span>
                    <select value={row[key]} onChange={(e) => change(day, { [key]: +e.target.value })}>
                      {Array.from({ length: 97 }, (_, i) => i * 15).map((x) => (
                        <option key={x} value={x}>
                          {clockText(x)}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
            </div>
          )
        })}
        {invalid && <p role="alert">Each time range must be at least 30 minutes long.</p>}
        <button
          className="primary"
          disabled={busy || invalid}
          onClick={() => void send('hours', { hours }, undefined, 'Availability saved')}
        >
          Save availability
        </button>
        {notice}
      </div>
    </details>
  )
}
function Blocks({ data }: { data: Schedule }) {
  const { send, busy, notice } = useSend()
  return (
    <details className="panel">
      <summary>Block time</summary>
      <form
        className="stack mt-4"
        onSubmit={(e) => {
          e.preventDefault()
          const form = e.currentTarget,
            d = readForm(form)
          void send(
            'blocks',
            { label: d.label, start: Date.parse(d.start + '+05:30'), end: Date.parse(d.end + '+05:30') },
            () => form.reset(),
            'Time blocked',
          )
        }}
      >
        <label>
          Private label
          <input name="label" maxLength={80} required defaultValue="Busy" />
        </label>
        <div className="two-fields">
          <label>
            Starts · IST
            <input required type="datetime-local" name="start" />
          </label>
          <label>
            Ends · IST
            <input required type="datetime-local" name="end" />
          </label>
        </div>
        <p className="muted">Choose future dates up to 31 days apart. Only you see this label.</p>
        <button disabled={busy} className="outline">
          Block this time
        </button>
        {data.blocks.map((b) => (
          <div key={b.id} className="row wrap spread">
            <span>
              {b.label} · {dateIST(b.start)} {timeIST(b.start)} to {dateIST(b.end)} {timeIST(b.end)}
            </span>
            <button type="button" className="link danger" onClick={() => void send('blocks/' + b.id, null)}>
              Unblock
            </button>
          </div>
        ))}
        {notice}
      </form>
    </details>
  )
}
function dateByMonth(stamp: number, step: number) {
  const d = new Date(stamp + 330 * 60000)
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + step, 1) - 330 * 60000
}
export function Calendar() {
  const { me, w } = useDesk()
  const sessions = useLoad<Session[]>('sessions', true, !!me)
  const times = useLoad<Schedule>('hours', false, !!me)
  const [date, pick] = useState(dateIST())
  const [view, choose] = useState('Week')
  const [kind, filter] = useState('All')
  if (!me) return <SignIn action="Sign in to manage your calendar." />
  if (!sessions.data) return sessions.fallback
  const target = midnight(date),
    first = dateByMonth(target, 0)
  const monday = (d: number) => d - ((slotDay(d) + 6) % 7) * dayMs
  const start = view === 'Day' ? target : view === 'Week' ? monday(target) : monday(first)
  const count =
    view === 'Day' ? 1 : view === 'Week' ? 7 : Math.ceil((dateByMonth(target, 1) - start) / (7 * dayMs)) * 7
  const events = sessions.data
    .filter((s) => kind === 'All' || (kind === 'Teaching' ? s.mentor === me.id : s.student === me.id))
    .filter((s) => s.status !== 'cancelled' && s.status !== 'declined' && !requestExpired(s))
    .sort((a, b) => a.start - b.start)
  const week = events.filter(
    (s) => s.start >= monday(target) && s.start < monday(target) + 7 * dayMs && s.status !== 'pending',
  )
  const today = events.filter((s) => dateIST(s.start) === date)
  const requests = events.filter((s) => s.status === 'pending' && s.mentor === me.id)
  const move = (by: number) =>
    pick(dateIST(view === 'Month' ? dateByMonth(target, by) : target + by * count * dayMs))
  return (
    <>
      <Title
        title={w('Calendar')}
        description="India Standard Time · pending requests temporarily reserve a slot."
      >
        <Link className="outline" to="/skill-sessions">
          All sessions
        </Link>
      </Title>
      <div className="row wrap spread">
        <div className="row wrap">
          {['Day', 'Week', 'Month'].map((v) => (
            <button className="outline" key={v} aria-pressed={view === v} onClick={() => choose(v)}>
              {v}
            </button>
          ))}
        </div>
        <label>
          Sessions
          <select value={kind} onChange={(e) => filter(e.target.value)}>
            {['All', 'Teaching', 'Learning'].map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </label>
      </div>
      <section className="panel stack">
        <div className="row wrap spread">
          <h2>
            {new Date(target).toLocaleDateString('en-IN', {
              timeZone: 'Asia/Kolkata',
              month: 'long',
              year: 'numeric',
            })}
          </h2>
          <div className="row">
            <button aria-label="Previous" className="icon" onClick={() => move(-1)}>
              <ChevronLeft />
            </button>
            <button className="link" onClick={() => pick(dateIST())}>
              Today
            </button>
            <button aria-label="Next" className="icon" onClick={() => move(1)}>
              <ChevronRight />
            </button>
          </div>
        </div>
        <div className={'schedule ' + (view === 'Day' ? 'single' : '')}>
          {Array.from({ length: count }, (_, i) => {
            const stamp = start + dayMs * i,
              key = dateIST(stamp)
            const items = events.filter((s) => dateIST(s.start) === key)
            const blocks = times.data?.blocks.filter((b) => b.start < stamp + dayMs && b.end > stamp) ?? []
            return (
              <button key={key} aria-pressed={date === key} onClick={() => pick(key)}>
                <small>{weekdays[slotDay(stamp)]}</small>
                <b>{Number(key.slice(-2))}</b>
                {items.length > 0 && <span>{items.length}</span>}
                <span className="sr-only">
                  {items.length ? '' : '0 '} sessions, {blocks.length} blocks, {key}
                </span>
                {blocks.length > 0 && <i />}
              </button>
            )
          })}
        </div>
        <small>
          This week · {week.filter((s) => s.mentor === me.id).length} teaching ·{' '}
          {week.filter((s) => s.student === me.id).length} learning ·{' '}
          {week.reduce((n, s) => n + s.minutes / 60, 0).toFixed(2)} hours · ₹
          {week.filter((s) => s.mentor === me.id && s.status === 'completed').reduce((n, s) => n + s.fee, 0)}{' '}
          completed value, no payout
        </small>
      </section>
      <div className="split">
        <section className="panel stack">
          <h2>{date} · Agenda</h2>
          {times.data?.blocks
            .filter((b) => b.start < target + dayMs && b.end > target)
            .map((b) => (
              <p className="caution" key={b.id}>
                {b.label} · {timeIST(b.start)}–{timeIST(b.end)}
              </p>
            ))}
          {today.length ? today.map((s) => <BookingRow key={s.id} s={s} />) : <p>No sessions for this date.</p>}
          <Link className="link" to="/browse-skills">
            {w('Find skills')}
            <ArrowRight size={17} />
          </Link>
        </section>
        <section className="panel stack">
          <h2>Booking requests</h2>
          {requests.length ? requests.map((s) => <BookingRow key={s.id} s={s} />) : <p>No incoming requests.</p>}
          {!requests.length &&
            events
              .filter((s) => s.start > Date.now())
              .slice(0, 2)
              .map((s) => <BookingRow key={s.id} s={s} />)}
        </section>
      </div>
      {times.data ? (
        <>
          <Availability data={times.data} />
          <Blocks data={times.data} />
        </>
      ) : (
        times.fallback
      )}
    </>
  )
}
export function MySessions() {
  const { me } = useDesk()
  const q = useLoad<Session[]>('sessions', true, !!me)
  const [filter, pick] = useState('All')
  if (!me) return <SignIn />
  if (!q.data) return q.fallback
  const list = q.data.filter((s) => filter === 'All' || statusLabel(s) === filter)
  return (
    <>
      <Title title="My sessions">
        <Link className="outline" to="/calendar">
          Calendar
        </Link>
      </Title>
      <div className="row wrap">
        {['All', 'pending', 'confirmed', 'completed', 'declined', 'cancelled', 'Expired'].map((f) => (
          <button key={f} className="outline" aria-pressed={filter === f} onClick={() => pick(f)}>
            {f}
          </button>
        ))}
      </div>
      <section className="panel stack">
        {list.length ? list.map((s) => <BookingRow key={s.id} s={s} />) : <p>No sessions in this view.</p>}
        <Link className="link" to="/browse-skills">
          Find skills
        </Link>
      </section>
    </>
  )
}
export function SessionPage() {
  const { id } = useParams()
  const { me } = useDesk()
  const q = useLoad<Thread>('sessions/' + id, true, !!me)
  const { busy, send, notice } = useSend()
  if (!me) return <SignIn />
  if (!q.data) return q.fallback
  const s = q.data
  const peer = me.id === s.student ? s.mentor : s.student
  const open = ['confirmed', 'completed'].includes(s.status)
  const path = 'sessions/' + s.id
  return (
    <>
      <Title back={['/skill-sessions', 'My sessions']} title={s.title} description={initials(s, me.id)}>
        <Link className="outline" to="/calendar">
          Calendar
        </Link>
      </Title>
      <section className="panel stack">
        <When s={s} />
        <p>{s.objective}</p>
        <small>
          {s.minutes} minutes · ₹{s.fee} estimate. No payment is collected.
        </small>
        <div className="row wrap spread">
          <Decisions s={s} />
          {open && (
            <div className="row wrap">
              <Link to={'/messages/' + peer} className="outline">
                <MessageCircle size={17} />
                Message
              </Link>
              <Link to={'/video-call?peer=' + peer} className="outline">
                <Video size={17} />
                Video room
              </Link>
            </div>
          )}
        </div>
      </section>
      {open ? (
        <div className="split">
          <div className="stack">
            <section className="panel stack">
              <h2>Shared notes</h2>
              {s.notes.map((n) => (
                <div key={n.id}>
                  <small>
                    {n.member === me.id ? 'You' : n.member === s.mentor ? s.mentorName : s.studentName} ·{' '}
                    {dateIST(n.created)} {timeIST(n.created)}
                  </small>
                  <p className="preserve">{n.body}</p>
                </div>
              ))}
              <form
                className="stack"
                onSubmit={(e) => {
                  e.preventDefault()
                  const form = e.currentTarget
                  void send(path + '/notes', readForm(form), () => form.reset())
                }}
              >
                <label>
                  Shared session note
                  <textarea required name="body" maxLength={1500} rows={3} />
                </label>
                <button className="primary" disabled={busy}>
                  Add note
                </button>
              </form>
              {notice}
            </section>
            {s.status === 'completed' && (
              <section className="panel stack">
                <h2>Review</h2>
                {s.review ? (
                  <p>
                    {s.review.rating} / 5 · {s.review.body}
                  </p>
                ) : me.id === s.student ? (
                  <form
                    className="stack"
                    onSubmit={(e) => {
                      e.preventDefault()
                      const d = readForm(e.currentTarget)
                      void send(path + '/review', { rating: Number(d.rating), body: d.body })
                    }}
                  >
                    <label>
                      Rating
                      <select name="rating">
                        {[5, 4, 3, 2, 1].map((n) => (
                          <option key={n}>{n}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Public review
                      <textarea required name="body" minLength={3} maxLength={500} />
                    </label>
                    <small>A review will appear with this offer without your name. Exclude private details.</small>
                    <button disabled={busy} className="outline">
                      Publish review
                    </button>
                  </form>
                ) : (
                  <p>No review yet.</p>
                )}
              </section>
            )}
          </div>
          <Resources path={path} rows={s.resources} />
        </div>
      ) : requestExpired(s) ? (
        <p className="panel">This request expired because the mentor did not accept it before the start time.</p>
      ) : (
        <p className="panel">The private session thread opens once your request is accepted.</p>
      )}
    </>
  )
}
function Resources({ path, rows }: { path: string; rows: Resource[] }) {
  const { me } = useDesk()
  const { busy, send, notice } = useSend()
  const [fileError, setFileError] = useState('')
  function download(item: Resource) {
    void send<{ data: string; mime: string }>(path + '/resources/' + item.id, undefined, (result) => {
      const a = document.createElement('a')
      a.href = 'data:' + result.mime + ';base64,' + result.data
      a.download = 'session-resource.' + (result.mime === 'image/png' ? 'png' : 'txt')
      a.click()
    })
  }
  return (
    <aside className="panel stack">
      <h2>Shared resources</h2>
      {rows.map((row) => (
        <div key={row.id}>
          <b>{row.title}</b>
          <div className="row wrap">
            <button className="link" onClick={() => download(row)}>
              <Download size={16} />
              Download
            </button>
            {me?.id === row.member && (
              <Confirm prompt="Remove this file?" action={() => void send(path + '/resources/' + row.id, null)}>
                Delete
              </Confirm>
            )}
          </div>
        </div>
      ))}
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          setFileError('')
          const form = e.currentTarget,
            d = readForm(form)
          const file = d.file
          if (!(file instanceof File) || !file.size) {
            setFileError('extraction')
            return
          }
          const lower = file.name.toLowerCase()
          const format = lower.endsWith('.png') ? 'image/png' : lower.endsWith('.txt') ? 'text/plain' : ''
          if (!format || (file.type && file.type !== format)) {
            setFileError('extraction')
            return
          }
          if (file.size > (format === 'image/png' ? 1024 * 1024 : 16384)) {
            setFileError('large')
            return
          }
          void send(
            path + '/resources?title=' + encodeURIComponent(String(d.title)),
            file.slice(0, file.size, format),
            () => form.reset(),
            'Resource shared',
            true,
          )
        }}
      >
        <label>
          Resource title
          <input required name="title" maxLength={96} />
        </label>
        <label>
          Choose file
          <input
            required
            type="file"
            name="file"
            accept=".txt,.png,text/plain,image/png"
            onChange={() => setFileError('')}
          />
        </label>
        <small>UTF-8 text up to 6,000 characters or PNG up to 1 MB. Avoid sensitive information.</small>
        <label className="row">
          <input type="checkbox" required />
          Store this file on this server and share it with my session partner.
        </label>
        <button className="outline" disabled={busy}>
          Share file
        </button>
        {fileError && <ErrorLine code={fileError} />}
        {notice}
      </form>
    </aside>
  )
}
