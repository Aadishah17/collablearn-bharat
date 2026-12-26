import { useState, type ReactNode } from 'react'
import { ArrowRight } from 'lucide-react'
import { tr, type Check, type Lang } from '../shared/course'
import { parseInteger } from '../shared/trace'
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
  const [invalid, setInvalid] = useState(false)
  return (
    <form
      className="question"
      onSubmit={(e) => {
        e.preventDefault()
        const data = new FormData(e.currentTarget)
        const value = parseInteger(String(data.get('value')), 99999)
        if (value === null) {
          setInvalid(true)
          return
        }
        submit(Number(data.get('choice')), value)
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
        <input
          name="value"
          inputMode="numeric"
          required
          autoComplete="off"
          aria-invalid={invalid}
          onChange={() => setInvalid(false)}
        />
      </label>
      {invalid && (
        <p role="alert" className="status error">
          {t(
            'Enter a whole number from −99999 to 99999.',
            '−99999 से 99999 तक का पूर्णांक लिखें।',
            '−99999 ते 99999 मधील पूर्णांक लिहा.',
          )}
        </p>
      )}
      {children}
      <button className="primary full" disabled={busy}>
        {t('Check answer', 'उत्तर जाँचें', 'उत्तर तपासा')}
        <ArrowRight size={17} />
      </button>
    </form>
  )
}
