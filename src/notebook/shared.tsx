import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, BookOpen, Compass, Pencil, X, Star } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { languages, names, tr, type Lang, type State } from '../../shared/course'
import { type Book } from '../../shared/notebook'
import { Brand, Mode, Theme } from '../Setup'
import { useDesk, useSend, Confirm } from '../campus/common'
import { label, sandboxNotice } from '../campus/labels'
import { phrase } from '../../shared/notebookLabels'

export const words = (l: Lang) => (key: string) => phrase(l, key) ?? label(l, key)
// Save is also mounted outside the campus shell, so both paths read the app's active session.
export function useSharedPractice() {
  return useQuery({
    queryKey: ['state'],
    enabled: false,
    select: (s: State) => !!(s.campus?.sandbox && s.campus.me),
  }).data
}
export function useStorageConsent(l: Lang) {
  const w = words(l)
  return useSharedPractice()
    ? w('Save source') + ' · ' + w('Anyone using this account can see your work.')
    : w('Store this source in my private notebook.')
}
export type Close = { close: () => void }
export function Sheet({ l, title, children, close }: { l: Lang; title: string; children: ReactNode } & Close) {
  const id = useId()
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const node = dialog.current!
    node.showModal()
    return () => node.close()
  }, [])
  return (
    <dialog
      ref={dialog}
      lang={l}
      className="nb-sheet"
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
    >
      <header className="row spread">
        <h2 id={id}>{title}</h2>
        <button type="button" className="icon" aria-label={words(l)('Close')} onClick={close}>
          <X />
        </button>
      </header>
      <div className="stack nb-body">{children}</div>
    </dialog>
  )
}
export function Language({ l, change }: { l: Lang; change: (value: Lang) => void }) {
  return (
    <select aria-label={tr(l)('Learning language')} value={l} onChange={(e) => change(e.target.value as Lang)}>
      {languages.map((lang) => (
        <option key={lang} value={lang} lang={lang}>
          {names[lang]}
        </option>
      ))}
    </select>
  )
}
export function Heading({
  l,
  book,
  children,
  locked,
}: {
  l: Lang
  book?: Book
  children?: ReactNode
  locked?: boolean
}) {
  const { state, info } = useDesk()
  const home = state.profile ? '/' : '/?lang=' + l
  const w = words(l)
  const [editing, edit] = useState(false)
  return (
    <>
      <a href="#desk" className="skip">
        {tr(l)('Skip to content')}
      </a>
      <header className="nb-top row spread">
        <div className="row nb-left">
          {book ? (
            <>
              <Link
                to={'/notebooks?lang=' + l}
                className="icon"
                title={w('Notebooks')}
                aria-label={w('Notebooks')}
              >
                <ArrowLeft />
              </Link>
              <h1 title={book.title}>
                {book.starred && <Star size={17} fill="currentColor" />}
                {book.title}
              </h1>
              <button
                className="icon"
                disabled={locked}
                onClick={() => edit(true)}
                title={w('Edit notebook')}
                aria-label={w('Edit notebook')}
              >
                <Pencil />
              </button>
              <span className="nb-lang">{names[l]}</span>
            </>
          ) : (
            <Link to={home}>
              <Brand />
            </Link>
          )}
        </div>
        <div className="row nb-right">
          {children}
          <Link className="nb-route" to={home} aria-label={tr(l)('Classroom')} title={tr(l)('Classroom')}>
            <BookOpen size={18} />
            <span>{tr(l)('Classroom')}</span>
          </Link>
          <Link className="nb-route" to="/campus" aria-label={w('Campus')} title={w('Campus')}>
            <Compass size={18} />
            <span>{w('Campus')}</span>
          </Link>
          <Mode l={l} mode={state.mode} />
          <Theme l={l} />
        </div>
      </header>
      {info.sandbox && (
        <div role="status" className="nb-sandbox">
          {sandboxNotice(l, !!info.me)}
        </div>
      )}
      {editing && <EditBook book={book} l={l} close={() => edit(false)} />}
    </>
  )
}
export function EditBook({ book, l, close }: { book?: Book; l: Lang } & Close) {
  const [language, change] = useState(l)
  const [title, rename] = useState(book?.title ?? '')
  const [starred, star] = useState(book?.starred ?? false)
  const { busy, send, notice } = useSend(language)
  const nav = useNavigate()
  const w = words(language)
  const path = book ? 'books/' + book.id : 'books'
  return (
    <Sheet l={language} title={book ? w('Edit notebook') : w('New notebook')} close={close}>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          void send<{ id: string }>(path, { title, language, ...(book ? { starred } : {}) }, (r) => {
            close()
            if (!book) void nav('/notebooks/' + r.id)
          })
        }}
      >
        <label>
          {w('Notebook title')}
          <input required maxLength={96} value={title} onChange={(e) => rename(e.target.value)} />
        </label>
        <label>
          {tr(language)('Learning language')}
          <Language l={language} change={change} />
        </label>
        {book && (
          <label className="row">
            <input type="checkbox" checked={starred} onChange={(e) => star(e.target.checked)} />
            {w('Starred')}
          </label>
        )}
        {book && title !== book.title && <small>{w('Renaming revokes any reading link.')}</small>}
        <button disabled={busy || !title.trim()} className="primary">
          {book ? w('Save changes') : w('Create notebook')}
        </button>
        {book && (
          <Confirm
            l={language}
            prompt={w('Delete this entire notebook and its reading link permanently?')}
            action={() =>
              void send(path, null, () => {
                void nav('/notebooks?lang=' + language, { replace: true })
              })
            }
          >
            {w('Delete notebook')}
          </Confirm>
        )}
        {notice}
      </form>
    </Sheet>
  )
}
