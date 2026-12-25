export const languages = ['en', 'hi', 'mr'] as const
export type Lang = (typeof languages)[number]
export const names = { en: 'English', hi: 'हिन्दी', mr: 'मराठी' }
export const tr = (l: Lang) => (en: string, hi: string, mr: string) => ({ en, hi, mr })[l]
export const paths = {
  dsa: ['pair', 'binary', 'sort'],
  python: ['range', 'lists', 'loops'],
  web: ['html', 'css', 'events'],
} as const
export type Skill = keyof typeof paths
export interface RecallCard {
  passage: number
  excerpt: string
  gap: string
}
export function passages(text: string) {
  return text
    .split(/\n+|(?<=[.!?।])\s+/u)
    .map((s) => s.trim())
    .filter(Boolean)
}
export type Concept = (typeof paths)[Skill][number]
export const concepts = [...paths.dsa, ...paths.python, ...paths.web] as const
export interface Profile {
  language: Lang
  skill: Skill
  level: 'beginner' | 'intermediate' | 'advanced'
  goal: 'basics' | 'interview' | 'practice'
}
export type Evidence = { conceptId: Concept; passed: boolean }
export type Probe = 'core' | 'pointer'
export type Attempt = Evidence & { time: number; decision: boolean; calculation: boolean; probe: Probe }
export interface Solution {
  method: string
  value: number
  work: string
}
export interface State {
  mode: 'demo' | 'live'
  profile: Profile | null
  history: Attempt[]
}
export interface Check {
  question: string
  input: string
  options: string[]
}
export interface Invite {
  id: string
  conceptId: Concept
  language: Lang
  created: number
  canRevoke: boolean
}
export interface PeerAttempt {
  choice: number
  value: number
  text: string | null
  passed: boolean
  decision: boolean
  calculation: boolean
}
export interface Challenge extends Invite {
  rubric: string[]
  problem: Check
  mine: PeerAttempt | null
  others: PeerAttempt[]
}
export function nextConcept(skill: Skill, history: Evidence[]) {
  return paths[skill].find((id) => !history.some((a) => a.conceptId === id && a.passed))
}
export function prerequisite(skill: Skill, concept: Concept, history: Evidence[]) {
  const path: readonly Concept[] = paths[skill]
  return path.slice(0, path.indexOf(concept)).find((id) => !history.some((a) => a.conceptId === id && a.passed))
}
export function titles(l: Lang) {
  const t = tr(l)
  return {
    pair: t('Two pointers', 'दो पॉइंटर', 'दोन पॉइंटर्स'),
    binary: t('Binary search', 'बाइनरी सर्च', 'बायनरी सर्च'),
    sort: t('Bubble sort', 'बबल सॉर्ट', 'बबल सॉर्ट'),
    range: 'range()',
    lists: t('List indexing', 'लिस्ट इंडेक्स', 'लिस्ट इंडेक्स'),
    loops: t('Loop accumulators', 'लूप में जोड़', 'लूपमधील बेरीज'),
    html: t('Semantic HTML', 'अर्थपूर्ण HTML', 'अर्थपूर्ण HTML'),
    css: t('The CSS box model', 'CSS बॉक्स मॉडल', 'CSS बॉक्स मॉडेल'),
    events: t('Click events', 'क्लिक इवेंट', 'क्लिक इव्हेंट'),
  }
}
export function pairLesson(l: Lang) {
  const t = tr(l)
  return {
    objective: t(
      'Find two values that add up to a target without checking every pair.',
      'हर जोड़ी जाँचे बिना लक्ष्य के बराबर योग वाली जोड़ी खोजें।',
      'प्रत्येक जोडी न तपासता हवी ती बेरीज देणारी जोडी शोधा.',
    ),
    body: t(
      'Start at opposite ends of an ascending array. If the sum is too small, even the largest partner cannot help the left value. Move L right. If it is too large, move R left.',
      'बढ़ते क्रम वाले array के दोनों सिरों से शुरू करें। योग कम हो तो सबसे बड़ा साथी भी बाएँ मान के लिए छोटा है। L को दाएँ बढ़ाएँ। योग अधिक हो तो R को बाएँ लाएँ।',
      'चढत्या क्रमातील array च्या दोन टोकांपासून सुरुवात करा. बेरीज कमी असेल तर सर्वात मोठा जोडीदारही डाव्या संख्येसाठी पुरेसा नाही. L उजवीकडे सरकवा. बेरीज जास्त असेल तर R डावीकडे सरकवा.',
    ),
    ask: t(
      'When is it safe to discard one end? Why?',
      'किस स्थिति में एक सिरा हटाना सही है और क्यों?',
      'एक टोक कधी वगळता येते? का?',
    ),
    criteria: [
      t('Order of values', 'मानों का क्रम', 'संख्यांचा क्रम'),
      t('Choice of pointer', 'पॉइंटर का चुनाव', 'पॉइंटरची निवड'),
      t('Reason for eliminating a value', 'मान हटाने का कारण', 'संख्या वगळण्याचे कारण'),
    ],
    failure: t(
      'The array must be sorted in ascending order for this pair-sum rule. Without that order, a pointer can skip a valid pair.',
      'इस नियम के लिए array बढ़ते क्रम में होना चाहिए। क्रम न हो तो पॉइंटर सही जोड़ी छोड़ सकता है।',
      'या नियमासाठी array चढत्या क्रमाने मांडलेला हवा. क्रम चुकला तर पॉइंटर योग्य जोडी वगळू शकतो.',
    ),
    counterexample: t(
      'In [4, 1, 5, 3], the search for 6 drops 5 before it meets 1.',
      '[4, 1, 5, 3] में 6 खोजते समय 1 से मिलने से पहले 5 हट जाता है।',
      '[4, 1, 5, 3] मध्ये 6 शोधताना 1 शी जोडी होण्यापूर्वीच 5 वगळला जातो.',
    ),
    nextQuestion: t(
      'How could you put the values in an order where each move is safe?',
      'मानों को किस क्रम में रखें ताकि हर चाल सही हो?',
      'प्रत्येक पाऊल योग्य ठरावे म्हणून संख्या कशा मांडाल?',
    ),
  }
}
