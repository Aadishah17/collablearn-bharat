import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { CircleCheck, Lightbulb, Send, Sparkles } from 'lucide-react'
import { Link, Navigate, useParams } from 'react-router'
import {
  paths,
  prerequisite,
  nextConcept,
  titles,
  tr,
  type Check,
  type Probe,
  type Profile,
  type Solution,
  type State,
} from '../shared/course'
import { lesson as getLesson } from '../shared/lessons'
import type { Feedback } from '../shared/contracts'
import { api, Status, useAction } from './api'
import { Example } from './Example'
import { Listen, VoiceInput } from './Voice'
import { CreateChallenge } from './Peers'
import { Question } from './Question'

type Review = { feedback: Feedback; problem: Check; ticket: string; probe: Probe }
type Result = {
  passed: boolean
  decision: boolean
  calculation: boolean
  probe: Probe
  solution: Solution
  retry: Omit<Review, 'feedback'> | null
}
export function Classroom({ p, reload, state }: { p: Profile; reload: () => Promise<void>; state: State }) {
  const l = p.language
  const t = tr(l)
  const { id } = useParams()
  const conceptId = paths[p.skill].find((c) => c === id)
  const [text, setText] = useState('')
  const [question, setQuestion] = useState('')
  const [asking, setAsking] = useState(false)
  const [dictating, setDictating] = useState(false)
  const [hint, setHint] = useState('')
  const demo = state.mode === 'demo'
  const generated = useQuery({
    queryKey: ['lesson', conceptId, p],
    queryFn: ({ signal }) => api<{ body: string; objective: string }>('lesson', { conceptId }, signal),
    enabled: !!conceptId && !demo,
    staleTime: 10 * 60 * 1000,
    retry: false,
  })
  const [review, setReview] = useState<Review>()
  const [result, setResult] = useState<Result>()
  const [counterRun, showCounter] = useState(0)
  const lab = useRef<HTMLDivElement>(null)
  const feedback = useRef<HTMLDivElement>(null)
  const check = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const target = result ? check.current : feedback.current
    if (!review || !target) return
    target.focus({ preventScroll: true })
    if (target.getBoundingClientRect().top < 0 || target.getBoundingClientRect().top > innerHeight - 220)
      target.scrollIntoView({ block: 'start' })
  }, [result, review])
  useEffect(() => {
    if (counterRun) {
      lab.current?.focus({ preventScroll: true })
      lab.current?.scrollIntoView({ block: 'center' })
    }
  }, [counterRun])
  const task = useAction()
  if (!conceptId) return <Navigate to="/" replace />
  const lesson = getLesson(conceptId, l)
  const material = generated.data ?? lesson
  const required = prerequisite(p.skill, conceptId, state.history)
  const next = nextConcept(p.skill, state.history)
  const f = review?.feedback
  const label = asking
    ? t('Your question', 'आपका प्रश्न', 'तुमचा प्रश्न')
    : t('Your explanation', 'आपका स्पष्टीकरण', 'तुमचे स्पष्टीकरण')
  return (
    <div className="classroom">
      <div className="lesson">
        <nav className="tabs" aria-label={t('Lessons', 'पाठ', 'धडे')}>
          {paths[p.skill].map((c) => (
            <Link key={c} to={'/class/' + c} aria-current={conceptId === c ? 'page' : undefined}>
              {titles(l)[c]}
            </Link>
          ))}
        </nav>
        <h1>{titles(l)[conceptId]}</h1>
        <p className="objective">{material.objective}</p>
        <p>{material.body}</p>
        {generated.isFetching && (
          <p role="status" className="muted">
            {t('Sarvam is adapting this lesson…', 'Sarvam पाठ तैयार कर रहा है…', 'Sarvam धडा तयार करत आहे…')}
          </p>
        )}
        {generated.isError && (
          <div className="status error" role="alert">
            {t(
              'AI lesson unavailable. Showing the local lesson.',
              'AI पाठ उपलब्ध नहीं। स्थानीय पाठ दिखाया है।',
              'AI धडा उपलब्ध नाही. स्थानिक धडा दाखवला आहे.',
            )}
            <button className="link" onClick={() => void generated.refetch()}>
              {t('Retry', 'फिर कोशिश करें', 'पुन्हा प्रयत्न करा')}
            </button>
          </div>
        )}
        <Listen key={material.body} text={material.body} id={conceptId} l={l} demo={demo} />
        <div ref={lab} className="example-wrap" tabIndex={-1}>
          <Example key={counterRun} l={l} id={conceptId} showCounter={counterRun ? review?.probe : undefined} />
          {counterRun > 0 && review && !result && (
            <a className="link" href="#try-check">
              {t('Jump to check', 'प्रश्न पर जाएँ', 'प्रश्नाकडे जा')}
            </a>
          )}
        </div>
        <details className="rubric">
          <summary>{t('Assessment criteria', 'मूल्यांकन के मानदंड', 'मूल्यमापनाचे निकष')}</summary>
          <ul>
            {lesson.criteria.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </details>
      </div>
      <section className="tutor panel">
        <h2 className="row">
          <Sparkles size={21} />
          {t('AI tutor', 'AI शिक्षक', 'AI शिक्षक')}
        </h2>
        <small>
          {demo
            ? t('Demo · rule-based feedback', 'डेमो · नियम आधारित सुझाव', 'डेमो · नियमांवर आधारित अभिप्राय')
            : 'Sarvam 105B'}
        </small>
        {!review && !required && (
          <div className="switch">
            <button aria-pressed={!asking} disabled={task.busy || dictating} onClick={() => setAsking(false)}>
              {t('Explain', 'समझाएँ', 'समजावून सांगा')}
            </button>
            <button aria-pressed={asking} disabled={task.busy || dictating} onClick={() => setAsking(true)}>
              {t('Ask a question', 'प्रश्न पूछें', 'प्रश्न विचारा')}
            </button>
          </div>
        )}
        <p className="ask">
          {asking
            ? t('What would you like to clarify?', 'किस बात को समझना चाहते हैं?', 'काय समजून घ्यायचे आहे?')
            : lesson.ask}
        </p>
        {required ? (
          <div className="hint">
            <p>
              {t(
                'Complete ' + titles(l)[required] + ' first to unlock this check.',
                'पहले ' + titles(l)[required] + ' पूरा करें।',
                'आधी ' + titles(l)[required] + ' पूर्ण करा.',
              )}
            </p>
            <Link className="link" to={'/class/' + required}>
              {titles(l)[required]}
            </Link>
          </div>
        ) : !review ? (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (asking) {
                void task.run(async (signal) =>
                  setHint((await api<{ answer: string }>('ask', { conceptId, text: question }, signal)).answer),
                )
              } else void task.run(async (signal) => setReview(await api('assess', { conceptId, text }, signal)))
            }}
          >
            <textarea
              required
              aria-label={label}
              minLength={3}
              maxLength={1200}
              disabled={task.busy || dictating}
              placeholder={
                asking ? label : t('Explain in your own words…', 'अपने शब्दों में समझाएँ…', 'तुमच्या शब्दांत समजावून सांगा…')
              }
              value={asking ? question : text}
              onChange={(e) => (asking ? setQuestion(e.target.value) : setText(e.target.value))}
            />
            <fieldset disabled={task.busy}>
              <VoiceInput
                key={String(asking)}
                l={l}
                demo={demo}
                id={conceptId}
                asking={asking}
                draft={asking ? question : text}
                onBusy={setDictating}
                onText={asking ? setQuestion : setText}
              />
            </fieldset>
            {!demo && (
              <small>
                {t(
                  'Sending shares the text above with Sarvam. Leave out personal details.',
                  'भेजने पर ऊपर का पाठ Sarvam को मिलेगा। निजी जानकारी न लिखें।',
                  'पाठवल्यावर वरील मजकूर Sarvam ला मिळेल. वैयक्तिक माहिती लिहू नका.',
                )}
              </small>
            )}
            <button
              className="primary full"
              disabled={task.busy || dictating || (asking ? question : text).trim().length < 3}
            >
              {asking
                ? t('Get a hint', 'संकेत लें', 'सूचना मिळवा')
                : t('Check explanation', 'स्पष्टीकरण जाँचें', 'स्पष्टीकरण तपासा')}
              <Send size={16} />
            </button>
            {asking && hint && (
              <p role="status" className="hint mt-4">
                {hint}
              </p>
            )}
          </form>
        ) : (
          <div className="review" ref={feedback} tabIndex={-1}>
            {!demo && <b>{t('In your words', 'आपके शब्दों में', 'तुमच्या शब्दांत')}</b>}
            {[...new Set(review.feedback.studentClaims)].map((claim) => (
              <blockquote key={claim}>{claim}</blockquote>
            ))}
            {f && (
              <>
                {f.correctElements.length > 0 && (
                  <div className="affirm">
                    <b>{t('On track', 'सही तर्क', 'योग्य विचार')}</b>
                    <p>{f.correctElements.join(' · ')}</p>
                  </div>
                )}
                {f.misconceptions.length > 0 && (
                  <div className="gap">
                    <b>{t('Misconception', 'गलतफ़हमी', 'गैरसमज')}</b>
                    <p>{f.misconceptions.join(' ')}</p>
                  </div>
                )}
                {f.missingPrerequisites.length > 0 && (
                  <p>
                    <b>{t('Missing', 'ज़रूरी बात', 'राहिलेला मुद्दा')} · </b>
                    {f.missingPrerequisites.join(' · ')}
                  </p>
                )}
                <div>
                  <p>{f.explanation}</p>
                  <Listen text={f.explanation} id={conceptId} l={l} demo={demo} feedback />
                </div>
                <div className="hint row">
                  <Lightbulb size={19} />
                  <div>
                    {f.counterexample}
                    {p.skill === 'dsa' && (
                      <button className="link" onClick={() => showCounter((n) => n + 1)}>
                        {t('Run in lab', 'प्रयोगशाला में चलाएँ', 'प्रयोगशाळेत चालवा')}
                      </button>
                    )}
                  </div>
                </div>
                <p>{f.nextQuestion}</p>
              </>
            )}
            <div id="try-check" tabIndex={-1} ref={check}>
              {!result ? (
                <Question
                  problem={review.problem}
                  l={l}
                  busy={task.busy}
                  submit={(choice, value) => {
                    void task.run(async (signal) => {
                      setResult(await api('check', { ticket: review.ticket, choice, value }, signal))
                      await reload()
                    })
                  }}
                />
              ) : (
                <div role="status" className={result.passed ? 'affirm' : 'gap'}>
                  <h3 className="row">
                    {result.passed ? (
                      <>
                        <CircleCheck />
                        {t('Mastery confirmed', 'कौशल सिद्ध हुआ', 'कौशल्य सिद्ध झाले')}
                      </>
                    ) : (
                      t('Try a new check', 'फिर कोशिश करें', 'पुन्हा प्रयत्न करा')
                    )}
                  </h3>
                  <p>
                    {result.passed
                      ? t(
                          'Both the method and value are correct.',
                          'तरीका और मान दोनों सही हैं।',
                          'पद्धत आणि संख्या दोन्ही योग्य आहेत.',
                        )
                      : !result.decision
                        ? result.probe === 'pointer'
                          ? lesson.body
                          : lesson.failure
                        : t(
                            'Your method is right. Trace the values once more.',
                            'तरीका सही है। मान फिर जाँचें।',
                            'पद्धत बरोबर आहे. संख्या पुन्हा तपासा.',
                          )}
                  </p>
                  <div className="worked">
                    <b>{result.solution.method}</b>
                    <code>{result.solution.work}</code>
                  </div>
                  {result.retry && (
                    <button
                      className="primary full"
                      onClick={() => {
                        setReview({ ...review, ...result.retry })
                        setResult(undefined)
                      }}
                    >
                      {t('Try another check', 'दूसरा प्रश्न हल करें', 'पुढचा प्रश्न सोडवा')}
                    </button>
                  )}
                  {result.passed && <CreateChallenge l={l} conceptId={conceptId} />}
                  {result.passed && next && next !== conceptId && (
                    <Link className="link" to={'/class/' + next}>
                      {t('Next lesson', 'अगला पाठ', 'पुढचा धडा')} · {titles(l)[next]}
                    </Link>
                  )}
                  <Link className="link" to="/">
                    {t('My roadmap', 'मेरी योजना', 'माझी योजना')}
                  </Link>
                </div>
              )}
            </div>
            <button
              className="link"
              disabled={task.busy}
              onClick={() => {
                setReview(undefined)
                setResult(undefined)
                showCounter(0)
              }}
            >
              {t('Revise explanation', 'स्पष्टीकरण बदलें', 'स्पष्टीकरण बदला')}
            </button>
          </div>
        )}
        <Status task={task} l={l} />
      </section>
    </div>
  )
}
