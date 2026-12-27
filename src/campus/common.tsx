import { createContext, useContext, useState, type ReactNode } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router'
import { ArrowLeft, LoaderCircle, RefreshCcw, TriangleAlert } from 'lucide-react'
import { api, serviceMessage, useAction } from '../api'
import { tr, type Lang, type State } from '../../shared/course'
import type { CampusInfo, Member, Person } from '../../shared/campus'
import { label } from './labels'
export type Desk = { info: CampusInfo; state: State; l: Lang; me: Member | null; reload: () => Promise<void> }
export const DeskContext = createContext<Desk | null>(null)
export function useDesk() {
  const desk = useContext(DeskContext)
  if (!desk) throw Error('Missing campus')
  return { ...desk, w: (key: string) => label(desk.l, key) }
}
const errors: Record<string, string> = {
  signin: 'Sign in to do that.',
  signedin: 'You are already signed in. Refresh this page.',
  taken: 'That account is unavailable. Try signing in.',
  login: 'Sign-in failed. Check your details and try again.',
  disabled: 'This option is not configured on this server.',
  owner: 'Transfer the owner role before deleting this account.',
  maintenance: 'The campus is being updated. Try again later.',
  invalid: 'Check the highlighted fields and input limits.',
  denied: 'You do not have permission to do that.',
  rate: 'Too many requests. Please wait a minute.',
  session: 'The session expired. Reload the page to continue.',
  signup: 'Enter a display name to create your new account.',
  large: 'This file is too large.',
  extraction: 'Choose a supported file with readable content.',
  not_found: 'That item is unavailable or private.',
  conflict: 'This just changed. Refresh and try again.',
  credentials: 'Live mode needs a server API key.',
  timeout: 'The request timed out. Try again.',
  provider: 'Sarvam is unavailable. Your input is still here.',
  response: 'The provider returned a response we could not validate.',
  credits: 'No provider credits available.',
  consent: 'Review the data sharing notice first.',
  blocked: 'This conversation is blocked.',
  full: 'This list is full. Remove an item and try again.',
  unavailable: 'That time is unavailable. Please choose another slot.',
  payment: 'No payment was made. Check the test provider and try again.',
  camera: 'Check camera and microphone permission, then try again.',
}
export function ErrorLine({ code, retry, l = 'en' }: { code: string; retry?: () => void; l?: Lang }) {
  const local = Object.hasOwn(errors, code) ? label(l, errors[code]) : tr(l)('Could not finish. Please try again.')
  return (
    <div role="alert" className="problem row">
      <TriangleAlert size={18} />
      {l === 'en' ? local : (serviceMessage(l, code) ?? local)}
      {retry && (
        <button className="link" type="button" onClick={retry}>
          <RefreshCcw size={15} />
          {tr(l)('Retry')}
        </button>
      )}
      {code === 'session' && (
        <a className="link" href="/">
          {tr(l)('Refresh')}
        </a>
      )}
    </div>
  )
}
export function useLoad<T>(path: string, refresh = false, enabled = true) {
  const { me, l } = useDesk()
  const query = useQuery({
    queryKey: ['hub', me?.id ?? 'guest', path],
    queryFn: ({ signal }) => api<T>('hub/' + path, undefined, signal),
    enabled,
    gcTime: 0,
    retry: false,
    refetchInterval: refresh ? 6000 : false,
    refetchOnWindowFocus: refresh,
  })
  const fallback = query.isError ? (
    <ErrorLine l={l} code={query.error.message} retry={() => void query.refetch()} />
  ) : (
    <Busy l={l} />
  )
  return { ...query, data: query.isError ? undefined : query.data, fallback }
}
export function Busy({ l = 'en' }: { l?: Lang }) {
  return (
    <div className="row busy" role="status">
      <LoaderCircle className="spin" size={19} />
      {l === 'en' ? 'Loading…' : tr(l)('Working…')}
    </div>
  )
}
export function useSend(l: Lang = 'en') {
  const task = useAction()
  const qc = useQueryClient()
  const [success, done] = useState('')
  function send<T = unknown>(
    path: string,
    body: unknown,
    after?: (data: T) => void | Promise<void>,
    message = '',
    consent = false,
  ) {
    done('')
    return task.run(async (signal) => {
      const result = await api<T>('hub/' + path, body, signal, consent)
      if (signal.aborted) return
      await after?.(result)
      void qc.invalidateQueries({ queryKey: ['hub'] })
      done(message)
    })
  }
  const notice = task.busy ? (
    <div className="row busy" role="status">
      <LoaderCircle className="spin" size={17} />
      {tr(l)('Working…')}
      <button className="link" type="button" onClick={task.cancel}>
        {tr(l)('Cancel')}
      </button>
    </div>
  ) : task.error ? (
    <ErrorLine l={l} code={task.error} />
  ) : success ? (
    <p role="status" className="positive">
      {success}
    </p>
  ) : null
  return { send, notice, busy: task.busy, error: task.error }
}
export function Title({
  title,
  description,
  children,
  back,
}: {
  title: string
  description?: string
  children?: ReactNode
  back?: [string, string]
}) {
  return (
    <div className="page-title">
      {back && (
        <Link className="link" to={back[0]}>
          <ArrowLeft size={17} />
          {back[1]}
        </Link>
      )}
      <div className="row spread wrap">
        <h1>{title}</h1>
        {children}
      </div>
      {description && <p>{description}</p>}
    </div>
  )
}
export function Avatar({ person, size = 42 }: { person: Pick<Person, 'name' | 'photo'>; size?: number }) {
  return (
    <span aria-hidden="true" className="portrait" style={{ width: size, height: size, fontSize: size * 0.38 }}>
      {person.photo ? (
        <img width={size} height={size} alt="" src={person.photo} />
      ) : (
        Array.from(person.name)[0]?.toUpperCase()
      )}
    </span>
  )
}
export function SignIn({ action = 'Save your work and collaborate with others.' }: { action?: string }) {
  const { w } = useDesk()
  return (
    <div className="panel stack">
      <p>{action}</p>
      <div className="row wrap">
        <Link className="primary" to="/login">
          {w('Sign in')}
        </Link>
        <Link className="outline" to="/signup">
          {w('Create account')}
        </Link>
      </div>
    </div>
  )
}
export function Confirm({
  l = 'en',
  title,
  prompt,
  action,
  children,
}: {
  l?: Lang
  title?: string
  prompt: string
  action: () => void
  children: ReactNode
}) {
  const [asking, set] = useState(false)
  return asking ? (
    <div className="row wrap caution">
      <span>{prompt}</span>
      <button type="button" className="outline" onClick={() => set(false)}>
        {tr(l)('Cancel')}
      </button>
      <button
        type="button"
        className="danger link"
        onClick={() => {
          set(false)
          action()
        }}
      >
        {label(l, 'Confirm')}
      </button>
    </div>
  ) : (
    <button title={title} className="link danger" type="button" onClick={() => set(true)}>
      {children}
    </button>
  )
}
export function Share({ l = 'en', path = window.location.pathname }: { l?: Lang; path?: string }) {
  const [copied, set] = useState('')
  const url = new URL(path, location.origin).href
  return (
    <div className="row wrap">
      <button
        type="button"
        className="outline"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url)
            set('Copied')
          } catch {
            set('manual')
          }
        }}
      >
        {tr(l)('Copy link')}
      </button>
      {copied === 'manual' ? (
        <input
          onFocus={(e) => e.currentTarget.select()}
          aria-label={label(l, 'Share link')}
          readOnly
          value={url}
        />
      ) : (
        copied && <span role="status">{tr(l)('Link copied')}</span>
      )}
    </div>
  )
}
export function readForm(element: HTMLFormElement) {
  return Object.fromEntries(new FormData(element).entries())
}
export function fileDownload(data: string, type: string, filename: string) {
  const href = URL.createObjectURL(new Blob([data], { type }))
  const link = document.createElement('a')
  link.href = href
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(href), 2000)
}
export function loginDone() {
  localStorage.setItem('accountChanged', String(Date.now()))
  window.location.replace('/campus')
}
export function guestDone() {
  localStorage.setItem('accountChanged', String(Date.now()))
  window.location.replace('/')
}
