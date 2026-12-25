import { useRef, useState } from 'react'
import { BookOpenCheck, FileText, ScanLine, Upload } from 'lucide-react'
import { tr, passages, type Lang, type RecallCard } from '../shared/course'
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
      <h3>{t('Complete the sentence', 'वाक्य पूरा करें', 'वाक्य पूर्ण करा')}</h3>
      <p>{card.excerpt.replaceAll(card.gap, '_____')}</p>
      <label>
        {t('Missing term', 'छूटा हुआ शब्द', 'गाळलेला शब्द')}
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
        {t('Check recall', 'याददाश्त जाँचें', 'उत्तर तपासा')}
      </button>
      {correct !== undefined && (
        <div className={correct ? 'affirm' : 'gap'} role="status">
          <b>
            {correct
              ? t('Exact match', 'सही मेल', 'अचूक उत्तर')
              : t('Review the source', 'मूल पाठ देखें', 'मूळ मजकूर वाचा')}
          </b>
          <blockquote>{card.excerpt}</blockquote>
        </div>
      )}
      <button className="link" type="button" onClick={locate}>
        <FileText size={16} />
        {t('Passage', 'अंश', 'उतारा')} {card.passage}
      </button>
    </form>
  )
}

export function Notes({ l, demo }: { l: Lang; demo: boolean }) {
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
        const at = start + line.indexOf(card.excerpt)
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
      <h1>{t('Study notes', 'अध्ययन नोट्स', 'अभ्यासाच्या नोंदी')}</h1>
      <div className="columns notes">
        <section className="panel stack">
          <h2>{t('Bring your own material', 'अपनी सामग्री लाएँ', 'स्वतःचा मजकूर वापरा')}</h2>
          <p>
            {t(
              'Paste a few sentences or import a short file. Review the text before making cards. Edits clear previous cards.',
              'कुछ वाक्य लिखें या छोटी फ़ाइल दें। कार्ड बनाने से पहले पाठ जाँचें। बदलाव से पुराने कार्ड हटेंगे।',
              'काही वाक्ये पेस्ट करा किंवा छोटी फाईल द्या. कार्ड बनवण्यापूर्वी मजकूर तपासा. बदल केल्यास जुनी कार्डे हटतील.',
            )}
          </p>
          <label>
            {t('Source text', 'मूल पाठ', 'मूळ मजकूर')}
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
          {text.length > 0 && (
            <small>
              {t(
                'Another file will be added below your text.',
                'अगली फ़ाइल का पाठ नीचे जोड़ा जाएगा।',
                'पुढील फाईलचा मजकूर खाली जोडला जाईल.',
              )}
            </small>
          )}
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
              ? t(
                  'Allow local text processing. Nothing is sent to Sarvam.',
                  'स्थानीय पाठ प्रोसेसिंग की अनुमति दें। Sarvam को कुछ नहीं भेजा जाता।',
                  'स्थानिक मजकूर प्रक्रियेस परवानगी द्या. Sarvam ला काहीही पाठवले जात नाही.',
                )
              : t(
                  'Allow file processing and send reviewed text to Sarvam to make cards. Use synthetic notes only.',
                  'फ़ाइल पढ़ने और कार्ड बनाने के लिए जाँचा हुआ पाठ Sarvam को भेजने की अनुमति दें। केवल काल्पनिक उदाहरण दें।',
                  'फाईल वाचण्यास व कार्ड बनवण्यासाठी तपासलेला मजकूर Sarvam ला पाठवण्यास परवानगी द्या. फक्त काल्पनिक मजकूर वापरा.',
                )}
          </label>
          <label className="secondary file">
            <Upload size={16} />
            {t('Import text file', 'पाठ फ़ाइल चुनें', 'मजकूर फाईल निवडा')}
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
              <summary>{t('Read a PNG scan', 'PNG स्कैन पढ़ें', 'PNG स्कॅन वाचा')} · ≤ 2 MB</summary>
              <p className="mt-2">
                {t(
                  'One page in your study language. Document AI retains files and results for 45 days by default. Cancel stops waiting, but a submitted job may still run.',
                  'अपनी भाषा का एक पृष्ठ। Document AI सामान्यतः फ़ाइल और परिणाम 45 दिन रखता है। रद्द करने पर भी भेजा हुआ काम चल सकता है।',
                  'तुमच्या भाषेतील एक पान. Document AI साधारणतः फाईल व निकाल 45 दिवस ठेवते. रद्द केले तरी पाठवलेले काम सुरू राहू शकते.',
                )}
              </p>
              <label className="row consent">
                <input
                  type="checkbox"
                  disabled={!consent || task.busy}
                  checked={scan}
                  onChange={(e) => setScan(e.target.checked)}
                />
                {t(
                  'Send this synthetic scan to Sarvam and use API credits.',
                  'यह काल्पनिक स्कैन Sarvam को भेजें और API क्रेडिट का उपयोग करें।',
                  'हा काल्पनिक स्कॅन Sarvam ला पाठवा व API क्रेडिट वापरा.',
                )}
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
            {t('Make practice cards', 'अभ्यास कार्ड बनाएँ', 'सरावाची कार्डे बनवा')}
          </button>
          <Status task={task} l={l} />
          <small>
            {t(
              '12–6,000 characters. Notes are not saved. Leaving this page clears them.',
              '12–6,000 अक्षर। नोट्स सहेजे नहीं जाते। पृष्ठ बदलने पर हट जाते हैं।',
              '12–6,000 अक्षरे. नोंदी जतन केल्या जात नाहीत. पान सोडल्यावर त्या हटतात.',
            )}
          </small>
        </section>
        <section className="panel stack">
          <h2>{t('Recall from the source', 'मूल पाठ से अभ्यास', 'मूळ मजकुरावरून सराव')}</h2>
          {cards.length > 0 && (
            <details className="study-guide">
              <summary>{t('Study the key terms', 'मुख्य शब्द समझें', 'महत्त्वाचे शब्द समजून घ्या')}</summary>
              <p>
                {t(
                  'Explain each highlighted term in context. Close the guide and recall it from memory.',
                  'हर शब्द का अर्थ अपने शब्दों में बताएँ। फिर गाइड बंद करके अभ्यास करें।',
                  'ठळक शब्दांचा संदर्भासह अर्थ सांगा. नंतर मार्गदर्शक बंद करून सराव करा.',
                )}
              </p>
              {cards.map((card, i) => {
                const at = card.excerpt.indexOf(card.gap)
                return (
                  <div key={i}>
                    <p>
                      {card.excerpt.slice(0, at)}
                      <mark>{card.gap}</mark>
                      {card.excerpt.slice(at + card.gap.length)}
                    </p>
                    <button className="link" type="button" onClick={() => locate(card)}>
                      {t('Go to passage', 'अंश देखें', 'उतारा पहा')} {card.passage}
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
                'कार्ड में आपके नोट्स की पंक्तियाँ होंगी। रिक्त स्थान भरें और मूल पाठ से मिलाएँ।',
                'कार्डवर तुमच्या नोंदींमधील वाक्ये असतील. रिकाम्या जागा भरा आणि उत्तर मूळ उताऱ्याशी तपासा.',
              )}
            </p>
          )}
        </section>
      </div>
    </section>
  )
}
