import { useEffect } from 'react'
import { Download } from 'lucide-react'
import { languages, names, tr } from '../shared/course'
import { Brand, Mode, preferredLanguage, Theme, usePageLanguage } from './Setup'

export function Walkthrough() {
  const l = preferredLanguage()
  const t = tr(l)
  const title = t('Two pointers, explained in Marathi')
  usePageLanguage(l)
  useEffect(() => {
    document.title = title + ' · CollabLearn Bharat'
  }, [title])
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
        {t('2:42 · Synthetic examples and demo feedback. English narration with captions in 11 languages.')}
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
          {t('Start learning')}
        </a>
        <a
          className="link"
          href="https://github.com/Aadishah17/collablearn-bharat/releases/tag/classroom-language-review"
        >
          <Download size={17} />
          {t('Download video and captions')}
        </a>
      </div>
    </main>
  )
}
