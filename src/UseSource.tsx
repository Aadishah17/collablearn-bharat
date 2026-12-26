import { lazy, Suspense, useState } from 'react'
import { NotebookPen } from 'lucide-react'
import { tr, type Lang } from '../shared/course'
import type { SourceDraft } from '../shared/notebook'
import { label } from './campus/labels'

const Save = lazy(() => import('./notebook/Save'))
export function UseSource({ l, ...draft }: SourceDraft & { l: Lang }) {
  const [open, set] = useState(false)
  if (draft.text.trim().length < 3) return null
  return (
    <div>
      <button type="button" className="link" aria-expanded={open} onClick={() => set(!open)}>
        <NotebookPen size={17} />
        {label(l, 'Use as source')}
      </button>
      {open && (
        <Suspense fallback={<small role="status">{tr(l)('Working…')}</small>}>
          <Save l={l} draft={draft} />
        </Suspense>
      )}
    </div>
  )
}
