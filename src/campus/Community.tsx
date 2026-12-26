import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ChevronRight, Heart, MessageSquare, Plus, UsersRound } from 'lucide-react'
import { byActivity, trending, type Discussion, type Post, type Writer, type Alert } from '../../shared/social'
import { parseTags } from '../../shared/library'
import { canManage, type Person } from '../../shared/campus'
import type { Offer } from '../../shared/market'
import { Avatar, Confirm, SignIn, Share, Title, readForm, useSend, useLoad, useDesk } from './common'
import { Category } from './Library'
function By({ author }: { author: Writer }) {
  return (
    <span className="row wrap">
      {author.listed ? (
        <Link className="link" to={'/people/' + author.id}>
          {author.name}
        </Link>
      ) : (
        <b>{author.name}</b>
      )}
      {author.verified && <small>Verified</small>}
    </span>
  )
}
function Composer() {
  const [draft, fill] = useState('')
  const { send, busy, notice } = useSend()
  const nav = useNavigate()
  return (
    <form
      className="panel stack"
      onSubmit={(e) => {
        e.preventDefault()
        const data = readForm(e.currentTarget)
        void send<Discussion>('posts', { ...data, tags: parseTags(String(data.tags)) }, (p) =>
          nav('/post/' + p.id),
        )
      }}
    >
      <label>
        Discussion title
        <input name="title" required minLength={4} maxLength={112} />
      </label>
      <div className="row wrap">
        <small>Start with</small>
        {['I expected… but saw…', 'Which assumption did I miss?', 'Can you compare these two approaches?'].map(
          (s) => (
            <button
              key={s}
              type="button"
              className="link"
              onClick={() => fill((draft + ' ' + s + ' ').trimStart().slice(0, 3000))}
            >
              {s}
            </button>
          ),
        )}
      </div>
      <label>
        Discussion text
        <textarea
          name="body"
          rows={5}
          maxLength={3000}
          required
          minLength={4}
          value={draft}
          onChange={(e) => fill(e.target.value)}
        />
      </label>
      <div className="two-fields">
        <Category />
        <label>
          Tags
          <input name="tags" placeholder="arrays, python" maxLength={174} />
        </label>
      </div>
      <small>
        Up to six comma-separated tags, 28 characters each. Your name and post will be public. Leave out private
        details.
      </small>
      <button className="primary" disabled={busy}>
        Publish discussion
      </button>
      {notice}
    </form>
  )
}
function Reactions({ post }: { post: Discussion }) {
  const { me } = useDesk()
  const { busy, notice, send } = useSend()
  return (
    <div className="row wrap">
      {me ? (
        <button
          className="outline"
          aria-label={'Like discussion · ' + post.likes}
          aria-pressed={post.liked}
          disabled={busy}
          onClick={() => void send('posts/' + post.id + '/like', { liked: !post.liked })}
        >
          <Heart size={16} fill={post.liked ? 'currentColor' : 'none'} />
          {post.likes}
        </button>
      ) : (
        <small>{post.likes} likes</small>
      )}
      <Link className="link" to={'/post/' + post.id}>
        <MessageSquare size={16} />
        {post.count} {post.count === 1 ? 'reply' : 'replies'}
      </Link>
      <Share path={'/post/' + post.id} />
      {notice}
    </div>
  )
}
export function Community() {
  const { w, me } = useDesk()
  const q = useLoad<Discussion[]>('posts', true)
  const [type, pick] = useState('All'),
    [sort, order] = useState('Newest'),
    [text, search] = useState(''),
    [category, select] = useState(''),
    [create, write] = useState(false)
  const posts = q.data ?? []
  const { authors, tags } = trending(posts)
  const now = Date.now()
  const list = posts.filter(
    (p) =>
      (!category || p.category === category) &&
      [p.title, p.body, p.writer.name, ...p.tags].join(' ').toLowerCase().includes(text.trim().toLowerCase()) &&
      (type === 'My posts'
        ? p.writer.id === me?.id
        : type === 'Needs replies'
          ? !p.count
          : type === 'Trending'
            ? p.count + p.likes > 0
            : true),
  )
  list.sort((a, b) =>
    type === 'Trending'
      ? byActivity(b, now) - byActivity(a, now)
      : sort === 'Most liked'
        ? b.likes - a.likes
        : sort === 'Recent activity'
          ? b.active - a.active
          : b.created - a.created,
  )
  return (
    <>
      <Title title={w('Community')} description="Share your reasoning and invite another learner to test it.">
        {me ? (
          <button className="primary" onClick={() => write(!create)}>
            {create ? (
              'Close editor'
            ) : (
              <>
                <Plus size={17} />
                New discussion
              </>
            )}
          </button>
        ) : (
          <Link className="outline" to="/login">
            Sign in to post
          </Link>
        )}
      </Title>
      {create && <Composer />}
      <div className="filters">
        <label>
          Search discussions
          <input
            type="search"
            value={text}
            onChange={(e) => search(e.target.value)}
            placeholder="Title, name or tag"
          />
        </label>
        <Category all value={category} onChange={select} />
        <label>
          Sort
          <select value={sort} onChange={(e) => order(e.target.value)} disabled={type === 'Trending'}>
            {['Newest', 'Recent activity', 'Most liked'].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="row wrap">
        {['All', ...(me ? ['My posts'] : []), 'Trending', 'Needs replies'].map((s) => (
          <button key={s} className="outline" aria-pressed={type === s} onClick={() => pick(s)}>
            {s}
          </button>
        ))}
      </div>
      <div className="split feed">
        <section className="stack">
          {!q.data ? (
            q.fallback
          ) : !list.length ? (
            <p className="panel">No discussions here yet. Start a question or try another filter.</p>
          ) : (
            list.map((post) => (
              <article className="panel stack" key={post.id}>
                <div className="row wrap spread">
                  <By author={post.writer} />
                  <small>
                    {post.category} · {new Date(post.created).toLocaleDateString()}
                  </small>
                </div>
                <h2>
                  <Link to={'/post/' + post.id}>{post.title}</Link>
                </h2>
                <p className="preserve">
                  {post.body.slice(0, 360)}
                  {post.body.length > 360 ? '…' : ''}
                </p>
                <div className="row wrap">
                  {post.tags.map((tag) => (
                    <button key={tag} className="chip" onClick={() => search(tag)}>
                      #{tag}
                    </button>
                  ))}
                </div>
                <Reactions post={post} />
              </article>
            ))
          )}
        </section>
        <aside className="stack">
          <Link className="outline" to="/people">
            <UsersRound size={17} />
            Member directory
          </Link>
          <section className="panel stack">
            <h2>Popular tags</h2>
            <div className="row wrap">
              {tags.length ? (
                tags.map(([tag, n]) => (
                  <button key={tag} className="chip" onClick={() => search(tag)}>
                    #{tag} · {n}
                  </button>
                ))
              ) : (
                <small>Tags appear when members add them.</small>
              )}
            </div>
          </section>
          <section className="panel stack">
            <h2>Top contributors</h2>
            {authors.length ? (
              authors.map(({ writer, count }) => (
                <div className="row spread wrap" key={writer.id}>
                  <By author={writer} />
                  <small>
                    {count} {count === 1 ? 'post' : 'posts'}
                  </small>
                </div>
              ))
            ) : (
              <small>No posts yet.</small>
            )}
          </section>
          <small>Refreshes every six seconds. Trending weighs recent replies and likes.</small>
        </aside>
      </div>
    </>
  )
}
export function PostPage() {
  const { id } = useParams(),
    nav = useNavigate()
  const { me } = useDesk()
  const path = 'posts/' + id
  const q = useLoad<Post>(path, true)
  const { send, notice, busy } = useSend()
  if (!q.data) return q.fallback
  const post = q.data
  const admin = canManage(me?.role)
  return (
    <>
      <Title title={post.title} back={['/community', 'Community']} />
      <article className="panel stack">
        <div className="row wrap spread">
          <By author={post.writer} />
          <small>
            {post.category} · {new Date(post.created).toLocaleString()}
          </small>
        </div>
        <p className="preserve">{post.body}</p>
        <div className="row wrap">
          {post.tags.map((tag) => (
            <span className="chip" key={tag}>
              #{tag}
            </span>
          ))}
        </div>
        <div className="row wrap spread">
          <Reactions post={post} />
          {(admin || me?.id === post.writer.id) && (
            <Confirm
              prompt="Delete this post and all replies?"
              action={() => void send(path, null, () => nav('/community'))}
            >
              Delete discussion
            </Confirm>
          )}
        </div>
        {me && me.id !== post.writer.id && (
          <details>
            <summary>Report discussion</summary>
            <form
              className="stack mt-3"
              onSubmit={(e) => {
                e.preventDefault()
                const form = e.currentTarget
                void send(path + '/report', readForm(form), () => form.reset(), 'Report sent to moderators')
              }}
            >
              <label>
                Reason
                <textarea required name="reason" maxLength={360} minLength={3} />
              </label>
              <button className="outline" disabled={busy}>
                Send report
              </button>
            </form>
          </details>
        )}
      </article>
      <section className="panel stack">
        <h2>Replies</h2>
        {post.replies.map((r) => (
          <article className="booking" key={r.id}>
            <div className="row spread wrap">
              <By author={r.writer} />
              <small>{new Date(r.created).toLocaleString()}</small>
            </div>
            <p className="preserve">{r.body}</p>
            {(admin || r.writer.id === me?.id) && (
              <Confirm prompt="Remove this reply?" action={() => void send(path + '/replies/' + r.id, null)}>
                Remove reply
              </Confirm>
            )}
          </article>
        ))}
        {!post.count && <p className="muted">Be the first to share an example.</p>}
        {me ? (
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault()
              const form = e.currentTarget
              void send(path + '/replies', readForm(form), () => form.reset())
            }}
          >
            <label>
              Write a reply
              <textarea required name="body" rows={3} maxLength={1500} />
            </label>
            <button disabled={busy} className="primary">
              Post reply
            </button>
          </form>
        ) : (
          <SignIn action="Sign in to reply." />
        )}
        {notice}
      </section>
    </>
  )
}
export function Notifications() {
  const { me, w } = useDesk()
  const q = useLoad<Alert[]>('notices', true, !!me)
  const { send, notice, busy } = useSend()
  if (!me) return <SignIn />
  if (!q.data) return q.fallback
  return (
    <>
      <Title title={w('Notifications')}>
        <button
          disabled={busy || !q.data.some((a) => !a.seen)}
          className="outline"
          onClick={() => void send('notices', {})}
        >
          Mark all read
        </button>
      </Title>
      {notice}
      <div className="panel stack">
        {q.data.length ? (
          q.data.map((a) => (
            <Link to={a.path} key={a.id} className="row wrap spread">
              <div>
                <p>
                  <b>{a.name}</b> {a.event}
                </p>
                <small>{new Date(a.created).toLocaleString()}</small>
              </div>
              {!a.seen && <span className="chip">New</span>}
              <ChevronRight size={17} />
            </Link>
          ))
        ) : (
          <p>No activity yet.</p>
        )}
      </div>
    </>
  )
}
export function Directory() {
  const { id } = useParams()
  const { me } = useDesk()
  const [filter, set] = useState('')
  const people = useLoad<Person[]>('people', false, !id)
  const one = useLoad<Person>('people/' + id, false, !!id)
  const skills = useLoad<Offer[]>('listings', false, !!id)
  if (!id)
    return (
      <>
        <Title title="Member directory" description="Only members who choose to appear are listed here." />
        <label>
          Find a member
          <input type="search" value={filter} onChange={(e) => set(e.target.value)} />
        </label>
        {!people.data ? (
          people.fallback
        ) : (
          <div className="cards">
            {!people.data.length && <p className="panel">No listed members yet.</p>}
            {people.data
              .filter((p) => p.name.toLowerCase().includes(filter.trim().toLowerCase()))
              .map((p) => (
                <Link key={p.id} to={'/people/' + p.id} className="panel card-link stack">
                  <h2>{p.name}</h2>
                  <small>{p.role}</small>
                  <p>{p.bio}</p>
                </Link>
              ))}
          </div>
        )}
      </>
    )
  if (!one.data) return one.fallback
  const p = one.data
  return (
    <>
      <Title title={p.name} back={['/people', 'Member directory']} />
      <section className="panel stack">
        <div className="row wrap">
          <Avatar person={p} size={68} />
          {p.role}
          {p.verified && <span className="chip">Verified</span>}
        </div>
        <p>{p.bio}</p>
        {me?.id === id ? (
          <Link to="/profile" className="link">
            Edit my profile
          </Link>
        ) : p.allowMessages ? (
          <Link className="link" to={'/messages/' + id}>
            Message
          </Link>
        ) : (
          <small>New direct messages are closed.</small>
        )}
      </section>
      {!skills.data
        ? skills.fallback
        : skills.data
            .filter((x) => x.author.id === id)
            .map((x) => (
              <article key={x.id} className="panel stack">
                <h2>{x.title}</h2>
                <p>{x.description}</p>
                <small>
                  {x.kind === 'teach' ? 'Offering' : 'Learning'} · {x.level}
                </small>
                {x.kind === 'teach' && !x.mine && (
                  <Link to={'/book-session?skill=' + x.id} className="link">
                    View session
                  </Link>
                )}
              </article>
            ))}
    </>
  )
}
