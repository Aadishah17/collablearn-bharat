import { useEffect, useState } from 'react'
import {
  ChevronRight,
  FlaskConical,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  StepForward,
  TriangleAlert,
} from 'lucide-react'
import { counter, example, parseArray, parseInteger, trace, type Algorithm, type Frame } from '../shared/trace'
import { tr, type Lang, type Probe } from '../shared/course'

function describe(f: Frame, algorithm: Algorithm, target: number, l: Lang) {
  const t = tr(l)
  const { left, right, mid, values: v, action, witness } = f
  if (action === 'done')
    return t(
      'Sorted. Every adjacent pair is in order.',
      'पूरा हुआ। हर जोड़ी सही क्रम में है।',
      'पूर्ण झाले. शेजारच्या सर्व जोड्या योग्य क्रमात आहेत.',
    )
  if (action === 'miss') {
    if (!witness)
      return t('The search ended. No match exists.', 'खोज पूरी हुई। कोई मेल नहीं मिला।', 'शोध संपला. उत्तर सापडले नाही.')
    const missed = witness.map((i) => v[i]).join(' + ') + ' = ' + target
    return t('Search failed. It missed ', 'खोज असफल रही। यह छूट गया — ', 'शोध अयशस्वी झाला. हे उत्तर सुटले — ') + missed
  }
  if (algorithm === 'sort')
    return (
      v[left] +
      (action === 'swap' ? ' > ' : ' ≤ ') +
      v[right] +
      ' · ' +
      (action === 'swap' ? t('Swap this pair', 'जोड़ी बदलें', 'जागा बदला') : t('Keep this pair', 'क्रम रखें', 'क्रम ठेवा'))
    )
  const value =
    mid === undefined ? v[left] + ' + ' + v[right] + ' = ' + (v[left] + v[right]) : 'A[' + mid + '] = ' + v[mid]
  if (action === 'found') return value + ' · ' + t('Match found', 'मिल गया', 'उत्तर सापडले')
  const move = action === 'left' ? 'L → ' + ((mid ?? left) + 1) : 'R → ' + ((mid ?? right) - 1)
  return value + (action === 'left' ? ' < ' : ' > ') + target + ' · ' + move
}

export function Lab({ algorithm, l, showCounter }: { algorithm: Algorithm; l: Lang; showCounter?: Probe }) {
  const t = tr(l)
  const [input, setInput] = useState(
    showCounter ? counter[showCounter === 'pointer' ? 'pointer' : algorithm] : example[algorithm],
  )
  const [index, setIndex] = useState(0)
  const [running, setRunning] = useState(Boolean(showCounter))
  const [invalid, setInvalid] = useState(false)
  const frames = trace(algorithm, input.values, input.target)
  const f = frames[index]
  const last = index === frames.length - 1
  const unsorted = algorithm !== 'sort' && input.values.some((v, i, a) => i && v < a[i - 1])
  useEffect(() => {
    if (!running) return
    const timer = setTimeout(() => {
      // Pause on the exact state described by the one-pass counterexample.
      if (index + 2 >= frames.length || (input === counter.sort && index + 2 === input.values.length))
        setRunning(false)
      if (!last) setIndex(index + 1)
    }, 850)
    return () => clearTimeout(timer)
  }, [running, index, last, frames.length, input])
  function reset(data = input) {
    setRunning(false)
    setInput(data)
    setIndex(0)
    setInvalid(false)
  }
  const invariant =
    algorithm === 'sort'
      ? t(
          'After each pass, the largest remaining value is fixed at the right.',
          'हर दौर में सबसे बड़ा बचा मान दाईं ओर तय होता है।',
          'प्रत्येक फेरीनंतर उरलेली सर्वात मोठी संख्या उजवीकडे स्थिर होते.',
        )
      : algorithm === 'pair'
        ? t(
            'If a pair exists, both values stay between L and R, inclusive.',
            'जोड़ी मौजूद है तो दोनों मान L और R के बीच रहते हैं, सिरों सहित।',
            'जोडी असल्यास दोन्ही संख्या L आणि R यांच्या दरम्यान किंवा टोकांवर राहतात.',
          )
        : t(
            'If the target exists, it stays inside the closed interval [L, R].',
            'लक्ष्य मौजूद है तो [L, R] में रहता है।',
            'लक्ष्य अस्तित्वात असल्यास ते [L, R] मध्ये राहते.',
          )
  return (
    <section className="lab" aria-label={t('Interactive lab', 'प्रयोगशाला', 'प्रयोगशाळा')}>
      <div className="row spread">
        <span className="row lab-title">
          <FlaskConical size={18} />
          {t('Interactive lab', 'प्रयोगशाला', 'प्रयोगशाळा')}
        </span>
        {algorithm !== 'sort' && (
          <span className="target">
            {t('Target', 'लक्ष्य', 'लक्ष्य')} <b>{input.target}</b>
          </span>
        )}
      </div>
      <div
        className="tape"
        tabIndex={0}
        role="group"
        aria-label={t('Array state', 'array की स्थिति', 'array ची स्थिती')}
      >
        <ol className={'array' + (f.values.some((n) => n < -99 || n > 99) ? ' wide-values' : '')}>
          {f.values.map((v, i) => {
            const pointers =
              f.action === 'miss'
                ? []
                : [i === f.left ? 'L' : '', i === f.mid ? 'M' : '', i === f.right ? 'R' : ''].filter(Boolean)
            const active = f.action === 'miss' ? f.witness?.includes(i) : pointers.length > 0
            const correct =
              (f.sortedFrom !== undefined && i >= f.sortedFrom) ||
              (f.action === 'found' && (f.mid === undefined ? active : i === f.mid))
            const dim = algorithm !== 'sort' && !active && (i < f.left || i > f.right)
            return (
              <li
                key={i}
                className={correct ? 'correct' : active ? (i === f.left ? 'left' : 'right') : dim ? 'dim' : ''}
              >
                <small>{pointers.join('·') || (f.witness?.includes(i) ? '!' : '')}</small>
                <strong>{v}</strong>
                <span>{i}</span>
              </li>
            )
          })}
        </ol>
      </div>
      <div aria-live={running ? 'off' : 'polite'} className="comparison">
        {describe(f, algorithm, input.target, l)}
      </div>
      <div className="row controls">
        <button
          className="play"
          disabled={frames.length === 1}
          onClick={() => {
            if (last) setIndex(0)
            setRunning(!running)
          }}
        >
          {running ? <Pause /> : <Play />}
          {running ? t('Pause', 'रोकें', 'थांबा') : t('Run', 'चलाएँ', 'चालवा')}
        </button>
        <button disabled={last || running} onClick={() => setIndex((i) => i + 1)}>
          <StepForward />
          {t('Step', 'अगला', 'पुढे')}
        </button>
        <button
          className="icon"
          aria-label={t('Restart', 'फिर शुरू करें', 'पुन्हा सुरू करा')}
          title={t('Restart', 'फिर शुरू करें', 'पुन्हा सुरू करा')}
          onClick={() => reset()}
        >
          <RotateCcw />
        </button>
        <span className="step-count">
          {index + 1} / {frames.length}
        </span>
      </div>
      {unsorted ? (
        <p className="warning row">
          <TriangleAlert size={17} />
          {t(
            'Unsorted input. Eliminating values can hide a solution.',
            'क्रम गलत है। मान हटाने से हल छूट सकता है।',
            'क्रम चुकला आहे. संख्या वगळल्यास उत्तर सुटू शकते.',
          )}
        </p>
      ) : (
        <p className="invariant">{invariant}</p>
      )}
      <div className="lab-bottom">
        {algorithm === 'pair' && (
          <button
            className="lab-link"
            onClick={() => {
              reset(counter.pair)
              setRunning(true)
            }}
          >
            {t('Show counterexample', 'प्रतिउदाहरण देखें', 'प्रतिउदाहरण पहा')} <ChevronRight size={15} />
          </button>
        )}
        {unsorted && (
          <button
            className="lab-link"
            onClick={() => reset({ ...input, values: [...input.values].sort((a, b) => a - b) })}
          >
            {t('Sort & restart', 'क्रम में लगाएँ', 'क्रम लावून पुन्हा सुरू करा')}
          </button>
        )}
        <details key={JSON.stringify(input)}>
          <summary>
            <SlidersHorizontal size={15} />
            {t('Custom input', 'इनपुट बदलें', 'इनपुट बदला')}
          </summary>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              const data = new FormData(e.currentTarget)
              const values = parseArray(String(data.get('values')))
              const target = algorithm === 'sort' ? 0 : parseInteger(String(data.get('target')), 1998)
              if (!values || target === null) {
                setInvalid(true)
                return
              }
              reset({ values, target })
              e.currentTarget.closest('details')?.removeAttribute('open')
            }}
          >
            <label>
              Array
              <input name="values" maxLength={70} required defaultValue={input.values.join(', ')} />
            </label>
            {algorithm !== 'sort' && (
              <label>
                {t('Target', 'लक्ष्य', 'लक्ष्य')}
                <input inputMode="numeric" name="target" required defaultValue={input.target} />
              </label>
            )}
            <button className="play">{t('Apply', 'लागू करें', 'लागू करा')}</button>
            {invalid && (
              <p role="alert">
                {t(
                  'Enter 2–10 integers from −999 to 999 separated by commas.',
                  '−999 से 999 तक के 2–10 पूर्णांक कॉमा से अलग करके लिखें।',
                  '−999 ते 999 मधील 2–10 पूर्णांक स्वल्पविरामाने वेगळे करा.',
                )}
                {algorithm !== 'sort' &&
                  t(' Target range −1998 to 1998.', ' लक्ष्य −1998 से 1998 तक रखें।', ' लक्ष्य −1998 ते 1998 दरम्यान ठेवा.')}
              </p>
            )}
          </form>
        </details>
      </div>
    </section>
  )
}
