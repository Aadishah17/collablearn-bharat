import { useState } from 'react'
import { useNavigate } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import type { Lang } from '../../shared/course'
import type { Book, SourceDraft } from '../../shared/notebook'
import { api, Status, useAction } from '../api'
import { words, useStorageConsent } from './shared'
export default function Save({ l, draft }: { l: Lang; draft: SourceDraft }) {
  const w = words(l)
  const task = useAction()
  const consent = useStorageConsent(l)
  const navigate = useNavigate()
  const [id, set] = useState('')
  const [title, rename] = useState(draft.title.slice(0, 96))
  const [value, allow] = useState('')
  const books = useQuery({
    queryKey: ['hub', 'import-list'],
    queryFn: ({ signal }) => api<Book[]>('hub/books', undefined, signal),
    retry: false,
    gcTime: 0,
  })
  const current = JSON.stringify([id, title, draft.text])
  const agreed = value === current
  return (
    <form
      className="stack panel import-book"
      onSubmit={(e) => {
        e.preventDefault()
        if (!agreed || task.busy) return
        void task.run(async (signal) => {
          const source = { ...draft, title }
          const target = id ? 'hub/books/' + id + '/sources' : 'hub/books'
          const record = await api<{ id: string }>(
            target,
            id ? source : { title, language: l, source },
            signal,
            true,
          )
          if (!signal.aborted) void navigate('/notebooks/' + (id || record.id))
        })
      }}
    >
      <label>
        {w('My notebooks')}
        <select value={id} disabled={task.busy || books.isPending} onChange={(e) => set(e.target.value)}>
          <option value="">{w('New notebook')}</option>
          {books.data?.map((b) => (
            <option value={b.id} key={b.id} disabled={b.sourceCount >= 10}>
              {b.title}
            </option>
          ))}
        </select>
      </label>
      {books.isError && (
        <button className="link" type="button" onClick={() => void books.refetch()}>
          {w('My notebooks')} ↻
        </button>
      )}
      <label>
        {w('Source title')}
        <input
          required
          maxLength={96}
          value={title}
          disabled={task.busy}
          onChange={(e) => rename(e.target.value)}
        />
      </label>
      <label className="row consent">
        <input
          type="checkbox"
          checked={agreed}
          disabled={task.busy}
          onChange={(e) => allow(e.target.checked ? current : '')}
        />
        {consent}
      </label>
      <button className="primary" disabled={task.busy || !agreed || !title.trim() || books.isPending}>
        {w('Save source')}
      </button>
      <Status l={l} task={task} />
    </form>
  )
}
