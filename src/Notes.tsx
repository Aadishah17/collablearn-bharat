import { UseSource } from './UseSource'
import { useRef, useState } from 'react'
import { BookOpenCheck, FileText, ScanLine, Upload } from 'lucide-react'
import { tr, passages, termParts, type Lang, type RecallCard } from '../shared/course'
import { api, Status, useAction } from './api'

function Recall({ card, l, locate }: { card: RecallCard; l: Lang; locate: () => void }) {
  const [answer, setAnswer] = useState('')
  const [correct, setCorrect] = useState<boolean>()
  const t = tr(l)
  return (
    <form
      className="stack recall"
      onSubmit={(e) => {
        e.preventDefault()
        setCorrect(answer.trim().normalize() === card.gap.normalize())
      }}
    >
      <h3>{t('Complete the sentence')}</h3>
      <p>{termParts(card.excerpt, card.gap).join('_____')}</p>
      <label>
        {t('Missing term')}
        <input
          value={answer}
          onChange={(e) => {
            setAnswer(e.target.value)
            setCorrect(undefined)
          }}
          maxLength={80}
          required
          autoComplete="off"
        />
      </label>
      <button className="secondary" disabled={!answer.trim()}>
        {t('Check recall')}
      </button>
      {correct !== undefined && (
        <div className={correct ? 'affirm' : 'gap'} role="status">
          <b>{correct ? t('Exact match') : t('Review the source')}</b>
          <blockquote>{card.excerpt}</blockquote>
        </div>
      )}
      <button className="link" type="button" onClick={locate}>
        <FileText size={16} />
        {t('Passage')} {card.passage}
      </button>
    </form>
  )
}

export function Notes({ l, demo, canStore }: { l: Lang; demo: boolean; canStore: boolean }) {
  const t = tr(l)
  const [text, setText] = useState('')
  const [consent, setConsent] = useState(false)
  const [scan, setScan] = useState(false)
  const [cards, setCards] = useState<RecallCard[]>([])
  const ref = useRef<HTMLTextAreaElement>(null)
  const task = useAction()
  const update = (value: string) => {
    setCards([])
    setText(value)
  }
  function locate(card: RecallCard) {
    let offset = 0
    for (const [i, line] of passages(text).entries()) {
      const start = text.indexOf(line, offset)
      if (card.passage === i + 1) {
        const at = start + termParts(line, card.excerpt)[0].length
        const field = ref.current!
        field.focus()
        field.setSelectionRange(at, at + card.excerpt.length)
        field.scrollIntoView({ block: 'center' })
        return
      }
      offset = start + line.length
    }
  }
  function upload(file: File, image: boolean) {
    void task.run(async (signal) => {
      const format = image ? 'image/png' : 'text/plain'
      if (!file.name.toLowerCase().endsWith(image ? '.png' : '.txt') || (file.type && file.type !== format))
        throw Error('extraction')
      if (file.size > (image ? 2 * 1024 * 1024 : 16384)) throw Error('large')
      const imported = await api<{ text: string }>(
        'extract',
        file.slice(0, file.size, format),
        signal,
        image ? 'scan' : true,
      )
      const appended = text.trim() ? text + '\n\n' + imported.text : imported.text
      if (appended.length > 6000) throw Error('large')
      update(appended)
    })
  }
  return (
    <section>
      <h1>{t('Study notes')}</h1>
      <div className="columns notes">
        <section className="panel stack">
          <h2>{t('Bring your own material')}</h2>
          <p>
            {t(
              'Paste a few sentences or import a short file. Review the text before making cards. Edits clear previous cards.',
            )}
          </p>
          <label>
            {t('Source text')}
            <textarea
              className="mt-2"
              ref={ref}
              value={text}
              disabled={task.busy}
              onChange={(e) => update(e.target.value)}
              maxLength={6000}
              rows={7}
            />
          </label>
          <small>{text.length} / 6000 · UTF-8 .txt ≤ 16 KB</small>
          {text.length > 0 && <small>{t('Another file will be added below your text.')}</small>}
          <label className="row consent">
            <input
              type="checkbox"
              checked={consent}
              disabled={task.busy}
              onChange={(e) => {
                setConsent(e.target.checked)
                if (!e.target.checked) setScan(false)
              }}
            />
            {demo
              ? t('Allow local text processing. Nothing is sent to Sarvam.')
              : t(
                  'Allow file processing and send reviewed text to Sarvam to make cards. Use synthetic notes only.',
                )}
          </label>
          <label className="secondary file">
            <Upload size={16} />
            {t('Import text file')}
            <input
              type="file"
              accept=".txt,text/plain"
              disabled={!consent || task.busy}
              onChange={(e) => {
                const file = e.target.files?.[0]
                e.target.value = ''
                if (file) upload(file, false)
              }}
            />
          </label>
          {!demo && (
            <details>
              <summary>{t('Read a PNG scan')} · ≤ 2 MB</summary>
              <p className="mt-2">
                {t(
                  'One page in your study language. Document AI retains files and results for 45 days by default. Cancel stops waiting, but a submitted job may still run.',
                )}
              </p>
              <label className="row consent">
                <input
                  type="checkbox"
                  disabled={!consent || task.busy}
                  checked={scan}
                  onChange={(e) => setScan(e.target.checked)}
                />
                {t('Send this synthetic scan to Sarvam and use API credits.')}
              </label>
              <label className="secondary file">
                <ScanLine size={18} />
                PNG
                <input
                  type="file"
                  accept="image/png"
                  disabled={!consent || !scan || task.busy}
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    e.target.value = ''
                    if (file) upload(file, true)
                  }}
                />
              </label>
            </details>
          )}
          <button
            className="primary"
            disabled={!consent || task.busy || text.trim().length < 12}
            onClick={() => {
              void task.run(async (signal) => setCards(await api<RecallCard[]>('notes', { text }, signal, true)))
            }}
          >
            <BookOpenCheck size={19} />
            {t('Make practice cards')}
          </button>
          <Status task={task} l={l} />
          <small>{t('12–6,000 characters. Notes are not saved. Leaving this page clears them.')}</small>
          {canStore && text.trim().length >= 3 && (
            <UseSource l={l} title={t('Study notes')} text={text} kind="note" />
          )}
        </section>
        <section className="panel stack">
          <h2>{t('Recall from the source')}</h2>
          {cards.length > 0 && (
            <details className="study-guide">
              <summary>{t('Study the key terms')}</summary>
              <p>{t('Explain each highlighted term in context. Close the guide and recall it from memory.')}</p>
              {cards.map((card, i) => {
                const at = termParts(card.excerpt, card.gap)[0].length
                return (
                  <div key={i}>
                    <p>
                      {card.excerpt.slice(0, at)}
                      <mark>{card.gap}</mark>
                      {card.excerpt.slice(at + card.gap.length)}
                    </p>
                    <button className="link" type="button" onClick={() => locate(card)}>
                      {t('Go to passage')} {card.passage}
                    </button>
                  </div>
                )
              })}
            </details>
          )}
          {cards.length ? (
            cards.map((card, i) => (
              <Recall key={card.excerpt + card.gap + i} card={card} l={l} locate={() => locate(card)} />
            ))
          ) : (
            <p className="muted">
              {t(
                'Cards will quote your notes. Fill in each blank, then compare your answer to the exact passage.',
              )}
            </p>
          )}
        </section>
      </div>
    </section>
  )
}
