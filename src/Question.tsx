import type { ReactNode } from 'react'
import { ArrowRight } from 'lucide-react'
import { tr, type Check, type Lang } from '../shared/course'
export function Question({
  problem,
  l,
  submit,
  busy,
  children,
}: {
  problem: Check
  l: Lang
  submit: (choice: number, value: number) => void
  busy: boolean
  children?: ReactNode
}) {
  const t = tr(l)
  return (
    <form
      className="question"
      onSubmit={(e) => {
        e.preventDefault()
        const data = new FormData(e.currentTarget)
        submit(Number(data.get('choice')), Number(data.get('value')))
      }}
    >
      <fieldset>
        <legend>{problem.question}</legend>
        <code>{problem.input}</code>
        {problem.options.map((opt, i) => (
          <label key={i}>
            <input type="radio" name="choice" required value={i} />
            {opt}
          </label>
        ))}
      </fieldset>
      <label>
        {t('Your answer', 'आपका उत्तर', 'तुमचे उत्तर')}
        <input type="number" name="value" required min="-99999" max="99999" />
      </label>
      {children}
      <button className="primary full" disabled={busy}>
        {t('Check answer', 'उत्तर जाँचें', 'उत्तर तपासा')}
        <ArrowRight size={17} />
      </button>
    </form>
  )
}
