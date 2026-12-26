import { SarvamAIClient } from 'sarvamai'
import { assess } from '../server/tutor.ts'
import { SdkTutor } from './sdk.ts'

const apiSubscriptionKey = process.env.SARVAM_API_KEY?.trim()
if (!apiSubscriptionKey) {
  console.error('Set SARVAM_API_KEY in the server environment or local .env file.')
  process.exit(2)
}

const tutor = new SdkTutor(new SarvamAIClient({ apiSubscriptionKey }))
const profile = { language: 'mr', skill: 'dsa', level: 'beginner', goal: 'basics' }
try {
  const { value } = await assess(
    tutor,
    'pair',
    profile,
    'दोन पॉइंटर्स कोणत्याही array वर चालतात.',
    AbortSignal.timeout(35000),
  )
  const reply = value.explanation + '\n\n' + value.nextQuestion
  if (reply.includes(apiSubscriptionKey)) throw new Error()
  console.log(reply)
} catch {
  console.error('Sarvam chat failed. Check the server key, credits and connection, then retry.')
  process.exitCode = 1
}
