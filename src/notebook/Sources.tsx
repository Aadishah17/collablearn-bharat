import { useRef, useEffect, useState } from 'react'
import {
  CheckCheck,
  FileText,
  FileUp,
  FileAudio,
  BookOpen,
  FileImage,
  Plus,
  Trash2,
  Pencil,
  LockKeyhole,
} from 'lucide-react'
import { tr } from '../../shared/course'
import { excerpt, type Notebook, type Reference, type Source, type SourceDraft } from '../../shared/notebook'
import { VoiceInput } from '../Voice'
import { Status, useAction } from '../api'
import { useDesk, useSend, Confirm, Share } from '../campus/common'
import { Sheet, words, useStorageConsent, useSharedPractice, type Close } from './shared'
import { extract } from './extract'

type Props = { book: Notebook; refresh: () => Promise<void> }
export type Locate = (ref: Reference) => void
const icons = {
  pdf: FileUp,
  audio: FileAudio,
  text: FileText,
  png: FileImage,
  lesson: BookOpen,
  note: FileText,
  module: BookOpen,
}
export function Sources({
  book,
  selected,
  toggle,
  view,
  add,
  locked,
}: {
  book: Notebook
  selected: Source[]
  toggle: (id?: string) => void
  view: (s: Source) => void
  add: () => void
  locked: boolean
}) {
  const w = words(book.language)
  const shared = useSharedPractice()
  return (
    <section className="nb-pane nb-sources">
      <div className="nb-pane-title row spread">
        <h2>{w('Sources')}</h2>
        <small>
          {selected.length} / {book.sources.length}
        </small>
      </div>
      <div className="nb-inset">
        <button className="outline nb-add" disabled={locked || book.sources.length >= 10} onClick={add}>
          <Plus size={18} />
          {w('Add source')}
        </button>
        {!!book.sources.length && (
          <button className="link" onClick={() => toggle()} disabled={locked}>
            <CheckCheck size={16} />
            {selected.length === book.sources.length ? w('Deselect all') : w('Select all')}
          </button>
        )}
      </div>
      <div className="nb-source-list" inert={locked}>
        {book.sources.map((s) => {
          const Icon = icons[s.kind]
          return (
            <div className="nb-source row" key={s.id}>
              <button className="row" onClick={() => view(s)}>
                <Icon size={18} />
                <span>{s.title}</span>
              </button>
              <input
                aria-label={w('Include') + ' ' + s.title}
                type="checkbox"
                checked={selected.includes(s)}
                onChange={() => toggle(s.id)}
                disabled={locked}
              />
            </div>
          )
        })}
      </div>
      <div className="nb-inset nb-baseline">
        {(!shared || book.share) && (
          <small className="row">
            <LockKeyhole size={15} />
            {book.share ? w('Reading link active') : w('Private notebook')}
          </small>
        )}
        <small>{w('Select up to 10 sources.')}</small>
      </div>
    </section>
  )
}
export function SourceEditor({
  book,
  refresh,
  source,
  draft,
  close,
}: { source?: Source; draft?: SourceDraft } & Props & Close) {
  const l = book.language,
    w = words(l),
    t = tr(l)
  const demo = useDesk().state.mode === 'demo'
  const storageConsent = useStorageConsent(l)
  const [title, rename] = useState(source?.title ?? draft?.title ?? '')
  const [text, update] = useState(source?.text ?? draft?.text ?? '')
  const [kind, change] = useState<SourceDraft['kind']>(source?.kind ?? draft?.kind ?? 'text')
  const [allowed, consent] = useState(false)
  const [scan, permit] = useState(false)
  const [recording, setRecording] = useState(false)
  const { send, busy, notice } = useSend(book.language)
  const task = useAction()
  const locked = busy || recording || task.busy
  const path = 'books/' + book.id + '/sources' + (source ? '/' + source.id : '')
  function read(file: File) {
    void task.run(async (signal) => {
      const doc = await extract(file, l, signal, !demo && scan)
      if (signal.aborted) return
      const content = text.trim() ? text + '\n\n' + doc.text : doc.text
      if (content.length > 8000) throw Error('large')
      if (!title.trim()) rename(doc.title)
      update(content)
      change(text.trim() ? 'text' : doc.kind)
    })
  }
  return (
    <Sheet l={book.language} title={source ? w('Edit source') : w('Add source')} close={close}>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          if (!allowed || locked) return
          void send(
            path,
            { title, text, kind, revision: source?.revision },
            async () => {
              await refresh()
              close()
            },
            '',
            true,
          )
        }}
      >
        <label>
          {w('Source title')}
          <input
            maxLength={96}
            value={title}
            onChange={(e) => rename(e.target.value)}
            disabled={locked}
            required
          />
        </label>
        <div className="nb-upload">
          <label className="stack">
            <span className="row">
              <FileUp size={17} />
              {w('Choose a document')}
            </span>
            <input
              type="file"
              disabled={locked}
              accept={scan ? '.txt,.md,.pdf,.png' : '.txt,.md,.pdf'}
              onChange={(e) => {
                const file = e.target.files?.[0]
                e.target.value = ''
                if (file) read(file)
              }}
            />
          </label>
          <small>UTF-8 .txt / .md ≤ 32 KB · PDF ≤ 5 MB · {w('1–12 text pages')}</small>
          {!demo && (
            <label className="row consent">
              <input type="checkbox" checked={scan} onChange={(e) => permit(e.target.checked)} disabled={locked} />
              {w('Send a PNG to Sarvam Document AI')} (≤ 2 MB)
            </label>
          )}
          {scan && (
            <small>
              {t(
                'One page in your study language. Document AI retains files and results for 45 days by default. Cancel stops waiting, but a submitted job may still run.',
              )}
            </small>
          )}
          <Status l={l} task={task} />
        </div>
        <div>
          <label>
            {t('Source text')}
            <textarea
              rows={6}
              required
              minLength={3}
              maxLength={8000}
              value={text}
              onChange={(e) => update(e.target.value)}
              disabled={locked}
            />
          </label>
          <small>
            {text.length} / 8000 · {t('Another file will be added below your text.')}
          </small>
        </div>
        {!busy && !task.busy && (
          <VoiceInput
            maxLength={8000}
            notebook
            id="pair"
            l={l}
            demo={demo}
            asking={false}
            draft={text}
            onText={(s) => {
              if (!text.trim()) change('audio')
              update(s)
            }}
            onBusy={setRecording}
          />
        )}
        {source && (
          <p className="caution">
            {w('Changing a source removes linked answers, study tools and reading links. Saved notes stay.')}
          </p>
        )}
        <label className="row consent">
          <input type="checkbox" checked={allowed} onChange={(e) => consent(e.target.checked)} />
          {storageConsent}
        </label>
        <button className="primary" disabled={locked || !allowed || !title.trim() || text.trim().length < 3}>
          {w('Save source')}
        </button>
        {notice}
      </form>
    </Sheet>
  )
}
export function SourceView({
  book,
  source,
  refPoint,
  edit,
  refresh,
  close,
}: { source: Source; refPoint?: Reference; edit: () => void } & Props & Close) {
  const w = words(book.language)
  const { notice, send } = useSend(book.language)
  const mark = useRef<HTMLElement>(null)
  useEffect(() => {
    const frame = requestAnimationFrame(() => mark.current?.scrollIntoView({ block: 'center' }))
    return () => cancelAnimationFrame(frame)
  }, [])
  return (
    <Sheet l={book.language} title={source.title} close={close}>
      <small>
        {w('Source')} {book.sources.indexOf(source) + 1} · {source.kind.toUpperCase()} · v{source.revision}
        {refPoint ? ' · ' + tr(book.language)('Passage') + ' ' + refPoint.passage : ''}
      </small>
      <p className="nb-text">
        {refPoint && excerpt(source, refPoint) ? (
          <>
            {source.text.slice(0, refPoint.start)}
            <mark ref={mark}>{refPoint.quote}</mark>
            {source.text.slice(refPoint.end)}
          </>
        ) : (
          source.text
        )}
      </p>
      <div className="row spread wrap">
        <button className="outline" onClick={edit}>
          <Pencil size={16} />
          {w('Edit source')}
        </button>
        <Confirm
          l={book.language}
          prompt={w('Delete this source and linked answers, study tools and reading links? Saved notes stay.')}
          action={() =>
            void send('books/' + book.id + '/sources/' + source.id, null, async () => {
              await refresh()
              close()
            })
          }
        >
          <Trash2 size={16} />
          {w('Delete source')}
        </Confirm>
      </div>
      {notice}
    </Sheet>
  )
}
export function ReadingLink({ book, selected, refresh, close }: { selected: Source[] } & Props & Close) {
  const w = words(book.language)
  const [allowed, consent] = useState(false)
  const shared = useSharedPractice()
  const { busy, notice, send } = useSend(book.language)
  const path = 'books/' + book.id + '/share'
  const route = '/reading/' + book.share?.id
  const origin = location.origin
  return (
    <Sheet l={book.language} title={w('Share')} close={close}>
      {book.share && (
        <>
          <h3>{w('Reading link active')}</h3>
          <p>
            {book.sources
              .filter((s) => book.share?.selected.some((a) => a.id === s.id))
              .map((s) => s.title)
              .join(' · ')}
          </p>
          <label>
            {w('Reading link')}
            <input readOnly value={origin + route} onFocus={(e) => e.target.select()} />
          </label>
          {['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) && (
            <small className="caution">{w('This local link works on this computer only.')}</small>
          )}
          <div className="row spread wrap">
            <Share l={book.language} path={route} />
            <button
              className="link danger"
              disabled={busy}
              onClick={() =>
                void send(path, null, async () => {
                  await refresh()
                  consent(false)
                })
              }
            >
              {w('Revoke link')}
            </button>
          </div>
          <hr />
        </>
      )}
      <h3>
        {w('Selected sources')} · {selected.length}
      </h3>
      <ol className="nb-ordered">
        {selected.map((s) => (
          <li key={s.id}>{s.title}</li>
        ))}
      </ol>
      <p>
        {shared
          ? w('Anyone using this account can see your work.')
          : w('Notes, chat, quiz attempts and progress stay private.')}
      </p>
      <label className="row consent">
        <input
          type="checkbox"
          disabled={busy || !selected.length}
          checked={allowed}
          onChange={(e) => consent(e.target.checked)}
        />
        {w('Anyone with this link can read and copy the notebook title and selected sources.')}
      </label>
      <button
        className="primary"
        disabled={busy || !allowed || !selected.length}
        onClick={() =>
          void send(
            path,
            { selected: selected.map(({ id, revision }) => ({ id, revision })) },
            async () => {
              await refresh()
              consent(false)
            },
            '',
            true,
          )
        }
      >
        {book.share ? w('Replace reading link') : w('Create reading link')}
      </button>
      {notice}
    </Sheet>
  )
}
