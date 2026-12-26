import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { Send, Video } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import type { Contact, Conversation } from '../../shared/social'
import type { Person } from '../../shared/campus'
import { api } from '../api'
import { Avatar, SignIn, Title, readForm, useDesk, useLoad, useSend } from './common'
export function Messages() {
  const { me, w } = useDesk()
  const { id } = useParams()
  const [filter, set] = useState('')
  const inbox = useLoad<Contact[]>('inbox', true, !!me)
  const people = useLoad<Person[]>('people', false, !!me)
  if (!me) return <SignIn action="Sign in to start a private conversation." />
  const matches = (name: string) => name.toLowerCase().includes(filter.toLowerCase().trim())
  const contacts = inbox.data?.filter((c) => matches(c.name))
  const directory = people.data?.filter(
    (p) => p.id !== me.id && p.allowMessages && matches(p.name) && !inbox.data?.some((c) => c.id === p.id),
  )
  return (
    <>
      <Title
        title={w('Messages')}
        description="Only the two participants can read this thread through the app. Messages are stored on this server. Refreshes every six seconds."
      />
      {!me.allowMessages && (
        <p className="caution">
          New direct messages are off. Accepted session partners can still talk.{' '}
          <Link className="link" to="/profile">
            Change preferences
          </Link>
        </p>
      )}
      <div className={'conversations' + (id ? ' selected' : '')}>
        <aside className="panel stack">
          <label>
            Search conversations
            <input type="search" value={filter} onChange={(e) => set(e.target.value)} />
          </label>
          {!contacts ? (
            inbox.fallback
          ) : !contacts.length ? (
            <p className="muted">No conversations here.</p>
          ) : (
            contacts.map((c) => (
              <Link
                className="contact row"
                aria-current={id === c.id ? 'page' : undefined}
                key={c.id}
                to={'/messages/' + c.id}
              >
                <Avatar person={c} />
                <div>
                  <b>{c.name}</b>
                  <small>{c.preview.slice(0, 45)}</small>
                </div>
                {c.unread > 0 && <span className="chip">{c.unread}</span>}
              </Link>
            ))
          )}
          {me.allowMessages && (
            <>
              <h2>New conversation</h2>
              {!directory ? (
                people.fallback
              ) : directory.length ? (
                directory.map((p) => (
                  <Link key={p.id} className="link" to={'/messages/' + p.id}>
                    {p.name}
                  </Link>
                ))
              ) : (
                <small>No more available members.</small>
              )}
            </>
          )}
        </aside>
        {id ? (
          <Chat key={id} id={id} />
        ) : (
          <section className="panel stack">
            <h2>Choose a member</h2>
            <p>
              Use the list to start a conversation. A member must enable messages and list their profile, or accept
              a session with you.
            </p>
            <Link className="link" to="/people">
              Browse members
            </Link>
          </section>
        )}
      </div>
    </>
  )
}
function Chat({ id }: { id: string }) {
  const { me } = useDesk()
  const path = 'messages/' + encodeURIComponent(id)
  const [before, page] = useState<number[]>([])
  const chat = useLoad<Conversation>(path + (before.length ? '?before=' + before.at(-1) : ''), !before.length)
  const { send, notice, busy } = useSend()
  const client = useQueryClient()
  const rows = chat.data?.messages
  const last = rows?.at(-1)?.id
  const unseen = rows?.findLast((row) => row.sender === id && !row.seen)?.seq
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (end.current) end.current.scrollTop = end.current.scrollHeight
  }, [last])
  useEffect(() => {
    if (!unseen) return
    const controller = new AbortController()
    function mark() {
      if (document.visibilityState === 'visible')
        void api('hub/' + path + '/seen', { through: unseen }, controller.signal)
          .then(() => client.invalidateQueries({ queryKey: ['hub', me?.id, 'inbox'] }))
          .catch(() => {})
    }
    mark()
    document.addEventListener('visibilitychange', mark)
    return () => {
      controller.abort()
      document.removeEventListener('visibilitychange', mark)
    }
  }, [unseen, path, client, me?.id])
  if (!chat.data) return chat.fallback
  const { peer, allowed, blockedByMe, messages } = chat.data
  return (
    <section className="panel stack">
      <Link to="/messages" className="link">
        All conversations
      </Link>
      <div className="row wrap spread">
        <div className="row">
          <Avatar person={peer} />
          <h2>{peer.name}</h2>
        </div>
        {allowed && (
          <Link to={'/video-call?peer=' + id} className="outline">
            <Video size={17} />
            Video call
          </Link>
        )}
      </div>
      <div className="row wrap">
        {messages.length === 100 && (
          <button className="link" onClick={() => page([...before, messages[0].seq])}>
            Older messages
          </button>
        )}
        {!!before.length && (
          <button className="link" onClick={() => page(before.slice(0, -1))}>
            Newer messages
          </button>
        )}
      </div>
      <div className="thread stack" role="log" aria-label="Private conversation" tabIndex={0} ref={end}>
        {messages.length ? (
          messages.map((m) => (
            <div key={m.id} className={m.sender === me?.id ? 'mine' : ''}>
              <p className="preserve">{m.body}</p>
              <small>
                {new Date(m.created).toLocaleString()}
                {m.sender === me?.id && (m.seen ? ' · Seen' : ' · Sent')}
              </small>
            </div>
          ))
        ) : (
          <p>No messages yet.</p>
        )}
      </div>
      {allowed ? (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault()
            const form = e.currentTarget
            void send(path, readForm(form), () => {
              form.reset()
              page([])
            })
          }}
        >
          <label>
            Private message
            <textarea name="body" required maxLength={1800} rows={2} />
          </label>
          <button className="primary" disabled={busy}>
            Send
            <Send size={16} />
          </button>
        </form>
      ) : (
        <p className="caution">Messaging is unavailable for this conversation.</p>
      )}
      <button
        className="link danger"
        disabled={busy}
        onClick={() => void send(path + '/block', { blocked: !blockedByMe })}
      >
        {blockedByMe ? 'Unblock member' : 'Block member'}
      </button>
      {notice}
    </section>
  )
}
