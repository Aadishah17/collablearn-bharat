import { useState } from 'react'
import { Link, Navigate, Route, Routes, useNavigate, useParams } from 'react-router'
import {
  ArrowUpRight,
  BookMarked,
  Files,
  FilePenLine,
  LockKeyhole,
  Plus,
  Search,
  Star,
  type LucideIcon,
} from 'lucide-react'
import { names, paths, titles, type Lang, type Skill } from '../../shared/course'
import { type Book, type Notebook, type Reader } from '../../shared/notebook'
import { useDesk, useLoad, useSend } from '../campus/common'
import { preferredLanguage, skillIcons, skillTitles } from '../Setup'
import { EditBook, Heading, Language, words, useSharedPractice } from './shared'
import { Workspace } from './Workspace'
import './notebook.css'

export default function Notebooks() {
  return (
    <Routes>
      <Route path="/notebooks" element={<Library />} />
      <Route path="/notebooks/:id" element={<OpenBook />} />
      <Route path="/reading/:id" element={<Reading />} />
      <Route path="*" element={<Navigate to="/notebooks" replace />} />
    </Routes>
  )
}
function Library() {
  const { l: defaultLang, me } = useDesk()
  const shared = useSharedPractice()
  const [l, choose] = useState<Lang>(() => preferredLanguage(defaultLang))
  const [editing, edit] = useState(false)
  const [query, find] = useState('')
  const [stars, filter] = useState(false)
  const nav = useNavigate()
  const w = words(l)
  const books = useLoad<Book[]>('books')
  const { send, busy, notice } = useSend(l)
  const list = books.data?.filter(
    (b) => (!stars || b.starred) && b.title.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()),
  )
  const start = (skill: Skill) =>
    void send<{ id: string }>('books/sample', { skill, language: l }, (x) => {
      void nav('/notebooks/' + x.id)
    })
  return (
    <div className="campus nb" lang={l}>
      <Heading l={l} />
      <main id="desk" className="nb-shelf">
        <div className="row spread wrap">
          <h1>{w('Notebooks')}</h1>
          <div className="row wrap">
            <Language l={l} change={choose} />
            <button className="primary" onClick={() => edit(true)}>
              <Plus size={19} />
              {w('New notebook')}
            </button>
          </div>
        </div>
        <section className="nb-samples">
          <div>
            <div className="row">
              <BookMarked size={20} />
              {w('Starter notebooks')}
            </div>
            <h2>{w('Study from your sources')}</h2>
            <p>{w('Ask a question, open the exact passage and test your understanding.')}</p>
          </div>
          <div className="nb-tracks">
            {(['dsa', 'python', 'web'] as Skill[]).map((skill) => {
              const Icon: LucideIcon = skillIcons[skill]
              const topic = titles(l)[paths[skill][0]]
              return (
                <button key={skill} disabled={busy} onClick={() => start(skill)}>
                  <span className="sr-only">{w('Explore')} </span>
                  <Icon size={20} />
                  <span>
                    <small>{skill === 'dsa' ? 'DSA' : skillTitles(l)[skill]}</small>
                    <b>{topic}</b>
                  </span>
                  <ArrowUpRight size={19} />
                </button>
              )
            })}
          </div>
        </section>
        {notice}
        <section className="stack">
          <div className="row spread wrap">
            <h2>
              {w('My notebooks')}
              {books.data ? ' · ' + books.data.length : ''}
            </h2>
            {!!books.data?.length && (
              <div className="row wrap">
                <label className="row nb-search">
                  <Search size={16} />
                  <input
                    aria-label={w('Search notebooks')}
                    placeholder={w('Search notebooks')}
                    value={query}
                    onChange={(e) => find(e.target.value)}
                  />
                </label>
                <button type="button" className="outline" aria-pressed={stars} onClick={() => filter(!stars)}>
                  <Star size={17} fill={stars ? 'currentColor' : 'none'} />
                  {w('Starred')}
                </button>
              </div>
            )}
          </div>
          {list ? (
            list.length ? (
              <div className="cards">
                {list.map((b) => (
                  <Link key={b.id} className="nb-cover" to={'/notebooks/' + b.id}>
                    <div className="row spread">
                      <span className="row">
                        <BookMarked size={21} />
                        {names[b.language]}
                      </span>
                      {b.starred ? <Star size={18} fill="currentColor" /> : <ArrowUpRight size={19} />}
                    </div>
                    <h3>{b.title}</h3>
                    <small className="row wrap">
                      <Files size={15} />
                      {b.sourceCount} {w('Sources')} <FilePenLine size={15} />
                      {b.noteCount} {w('Notes')}{' '}
                      <time dateTime={new Date(b.updated).toISOString()}>
                        {new Intl.DateTimeFormat(l, { month: 'short', day: 'numeric' }).format(b.updated)}
                      </time>
                    </small>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="nb-empty">
                <FilePenLine size={26} />
                <p>
                  {books.data?.length ? w('No matches') : w('Create your first notebook or open a starter above.')}
                </p>
              </div>
            )
          ) : (
            books.fallback
          )}
          {!shared && (
            <small className="row">
              <LockKeyhole size={15} />
              {w('Private until you share a reading link.')}
              {!me && ' ' + w('Guest access is tied to this browser.')}
            </small>
          )}
        </section>
      </main>
      {editing && <EditBook l={l} close={() => edit(false)} />}
    </div>
  )
}
function OpenBook() {
  const { id } = useParams()
  const { l } = useDesk()
  const query = useLoad<Notebook>('books/' + id)
  if (!query.data)
    return (
      <div className="campus nb">
        <Heading l={l} />
        <main id="desk">{query.fallback}</main>
      </div>
    )
  return (
    <Workspace
      book={query.data}
      refresh={async () => {
        await query.refetch({ throwOnError: true })
      }}
    />
  )
}
function Reading() {
  const { id } = useParams()
  const desk = useDesk()
  const shared = useSharedPractice()
  const nav = useNavigate()
  const query = useLoad<Reader>('reading/' + id)
  const b = query.data
  const l = b?.language ?? desk.l
  const { send, notice, busy } = useSend(l)
  const w = words(l)
  return (
    <div className="campus nb" lang={l}>
      <Heading l={l} />
      <main id="desk" className="nb-reader">
        {b ? (
          <>
            <div className="stack">
              <span className="chip">
                {w('Read only')} · {names[l]}
              </span>
              <h1>{b.title}</h1>
              <p className="muted">
                {shared
                  ? w('Anyone using this account can see your work.')
                  : w('Saving a copy stores the shared sources in your own notebook.')}
              </p>
              <div>
                <button
                  className="primary"
                  disabled={busy}
                  onClick={() =>
                    void send<{ id: string }>(
                      'reading/' + id + '/copy',
                      {},
                      (r) => {
                        void nav('/notebooks/' + r.id)
                      },
                      '',
                      true,
                    )
                  }
                >
                  {shared ? w('Create notebook') : w('Save a private copy')}
                </button>
              </div>
              {notice}
            </div>
            {b.sources.map((s, i) => (
              <article className="panel stack" key={i}>
                <h2>
                  {i + 1}. {s.title}
                </h2>
                <p className="nb-text">{s.text}</p>
              </article>
            ))}
          </>
        ) : (
          query.fallback
        )}
        <Link className="link" to="/notebooks">
          {w('Open notebooks')}
        </Link>
      </main>
    </div>
  )
}
