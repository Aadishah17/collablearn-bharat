import { useState, useRef, useEffect } from 'react'
import {
  Headphones,
  FileText,
  FileQuestion,
  Network,
  Layers3,
  GalleryHorizontal,
  ChartNoAxesCombined,
  BookOpenCheck,
  Sheet as Grid,
  ListChecks,
  Quote,
  Download,
  Bookmark,
  Trash2,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Volume2,
} from 'lucide-react'
import { tr, names, type Lang } from '../../shared/course'
import { csvText } from '../../shared/study'
import {
  excerpt,
  toMarkdown,
  type Entry,
  type Notebook,
  type Point,
  type Recall,
  type Activity,
} from '../../shared/notebook'
import { useSend, fileDownload, useDesk, Confirm } from '../campus/common'
import { api, Status, useAction } from '../api'
import { Sheet, words, type Close } from './shared'
import type { Locate } from './Sources'

export const formats = {
  audio: ['Audio overview', Headphones],
  summary: ['Summary', FileText],
  map: ['Mind map', Network],
  cards: ['Flashcards', Layers3],
  quiz: ['Quiz', ListChecks],
  guide: ['Study guide', BookOpenCheck],
  slides: ['Slide deck', GalleryHorizontal],
  table: ['Data table', Grid],
  visual: ['Visual brief', ChartNoAxesCombined],
  faq: ['FAQ', FileQuestion],
} as const
export function activityTitle(kind: Activity, l: Lang) {
  return words(l)(kind === 'ask' ? 'Ask' : formats[kind][0])
}
type Study = { book: Notebook; entry: Entry; locate: Locate }
export function Citation({ book, point, locate }: { book: Notebook; point: Point; locate: Locate }) {
  const index = book.sources.findIndex((s) => excerpt(s, point.ref))
  const w = words(book.language)
  if (index < 0) return <small>{w('Source unavailable')}</small>
  const name = w('Source') + ' ' + (index + 1) + ' · ' + book.sources[index].title
  return (
    <button type="button" className="nb-cite" aria-label={name} title={name} onClick={() => locate(point.ref)}>
      <Quote size={13} />
      {index + 1} · {book.sources[index].title}
    </button>
  )
}
export function SaveEntry({ book, entry }: { book: Notebook; entry: Entry }) {
  const { send, notice, busy } = useSend(book.language)
  const w = words(book.language)
  const title = (entry.question || activityTitle(entry.kind, entry.language) + ' · ' + book.title)
    .replace(/\s+/g, ' ')
    .slice(0, 96)
  const body = entry.points
    .map(
      (p) =>
        p.heading +
        '\n' +
        p.text +
        '\n[' +
        book.sources.find((s) => s.id === p.ref.id)?.title +
        ' · ' +
        p.ref.passage +
        ']',
    )
    .join('\n\n')
  return (
    <div className="row wrap">
      <button
        type="button"
        disabled={busy}
        className="link"
        onClick={() =>
          void send(
            'books/' + book.id + '/notes',
            { title, body, entry: entry.id },
            undefined,
            w('Note saved'),
            true,
          )
        }
      >
        <Bookmark size={16} />
        {w('Save to notes')}
      </button>
      {notice}
    </div>
  )
}
function LocalPlayback({ text, l }: { text: string; l: Lang }) {
  const [state, set] = useState<'idle' | 'playing' | 'paused' | 'missing'>('idle')
  const current = useRef<SpeechSynthesisUtterance | null>(null)
  const w = words(l)
  function stop() {
    if (current.current) {
      current.current.onend = null
      current.current.onerror = null
      current.current = null
      speechSynthesis.cancel()
    }
  }
  useEffect(() => () => stop(), [])
  function play() {
    stop()
    const v = window.speechSynthesis
      ?.getVoices()
      .find((voice) => voice.localService && voice.lang.split(/[-_]/)[0] === l)
    if (!v) {
      set('missing')
      return
    }
    const item = new SpeechSynthesisUtterance(text)
    item.lang = v.lang
    item.voice = v
    item.onend = () => set('idle')
    item.onerror = () => set('missing')
    current.current = item
    set('playing')
    speechSynthesis.speak(item)
  }
  return (
    <div className="row wrap">
      <button className="outline" onClick={play}>
        <RotateCcw size={16} />
        {w('Play on device')}
      </button>
      {state === 'playing' && (
        <button
          className="link"
          onClick={() => {
            speechSynthesis.pause()
            set('paused')
          }}
        >
          {tr(l)('Pause')}
        </button>
      )}
      {state === 'paused' && (
        <button
          className="link"
          onClick={() => {
            speechSynthesis.resume()
            set('playing')
          }}
        >
          {w('Resume')}
        </button>
      )}
      {state === 'missing' && (
        <p role="status" className="caution">
          {w('No local voice available. Read the transcript above.')}
        </p>
      )}
    </div>
  )
}
type Sound = { audio: string } | { fixture: string } | { local: true }
export function Narration({ entry, index, book }: { entry: Entry; index: number; book: Notebook }) {
  const demo = useDesk().state.mode === 'demo'
  const task = useAction()
  const [audio, set] = useState('')
  const url = useRef('')
  const [error, fail] = useState(false)
  const p = entry.points[index]
  const w = words(book.language)
  useEffect(
    () => () => {
      if (url.current) URL.revokeObjectURL(url.current)
    },
    [],
  )
  function prepare() {
    void task.run(async (signal) => {
      const data = await api<Sound>(
        'hub/books/' + book.id + '/entries/' + entry.id + '/listen',
        { index },
        signal,
        true,
      )
      if (signal.aborted) return
      fail(false)
      if ('audio' in data) {
        if (url.current) URL.revokeObjectURL(url.current)
        url.current = URL.createObjectURL(
          new Blob([Uint8Array.from(atob(data.audio), (c) => c.charCodeAt(0))], { type: 'audio/wav' }),
        )
        set(url.current)
      } else set('fixture' in data ? data.fixture : 'device')
    })
  }
  return (
    <div className="nb-player">
      {!audio || error ? (
        <>
          <button type="button" className="link" disabled={task.busy} onClick={prepare}>
            <Volume2 size={18} />
            {w('Prepare narration')}
          </button>
          <small>
            {demo
              ? w('Demo · sample audio or a local voice if installed.')
              : w('This sends the displayed text to Sarvam Bulbul.')}
          </small>
          {error && <p role="alert">{tr(book.language)('Playback failed. Retry or read the text.')}</p>}
        </>
      ) : audio === 'device' ? (
        <LocalPlayback l={entry.language} text={p.text} />
      ) : (
        <audio controls preload="metadata" aria-label={p.heading} src={audio} onError={() => fail(true)} />
      )}
      <Status task={task} l={book.language} />
    </div>
  )
}
export function Check({ book, entry, index, locate }: { index: number } & Study) {
  const item = entry.questions[index]
  const [text, set] = useState('')
  const [attempt, show] = useState(item.attempt)
  const { busy, send, notice } = useSend(book.language)
  const t = tr(book.language)
  const p = entry.points[index]
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault()
        if (!text.trim() || busy) return
        void send<NonNullable<Recall['attempt']>>(
          'books/' + book.id + '/entries/' + entry.id + '/check',
          { index, answer: text },
          (a) => show(a),
        )
      }}
    >
      <h3>{t('Complete the sentence')}</h3>
      <p>{item.prompt}</p>
      <div className="row wrap">
        {item.alternatives.map((option) => (
          <button
            type="button"
            key={option}
            className="outline"
            aria-pressed={option === text}
            disabled={busy}
            onClick={() => {
              set(option)
              show(undefined)
            }}
          >
            {option}
          </button>
        ))}
      </div>
      <label>
        {t('Missing term')}
        <input
          required
          autoComplete="off"
          maxLength={80}
          disabled={busy}
          value={text}
          onChange={(e) => {
            set(e.target.value)
            show(undefined)
          }}
        />
      </label>
      <button disabled={busy || !text.trim()} className="primary">
        {t('Check recall')}
      </button>
      {notice}
      {attempt && (
        <div role="status" className={(attempt.passed ? 'positive' : 'caution') + ' stack'}>
          <b>{attempt.passed ? t('Exact match') : t('Review the source')}</b>
          {!attempt.passed && (
            <span>
              <s>{attempt.answer}</s> → <b>{attempt.expected}</b>
            </span>
          )}
          <blockquote>{p.ref.quote}</blockquote>
          <Citation book={book} point={p} locate={locate} />
          {entry.mode === 'live' && <p>{p.text}</p>}
        </div>
      )}
    </form>
  )
}
function Deck({ book, entry, locate }: Study) {
  const [i, move] = useState(0)
  const [flipped, flip] = useState(false)
  const w = words(book.language)
  const p = entry.points[i]
  const kind = entry.kind
  const count = entry.points.length
  const next = w(
    kind === 'cards'
      ? 'Next card'
      : kind === 'slides'
        ? 'Next slide'
        : kind === 'quiz'
          ? 'Next question'
          : 'Next segment',
  )
  return (
    <>
      <div className="row spread" aria-live="polite">
        <small>
          {i + 1} / {count}
        </small>
        <progress aria-label={activityTitle(kind, book.language)} max={count} value={i + 1} />
      </div>
      {kind === 'quiz' ? (
        <Check key={i} book={book} entry={entry} index={i} locate={locate} />
      ) : (
        <>
          {kind === 'cards' ? (
            <>
              <div className="nb-card-face" aria-live="polite">
                {flipped ? (
                  <>
                    <p>{p.text}</p>
                    <Citation book={book} point={p} locate={locate} />
                  </>
                ) : (
                  <h3>{entry.questions[i]?.prompt ?? p.question}</h3>
                )}
              </div>
              <button className="outline" aria-pressed={flipped} onClick={() => flip(!flipped)}>
                <RotateCcw size={17} />
                {w('Flip card')}
              </button>
            </>
          ) : (
            <div className={'stack ' + (kind === 'slides' ? 'nb-slide' : '')}>
              <h3>{kind === 'audio' && entry.mode === 'live' ? p.question : p.heading}</h3>
              <p>{p.text}</p>
              <Citation book={book} point={p} locate={locate} />
              {kind === 'audio' && <Narration key={i} book={book} entry={entry} index={i} />}
            </div>
          )}
        </>
      )}
      {count > 1 && (
        <div className="row wrap spread">
          <button
            className="link"
            onClick={() => {
              move(i - 1)
              flip(false)
            }}
            disabled={i === 0}
          >
            <ChevronLeft size={16} />
            {w('Previous')}
          </button>
          <button
            className="outline"
            onClick={() => {
              move((i + 1) % count)
              flip(false)
            }}
          >
            {i === count - 1 ? w('Restart') : next}
            <ChevronRight size={16} />
          </button>
        </div>
      )}
    </>
  )
}
function Preview({ book, entry, locate }: Study) {
  const { kind, points } = entry
  const w = words(book.language)
  const cite = (p: Point) => <Citation book={book} point={p} locate={locate} />
  if (['quiz', 'cards', 'slides', 'audio'].includes(kind))
    return <Deck book={book} entry={entry} locate={locate} />
  if (kind === 'map')
    return (
      <div className="branch">
        <h3>{book.title}</h3>
        <ol aria-label={book.title}>
          {points.map((p, i) => (
            <li key={i}>
              <b>{p.heading}</b>
              <p>{p.text}</p>
              {cite(p)}
            </li>
          ))}
        </ol>
      </div>
    )
  if (kind === 'table') {
    const headers = [w('Topic'), w('Explanation'), w('Source')]
    return (
      <>
        <div className="table-scroll" tabIndex={0} role="region" aria-label={w('Data table')}>
          <table>
            <thead>
              <tr>
                {headers.map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {points.map((p, i) => (
                <tr key={i}>
                  <th scope="row">{p.heading}</th>
                  <td>{p.text}</td>
                  <td>{cite(p)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <button
          className="link"
          onClick={() =>
            fileDownload(
              csvText([headers, ...points.map((p) => [p.heading, p.text, p.ref.quote])]),
              'text/csv;charset=utf-8',
              'sources.csv',
            )
          }
        >
          <Download size={15} />
          CSV
        </button>
      </>
    )
  }
  if (kind === 'faq')
    return points.map((p, i) => (
      <details key={i} className="nb-faq">
        <summary>
          {entry.mode === 'live'
            ? p.question
            : w('What does this source say?') + ' · ' + p.heading + ' ' + p.ref.passage}
        </summary>
        <p>{p.text}</p>
        {cite(p)}
      </details>
    ))
  return (
    <div className={kind === 'visual' ? 'nb-visual' : 'stack'}>
      {points.map((p, i) => (
        <article className="nb-point" key={i}>
          <h3>
            {kind !== 'summary' && <span>{i + 1}</span>}
            {p.heading}
          </h3>
          <p>{p.text}</p>
          {cite(p)}
          {kind === 'guide' && (
            <p className="positive">
              {entry.mode === 'live' ? p.question : w('Explain this passage in your own words.')}
            </p>
          )}
        </article>
      ))}
    </div>
  )
}
export function Artifact({ book, entry, locate, close }: Study & Close) {
  const w = words(book.language)
  const { busy, notice, send } = useSend(book.language)
  const reveal = entry.kind !== 'quiz' || entry.questions.every((q) => q.attempt)
  return (
    <Sheet l={book.language} title={activityTitle(entry.kind, book.language)} close={close}>
      <div className="row wrap spread">
        <small>
          {names[entry.language]} · {entry.mode === 'live' ? 'Sarvam 105B' : w('Local demo')} ·{' '}
          {entry.selected.length} {w('Sources')}
        </small>
        {entry.kind === 'quiz' && (
          <span className="chip">
            {entry.questions.filter((q) => q.attempt?.passed).length} / {entry.questions.length}{' '}
            {tr(book.language)('Exact match')}
          </span>
        )}
      </div>
      <Preview book={book} entry={entry} locate={locate} />
      <hr />
      {reveal && (
        <div className="row wrap spread">
          <SaveEntry book={book} entry={entry} />
          <button
            className="link"
            disabled={busy}
            onClick={() => fileDownload(toMarkdown(book, entry), 'text/markdown', 'study-' + entry.kind + '.md')}
          >
            <Download size={16} />
            Markdown
          </button>
        </div>
      )}
      <Confirm
        l={book.language}
        prompt={w('Delete this item?')}
        action={() => void send('books/' + book.id + '/entries/' + entry.id, null, close)}
      >
        <Trash2 size={16} />
        {w('Delete')}
      </Confirm>
      {notice}
    </Sheet>
  )
}
