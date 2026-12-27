import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import {
  ArrowRight,
  ArrowUp,
  BookOpen,
  Check,
  FilePenLine,
  Download,
  Files,
  LockKeyhole,
  MessagesSquare,
  NotebookPen,
  PanelRightOpen,
  Plus,
  Share2,
  Trash2,
  Eraser,
} from 'lucide-react'
import { tr, paths, titles, type Lang, type Skill, type Concept } from '../../shared/course'
import { lesson } from '../../shared/lessons'
import {
  selectSources,
  type Activity,
  type Entry,
  type Memo,
  type Notebook,
  type Reference,
  type Source,
  type SourceDraft,
} from '../../shared/notebook'
import { api, Status, useAction } from '../api'
import { VoiceInput } from '../Voice'
import { useDesk, useSend, Confirm, fileDownload } from '../campus/common'
import { Heading, Sheet, words, useSharedPractice, type Close } from './shared'
import { ReadingLink, Sources, SourceEditor, SourceView, type Locate } from './Sources'
import { Check as RecallCheck, formats, Artifact, Citation, activityTitle, SaveEntry, Narration } from './Entries'

type Props = { book: Notebook; refresh: () => Promise<void> }
type SourceModal = { show: Source; point?: Reference } | { edit?: Source; draft?: SourceDraft }
const tabs = { Sources: Files, Ask: MessagesSquare, Studio: PanelRightOpen }
type Tab = keyof typeof tabs
export function Workspace({ book, refresh }: Props) {
  const { state } = useDesk()
  const w = words(book.language)
  const demo = state.mode === 'demo'
  const [panel, choose] = useState<Tab>('Ask')
  const [link, share] = useState(false)
  const [view, open] = useState<SourceModal>()
  const [memo, note] = useState<Memo | null>()
  const [entryId, inspect] = useState('')
  const active = book.entries.find((e) => e.id === entryId)
  const key = 'excluded:' + book.id
  const [excluded, exclude] = useState(
    () => new Set((sessionStorage.getItem(key) || '').split(',').filter(Boolean)),
  )
  const selected = book.sources.filter((s) => !excluded.has(s.id))
  const list = selectSources(selected)
  const practice = matchLesson(selected, book.language)
  const t = tr(book.language)
  const [explain, mode] = useState(false)
  const signature = JSON.stringify([list, book.language, explain])
  const [permission, allow] = useState('')
  const allowed = demo || signature === permission
  const { send, notice, busy } = useSend(book.language)
  const [questionDraft, setQuestion] = useState('')
  const [explanation, setExplanation] = useState('')
  const text = explain ? explanation : questionDraft
  const set = explain ? setExplanation : setQuestion
  const minLength = explain ? 3 : 2
  const sendLabel = explain ? t('Check explanation') : w('Send question')
  const [dictating, record] = useState(false)
  const onDictation = useCallback((active: boolean) => {
    if (active) choose('Ask')
    record(active)
  }, [])
  const shared = useSharedPractice()
  const locked = busy || dictating
  const conversation = book.entries.filter((e) => e.kind === 'ask')
  const latest = conversation.at(-1)
  const context =
    latest &&
    !latest.explain &&
    !explain &&
    latest.language === book.language &&
    JSON.stringify(latest.selected) === JSON.stringify(list)
      ? latest.id
      : undefined
  const scroller = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    const el = scroller.current
    const last = el?.querySelector('.nb-response:last-child')
    if (el && last) el.scrollTop += last.getBoundingClientRect().top - el.getBoundingClientRect().top
  }, [latest?.id, panel])
  const locate: Locate = (ref) => {
    const source = book.sources.find((s) => s.id === ref.id)
    if (source) open({ show: source, point: ref })
  }
  function toggle(id?: string) {
    const next = new Set(excluded)
    if (id) {
      if (next.has(id)) next.delete(id)
      else next.add(id)
    } else if (selected.length === book.sources.length) book.sources.forEach((s) => next.add(s.id))
    else next.clear()
    allow('')
    exclude(next)
    sessionStorage.setItem(key, Array.from(next).join(','))
  }
  function create(kind: Activity) {
    if (!allowed || !selected.length || locked) return
    const question = kind === 'ask' ? text.trim() : undefined
    void send<Entry>(
      'books/' + book.id + '/generate',
      {
        kind,
        selected: list,
        question,
        context: question ? context : undefined,
        explain: question && explain ? true : undefined,
      },
      async (result) => {
        await refresh()
        if (question) {
          set('')
          input.current?.focus()
        } else inspect(result.id)
      },
      '',
      true,
    )
  }
  const consent = !demo && !!selected.length && (
    <label className="row consent nb-consent">
      <input
        type="checkbox"
        checked={allowed}
        onChange={(e) => allow(e.target.checked ? signature : '')}
        disabled={locked}
      />
      {explain
        ? w('Send the selected passages and my explanation to Sarvam.')
        : w('Send selected passages, my question and the previous question on the same sources to Sarvam.')}
    </label>
  )
  const props = { book, refresh }
  const add = () => open({})
  return (
    <div className="campus nb nb-work" lang={book.language}>
      <Heading l={book.language} book={book} locked={dictating}>
        <button
          type="button"
          className="nb-share"
          disabled={dictating}
          aria-label={w('Share')}
          title={w('Share')}
          onClick={() => share(true)}
        >
          <Share2 size={17} />
          <span>{w('Share')}</span>
        </button>
      </Heading>
      <div className="nb-tabs">
        {(Object.keys(tabs) as Tab[]).map((tab) => {
          const Icon = tabs[tab]
          return (
            <button
              key={tab}
              disabled={dictating && tab !== 'Ask'}
              aria-pressed={panel === tab}
              onClick={() => choose(tab)}
            >
              <Icon size={17} />
              {w(tab)}
            </button>
          )
        })}
      </div>
      <main id="desk" className="nb-layout" data-active={panel}>
        <Sources
          book={book}
          selected={selected}
          toggle={toggle}
          view={(s) => open({ show: s })}
          add={add}
          locked={locked}
        />
        <section className="nb-pane nb-chat">
          <div className="nb-pane-title row spread" inert={dictating}>
            <h2 className="sr-only">{w('Ask')}</h2>
            <div className="row nb-choice">
              <button
                className="nb-toggle"
                disabled={locked}
                aria-pressed={!explain}
                onClick={() => {
                  mode(false)
                  allow('')
                }}
              >
                {t('Ask a question')}
              </button>
              <button
                className="nb-toggle"
                disabled={locked}
                aria-pressed={explain}
                onClick={() => {
                  mode(true)
                  allow('')
                }}
              >
                {t('Explain')}
              </button>
            </div>
            {conversation.length ? (
              <Confirm
                l={book.language}
                title={w('Clear chat')}
                prompt={w('Remove all questions and answers?')}
                action={() => void send('books/' + book.id + '/chat', null)}
              >
                <Eraser size={17} />
                <span className="sr-only">{w('Clear chat')}</span>
              </Confirm>
            ) : shared ? null : (
              <small className="row nb-private">
                <LockKeyhole size={14} />
                {w('Private')}
              </small>
            )}
          </div>
          <div className="nb-chat-scroll" ref={scroller} inert={dictating}>
            {!conversation.length &&
              (!explain ? (
                <Welcome
                  book={book}
                  selected={selected}
                  practice={practice}
                  add={add}
                  fill={(question) => {
                    set(question)
                    input.current?.focus()
                  }}
                />
              ) : (
                <div className="nb-welcome">
                  <img src="/mark.svg" width={52} height={52} alt="" />
                  <div className="nb-name">{t('In your words')}</div>
                  <p>
                    {practice
                      ? lesson(practice.id, book.language).ask
                      : w('Explain this passage in your own words.')}
                  </p>
                  <b>{t('Assessment criteria')}</b>
                  <p>
                    {t('On track')} · {t('Misconception')} · {t('Missing')}
                  </p>
                  {practice && <small>{lesson(practice.id, book.language).criteria.join(' · ')}</small>}
                  <small>
                    {demo
                      ? w('Demo finds matching text. No AI calls.')
                      : w('Check every answer against the cited passage.')}
                  </small>
                </div>
              ))}
            <div role="log" aria-label={w('Questions and answers')} aria-relevant="additions" className="nb-log">
              {conversation.map((entry) => (
                <Response key={entry.id} book={book} entry={entry} locate={locate} />
              ))}
            </div>
          </div>
          <form
            className="nb-composer"
            onSubmit={(e) => {
              e.preventDefault()
              if (text.trim().length >= minLength) create('ask')
            }}
          >
            {conversation.length > 0 && practice && (
              <ClassLink l={book.language} practice={practice} disabled={locked} />
            )}
            {panel !== 'Studio' && notice}
            {panel !== 'Studio' && consent}
            <div className="nb-prompt">
              <textarea
                ref={input}
                disabled={locked}
                rows={2}
                maxLength={1200}
                placeholder={explain ? t('Explain in your own words…') : w('Ask your sources')}
                aria-label={explain ? t('Your explanation') : w('Ask your sources')}
                value={text}
                onChange={(e) => set(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault()
                    if (text.trim().length >= minLength) create('ask')
                  }
                }}
              />
              <div className="row spread">
                <small>
                  {list.length} {w('Sources')} · {demo ? w('Local demo') : 'Sarvam 105B'}
                </small>
                <button
                  className="nb-send"
                  disabled={locked || !allowed || !list.length || text.trim().length < minLength}
                  aria-label={sendLabel}
                  title={sendLabel}
                >
                  <ArrowUp size={20} />
                </button>
              </div>
            </div>
            {!busy && (
              <VoiceInput
                notebook
                key={String(explain)}
                id={practice?.id ?? 'pair'}
                l={book.language}
                demo={demo}
                asking={!explain}
                draft={text}
                onText={set}
                onBusy={onDictation}
              />
            )}
          </form>
        </section>
        <section className="nb-pane nb-studio" inert={dictating}>
          {panel === 'Studio' && consent}
          {panel === 'Studio' && notice}
          <Studio
            book={book}
            locked={!list.length || !allowed || locked}
            create={create}
            show={inspect}
            edit={note}
          />
        </section>
      </main>
      {link && <ReadingLink {...props} selected={selected} close={() => share(false)} />}
      {active && <Artifact book={book} entry={active} locate={locate} close={() => inspect('')} />}
      {memo !== undefined && (
        <EditMemo
          {...props}
          memo={memo}
          close={() => note(undefined)}
          convert={(draft) => {
            note(undefined)
            open({ draft })
          }}
        />
      )}
      {view &&
        ('show' in view ? (
          <SourceView
            {...props}
            source={view.show}
            refPoint={view.point}
            edit={() => open({ edit: view.show })}
            close={() => open(undefined)}
          />
        ) : (
          <SourceEditor {...props} source={view.edit} draft={view.draft} close={() => open(undefined)} />
        ))}
    </div>
  )
}
type Match = { skill: Skill; id: Concept }
function matchLesson(selected: Source[], l: Lang): Match | undefined {
  const units = selected.filter((s) => s.kind === 'lesson')
  if (!units.length) return
  for (const skill of Object.keys(paths) as Skill[]) {
    for (const id of paths[skill]) if (units.some((s) => s.text === lesson(id, l).body)) return { skill, id }
  }
}
function ClassLink({ l, practice, disabled = false }: { l: Lang; practice: Match; disabled?: boolean }) {
  const { state, reload } = useDesk()
  const nav = useNavigate(),
    task = useAction()
  const { skill, id } = practice
  function enter() {
    void task.run(async (signal) => {
      if (state.profile?.skill !== skill || state.profile?.language !== l) {
        await api(
          'profile',
          { ...(state.profile ?? { level: 'beginner', goal: 'basics' }), language: l, skill },
          signal,
        )
        await reload()
      }
      if (!signal.aborted) void nav('/class/' + id)
    })
  }
  return (
    <>
      <button type="button" className="link" disabled={disabled || task.busy} onClick={enter}>
        <BookOpen size={18} />
        {words(l)('Practice in class')} · {titles(l)[id]}
      </button>
      <Status task={task} l={l} />
    </>
  )
}
function Welcome({
  book,
  selected,
  practice,
  add,
  fill,
}: {
  book: Notebook
  selected: Source[]
  practice?: Match
  add: () => void
  fill: (s: string) => void
}) {
  const { state } = useDesk()
  const l = book.language,
    w = words(l)
  const unit = practice && lesson(practice.id, l)
  return (
    <div className="nb-welcome">
      <img src="/mark.svg" alt="" width={54} height={54} />
      <div className="nb-name">{book.title}</div>
      <p>
        {unit
          ? unit.objective
          : selected.length
            ? w('Ask a question, open the exact passage and test your understanding.')
            : book.sources.length
              ? w('Select a source to begin.')
              : w('Start with a document, a voice note or a few lines of text.')}
      </p>
      {selected.length ? (
        <div className="nb-ideas">
          {unit && (
            <button className="nb-idea" onClick={() => fill(unit.ask)}>
              {unit.ask}
              <ArrowRight size={16} />
            </button>
          )}
          <button className="nb-idea" onClick={() => fill(w('Summarize the key ideas.'))}>
            {w('Summarize the key ideas.')}
            <ArrowRight size={16} />
          </button>
          {practice && <ClassLink l={l} practice={practice} />}
        </div>
      ) : (
        !book.sources.length && (
          <button className="primary" onClick={add}>
            <Plus size={18} />
            {w('Add source')}
          </button>
        )
      )}
      <small>
        {state.mode === 'demo'
          ? w('Demo finds matching text. No AI calls.')
          : w('Check every answer against the cited passage.')}
      </small>
    </div>
  )
}
function Response({ entry, book, locate }: { entry: Entry; book: Notebook; locate: Locate }) {
  const w = words(book.language)
  const d = entry.mode === 'demo'
  const [playing, expand] = useState(false)
  return (
    <article lang={entry.language} className="nb-response">
      <p className="nb-question nb-text">{entry.question}</p>
      <small className="row">
        <img src="/mark.svg" width={22} height={22} alt="" />
        {d ? w('Local demo') : entry.mode === 'rule' ? w('Lesson rule') : 'Sarvam 105B'} · {entry.selected.length}{' '}
        {w('Sources')}
      </small>
      {!entry.points.length ? (
        <p>{w('I could not find enough evidence in these sources. Try another question or add a source.')}</p>
      ) : (
        <>
          {entry.points.map((p, i) => (
            <div className="nb-answer" key={i}>
              {(!d || entry.explain) && <h3>{p.heading}</h3>}
              {p.claim && p.claim !== entry.question && <blockquote className="nb-quote">{p.claim}</blockquote>}
              <p className="nb-text">{p.text}</p>
              <Citation book={book} point={p} locate={locate} />
            </div>
          ))}
          <div className="row wrap spread">
            <SaveEntry book={book} entry={entry} />
            <button type="button" className="link" aria-expanded={playing} onClick={() => expand(!playing)}>
              {w('Listen')}
            </button>
          </div>
          {entry.explain && (
            <>
              <p className="nb-quote">
                {entry.mode === 'rule' && (
                  <small>{entry.aiQuestion ? 'Sarvam 105B' : w('Local follow-up')} · </small>
                )}
                {entry.points[0].question}
              </p>
              {entry.questions.length > 0 && (
                <div className="nb-drill">
                  <RecallCheck index={0} book={book} entry={entry} locate={locate} />
                </div>
              )}
            </>
          )}
          {playing && (
            <div className="stack">
              {entry.points.map((p, i) => (
                <div key={i}>
                  {entry.points.length > 1 && (
                    <small>
                      {i + 1} · {p.heading}
                    </small>
                  )}
                  <Narration book={book} entry={entry} index={i} />
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </article>
  )
}
type StudioProps = {
  book: Notebook
  locked: boolean
  create: (kind: Activity) => void
  show: (id: string) => void
  edit: (m: Memo | null) => void
}
function Studio({ book, locked, create, show, edit }: StudioProps) {
  const [notes, choose] = useState(false)
  const w = words(book.language)
  const saved = book.entries.filter((e) => e.kind !== 'ask').reverse()
  return (
    <>
      <div className="nb-pane-title row">
        <button aria-pressed={!notes} className="nb-toggle" onClick={() => choose(false)}>
          {w('Studio')}
        </button>
        <button aria-pressed={notes} className="nb-toggle" onClick={() => choose(true)}>
          {tr(book.language)('Notes')}
        </button>
      </div>
      <div className="nb-studio-scroll">
        {notes ? (
          <div className="stack">
            <button className="outline nb-add" onClick={() => edit(null)}>
              <NotebookPen size={17} />
              {w('Write a note')}
            </button>
            {!book.notes.length && <small>{w('Saved notes appear here.')}</small>}
            {book.notes.map((m) => (
              <button className="nb-note" key={m.id} onClick={() => edit(m)}>
                <b>{m.title}</b>
                <span>{m.body}</span>
              </button>
            ))}
          </div>
        ) : (
          <>
            <div className="nb-tools">
              {(Object.keys(formats) as (keyof typeof formats)[]).map((k) => {
                const [name, Icon] = formats[k]
                return (
                  <button key={k} disabled={locked} onClick={() => create(k)}>
                    <Icon size={19} />
                    {w(name)}
                  </button>
                )
              })}
            </div>
            <div className="nb-saved">
              <h3>
                {w('Saved work')} · {saved.length}
              </h3>
              {!saved.length && <small>{w('Choose a tool to study your selected sources.')}</small>}
              {saved.map((e) => {
                if (e.kind === 'ask') return null
                const Icon = formats[e.kind][1]
                const title = activityTitle(e.kind, book.language)
                return (
                  <button
                    className="nb-art-item"
                    aria-label={w('Open') + ' ' + title}
                    onClick={() => show(e.id)}
                    key={e.id}
                  >
                    <Icon size={17} />
                    <span>
                      {title}
                      <small>
                        {new Date(e.created).toLocaleString(book.language, {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}{' '}
                        · {e.selected.length} {w('Sources')}
                      </small>
                    </span>
                    <ArrowRight size={16} />
                  </button>
                )
              })}
            </div>
          </>
        )}
      </div>
    </>
  )
}
function EditMemo({
  book,
  memo,
  refresh,
  convert,
  close,
}: { memo: Memo | null; convert: (s: SourceDraft) => void } & Props & Close) {
  const [title, rename] = useState(memo?.title ?? '')
  const shared = useSharedPractice()
  const [body, set] = useState(memo?.body ?? '')
  const w = words(book.language)
  const { busy, send, notice } = useSend(book.language)
  const path = 'books/' + book.id + '/notes' + (memo ? '/' + memo.id : '')
  const saved = async () => {
    await refresh()
    close()
  }
  return (
    <Sheet l={book.language} title={shared ? w('Notes') : w('Private note')} close={close}>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          void send(path, { title, body, revision: memo?.revision }, saved, '', true)
        }}
      >
        <label>
          {w('Note title')}
          <input maxLength={96} required value={title} onChange={(e) => rename(e.target.value)} />
        </label>
        <label>
          {w('Note text')}
          <textarea value={body} rows={9} maxLength={6000} required onChange={(e) => set(e.target.value)} />
        </label>
        <button className="primary" disabled={busy || !title.trim() || !body.trim()}>
          <Check size={17} />
          {w('Save note')}
        </button>
        {notice}
      </form>
      <div className="row spread wrap">
        {memo && (
          <button
            className="link"
            disabled={book.sources.length >= 10 || body !== memo.body || title !== memo.title || busy}
            onClick={() => convert({ title, text: body, kind: 'note' })}
          >
            <FilePenLine size={16} />
            {w('Use as source')}
          </button>
        )}
        <button
          className="link"
          disabled={!body.trim()}
          onClick={() => fileDownload(title + '\n\n' + body, 'text/plain', 'note.txt')}
        >
          <Download size={16} />
          TXT
        </button>
        {memo && (
          <Confirm l={book.language} prompt={w('Delete this item?')} action={() => void send(path, null, saved)}>
            <Trash2 size={15} />
            {w('Delete')}
          </Confirm>
        )}
      </div>
    </Sheet>
  )
}
