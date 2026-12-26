import { useState } from 'react'
import { tr, type Lang, type Concept, type Probe } from '../shared/course'
import { Lab } from './Lab'

export function Example({ id, l, showCounter }: { id: Concept; l: Lang; showCounter?: Probe }) {
  const t = tr(l)
  const [n, setN] = useState(3)
  const [clicks, setClicks] = useState(0)
  if (id === 'pair' || id === 'sort' || id === 'binary')
    return <Lab l={l} algorithm={id} showCounter={showCounter} />
  const numbers = Array.from({ length: n }, (_, i) => i)
  const list = [2, 3, 6, 7, 10, 12].slice(0, n)
  const code = {
    range: `list(range(${n}))`,
    lists: `a = [${list.join(', ')}]\na[-2]`,
    loops: `total = 0\nfor x in [${list.join(', ')}]:\n    total += x`,
    html: `${n} × <button type="button">…</button>\n1 × <div>…</div>`,
    css: `box-sizing: content-box;\nwidth: 72px; padding: ${n * 4}px;\nborder: 3px solid;`,
    events: `let count = 0\nbutton.addEventListener("click", () => { count += ${n} })`,
  }[id]
  const result = {
    range: '[' + numbers.join(', ') + ']',
    lists: 'a[' + (n - 2) + '] = ' + list[n - 2],
    loops: list.join(' + ') + ' = ' + list.reduce((a, b) => a + b, 0),
    html: 'Tab · ' + numbers.map((i) => i + 1).join(' → '),
    css: '72 + 2 × (' + n * 4 + ' + 3) = ' + (78 + n * 8) + 'px',
    events: 'count = ' + clicks + ' × ' + n + ' = ' + clicks * n,
  }[id]
  return (
    <section className="lab example">
      <h2>{t('Try it', 'आज़माएँ', 'करून पहा')}</h2>
      <pre>
        <code>{code}</code>
      </pre>
      <label>
        {t('Change input', 'इनपुट बदलें', 'इनपुट बदला')} · {n}
        <input
          type="range"
          min="2"
          max="6"
          value={n}
          onChange={(e) => {
            setN(e.target.valueAsNumber)
            setClicks(0)
          }}
        />
      </label>
      {id === 'events' && (
        <button className="play" onClick={() => setClicks((c) => c + 1)}>
          +{n}
        </button>
      )}
      {id === 'html' && (
        <div className="row flex-wrap">
          {numbers.map((i) => (
            <button className="play" key={i} onClick={() => setClicks(i + 1)} aria-pressed={clicks === i + 1}>
              {i + 1}
            </button>
          ))}
          <div>&lt;div&gt;</div>
        </div>
      )}
      {id === 'css' && (
        <div className="box" style={{ padding: n * 4 }}>
          <div>72px</div>
        </div>
      )}
      <output>{result}</output>
    </section>
  )
}
