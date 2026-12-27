import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { ArrowRight, BookOpen, CheckCircle, Download, ExternalLink, NotebookPen, Play, Plus } from 'lucide-react'
import { chapters, categories, parseTags, safeSource, type Module, type CatalogItem } from '../../shared/library'
import { languages, names, paths, titles, tr, type Skill } from '../../shared/course'
import { lesson } from '../../shared/lessons'
import { skillTitles } from '../Setup'
import { UseSource } from '../UseSource'
import { api, useAction, Status } from '../api'
import { Title, Share, Confirm, SignIn, readForm, fileDownload, useLoad, useSend, useDesk } from './common'
const builtins = Object.keys(paths) as Skill[]
const isSkill = (value: string): value is Skill => builtins.some((key) => key === value)
type Completed = Record<string, number[]>
export function Category({
  value,
  onChange,
  all = false,
}: {
  value?: string
  onChange?: (value: string) => void
  all?: boolean
}) {
  return (
    <label>
      Category
      <select
        name="category"
        value={onChange ? value : undefined}
        onChange={(e) => onChange?.(e.target.value)}
        defaultValue={!onChange ? value : undefined}
      >
        {all && <option value="">All categories</option>}
        {categories.map((c) => (
          <option key={c}>{c}</option>
        ))}
      </select>
    </label>
  )
}
export function Catalog({ modules = false }: { modules?: boolean }) {
  const { w, l, me } = useDesk()
  const query = useLoad<CatalogItem[]>('modules')
  const read = useLoad<Completed>('completion')
  const [search, find] = useState('')
  const [category, set] = useState('')
  const [own, toggle] = useState(false)
  const matches = (...keys: string[]) => keys.join(' ').toLowerCase().includes(search.toLowerCase().trim())
  const entries = (query.data ?? []).filter(
    (c) =>
      (!own || c.mine) &&
      (!category || c.category === category) &&
      matches(c.title, c.summary, c.author.name, ...c.tags),
  )
  const courses =
    modules || own || (category && category !== 'Programming')
      ? []
      : builtins.filter((k) => matches(k, skillTitles(l)[k], ...paths[k].map((id) => titles(l)[id])))
  return (
    <>
      <Title
        title={w(modules ? 'Modules' : 'Courses')}
        description={
          modules
            ? 'Turn an explanation into a lesson. Share it when it’s ready.'
            : 'Read at your own pace. Lesson completion records what you read. Use the classroom to check understanding.'
        }
      >
        <Link to={modules ? '/modules/create' : '/modules'} className="primary">
          {modules ? (
            <>
              <Plus size={18} />
              New module
            </>
          ) : (
            <>
              <NotebookPen size={18} />
              {w('Modules')}
            </>
          )}
        </Link>
      </Title>
      <div className="filters">
        <label>
          {modules ? 'Find a module' : 'Find a course'}
          <input
            type="search"
            placeholder="Search titles, topics, teachers"
            value={search}
            onChange={(e) => find(e.target.value)}
          />
        </label>
        <Category all value={category} onChange={set} />
        {me && (
          <button className="outline" aria-pressed={own} onClick={() => toggle(!own)}>
            My modules
          </button>
        )}
      </div>
      {query.isError || query.isPending ? (
        query.fallback
      ) : !entries.length && !courses.length ? (
        <p className="panel">
          No matching {modules ? 'modules' : 'courses'}.{' '}
          {modules ? 'Start with a template or create your own.' : 'Try a different search.'}
        </p>
      ) : null}
      <div className="cards">
        {courses.map((skill) => (
          <Link key={skill} className="panel stack card-link" to={'/courses/' + skill + '/learn'}>
            <div className="row spread">
              <BookOpen />
              <span className="chip">{names[l]}</span>
            </div>
            <h2>{skillTitles(l)[skill]}</h2>
            <p>{paths[skill].map((c) => titles(l)[c]).join(' · ')}</p>
            <small>
              {read.data?.[skill]?.length ?? 0} / {paths[skill].length} {tr(l)('Classroom')} · CollabLearn Bharat
            </small>
          </Link>
        ))}
        {entries.map((m) => (
          <Link
            key={m.id}
            className="panel stack card-link"
            to={modules ? '/modules/' + m.id + '/view' : '/courses/' + m.id + '/learn'}
          >
            <div className="row wrap spread">
              <span className="chip">{m.category}</span>
              <small>{m.mine ? m.visibility : 'Community'}</small>
            </div>
            <h2>{m.title}</h2>
            <p>{m.summary}</p>
            <div className="row wrap">
              {m.tags.map((tag, i) => (
                <small key={i}>#{tag}</small>
              ))}
            </div>
            <small>
              {m.author.name}
              {m.author.verified ? ' · Verified' : ''}
            </small>
          </Link>
        ))}
      </div>
    </>
  )
}
const templates = {
  'Study sprint':
    '# The problem\nChoose a task and explain what success looks like.\n## Try it\n- Predict the result\n- Test the prediction\n# Reflection\nDescribe one assumption that failed.',
  Workshop:
    '# Before we begin\nWrite a quick diagnostic question.\n# Guided example\nModel a solution together.\n# Independent work\nChange the input and compare your reasoning.',
  'Team notes':
    '# Observation\nWhat did we notice?\n## Decision\nRecord why we chose one approach.\n# Follow-up\nList owners and due dates.',
  PreTeXt:
    '# Before reading\nName the symbols used in this lesson.\n# After reading\nExplain one theorem in your own words. Give a counterexample when a hypothesis is removed.',
}
export function ModuleEditor() {
  const { id } = useParams()
  const { me } = useDesk()
  const item = useLoad<Module>('modules/' + id, false, !!id && !!me)
  if (!me) return <SignIn action="Sign in to save your first module." />
  if (id && !item.data) return item.fallback
  if (id && !item.data?.mine) return <p className="caution">Only the author can edit this lesson.</p>
  return <Editor original={item.data} />
}
function Editor({ original: m }: { original?: Module }) {
  const { send, notice, busy } = useSend()
  const [text, write] = useState(m?.content ?? '')
  const [error, show] = useState('')
  const input = useRef<HTMLTextAreaElement>(null)
  const nav = useNavigate()
  function insert(prefix: string, suffix: string) {
    const area = input.current!
    const start = area.selectionStart,
      end = area.selectionEnd
    const selected = text.slice(start, end) || 'Text'
    write(text.slice(0, start) + prefix + selected + suffix + text.slice(end))
    requestAnimationFrame(() => {
      area.focus()
      area.setSelectionRange(start + prefix.length, start + prefix.length + selected.length)
    })
  }
  return (
    <>
      <Title title={m ? 'Edit module' : 'New module'} back={['/modules', 'Modules']}>
        {m && m.visibility !== 'private' && <Share path={'/modules/' + m.id + '/view'} />}
      </Title>
      <form
        className="split"
        onSubmit={(e) => {
          e.preventDefault()
          const data = readForm(e.currentTarget)
          const tags = parseTags(String(data.tags))
          const list = chapters(String(data.title), text)
          if (
            !list.length ||
            list.length > 30 ||
            text.length > 8000 ||
            list.some((c) => !c.body || c.title.length > 120)
          ) {
            show('Use 1–30 sections with text under each heading. Limit headings to 120 characters.')
            return
          }
          if (!safeSource(String(data.source).trim())) {
            show('Use an HTTPS link from pretextbook.org or runestone.academy.')
            return
          }
          if (tags.length > 6 || tags.some((tag) => tag.length > 28)) {
            show('Choose up to 6 tags of 28 characters each.')
            return
          }
          show('')
          void send<Module>(
            m ? 'modules/' + m.id : 'modules',
            { ...data, tags, ...(m ? { revision: m.revision } : {}) },
            (result) => nav('/modules/' + result.id + '/view'),
          )
        }}
      >
        <section className="panel stack">
          <label>
            Module title
            <input name="title" minLength={2} maxLength={96} required defaultValue={m?.title} />
          </label>
          <label>
            Summary
            <input name="summary" minLength={3} maxLength={260} required defaultValue={m?.summary} />
          </label>
          <div className="two-fields">
            <Category value={m?.category} />
            <label>
              Visibility
              <select name="visibility" defaultValue={m?.visibility ?? 'private'}>
                <option value="private">Private</option>
                <option value="link">Shared by link</option>
                <option value="public">Public</option>
              </select>
            </label>
          </div>
          <label>
            Tags, separated by commas
            <input name="tags" maxLength={180} defaultValue={m?.tags.join(', ')} />
          </label>
          <details>
            <summary>Insert a template</summary>
            <div className="row wrap mt-3">
              {Object.entries(templates).map(([key, body]) => (
                <button
                  type="button"
                  key={key}
                  className="outline"
                  onClick={() => write((text ? text + '\n' : '') + body)}
                >
                  {key}
                </button>
              ))}
            </div>
          </details>
          <div className="row wrap format">
            {[
              ['Chapter', '\n# ', '\n'],
              ['Heading', '\n## ', '\n'],
              ['Bold', '**', '**'],
              ['Italic', '*', '*'],
              ['Code', '`', '`'],
              ['List', '\n- ', '\n'],
              ['Quote', '\n> ', '\n'],
            ].map(([name, prefix, suffix]) => (
              <button type="button" key={name} className="outline" onClick={() => insert(prefix, suffix)}>
                {name}
              </button>
            ))}
          </div>
          <label>
            Lesson text
            <textarea
              ref={input}
              required
              minLength={3}
              maxLength={8000}
              name="content"
              rows={14}
              value={text}
              onChange={(e) => write(e.target.value)}
              placeholder="# Lesson title"
            />
          </label>
          <small>Start a line with # and a space to create a course chapter. {text.length} / 8,000</small>
          <label>
            Optional PreTeXt lesson URL
            <input
              type="url"
              name="source"
              maxLength={500}
              defaultValue={m?.source}
              placeholder="https://pretextbook.org/…"
            />
          </label>
          <p className="muted">
            Only share material you have permission to publish. People with a link can forward it. Saving changed
            lesson text resets chapter checkmarks for this module.
          </p>
          {error && <p role="alert">{error}</p>}
          <button className="primary" disabled={busy}>
            Save module
          </button>
          {m && (
            <Confirm
              prompt="Delete the module and its reading progress?"
              action={() => void send('modules/' + m.id, null, () => nav('/modules'))}
            >
              Delete module
            </Confirm>
          )}
          {notice}
        </section>
        <aside className="panel stack preview">
          <h2>Preview</h2>
          {text ? <Reading text={text} /> : <p>Your lesson appears here as you write.</p>}
        </aside>
      </form>
    </>
  )
}
function inline(line: string): ReactNode[] {
  return line
    .split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/u)
    .map((s, i) =>
      i % 2 === 0 ? (
        s
      ) : s.startsWith('**') ? (
        <strong key={i}>{s.slice(2, -2)}</strong>
      ) : s.startsWith('*') ? (
        <em key={i}>{s.slice(1, -1)}</em>
      ) : (
        <code key={i}>{s.slice(1, -1)}</code>
      ),
    )
}
function Reading({ text }: { text: string }) {
  return (
    <article className="reading">
      {text.split('\n').map((line, i) =>
        line.startsWith('# ') ? (
          <h2 key={i}>{inline(line.slice(2))}</h2>
        ) : line.startsWith('## ') ? (
          <h3 key={i}>{inline(line.slice(3))}</h3>
        ) : line.startsWith('- ') ? (
          <ul key={i}>
            <li>{inline(line.slice(2))}</li>
          </ul>
        ) : line.startsWith('> ') ? (
          <blockquote key={i}>{inline(line.slice(2))}</blockquote>
        ) : (
          <p key={i}>{inline(line)}</p>
        ),
      )}
    </article>
  )
}
function Source({ url }: { url: string }) {
  const [open, toggle] = useState(false)
  if (!url || !safeSource(url)) return null
  return (
    <aside className="stack">
      <p>
        This external lesson is hosted by {new URL(url).host}. Loading it sends a request to that site. Some
        sources require opening a new tab.
      </p>
      <div className="row wrap">
        <button className="outline" onClick={() => toggle(!open)}>
          {open ? 'Close lesson' : 'Load external lesson'}
        </button>
        <a className="link" href={url} rel="noopener noreferrer" target="_blank">
          Open source <ExternalLink size={16} />
        </a>
      </div>
      {open && <iframe sandbox="" referrerPolicy="no-referrer" title="External lesson" src={url} height={460} />}
    </aside>
  )
}
export function Viewer() {
  const { l } = useDesk()
  const { id } = useParams()
  const q = useLoad<Module>('modules/' + id)
  if (!q.data) return q.fallback
  const m = q.data
  return (
    <>
      <Title back={['/modules', 'Modules']} title={m.title} description={m.summary}>
        {m.mine && (
          <Link className="outline" to={'/modules/' + id}>
            Edit module
          </Link>
        )}
      </Title>
      <div className="row wrap spread">
        <span>
          {m.author.name} · {m.visibility} · Revision {m.revision}
        </span>
        {m.visibility !== 'private' && <Share />}
      </div>
      <section className="panel stack">
        <Reading text={m.content} />
        <UseSource l={l} title={m.title} text={m.content} kind="module" />
        <Source url={m.source} />
        <div className="row wrap spread">
          <Link className="primary" to={'/courses/' + id + '/learn'}>
            Open course
            <ArrowRight size={16} />
          </Link>
          <button className="outline" onClick={() => fileDownload(m.content, 'text/markdown', 'lesson.md')}>
            <Download size={16} />
            Download .md
          </button>
        </div>
      </section>
    </>
  )
}
export function CoursePlayer() {
  const { id = '' } = useParams()
  const { l, w, state, reload } = useDesk()
  const nav = useNavigate()
  const [params, go] = useSearchParams()
  const lessonKey = params.get('lesson')
  const previous = useRef(lessonKey)
  const heading = useRef<HTMLHeadingElement>(null)
  function focusLesson() {
    heading.current?.focus({ preventScroll: true })
    heading.current?.scrollIntoView({ block: 'start' })
  }
  useEffect(() => {
    if (previous.current === lessonKey) return
    previous.current = lessonKey
    // The browser restores its saved scroll position after a history change.
    const frame = requestAnimationFrame(focusLesson)
    return () => cancelAnimationFrame(frame)
  }, [lessonKey])
  const skill = isSkill(id) ? id : null
  const read = useLoad<Completed>('completion')
  const q = useLoad<Module>('modules/' + id, false, !skill)
  const { send, busy, notice } = useSend()
  const task = useAction()
  if (!skill && !q.data) return q.fallback
  const m = q.data
  const title = skill ? skillTitles(l)[skill] : m!.title
  const plan = skill
    ? paths[skill].map((key) => ({ key, title: titles(l)[key], body: lesson(key, l).body }))
    : chapters(title, m!.content).map((c, i) => ({ ...c, key: String(i) }))
  const step = Math.max(
    0,
    plan.findIndex((row) => row.key === lessonKey),
  )
  const complete = read.data?.[id] ?? []
  const current = plan[step]
  const concept = skill ? paths[skill][step] : null
  const unit = concept ? lesson(concept, l) : null
  const select = (i: number) => (i === step ? focusLesson() : go({ lesson: plan[i].key }))
  const toggle = () => void send('completion', { course: id, chapter: step, complete: !complete.includes(step) })
  return (
    <>
      <Title
        title={title}
        back={['/courses', w('Courses')]}
        description={m ? m.summary + ' · ' + m.author.name : 'CollabLearn Bharat · ' + names[l]}
      >
        {m?.visibility !== 'private' && <Share path={location.pathname + location.search} />}
      </Title>
      <div className="split">
        <article className="panel stack">
          <h2 ref={heading} tabIndex={-1} className="scroll-mt-5">
            {current.title}
          </h2>
          {unit && <b className="positive">{unit.objective}</b>}
          <Reading text={current.body} />
          <UseSource
            key={current.key}
            l={l}
            title={current.title}
            text={current.body}
            kind={skill ? 'lesson' : 'module'}
          />
          {unit && (
            <>
              <p className="caution">{unit.counterexample}</p>
              <h3>{unit.ask}</h3>
            </>
          )}
          {skill && concept && (
            <button
              disabled={task.busy}
              className="outline"
              onClick={() =>
                void task.run(async (signal) => {
                  if (state.profile?.skill !== skill) {
                    await api(
                      'profile',
                      {
                        skill,
                        language: l,
                        goal: state.profile?.goal ?? 'practice',
                        level: state.profile?.level ?? 'beginner',
                      },
                      signal,
                    )
                    await reload()
                  }
                  nav('/class/' + concept)
                })
              }
            >
              {state.profile?.skill === skill ? 'Practise in classroom' : 'Switch classroom to this course'}
              <ArrowRight size={17} />
            </button>
          )}
          <Status task={task} l={l} />
          {m && <Source url={m.source} />}
          <hr />
          <div className="row spread wrap">
            <button className="primary" onClick={toggle} disabled={busy || !read.data}>
              {complete.includes(step) ? 'Undo completion' : 'Mark lesson complete'}
            </button>
            {step < plan.length - 1 && (
              <button className="link" onClick={() => select(step + 1)}>
                Next lesson
                <ArrowRight size={17} />
              </button>
            )}
          </div>
          {notice}
        </article>
        <aside className="stack">
          <section className="panel stack">
            <h2>Curriculum</h2>
            {read.data ? (
              <p>
                {complete.length} of {plan.length} complete
              </p>
            ) : (
              read.fallback
            )}
            <progress aria-label="Read chapters" max={plan.length} value={complete.length} />
            {plan.map((row, i) => (
              <button key={i} className="plan-item" aria-pressed={step === i} onClick={() => select(i)}>
                {i + 1}. {row.title}
                {complete.includes(i) && <CheckCircle size={16} />}
              </button>
            ))}
            <button
              className="link"
              onClick={() =>
                fileDownload(
                  '# ' + title + '\n\n' + plan.map((row) => '## ' + row.title + '\n' + row.body).join('\n\n'),
                  'text/markdown',
                  'class-material.md',
                )
              }
            >
              <Download size={16} />
              Class material
            </button>
          </section>
          {skill && (
            <section className="panel stack">
              <h2 className="row">
                <Play size={18} />
                Classroom walkthrough
              </h2>
              <video
                controls
                playsInline
                preload="metadata"
                aria-label="Marathi two pointers demo"
                src="/walkthrough/classroom.mp4"
              >
                {languages.map((lang) => (
                  <track
                    key={lang}
                    kind="captions"
                    default={l === lang}
                    srcLang={lang}
                    label={names[lang]}
                    src={'/walkthrough/' + lang + '.vtt'}
                  />
                ))}
              </video>
              <small>
                2:42 · Two pointers in Marathi. Synthetic examples, English narration and translated captions.
              </small>
            </section>
          )}
        </aside>
      </div>
    </>
  )
}
