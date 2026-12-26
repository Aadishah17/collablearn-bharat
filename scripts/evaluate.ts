import { type Example, cases } from './cases.ts'
import { feedback, type Feedback } from '../shared/contracts.ts'
import { type Profile, type Probe, names, pairLesson } from '../shared/course.ts'
import { grade, problem, selectProbe } from '../server/checks.ts'
import { demoAssess } from '../server/demo.ts'
import { assess } from '../server/tutor.ts'
import { Fault } from '../server/fault.ts'
import { ChatResponseError, type Sarvam } from '../server/sarvam.ts'

type Grade = Example['expected']
type Tokens = { prompt_tokens: number; completion_tokens: number; total_tokens: number }
type Observation = {
  status: Grade | 'error'
  ms: number
  tokens: Tokens | null
  error?: string
  explanation?: string
  feedback?: Feedback
  probe?: Probe
}
type Result = { value: Pick<Feedback, 'evidenceStatus' | 'explanation'> | Feedback; usage?: Tokens }
const baseline = feedback.pick({ explanation: true, evidenceStatus: true })

function once(text: string, p: Profile, ai?: Sarvam): Result | Promise<Result> {
  const unit = pairLesson(p.language)
  if (ai)
    return ai.chat(
      'single_pass',
      baseline,
      `Give a short ordinary one-shot explanation of the two-pointer pair-sum technique in ${names[p.language]}. Reference: ${unit.body} Student prompt: ${unit.ask} Assess the student's explanation as correct, partial, confused or incorrect.`,
      { studentExplanation: text },
      AbortSignal.timeout(40000),
    )
  // A single prerequisite cue plus a standard explanation is the offline baseline.
  const falseClaim = /any array|हर array|किसी भी|कोणत्याही|kisi bhi|गरज नाही|zaroori nahi/i.test(text)
  const sorted = /\bsort(ed)?\b|ascending|क्रमबद्ध|बढ़ते|चढत्या|सॉर्ट/i.test(text)
  const related = /\bsum\b|\badd\b|योग|बेरीज|endpoint/i.test(text)
  const evidenceStatus = falseClaim ? 'incorrect' : sorted ? 'correct' : related ? 'partial' : 'confused'
  return { value: baseline.parse({ explanation: unit.body, evidenceStatus }) }
}

async function observe(fn: () => Result | Promise<Result>, repeats: number): Promise<Observation> {
  const durations: number[] = []
  let result: Result
  const start = performance.now()
  try {
    for (let i = 0; i < repeats; i++) {
      const t = performance.now()
      result = await fn()
      durations.push(performance.now() - t)
    }
    durations.sort((a, b) => a - b)
    const { value, usage } = result!
    return {
      status: value.evidenceStatus,
      explanation: value.explanation,
      ...('rubricCriteria' in value ? { feedback: value, probe: selectProbe(value) } : {}),
      ms: +durations[Math.floor(repeats / 2)].toFixed(5),
      tokens: usage ?? null,
    }
  } catch (e) {
    return {
      status: 'error',
      ms: +(performance.now() - start).toFixed(3),
      tokens: e instanceof ChatResponseError ? (e.usage ?? null) : null,
      error: e instanceof Fault ? e.message : 'invalid_result',
    }
  }
}

export async function runBenchmark(ai?: Sarvam, inputs = cases) {
  const rows: Array<
    Example & { case: number; oneShot: Observation; guided: Observation; passed: boolean; checkMs: number }
  > = []
  const repeats = ai ? 1 : 51
  for (const [index, { language, group, text, expected, attempt }] of inputs.entries()) {
    const p: Profile = { language, skill: 'dsa', level: 'beginner', goal: 'basics' }
    const one = () => observe(() => once(text, p, ai), repeats)
    const loop = () =>
      observe(
        () =>
          ai
            ? assess(ai, 'pair', p, text, AbortSignal.timeout(40000))
            : { value: demoAssess('pair', language, text) },
        repeats,
      )
    const { oneShot, guided } =
      index % 2 === 0
        ? { oneShot: await one(), guided: await loop() }
        : { guided: await loop(), oneShot: await one() }
    const start = performance.now()
    const { passed } = grade('pair', 0, ...attempt)
    const checkMs = +(performance.now() - start).toFixed(5)
    rows.push({ case: index + 1, group, language, text, expected, oneShot, guided, attempt, passed, checkMs })
    if (
      ai &&
      [oneShot, guided].some((r) => r.error === 'credentials' || r.error === 'credits' || r.error === 'rate')
    )
      break
  }
  const score = (arm: 'oneShot' | 'guided') => {
    const times = rows.map((r) => r[arm].ms).sort((a, b) => a - b)
    const observed = rows.map((r) => r[arm].tokens).filter((t) => !!t)
    return {
      agreement: rows.filter((r) => r[arm].status === r.expected).length,
      errors: rows.filter((r) => r[arm].status === 'error').length,
      falseCorrect: rows.filter((r) => r[arm].status === 'correct' && r.expected !== 'correct').length,
      medianMs: times.length
        ? +(0.5 * (times[Math.floor((times.length - 1) / 2)] + times[Math.floor(times.length / 2)])).toFixed(5)
        : null,
      totalTokens: observed.length ? observed.reduce((sum, t) => sum + t.total_tokens, 0) : null,
    }
  }
  return {
    mode: ai ? 'live' : 'demo',
    node: process.version,
    captured: new Date().toISOString(),
    repeats,
    standardizedCheck: problem('pair', 0, 'en'),
    pointerCheck: problem('pair', 0, 'en', 'pointer'),
    summary: {
      count: rows.length,
      oneShot: score('oneShot'),
      guided: score('guided'),
      checksPassed: rows.filter((r) => r.passed).length,
    },
    rows,
  }
}
