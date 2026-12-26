import { useEffect } from 'react'
import { Download } from 'lucide-react'
import { languages, names, tr } from '../shared/course'
import { Brand, Mode, preferredLanguage, Theme } from './Setup'

export function Walkthrough() {
  const l = preferredLanguage()
  const t = tr(l)
  const title = t('Two pointers, explained in Marathi', 'दो पॉइंटर्स का मराठी में डेमो', 'दोन पॉइंटर्सचा मराठीतला धडा')
  useEffect(() => {
    document.documentElement.lang = l
    document.title = title + ' · CollabLearn Bharat'
  }, [l, title])
  return (
    <main className="walkthrough">
      <header className="row spread">
        <Brand />
        <div className="row">
          <Mode mode="demo" l={l} />
          <Theme l={l} />
        </div>
      </header>
      <h1>{title}</h1>
      <p className="muted">
        {t(
          '2:42 · Synthetic examples and demo feedback. English narration with English, Hindi and Marathi captions.',
          '2:42 · काल्पनिक उदाहरण व डेमो फ़ीडबैक। अंग्रेज़ी आवाज़ और अंग्रेज़ी, हिन्दी व मराठी सबटाइटल।',
          '2:42 · काल्पनिक उदाहरणे व डेमो अभिप्राय. इंग्रजी निवेदन आणि इंग्रजी, हिन्दी व मराठी उपशीर्षके.',
        )}
      </p>
      <video controls playsInline preload="metadata" aria-label={title} src="/walkthrough/classroom.mp4">
        {languages.map((lang) => (
          <track
            key={lang}
            default={lang === l}
            kind="captions"
            src={'/walkthrough/' + lang + '.vtt'}
            srcLang={lang}
            label={names[lang]}
          />
        ))}
      </video>
      <div className="row spread flex-wrap">
        <a className="primary" href={'/?lang=' + l}>
          {t('Start learning', 'सीखना शुरू करें', 'शिकायला सुरुवात करा')}
        </a>
        <a className="link" href="https://github.com/Aadishah17/collablearn-bharat/releases/tag/demo-2026-12-26">
          <Download size={17} />
          {t('Download video and captions', 'वीडियो और सबटाइटल डाउनलोड करें', 'व्हिडिओ आणि उपशीर्षके डाउनलोड करा')}
        </a>
      </div>
    </main>
  )
}
