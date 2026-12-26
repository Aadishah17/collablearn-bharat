import { useEffect, useRef, useState } from 'react'
import {
  BarChart3,
  CheckCheck,
  FileChartColumn,
  FilePenLine,
  Grid3X3,
  Headphones,
  Layers3,
  Network,
  Presentation,
  Shuffle,
  X,
} from 'lucide-react'
import { csvText, progress, weeksFor, type Roadmap } from '../../shared/study'
import { fileDownload, readForm, useDesk, useSend } from './common'
const tools = {
  'Audio overview': Headphones,
  'Slide deck': Presentation,
  Report: FileChartColumn,
  'Mind map': Network,
  Notes: FilePenLine,
  Flashcards: Layers3,
  Quiz: CheckCheck,
  Infographic: BarChart3,
  'Data table': Grid3X3,
}
type Pick = { p: Roadmap }
export function Tools({ p }: Pick) {
  const [chosen, choose] = useState('')
  const { count, next, total, percent } = progress(p)
  const focus = p.steps[next === -1 ? 0 : next]
  const rows = [
    ['Week', 'Milestone', 'Objective', 'Practice', 'Progress'],
    ...p.steps.map((s, i) => [
      weeksFor(p, i),
      s.title,
      s.objective,
      s.practice,
      s.evidence ? 'Recorded' : 'Pending',
    ]),
  ]
  return (
    <section className="panel stack">
      <h2>Study tools</h2>
      <div className="toolbox">
        {Object.entries(tools).map(([name, Icon]) => (
          <button
            key={name}
            className="outline"
            aria-pressed={chosen === name}
            onClick={() => choose(chosen === name ? '' : name)}
          >
            <Icon size={19} />
            {name}
          </button>
        ))}
      </div>
      {chosen && (
        <div className="study-tool stack">
          <div className="row wrap spread">
            <h3>{chosen}</h3>
            <button className="icon" aria-label="Close tool" onClick={() => choose('')}>
              <X size={18} />
            </button>
          </div>
          {chosen === 'Audio overview' && <Listen p={p} />}
          {chosen === 'Slide deck' && <Deck p={p} />}
          {chosen === 'Report' && (
            <>
              <p>
                {count} of {p.steps.length} milestones have evidence. You planned {total} hours.
              </p>
              {p.steps.map((s) => (
                <div key={s.title}>
                  <h3>{s.title}</h3>
                  <p>{s.evidence || 'No practice evidence yet'}</p>
                </div>
              ))}
              <h3>Recommended next step</h3>
              <p>{next < 0 ? 'Revisit the first exercise with a peer.' : focus.practice}</p>
              <p className="caution">{focus.pitfall}</p>
            </>
          )}
          {chosen === 'Mind map' && (
            <div className="branch">
              <h3>{p.topic}</h3>
              <ol aria-label={p.topic}>
                {p.steps.map((s) => (
                  <li key={s.title}>
                    <b>{s.title}</b>
                    <p>{s.objective}</p>
                    <small>{s.practice}</small>
                  </li>
                ))}
              </ol>
            </div>
          )}
          {chosen === 'Notes' && <Notes p={p} />}
          {chosen === 'Flashcards' && <Cards p={p} />}
          {chosen === 'Quiz' && <Quiz p={p} />}
          {chosen === 'Infographic' && (
            <figure className="split">
              <div
                className="donut"
                style={{ background: `conic-gradient(var(--accent) ${percent}%,var(--line) 0)` }}
              >
                <b>{percent}%</b>
              </div>
              <figcaption className="stack">
                <h3>
                  {p.topic} · {total} hours planned
                </h3>
                {p.steps.map((s, i) => (
                  <div key={i}>
                    <span className="chip">Week {weeksFor(p, i)}</span> {s.title}
                    <p>{s.objective}</p>
                  </div>
                ))}
              </figcaption>
            </figure>
          )}
          {chosen === 'Data table' && (
            <>
              <div className="table-scroll" tabIndex={0} role="region" aria-label="Plan data">
                <table>
                  <thead>
                    <tr>
                      {rows[0].map((header) => (
                        <th key={header}>{header}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.slice(1).map((row, i) => (
                      <tr key={i}>
                        {row.map((cell, j) => (
                          <td key={j}>{cell}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <button
                className="outline"
                onClick={() => fileDownload('\uFEFF' + csvText(rows), 'text/csv;charset=utf-8', 'milestones.csv')}
              >
                Export CSV
              </button>
            </>
          )}
        </div>
      )}
    </section>
  )
}
function Listen({ p }: Pick) {
  const [i, set] = useState(0)
  const { state } = useDesk()
  const { busy, send, notice } = useSend()
  const live = state.mode === 'live'
  const [url, play] = useState('')
  const [speaking, status] = useState('')
  const [warn, setWarn] = useState(false)
  const voice = useRef<SpeechSynthesisUtterance | null>(null)
  useEffect(
    () => () => {
      if (voice.current) {
        voice.current.onend = null
        voice.current.onerror = null
        window.speechSynthesis.cancel()
      }
    },
    [i],
  )
  function say() {
    const speech = window.speechSynthesis
    const local = speech
      ?.getVoices()
      .find((v) => v.localService && v.lang.startsWith(p.source === 'template' ? 'en' : p.language))
    if (!local) {
      setWarn(true)
      return
    }
    speech.cancel()
    voice.current = new SpeechSynthesisUtterance(p.steps[i].body)
    voice.current.voice = local
    voice.current.onend = () => status('')
    voice.current.onerror = () => {
      status('')
      setWarn(true)
    }
    speech.speak(voice.current)
    status('playing')
  }
  useEffect(() => {
    if (p.source === 'template') window.speechSynthesis?.getVoices()
  }, [p])
  return (
    <>
      <label>
        Chapter
        <select
          disabled={busy}
          value={i}
          onChange={(e) => {
            set(Number(e.target.value))
            play('')
            status('')
            setWarn(false)
          }}
        >
          {p.steps.map((s, i) => (
            <option key={i} value={i}>
              {s.title}
            </option>
          ))}
        </select>
      </label>
      <div>
        <h3>Transcript</h3>
        <p lang={p.language}>{p.steps[i].body}</p>
      </div>
      {url ? (
        <audio
          controls
          preload="metadata"
          src={url}
          aria-label={p.steps[i].title}
          onError={() => {
            play('')
            setWarn(true)
          }}
        />
      ) : (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault()
            setWarn(false)
            void send<{ fixture?: string; audio?: string; local?: boolean }>(
              'plans/' + p.id + '/listen',
              { index: i },
              (result) => {
                if (result.local) say()
                else play(result.fixture ?? 'data:audio/wav;base64,' + result.audio)
              },
              '',
              live,
            )
          }}
        >
          {live ? (
            <label className="row">
              <input type="checkbox" required />
              Send this transcript to Sarvam Bulbul for narration.
            </label>
          ) : (
            <small>
              {p.source === 'template'
                ? 'Uses an English voice on your device if available.'
                : 'Demo · recorded classroom example'}
            </small>
          )}
          {speaking ? (
            <div className="row">
              <button
                type="button"
                className="outline"
                onClick={() => {
                  if (speaking === 'playing') {
                    speechSynthesis.pause()
                    status('paused')
                  } else {
                    speechSynthesis.resume()
                    status('playing')
                  }
                }}
              >
                {speaking === 'playing' ? 'Pause' : 'Resume'}
              </button>
              <button type="button" className="link" onClick={say}>
                Replay
              </button>
            </div>
          ) : (
            <button className="outline" disabled={busy}>
              Prepare audio
            </button>
          )}
        </form>
      )}
      {warn && <p role="alert">Audio is unavailable on this device. Read the transcript above or retry.</p>}
      {notice}
    </>
  )
}
function Deck({ p }: Pick) {
  const [i, set] = useState(0)
  const modal = useRef<HTMLDialogElement>(null)
  const step = p.steps[i]
  const move = (offset: number) => set((current) => (current + offset + p.steps.length) % p.steps.length)
  const slide = (
    <div className="slide stack">
      <small>
        {p.topic} / {i + 1} of {p.steps.length}
      </small>
      <h2>{step.title}</h2>
      <p>{step.body}</p>
      <b>{step.practice}</b>
    </div>
  )
  return (
    <>
      {slide}
      <button className="outline" onClick={() => modal.current?.showModal()}>
        Present
      </button>
      <dialog
        aria-label="Slide presentation"
        ref={modal}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') move(-1)
          if (e.key === 'ArrowRight') move(1)
        }}
      >
        {slide}
        <div className="row spread wrap mt-4">
          <button className="outline" onClick={() => move(-1)}>
            Previous slide
          </button>
          <button className="link" onClick={() => modal.current?.close()}>
            Exit
          </button>
          <button className="primary" onClick={() => move(1)}>
            Next slide
          </button>
        </div>
      </dialog>
    </>
  )
}
function Notes({ p }: Pick) {
  const { busy, send, notice } = useSend()
  const [notes, set] = useState(p.notes)
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault()
        void send('plans/' + p.id, readForm(e.currentTarget), undefined, 'Notes saved')
      }}
    >
      <div>
        {p.steps.map((s) => (
          <p key={s.title}>
            <b>{s.title}</b> · {s.objective}
          </p>
        ))}
      </div>
      <label>
        Private notes
        <textarea name="notes" maxLength={5500} value={notes} onChange={(e) => set(e.target.value)} rows={6} />
      </label>
      <div className="row wrap">
        <button className="primary" disabled={busy}>
          Save notes
        </button>
        <button
          type="button"
          className="outline"
          onClick={() =>
            fileDownload(
              '# ' +
                p.topic +
                '\n\n' +
                p.steps.map((s) => '## ' + s.title + '\n' + s.body).join('\n\n') +
                '\n\n' +
                notes,
              'text/markdown',
              'notes.md',
            )
          }
        >
          Download .md
        </button>
      </div>
      {notes !== p.notes && <small>Unsaved changes. Save before closing this tool.</small>}
      {notice}
    </form>
  )
}
function Cards({ p }: Pick) {
  const [queue, set] = useState(p.steps)
  const [flipped, flip] = useState(false)
  const card = queue[0]
  return (
    <>
      <button className="flash" aria-label="Flip card" aria-pressed={flipped} onClick={() => flip(!flipped)}>
        <small>{flipped ? 'Answer' : 'Think first · click to flip'}</small>
        <br />
        {flipped ? card.body : card.title + ' · ' + card.practice}
      </button>
      <div className="row wrap spread">
        <button
          className="outline"
          onClick={() => {
            const shuffled = queue.slice()
            for (let i = shuffled.length - 1; i > 0; i--) {
              const j = Math.floor(Math.random() * (i + 1))
              ;[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
            }
            if (shuffled[0] === card) shuffled.push(shuffled.shift()!)
            set(shuffled)
            flip(false)
          }}
        >
          <Shuffle size={17} />
          Shuffle
        </button>
        <button
          className="link"
          onClick={() => {
            set([...queue.slice(1), card])
            flip(false)
          }}
        >
          Next card
        </button>
      </div>
    </>
  )
}
function Quiz({ p }: Pick) {
  const [i, set] = useState(0)
  const [answers, mark] = useState<number[]>([])
  const step = p.steps[i]
  if (!step)
    return (
      <>
        <h3>
          {answers.filter((a, j) => a === j).length} correct out of {p.steps.length}
        </h3>
        <button
          className="outline"
          onClick={() => {
            set(0)
            mark([])
          }}
        >
          Retry quiz
        </button>
      </>
    )
  return (
    <>
      <h3>Which milestone matches this objective?</h3>
      <p>{step.objective}</p>
      <div className="stack" data-question="true">
        {p.steps.map((_, j) => {
          const n = (j + 1 + i * 2) % p.steps.length
          return (
            <button
              key={n}
              disabled={answers.length > i}
              className="outline"
              aria-pressed={answers[i] === n}
              onClick={() => mark([...answers, n])}
            >
              {p.steps[n].title}
            </button>
          )
        })}
      </div>
      {answers.length > i && (
        <>
          <p className={answers[i] === i ? 'positive' : 'caution'}>
            {answers[i] === i ? 'Correct' : 'Review'} · {step.title}. {step.body}
          </p>
          <button className="primary" onClick={() => set(i + 1)}>
            Next question
          </button>
        </>
      )}
    </>
  )
}
