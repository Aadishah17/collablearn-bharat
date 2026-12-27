import { useState, useRef, useEffect } from 'react'
import { Link, useSearchParams } from 'react-router'
import {
  BookMarked,
  ChevronRight,
  Download,
  RefreshCcw,
  MessagesSquare,
  Plus,
  Timer,
  X,
  CheckCircle,
} from 'lucide-react'
import { languages, names, tr } from '../../shared/course'
import { course, progress, weeksFor, type Roadmap, type Advice } from '../../shared/study'
import { Title, Confirm, fileDownload, readForm, useSend, useLoad, useDesk } from './common'
import { Tools } from './StudyTools'

function Sprint() {
  const [mins, setMins] = useState(25)
  const [end, setEnd] = useState(0)
  const [left, setLeft] = useState(25 * 60)
  useEffect(() => {
    if (!end) return
    const timer = setInterval(() => {
      const rest = Math.ceil((end - Date.now()) / 1000)
      setLeft(Math.max(0, rest))
      if (rest <= 0) setEnd(0)
    }, 300)
    return () => clearInterval(timer)
  }, [end])
  return (
    <section className="panel stack">
      <h2 className="row">
        <Timer size={20} />
        Focus sprint
      </h2>
      <div className="clock" role="timer">
        {String(Math.floor(left / 60)).padStart(2, '0')}:{String(left % 60).padStart(2, '0')}
      </div>
      {!left && (
        <p className="positive" role="status">
          Time’s up. Write down what changed.
        </p>
      )}
      <label>
        Minutes
        <select
          value={mins}
          disabled={!!end}
          onChange={(e) => {
            setMins(+e.target.value)
            setLeft(+e.target.value * 60)
          }}
        >
          {[5, 10, 15, 25, 45, 60].map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
      </label>
      <div className="row wrap">
        <button className="primary" disabled={!left} onClick={() => setEnd(end ? 0 : Date.now() + left * 1000)}>
          {end ? 'Pause' : left === mins * 60 ? 'Start sprint' : 'Resume'}
        </button>
        <button
          className="link"
          onClick={() => {
            setEnd(0)
            setLeft(mins * 60)
          }}
        >
          Reset
        </button>
      </div>
      <small>Keep this plan open during your sprint. The timer resets when you leave.</small>
    </section>
  )
}
function exportPlan(p: Roadmap) {
  const text = [
    '# ' + p.topic,
    p.goal,
    p.level + ' · ' + p.hours + ' h/week × ' + p.weeks + ' weeks',
    ...p.steps.map(
      (s, i) =>
        `## ${i + 1}. ${s.title} · Week ${weeksFor(p, i)}\n\n${s.objective}\n\n${s.body}\n\n- ${s.practice}\n- ${s.pitfall}\n- ${s.reflection}\n\nEvidence · ${s.evidence || '—'}`,
    ),
    '## Notes',
    p.notes,
  ].join('\n\n')
  fileDownload(text, 'text/markdown;charset=utf-8', 'study-plan.md')
}
export function Studio() {
  const { state, l, w } = useDesk()
  const t = tr(l)
  const [params, select] = useSearchParams()
  const plans = useLoad<Roadmap[]>('plans')
  const { send, notice, busy } = useSend()
  const live = state.mode === 'live'
  const [skip, setSkip] = useState('')
  const selected = params.get('plan')
  const topic = params.get('topic')?.slice(0, 72)
  const p = plans.data?.find((a) => a.id === selected) ?? (!selected && !topic ? plans.data?.[0] : null)
  const list = plans.data?.filter((v) => v.id !== skip)
  function open(id: string) {
    select({ plan: id })
  }
  return (
    <>
      <Title
        title={w('Study studio')}
        description="Choose a study goal. Build a plan, practise each milestone and keep your own evidence."
      >
        {p && (
          <button className="primary" onClick={() => open('new')}>
            <Plus size={17} />
            New plan
          </button>
        )}
      </Title>
      <div className="study-layout">
        <aside className="stack">
          <section className="panel stack">
            <div className="row spread">
              <h2>Saved plans</h2>
              <button className="icon" aria-label="Refresh plans" onClick={() => void plans.refetch()}>
                <RefreshCcw size={17} />
              </button>
            </div>
            {!list ? (
              plans.fallback
            ) : list.length ? (
              <div className="plan-picker">
                {list.map((row) => (
                  <button
                    className="plan-item"
                    key={row.id}
                    aria-pressed={p?.id === row.id}
                    onClick={() => open(row.id)}
                  >
                    <span>
                      {row.topic}
                      <small>
                        {progress(row).percent}% · {row.weeks} weeks
                      </small>
                    </span>
                    <ChevronRight size={16} />
                  </button>
                ))}
              </div>
            ) : (
              <p className="muted">Your plans will appear here.</p>
            )}
          </section>
          {p && <Sprint />}
        </aside>
        <div className="stack">
          {p ? (
            <Plan
              key={p.id}
              p={p}
              removed={() => {
                setSkip(p.id)
                open('new')
              }}
            />
          ) : (
            plans.data && (
              <form
                className="panel stack"
                onSubmit={(e) => {
                  e.preventDefault()
                  const input = readForm(e.currentTarget)
                  void send<Roadmap>(
                    'plans',
                    { ...input, hours: Number(input.hours), weeks: Number(input.weeks) },
                    (p) => open(p.id),
                    '',
                    live,
                  )
                }}
              >
                <h2>Plan a new skill</h2>
                <label>
                  {w('Skill to learn')}
                  <input
                    name="topic"
                    list="topics"
                    maxLength={72}
                    minLength={2}
                    defaultValue={
                      topic ??
                      (state.profile?.skill === 'python'
                        ? 'Python'
                        : state.profile?.skill === 'web'
                          ? 'Web development'
                          : 'DSA')
                    }
                    required
                  />
                </label>
                <datalist id="topics">
                  {['DSA', 'Python', 'Web development', 'Public speaking', 'Data analysis', 'UI design'].map(
                    (x) => (
                      <option value={x} key={x} />
                    ),
                  )}
                </datalist>
                <div className="two-fields">
                  <label>
                    {t('Current level')}
                    <select name="level" defaultValue={state.profile?.level}>
                      {(['Beginner', 'Intermediate', 'Advanced'] as const).map((x) => (
                        <option value={x.toLowerCase()} key={x}>
                          {t(x)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    {t('Learning language')}
                    <select name="language" defaultValue={l}>
                      {languages.map((lang) => (
                        <option value={lang} key={lang}>
                          {names[lang]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    {w('Hours per week')}
                    <input type="number" name="hours" min={1} max={40} defaultValue={4} required />
                  </label>
                  <label>
                    {w('Weeks')}
                    <input type="number" name="weeks" min={3} max={26} defaultValue={6} required />
                  </label>
                </div>
                <label>
                  {w('My goal')}
                  <input
                    type="text"
                    name="goal"
                    required
                    maxLength={170}
                    minLength={3}
                    defaultValue={params.get('goal')?.slice(0, 170) ?? ''}
                    placeholder="For example, trace a binary search in an interview"
                  />
                </label>
                {live ? (
                  <label className="row">
                    <input type="checkbox" required />
                    Send these plan fields to Sarvam 105B. Avoid private information.
                  </label>
                ) : (
                  <p className="caution">
                    Demo · DSA, Python and Web development use built-in lessons. Other topics use a general English
                    practice template.
                  </p>
                )}
                <button className="primary" disabled={busy}>
                  {w('Build plan')}
                  <ChevronRight size={18} />
                </button>
                {notice}
              </form>
            )
          )}
        </div>
      </div>
    </>
  )
}
function Plan({ p, removed }: { p: Roadmap; removed: () => void }) {
  const { send, notice, busy } = useSend()
  const { w } = useDesk()
  const { next, percent, total } = progress(p)
  return (
    <>
      <section className="panel stack">
        <div className="row spread wrap">
          <div>
            <span className="chip">
              {p.source === 'sarvam'
                ? 'Sarvam 105B'
                : p.source === 'template'
                  ? 'Demo · practice template'
                  : 'Demo · classroom lessons'}
            </span>
            <h2 className="topic-name">{p.topic}</h2>
          </div>
          <button className="outline" onClick={() => exportPlan(p)}>
            <Download size={17} />
            Export plan
          </button>
        </div>
        <p>{p.goal}</p>
        <div className="row wrap spread">
          <span>
            {p.level} · {p.hours} h/week × {p.weeks} weeks · {total} h
          </span>
          <b>{percent}% complete</b>
        </div>
        <progress max={100} value={percent} aria-label="Study plan completion" />
        <small>Self-reported practice. The classroom checks mastery separately.</small>
        {next >= 0 ? (
          <div className="positive">
            <b>Next session · {p.steps[next].title}</b>
            <p>{p.steps[next].practice}</p>
          </div>
        ) : (
          <p className="positive">Review your evidence with a peer.</p>
        )}
        <div className="row wrap spread">
          <a className="link" href={'/demo?lang=' + p.language}>
            <BookMarked size={16} />
            How the classroom works
          </a>
          <Confirm
            prompt="Remove this plan and its notes?"
            action={() => void send('plans/' + p.id, null, removed)}
          >
            Delete plan
          </Confirm>
        </div>
        {notice}
      </section>
      <Tools p={p} />
      <section className="panel stack">
        <h2>{w('Milestones')}</h2>
        {p.steps.map((s, i) => (
          <details className="unit" open={i === next} key={i + ':' + s.evidence}>
            <summary>
              <span>{s.evidence ? <CheckCircle size={17} /> : i + 1}</span>
              <span>
                {s.title}
                <small>
                  Week {weeksFor(p, i)} · {s.evidence ? 'Evidence recorded' : s.objective}
                </small>
              </span>
            </summary>
            <div className="stack" lang={p.language}>
              <p>{s.body}</p>
              <p className="caution">{s.pitfall}</p>
              <b>{s.reflection}</b>
              {s.concept && (
                <Link to={'/courses/' + course(p.topic) + '/learn?lesson=' + s.concept} className="link">
                  Study the example
                  <ChevronRight size={17} />
                </Link>
              )}
              {s.evidence ? (
                <>
                  <p className="positive">{s.evidence}</p>
                  <button
                    className="link"
                    disabled={busy}
                    onClick={() => void send('plans/' + p.id, { index: i, evidence: '' })}
                  >
                    Reopen milestone
                  </button>
                </>
              ) : (
                <form
                  className="stack"
                  onSubmit={(e) => {
                    e.preventDefault()
                    void send('plans/' + p.id, { index: i, evidence: readForm(e.currentTarget).evidence })
                  }}
                >
                  <label>
                    {w('Practice evidence')}
                    <textarea name="evidence" maxLength={700} required placeholder={s.practice} rows={3} />
                  </label>
                  <button className="primary" disabled={busy}>
                    {w('Finish milestone')}
                  </button>
                </form>
              )}
            </div>
          </details>
        ))}
      </section>
    </>
  )
}
export function Mentor() {
  const { w, l, state } = useDesk()
  const [params] = useSearchParams()
  const possible = params.get('plan')
  const plan = possible && /^[a-f0-9-]{36}$/.test(possible) ? possible : undefined
  const [thread, setThread] = useState<(Advice & { prompt: string })[]>([])
  const modal = useRef<HTMLDialogElement>(null)
  const { send, notice, busy } = useSend()
  const live = state.mode === 'live'
  const [prompt, setPrompt] = useState('')
  return (
    <>
      <button
        className="outline mentor"
        aria-label={w('Ask a mentor')}
        title={w('Ask a mentor')}
        onClick={() => modal.current?.showModal()}
      >
        <MessagesSquare size={18} />
        <span>{w('Ask a mentor')}</span>
      </button>
      <dialog ref={modal} className="mentor-sheet" aria-label={w('Ask a mentor')}>
        <div className="stack">
          <div className="row spread">
            <h2>{w('Ask a mentor')}</h2>
            <button className="icon" onClick={() => modal.current?.close()} aria-label="Close">
              <X size={19} />
            </button>
          </div>
          <p className="muted">
            {live
              ? 'Sarvam 105B · replies are suggestions.'
              : 'Demo · local study prompts use your next milestone and question keywords.'}
          </p>
          {thread.map((pair, i) => (
            <div key={i} className="stack">
              <b>{pair.prompt}</b>
              <div className="positive">
                <p>{pair.answer}</p>
                <p>{pair.question}</p>
              </div>
            </div>
          ))}
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault()
              void send<Advice>(
                'mentor',
                { plan, question: prompt, language: l, previous: thread.at(-1)?.answer },
                (result) => {
                  setThread([...thread.slice(-4), { ...result, prompt }])
                  setPrompt('')
                },
                '',
                live,
              )
            }}
          >
            <label>
              Your question
              <textarea
                minLength={2}
                maxLength={800}
                rows={3}
                required
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="How can I check my reasoning?"
              />
            </label>
            {live && (
              <label className="row">
                <input type="checkbox" required />
                Send the question, last reply, study focus, goal and practice counts to Sarvam. No names or private
                notes.
              </label>
            )}
            <div className="row wrap">
              <button className="primary" disabled={busy}>
                Ask
              </button>
              {!!thread.length && (
                <button type="button" className="link" onClick={() => setThread([])}>
                  Clear conversation
                </button>
              )}
            </div>
            {notice}
          </form>
        </div>
      </dialog>
    </>
  )
}
