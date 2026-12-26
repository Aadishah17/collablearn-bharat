import { useState } from 'react'
import { ArrowRight, Braces, Check, CirclePlay, Code2, Globe2, Laptop, LockKeyhole, Moon, Sun } from 'lucide-react'
import { languages, names, tr, type Lang, type Profile, type Skill, type State } from '../shared/course'
import { api, Status, useAction } from './api'

export const skillIcons = { dsa: Braces, python: Code2, web: Laptop }
export function preferredLanguage(): Lang {
  const lang = new URLSearchParams(location.search).get('lang')
  return languages.find((l) => l === lang) ?? 'en'
}
export function skillTitles(l: Lang) {
  const t = tr(l)
  return {
    dsa: t('Data structures & algorithms', 'डेटा स्ट्रक्चर और एल्गोरिदम', 'डेटा स्ट्रक्चर्स व अल्गोरिदम'),
    python: 'Python',
    web: t('Web development', 'वेब डेवलपमेंट', 'वेब डेव्हलपमेंट'),
  }
}
export function Brand() {
  return (
    <div className="brand">
      <img src="/mark.svg" alt="" width="39" height="39" />
      <span>
        CollabLearn<small>Bharat</small>
      </span>
    </div>
  )
}
export function Theme({ l }: { l: Lang }) {
  const [dark, setDark] = useState(document.documentElement.dataset.theme === 'dark')
  const label = tr(l)('Dark mode', 'डार्क मोड', 'डार्क मोड')
  return (
    <button
      type="button"
      className="icon"
      title={label}
      aria-label={label}
      aria-pressed={dark}
      onClick={() => {
        const value = dark ? 'light' : 'dark'
        setDark(!dark)
        document.documentElement.dataset.theme = value
        localStorage.setItem('theme', value)
      }}
    >
      {dark ? <Sun /> : <Moon />}
    </button>
  )
}
export function Mode({ mode, l }: { mode: State['mode']; l: Lang }) {
  const t = tr(l)
  return (
    <span className={'mode ' + mode}>
      <i />
      {mode === 'demo'
        ? t('Demo mode', 'डेमो मोड', 'डेमो मोड')
        : t('Sarvam · Live', 'Sarvam · लाइव', 'Sarvam · लाइव्ह')}
    </span>
  )
}
export function Setup({ state, done, cancel }: { state: State; done: () => Promise<void>; cancel?: () => void }) {
  const [p, update] = useState<Profile>(
    state.profile ?? { language: preferredLanguage(), skill: 'dsa', level: 'beginner', goal: 'basics' },
  )
  const task = useAction()
  const [confirm, setConfirm] = useState(false)
  const l = p.language
  const t = tr(l)
  const skills = skillTitles(l)
  return (
    <main className="setup" lang={l}>
      <div className="story">
        <Brand />
        <h1>
          {t('Learn together.', 'साथ सीखें।', 'एकत्र शिका.')}
          <br />
          {t('Think deeper.', 'गहराई से सोचें।', 'खोलवर विचार करा.')}
          <br />
          {t('Learn in your language.', 'अपनी भाषा में सीखें।', 'तुमच्या भाषेत शिका.')}
        </h1>
        <img className="landscape" src="/garden.svg" alt="" />
      </div>
      <div className="setup-right">
        <div className="setup-tools">
          <Mode l={l} mode={state.mode} />
          <Theme l={l} />
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void task.run(async (signal) => {
              await api('profile', p, signal)
              await done()
            })
          }}
        >
          <h2>
            {cancel
              ? t('Edit your plan', 'योजना बदलें', 'योजना बदला')
              : t('Build your learning path', 'सीखने की योजना बनाएँ', 'अभ्यासाची योजना बनवा')}
          </h2>
          <p className="muted">
            {t(
              'Choose a starting point. You can change it anytime.',
              'शुरुआत चुनें। आप इसे कभी भी बदल सकते हैं।',
              'सुरुवात ठरवा. तुम्ही हे कधीही बदलू शकता.',
            )}
          </p>
          <fieldset>
            <legend>
              <span className="flex items-center gap-2">
                <Globe2 size={17} />
                {t('Learning language', 'सीखने की भाषा', 'अभ्यासाची भाषा')}
              </span>
            </legend>
            <div className="languages">
              {languages.map((lang) => (
                <label className="pick" key={lang} lang={lang}>
                  <input
                    type="radio"
                    name="language"
                    value={lang}
                    onChange={() => update({ ...p, language: lang })}
                    checked={l === lang}
                  />
                  {names[lang]}
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>{t('What do you want to learn?', 'आप क्या सीखना चाहते हैं?', 'तुम्हाला काय शिकायचे आहे?')}</legend>
            <div className="skills">
              {(Object.keys(skills) as Skill[]).map((skill) => {
                const Icon = skillIcons[skill]
                return (
                  <label key={skill} className="pick">
                    <input
                      type="radio"
                      name="skill"
                      value={skill}
                      checked={p.skill === skill}
                      onChange={() => update({ ...p, skill })}
                    />
                    <Icon size={21} />
                    <span>
                      {skills[skill]}
                      {skill === 'dsa' ? ' (DSA)' : ''}
                    </span>
                    <i>{p.skill === skill && <Check size={14} />}</i>
                  </label>
                )
              })}
            </div>
          </fieldset>
          <div className="selects">
            <label>
              {t('Current level', 'वर्तमान स्तर', 'सध्याची पातळी')}
              <select
                value={p.level}
                onChange={(e) => update({ ...p, level: e.target.value as Profile['level'] })}
              >
                <option value="beginner">{t('Beginner', 'शुरुआती', 'प्रारंभिक')}</option>
                <option value="intermediate">{t('Intermediate', 'मध्यम', 'मध्यम')}</option>
                <option value="advanced">{t('Advanced', 'उन्नत', 'प्रगत')}</option>
              </select>
            </label>
            <label>
              {t('Study goal', 'लक्ष्य', 'उद्दिष्ट')}
              <select value={p.goal} onChange={(e) => update({ ...p, goal: e.target.value as Profile['goal'] })}>
                <option value="basics">{t('Build foundations', 'बुनियाद बनाएँ', 'पाया मजबूत करा')}</option>
                <option value="interview">{t('Interview prep', 'इंटरव्यू की तैयारी', 'मुलाखतीची तयारी')}</option>
                <option value="practice">{t('Daily practice', 'रोज़ अभ्यास', 'रोजचा सराव')}</option>
              </select>
            </label>
          </div>
          <button className="primary full" disabled={task.busy}>
            {cancel ? t('Save plan', 'सहेजें', 'जतन करा') : t('Start learning', 'सीखना शुरू करें', 'शिकायला सुरुवात करा')}{' '}
            <ArrowRight size={19} />
          </button>
          <Status task={task} l={l} />
          {cancel ? (
            <button type="button" className="link full" onClick={cancel}>
              {t('Cancel', 'रद्द करें', 'रद्द करा')}
            </button>
          ) : (
            <p className="privacy">
              <LockKeyhole size={14} />
              {t(
                'Guest progress stays private on this server for 30 days.',
                'इस सर्वर पर आपकी प्रगति 30 दिनों तक निजी रहेगी।',
                'या सर्व्हरवर तुमची प्रगती 30 दिवस खाजगी राहील.',
              )}
            </p>
          )}
          {!cancel && (
            <a className="link mt-2" href={'/demo?lang=' + l}>
              <CirclePlay size={17} />
              {t('Watch demo', 'डेमो वीडियो देखें', 'डेमो व्हिडिओ पाहा')} · 2:42
            </a>
          )}
          {cancel &&
            (confirm ? (
              <div className="delete">
                <p>
                  {t(
                    'Delete this guest’s history and shared challenges? This cannot be undone.',
                    'इस अतिथि की प्रगति और साझा चुनौतियाँ हटाएँ? यह वापस नहीं हो सकता।',
                    'या अतिथीची प्रगती आणि शेअर केलेली आव्हाने हटवायची? हे पूर्ववत करता येणार नाही.',
                  )}
                </p>
                <div className="row spread">
                  <button type="button" className="link" onClick={() => setConfirm(false)}>
                    {t('Keep', 'रखें', 'ठेवा')}
                  </button>
                  <button
                    type="button"
                    className="link"
                    disabled={task.busy}
                    onClick={() =>
                      void task.run(async (signal) => {
                        await api('state', null, signal)
                        window.location.replace('/')
                      })
                    }
                  >
                    {t('Delete permanently', 'हमेशा के लिए हटाएँ', 'कायमचे हटवा')}
                  </button>
                </div>
              </div>
            ) : (
              <button className="link delete full" type="button" onClick={() => setConfirm(true)}>
                {t('Delete progress', 'प्रगति हटाएँ', 'प्रगती हटवा')}
              </button>
            ))}
        </form>
      </div>
    </main>
  )
}
