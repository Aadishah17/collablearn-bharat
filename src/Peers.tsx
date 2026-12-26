import { useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { ArrowLeft, ArrowRight, Copy, RefreshCw, UsersRound } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router'
import { api, Status, useAction } from './api'
import { Brand, Mode, Theme } from './Setup'
import { Question } from './Question'
import { lesson } from '../shared/lessons'
import {
  languages,
  names,
  paths,
  nextConcept,
  tr,
  titles,
  type Challenge,
  type Concept,
  type Invite,
  type Lang,
  type PeerAttempt,
  type Profile,
  type State,
} from '../shared/course'

export function CreateChallenge({ l, conceptId }: { l: Lang; conceptId: Concept }) {
  const nav = useNavigate()
  const task = useAction()
  return (
    <>
      <button
        type="button"
        className="primary full"
        disabled={task.busy}
        onClick={() =>
          void task.run(async (signal) => {
            const { id } = await api<{ id: string }>('challenges', { conceptId }, signal)
            nav('/challenge/' + id)
          })
        }
      >
        <UsersRound size={17} />
        {tr(l)('Create challenge', 'चुनौती बनाएँ', 'आव्हान तयार करा')}
      </button>
      <Status task={task} l={l} />
    </>
  )
}

export function Peers({ p, state }: { p: Profile; state: State }) {
  const l = p.language
  const t = tr(l)
  const [concept, setConcept] = useState<Concept>(nextConcept(p.skill, state.history) ?? paths[p.skill][0])
  const list = useQuery({
    queryKey: ['challenges'],
    queryFn: ({ signal }) => api<Invite[]>('challenges', undefined, signal),
    gcTime: 0,
  })
  return (
    <section className="dashboard">
      <h1>{t('Peer challenges', 'साथियों की चुनौतियाँ', 'मित्रांसोबत आव्हाने')}</h1>
      <div className="columns">
        <div className="panel stack">
          <h2>{t('Compare how you think', 'सोचने के तरीके मिलाएँ', 'विचारांची तुलना करा')}</h2>
          <p>
            {t(
              'Invite a friend to solve the same problem. Each of you decides whether to share your approach. Your study history stays private.',
              'दोस्त को वही प्रश्न हल करने के लिए बुलाएँ। आप दोनों तय करें कि अपना तरीका साझा करना है या नहीं। आपकी प्रगति निजी रहेगी।',
              'मित्राला तोच प्रश्न सोडवायला बोलवा. तुमची पद्धत शेअर करायची की नाही हे तुम्ही दोघे ठरवा. तुमची प्रगती खाजगी राहते.',
            )}
          </p>
          <label>
            {t('Lesson', 'पाठ', 'धडा')}
            <select value={concept} onChange={(e) => setConcept(e.target.value as Concept)}>
              {paths[p.skill].map((id) => (
                <option value={id} key={id}>
                  {titles(l)[id]}
                </option>
              ))}
            </select>
          </label>
          <CreateChallenge l={l} conceptId={concept} />
        </div>
        <div className="panel stack">
          <h2>{t('Your challenges', 'आपकी चुनौतियाँ', 'तुमची आव्हाने')}</h2>
          {list.isPending ? (
            '…'
          ) : list.isError ? (
            <button className="link" onClick={() => void list.refetch()}>
              {t('Retry', 'फिर कोशिश करें', 'पुन्हा प्रयत्न करा')}
            </button>
          ) : !list.data.length ? (
            <p className="muted">
              {t(
                'Created and attempted challenges appear here.',
                'आपकी बनाई और हल की हुई चुनौतियाँ यहाँ दिखेंगी।',
                'तुम्ही तयार केलेली आणि सोडवलेली आव्हाने इथे दिसतील.',
              )}
            </p>
          ) : (
            list.data.map((c) => (
              <Link className="row spread list-item" key={c.id} to={'/challenge/' + c.id}>
                <span>
                  {titles(l)[c.conceptId]}
                  <small>
                    {new Date(c.created).toLocaleString(l + '-IN', { dateStyle: 'medium', timeStyle: 'short' })}
                  </small>
                </span>
                <ArrowRight size={16} />
              </Link>
            ))
          )}
        </div>
      </div>
    </section>
  )
}

function Comparison({ c, attempt, draft }: { c: Challenge; attempt: PeerAttempt; draft?: string }) {
  const t = tr(c.language)
  return (
    <article className="comparison-item">
      <h3>
        {draft !== undefined
          ? t('Your approach', 'आपका तरीका', 'तुमची पद्धत')
          : t('Peer approach', 'साथी का तरीका', 'मित्राची पद्धत')}
      </h3>
      <p>
        {attempt.text ?? draft}
        {!attempt.text && (
          <small className="block mt-2">
            {t('Private · reasoning was not saved', 'निजी · तर्क सहेजा नहीं गया', 'खाजगी · तर्क जतन केलेला नाही')}
          </small>
        )}
      </p>
      <p>
        <b>{c.problem.options[attempt.choice]}</b> · {attempt.value}
      </p>
      <div className={attempt.passed ? 'affirm' : 'gap'}>
        <b>
          {attempt.passed
            ? t('Both checks passed', 'दोनों उत्तर सही', 'दोन्ही उत्तरे बरोबर')
            : !attempt.decision
              ? t('Review the method', 'तरीका जाँचें', 'पद्धत तपासा')
              : t('Recheck the value', 'मान जाँचें', 'संख्या तपासा')}
        </b>
        {!attempt.decision && <p>{lesson(c.conceptId, c.language).failure}</p>}
        {!attempt.calculation && (
          <p>
            {t('Trace the example with these inputs again.', 'इन मानों से फिर जाँचें।', 'दिलेल्या संख्या घेऊन पुन्हा तपासा.')}
          </p>
        )}
      </div>
    </article>
  )
}

export function ChallengePage({ state }: { state: State }) {
  const { id } = useParams()
  const nav = useNavigate()
  const [text, setText] = useState('')
  const [share, setShare] = useState(false)
  const [revoke, setRevoke] = useState(false)
  const [copied, setCopied] = useState('')
  const [language, setLanguage] = useState<Lang | undefined>(state.profile?.language)
  const task = useAction()
  const path = 'challenges/' + id
  const query = useQuery({
    queryKey: ['challenge', id, language],
    queryFn: ({ signal }) => api<Challenge>(path + (language ? '?language=' + language : ''), undefined, signal),
    placeholderData: keepPreviousData,
    retry: false,
    gcTime: 0,
  })
  const c = query.data
  const l = c?.language ?? state.profile?.language ?? 'en'
  const t = tr(l)
  const back = state.profile ? '/peers' : '/'
  const url = window.location.origin + '/challenge/' + id
  const local = ['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname)
  const returnLink = (
    <Link to={back} className="link">
      <ArrowLeft size={17} />
      {state.profile
        ? t('Peer challenges', 'साथियों की चुनौतियाँ', 'मित्रांसोबत आव्हाने')
        : t('Build a learning plan', 'योजना बनाएँ', 'योजना बनवा')}
    </Link>
  )
  function submit(body: unknown) {
    void task.run(async (signal) => {
      await api(path + '/attempt', body, signal)
      if (share || body === null) setText('')
      setShare(false)
      await query.refetch({ throwOnError: true })
    })
  }
  if (query.isPending)
    return (
      <main aria-busy="true" className="skeleton">
        <div />
        <div />
      </main>
    )
  if (!c || query.isError)
    return (
      <main className="skeleton stack">
        <h1>{t('Challenge unavailable', 'चुनौती उपलब्ध नहीं', 'आव्हान उपलब्ध नाही')}</h1>
        <button className="secondary" onClick={() => void query.refetch()}>
          {t('Retry', 'फिर कोशिश करें', 'पुन्हा प्रयत्न करा')}
        </button>
        {returnLink}
      </main>
    )
  return (
    <div className="challenge" lang={l}>
      <header className="top row spread">
        <Brand />
        <div className="row">
          <Mode l={l} mode={state.mode} />
          <Theme l={l} />
        </div>
      </header>
      <main>
        <div className="row spread">
          {returnLink}
          {c.canRevoke && (
            <button
              type="button"
              className="link danger"
              onClick={() => {
                if (!revoke) {
                  setRevoke(true)
                  return
                }
                void task.run(async (signal) => {
                  await api(path, null, signal)
                  nav(back, { replace: true })
                })
              }}
            >
              {revoke
                ? t('Confirm revocation', 'हटाने की पुष्टि करें', 'हटवण्याची पुष्टी करा')
                : t('Revoke link', 'लिंक हटाएँ', 'लिंक हटवा')}
            </button>
          )}
        </div>
        {revoke && (
          <div className="gap">
            {t(
              'This removes the challenge and every submitted response.',
              'चुनौती और सभी उत्तर हटेंगे।',
              'आव्हान आणि सर्व उत्तरे हटतील.',
            )}{' '}
            <button className="link" onClick={() => setRevoke(false)}>
              {t('Cancel', 'रद्द करें', 'रद्द करा')}
            </button>
          </div>
        )}
        <div className="row spread flex-wrap challenge-title" aria-busy={query.isPlaceholderData}>
          <h1>{titles(l)[c.conceptId]}</h1>
          <select
            aria-label={t('Challenge language', 'चुनौती की भाषा', 'आव्हानाची भाषा')}
            value={language ?? c.language}
            disabled={query.isFetching || task.busy}
            onChange={(e) => setLanguage(e.target.value as Lang)}
          >
            {languages.map((lang) => (
              <option key={lang} value={lang} lang={lang}>
                {names[lang]}
              </option>
            ))}
          </select>
        </div>
        <div className="columns">
          <section className="panel stack">
            <h2>{t('Practice challenge', 'अभ्यास चुनौती', 'सरावाचे आव्हान')}</h2>
            <p className="muted">
              {t(
                'The method and value are checked. Compare your reasoning together.',
                'तरीका और मान जाँचे जाएँगे। तर्क की तुलना आप करें।',
                'पद्धत आणि संख्या तपासली जातील. तर्काची तुलना तुम्ही करा.',
              )}
            </p>
            <b>{t('Reasoning rubric', 'तर्क के मानदंड', 'तर्काचे निकष')}</b>
            <ol className="criteria">
              {c.rubric.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ol>
            {c.mine ? (
              <>
                <code>{c.problem.input}</code>
                <p>{c.problem.question}</p>
              </>
            ) : (
              <Question
                l={l}
                problem={c.problem}
                busy={task.busy || query.isPlaceholderData || text.trim().length < 3}
                submit={(choice, value) => submit({ choice, value, text: share ? text : undefined, share })}
              >
                <label className="mt-4">
                  {t('Your reasoning', 'आपका तर्क', 'तुमचा तर्क')}
                  <textarea
                    className="mt-2"
                    minLength={3}
                    maxLength={600}
                    disabled={task.busy}
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    required
                  />
                </label>
                <label className="row consent">
                  <input
                    type="checkbox"
                    disabled={task.busy}
                    checked={share}
                    onChange={(e) => setShare(e.target.checked)}
                  />
                  {t(
                    'Share my reasoning and answers with anyone who attempts this link.',
                    'मेरे तर्क और उत्तर इस लिंक का प्रयास करने वालों को दिखाएँ।',
                    'या लिंकवर प्रयत्न करणाऱ्या सर्वांना माझा तर्क आणि उत्तरे दाखवा.',
                  )}
                </label>
                <small>
                  {t(
                    'Use synthetic examples only. Unshared reasoning stays in this tab until you leave or reload.',
                    'केवल काल्पनिक उदाहरण दें। बिना साझा किया तर्क पृष्ठ छोड़ने या दोबारा खोलने तक इसी टैब में रहता है।',
                    'फक्त काल्पनिक उदाहरणे वापरा. शेअर न केलेला तर्क पान सोडेपर्यंत किंवा पुन्हा उघडेपर्यंत याच टॅबमध्ये राहतो.',
                  )}
                </small>
              </Question>
            )}
          </section>
          <section className="panel stack">
            <h2>{t('Invite a friend', 'दोस्त को बुलाएँ', 'मित्राला आमंत्रित करा')}</h2>
            <label>
              {t('Challenge link', 'चुनौती लिंक', 'आव्हानाची लिंक')}
              <input value={url} readOnly onFocus={(e) => e.target.select()} />
            </label>
            <button
              type="button"
              className="secondary"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(url)
                  setCopied(t('Link copied', 'लिंक कॉपी हुई', 'लिंक कॉपी केली'))
                } catch {
                  setCopied(
                    t('Select the link above and copy it.', 'लिंक चुनकर कॉपी करें।', 'वरील लिंक निवडून कॉपी करा.'),
                  )
                }
              }}
            >
              <Copy size={16} />
              {t('Copy link', 'लिंक कॉपी करें', 'लिंक कॉपी करा')}
            </button>
            {copied && <p role="status">{copied}</p>}
            <p className="muted">
              {local
                ? t(
                    'Local server. Try the link in a private window on this device.',
                    'स्थानीय सर्वर। इसी डिवाइस की निजी विंडो में लिंक खोलें।',
                    'स्थानिक सर्व्हर. याच उपकरणाच्या खाजगी विंडोमध्ये लिंक उघडा.',
                  )
                : t(
                    'Anyone with this link can attempt the problem.',
                    'लिंक वाला कोई भी व्यक्ति प्रश्न हल कर सकता है।',
                    'लिंक असलेली कोणतीही व्यक्ती प्रयत्न करू शकते.',
                  )}
            </p>
            <Status task={task} l={l} />
          </section>
        </div>
        {c.mine && (
          <section className="panel stack compare">
            <div className="row spread">
              <h2>{t('Compare reasoning', 'तर्कों की तुलना', 'तर्कांची तुलना')}</h2>
              <button className="link" onClick={() => void query.refetch()} disabled={query.isFetching}>
                <RefreshCw size={16} />
                {t('Refresh', 'ताज़ा करें', 'ताजे करा')}
              </button>
            </div>
            <div className="responses">
              <Comparison c={c} attempt={c.mine} draft={text} />
              {c.others.length ? (
                c.others.map((attempt, i) => <Comparison c={c} key={i} attempt={attempt} />)
              ) : (
                <p className="muted">
                  {t('Waiting for shared attempts', 'साझा उत्तरों की प्रतीक्षा है', 'शेअर केलेल्या उत्तरांची वाट पाहत आहोत')}
                </p>
              )}
            </div>
            <button disabled={task.busy} className="link danger" onClick={() => submit(null)}>
              {t('Remove my attempt', 'मेरा उत्तर हटाएँ', 'माझे उत्तर हटवा')}
            </button>
          </section>
        )}
      </main>
    </div>
  )
}
