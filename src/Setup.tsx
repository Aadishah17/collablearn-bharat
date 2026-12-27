import { useEffect, useState } from 'react'
import {
  ArrowRight,
  Braces,
  Check,
  CirclePlay,
  Code2,
  Globe2,
  Laptop,
  LockKeyhole,
  Moon,
  NotepadText,
  Sun,
} from 'lucide-react'
import { languages, names, tr, type Lang, type Profile, type Skill, type State } from '../shared/course'
import { Link } from 'react-router'
import { label, sandboxNotice } from './campus/labels'
import { api, Status, useAction } from './api'

export const skillIcons = { dsa: Braces, python: Code2, web: Laptop }
export function usePageLanguage(l?: Lang) {
  useEffect(() => {
    if (l) document.documentElement.lang = l
  }, [l])
}
export function preferredLanguage(fallback: Lang = 'en'): Lang {
  const lang = new URLSearchParams(location.search).get('lang')
  return languages.find((l) => l === lang) ?? fallback
}
export function skillTitles(l: Lang) {
  const t = tr(l)
  return {
    dsa: t('Data structures & algorithms'),
    python: 'Python',
    web: t('Web development'),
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
  const label = tr(l)('Dark mode')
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
      {mode === 'demo' ? t('Demo mode') : t('Sarvam · Live')}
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
  usePageLanguage(l)
  const t = tr(l)
  const skills = skillTitles(l)
  return (
    <main className="setup" lang={l}>
      <div className="story">
        <Brand />
        <h1>
          {t('Learn together.')}
          <br />
          {t('Think deeper.')}
          <br />
          {t('Learn in your language.')}
        </h1>
        {state.campus && (
          <Link to={'/notebooks?lang=' + l} className="notebook-enter">
            <NotepadText size={19} />
            {label(l, 'Open notebooks')}
            <ArrowRight size={16} />
          </Link>
        )}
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
          <h2>{cancel ? t('Edit your plan') : t('Build your learning path')}</h2>
          <p className="muted">{t('Choose a starting point. You can change it anytime.')}</p>
          <fieldset>
            <legend>
              <span className="flex items-center gap-2">
                <Globe2 size={17} />
                {t('Learning language')}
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
            <legend>{t('What do you want to learn?')}</legend>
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
              {t('Current level')}
              <select
                value={p.level}
                onChange={(e) => update({ ...p, level: e.target.value as Profile['level'] })}
              >
                <option value="beginner">{t('Beginner')}</option>
                <option value="intermediate">{t('Intermediate')}</option>
                <option value="advanced">{t('Advanced')}</option>
              </select>
            </label>
            <label>
              {t('Study goal')}
              <select value={p.goal} onChange={(e) => update({ ...p, goal: e.target.value as Profile['goal'] })}>
                <option value="basics">{t('Build foundations')}</option>
                <option value="interview">{t('Interview prep')}</option>
                <option value="practice">{t('Daily practice')}</option>
              </select>
            </label>
          </div>
          <button className="primary full" disabled={task.busy}>
            {cancel ? t('Save plan') : t('Start learning')} <ArrowRight size={19} />
          </button>
          <Status task={task} l={l} />
          {cancel ? (
            <button type="button" className="link full" onClick={cancel}>
              {t('Cancel')}
            </button>
          ) : (
            <p className="privacy">
              <LockKeyhole size={14} />
              {state.campus?.sandbox
                ? sandboxNotice(l, !!state.campus.me)
                : (state.campus?.me?.name ?? t('Guest progress stays private on this server for 30 days.'))}
            </p>
          )}
          {!cancel && (
            <a className="link mt-2" href={'/demo?lang=' + l}>
              <CirclePlay size={17} />
              {t('Watch demo')} · 2:42
            </a>
          )}
          {state.campus && (
            <div className="row setup-campus">
              {!state.campus.me && (
                <Link className="link" to="/login">
                  {label(l, 'Sign in')}
                </Link>
              )}
              <Link className="link" to="/campus">
                {label(l, 'Explore campus')}
              </Link>
            </div>
          )}
          {cancel &&
            (confirm ? (
              <div className="delete">
                <p>
                  {state.campus?.me
                    ? label(l, 'Permanently delete classroom progress and shared challenges?')
                    : t('Delete this guest’s history and shared challenges? This cannot be undone.')}
                  {state.campus &&
                    !state.campus.me &&
                    ' ' + label(l, 'Guest notebooks, notes and reading links will also be deleted.')}
                </p>
                <div className="row spread">
                  <button type="button" className="link" onClick={() => setConfirm(false)}>
                    {t('Keep')}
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
                    {t('Delete permanently')}
                  </button>
                </div>
              </div>
            ) : (
              <button className="link delete full" type="button" onClick={() => setConfirm(true)}>
                {t('Delete progress')}
              </button>
            ))}
        </form>
      </div>
    </main>
  )
}
