import { tr, type Check, type Lang, type Concept, type Probe, type Solution } from '../shared/course.ts'
import type { Feedback } from '../shared/contracts.ts'

export const ordered =
  /\bsort(ed|ing)?\b|\b(?:ascending|ordered)\b|चढत्या|क्रमबद्ध|बढ़ते|सॉर्ट|चढता|ஏறுவரிசை|ఆరోహణ|সাজানো|ছোট থেকে বড়|ঊর্ধ্বক্রম|ચડતા ક્રમ|ಏರಿಕೆ ಕ್ರಮ|ആരോഹണ|ਵਧਦੇ ਕ੍ਰਮ|ਚੜ੍ਹਦੇ ਕ੍ਰਮ|ବଢ଼ୁଥିବା କ୍ରମ|ସାନରୁ ବଡ଼/
const conditional =
  /\b(?:after|once|if|when|provided|already|as long as|baad|agar)\b|पहले से|पहले ही|अगर|यदि|आधीच|जर |असेल तर|केल्यावर|करने पर|के बाद|नंतर|பிறக|தான்|ஏற்கனவே|తర్వాత|ఇప్పటికే|পরেই|আগেই|પછી|પહેલેથી|ನಂತರ|ಈಗಾಗಲೇ|ശേഷം|നേരത്തേ|ਬਾਅਦ|ਪਹਿਲਾਂ ਹੀ|ପରେ|ଆଗରୁ/
const first = /\b(?:first|before|pehle|pahle)\b|आधी|पहले|முதலில்|முன்|ముందు|আগে|પહેલ|ಮೊದಲು|ആദ്യം|ਪਹਿਲਾਂ|ପ୍ରଥମେ/

// Look for a denial of sorting itself, not just a negation elsewhere in the explanation.
const optionalOrder = [
  /\b(?:no need to sort|(?:do not|don't|does not|doesn't) need to sort|sort(?:ed|ing)? (?:karna |hona )?zaroori nahi)\b/,
  /(?:क्रम में रखने|(?:sort|सॉर्ट) करने) की ज़?रूरत नहीं|(?:क्रमबद्ध|sort|sorted) (?:करना |होना )?ज़?रूरी नहीं/,
  /(?:क्रमाची|क्रमात असण्याची|सॉर्ट करण्याची) गरज नाही/,
  /ஏறுவரிசையில் இருக்க வேண்டியதில்லை|ஆரம்பத்தில் வரிசைப்படுத்தத் தேவையில்லை/,
  /క్రమంలో ఉండాల్సిన అవసరం లేదు|సార్ట్ చేయాల్సిన అవసరం లేదు/,
  /সাজানোর দরকার নেই|সাজানোর প্রয়োজন নেই/,
  /ગોઠવવાની જરૂર નથી|ક્રમમાં હોવાની જરૂર નથી/,
  /ಜೋಡಿಸುವ ಅಗತ್ಯವಿಲ್ಲ|ಕ್ರಮದಲ್ಲಿರಬೇಕಿಲ್ಲ/,
  /ആരോഹണക്രമത്തിൽ ആക്കേണ്ട ആവശ്യമില്ല|ക്രമീകരിക്കേണ്ട ആവശ്യമില്ല/,
  /ਕ੍ਰਮ ਵਿੱਚ ਰੱਖਣ ਦੀ ਲੋੜ ਨਹੀਂ|ਕ੍ਰਮ ਦੀ ਲੋੜ ਨਹੀਂ/,
  /ସଜାଇବା ଦରକାର ନାହିଁ|କ୍ରମର ଆବଶ୍ୟକତା ନାହିଁ/,
]

const anyOrder =
  /எந்த (?:array|வரிசை)|ஏதேனும் array|ఏ (?:array|క్రమం)|ఏదైనా array|যে\s?কো(নো|ন) (?:array|ক্রম)|કોઈ\s?પણ (?:array|ક્રમ)|ಯಾವುದೇ (?:array|ಕ್ರಮ)|ഏത് (?:അറേ|array|ക്രമ)|കൃത്യമായ ക്രമം വേണ്ട|ਕਿਸੇ ਵੀ (?:array|ਕ੍ਰਮ)|ଯେକୌଣସି (?:array|କ୍ରମ)/
// Veto only explicit denials. A question or a counterclaim is not evidence against the learner.
export function deniesOrder(text: string) {
  const s = text.toLowerCase().normalize()
  if (s.split(/[.,।;!\n]/u).some((part) => conditional.test(part) && ordered.test(part))) return false
  if (
    /[?？“”"]|\b(?:false|incorrect|myth|wrong|but|unless|cannot|never|fails?|hash map|brute force)\b|needs? (?:a )?sorted|चुकीच|गलत/.test(
      s,
    ) ||
    /(?:\bnot|n['’]t)\s+(?:\w+\s+){0,3}(?:work|find|solve|use|rely|valid|safe|true|reliable|agree|believe)/.test(s)
  )
    return false
  if (optionalOrder.some((pattern) => pattern.test(s))) return true
  if (first.test(s) && ordered.test(s)) return false
  if (
    /\b(?:kaam nahi kart[aei]|nahi chal(?:ta|ti|te|ega|egi|enge))\b/.test(s) ||
    /कोणत्याही.*नाही|किसी भी.*नहीं|हर.*नहीं|இல்லை|செய்யாது|కాదు|చేయవు|చేయదు|করে না|হয় না|চলবে না|નહીં|નથી|ಮಾಡುವುದಿಲ್ಲ|ಅಲ್ಲ|ഇല്ല|ക്കില്ല|ਨਹੀਂ|ନାହିଁ/.test(
      s,
    )
  )
    return false
  return (
    anyOrder.test(s) ||
    /(?:work|works|valid|safe|find|solve|use)(?:\s+[a-z-]+){0,6}\s+(?:any|every) array|(?:any|every) array (?:works|is fine|is safe)|unsorted array (also )?works|works (?:on|for) (?:an? )?unsorted|without sorting|need not (?:be )?sort|doesn.t need (?:to be )?sort|sort\w* (?:is )?not (required|needed)|किसी भी (?:array|क्रम)|कोणत्याही (?:array|क्रम)|सभी array|हर array|kisi bhi array/.test(
      s,
    )
  )
}

export function selectProbe(f: Feedback): Probe {
  return f.conceptId === 'pair' && f.correctElements.includes(f.rubricCriteria[0]) ? 'pointer' : 'core'
}

function problemData(id: Concept, variant: number, l: Lang, probe: Probe) {
  const t = tr(l)
  const n = (variant % 6) + 1
  const target = t('Target')
  const make = (
    input: string,
    question: string,
    options: [string, string, string],
    key: number,
    value: number,
    work: string,
  ) => {
    const shift = variant % 3
    return {
      input,
      question,
      options: options.slice(shift).concat(options.slice(0, shift)),
      key: (key + 3 - shift) % 3,
      value,
      work,
    }
  }
  switch (id) {
    case 'pair': {
      if (probe === 'pointer') {
        const low = variant % 2 === 0
        const values = [n, n + 1, n + 3, n + 5, n + 8]
        const goal = 2 * n + (low ? 11 : 3)
        const left = low ? n + 1 : n
        const right = low ? n + 8 : n + 5
        return make(
          `[${values.join(', ')}]   ·   ${target} ${goal}`,
          t('Start at the two ends. Which pointer moves first? Enter the next sum after one move.'),
          ['L + 1', 'R − 1', 'L + 1, R − 1'],
          low ? 0 : 1,
          left + right,
          `${n} + ${n + 8} ${low ? '<' : '>'} ${goal} → ${left} + ${right} = ${left + right}`,
        )
      }
      const high = 6 + (variant % 4)
      const values = [high + 2, n, high, high + 1]
      return make(
        `[${values.join(', ')}]   ·   ${target} ${n + high}`,
        t('Before applying the pair-sum rule, what must you do? Enter the smaller value of the matching pair.'),
        [t('Keep the original order'), t('Sort in ascending order'), t('Remove the last value')],
        1,
        n,
        `[${[...values].sort((a, b) => a - b).join(', ')}] → ${n} + ${high} = ${n + high}`,
      )
    }
    case 'binary': {
      const values = Array.from({ length: 5 }, (_, i) => n + i * 2)
      const index = variant % 2 === 0 ? 3 : 1
      return make(
        `[${values.join(', ')}] · ${target} ${values[index]}`,
        t('With 0-based indices, which assignment follows the first comparison? Enter the new boundary index.'),
        ['L = mid + 1', 'R = mid − 1', 'L = mid'],
        index === 3 ? 0 : 1,
        index,
        `A[2] = ${values[2]} ${index === 3 ? '<' : '>'} ${values[index]} → ${index === 3 ? 'L = 2 + 1' : 'R = 2 − 1'} = ${index}`,
      )
    }
    case 'sort': {
      const values = variant % 2 === 0 ? [n + 4, n + 1, n] : [n, n + 3, n + 2]
      return make(
        '[' + values.join(', ') + ']',
        t('What happens to the first pair? Enter the last value after a full left-to-right pass.'),
        [t('Keep it'), t('Swap it'), t('Delete it')],
        Number(values[0] > values[1]),
        Math.max(...values),
        `max(${values.join(', ')}) = ${Math.max(...values)}`,
      )
    }
    case 'range':
      return make(
        `range(${n}, ${n + 4})`,
        t('Which boundary is excluded? Enter the last value visited.'),
        ['start', 'stop', t('Neither')],
        1,
        n + 3,
        `stop − 1 = ${n + 4} − 1 = ${n + 3}`,
      )
    case 'lists':
      return make(
        `a = [${n + 2}, ${n + 6}, ${n + 1}, ${n}]\na[-2]`,
        t('Which forward index is equivalent? Enter the value read.'),
        ['a[3]', 'a[1]', 'a[2]'],
        2,
        n + 1,
        `a[4 − 2] = a[2] = ${n + 1}`,
      )
    case 'loops':
      return make(
        `for x in [${n}, 3, ${n + 1}]:\n    total += x`,
        t('Where should total = 0 go to sum every item? Enter the final sum.'),
        [t('Before the loop'), t('Inside the loop'), t('After the loop')],
        0,
        2 * n + 4,
        `0 + ${n} + 3 + ${n + 1} = ${2 * n + 4}`,
      )
    case 'html':
      return make(
        `${n + 1} × <button>   2 × <div>`,
        t('Which element has native keyboard activation? How many elements here receive Tab focus by default?'),
        ['<div>', '<button>', '<span>'],
        1,
        n + 1,
        `${n + 1} × 1 + 2 × 0 = ${n + 1}`,
      )
    case 'css':
      return make(
        `box-sizing: content-box;\nwidth: ${n * 10}px; padding: ${n + 1}px;\nborder: 2px solid;`,
        t('What is added to the content width? Enter the outside width in px.'),
        ['padding', 'padding + border', '2 × (padding + border)'],
        2,
        n * 10 + 2 * (n + 1 + 2),
        `${n * 10} + 2 × (${n + 1} + 2) = ${n * 10 + 2 * (n + 3)}px`,
      )
    case 'events':
      return make(
        `let n = ${n};\nfunction add() { n += 2 }\n${n + 1} × click`,
        t('Which listener argument runs add once per click? Enter the final n.'),
        ['add', 'add()', 'n'],
        0,
        n + 2 * (n + 1),
        `${n} + 2 × ${n + 1} = ${n + 2 * (n + 1)}`,
      )
  }
}

export function problem(id: Concept, variant: number, l: Lang, probe: Probe = 'core'): Check {
  const { input, question, options } = problemData(id, variant, l, probe)
  return { input, question, options }
}
export function solution(id: Concept, variant: number, l: Lang, probe: Probe): Solution {
  const { options, key, value, work } = problemData(id, variant, l, probe)
  return { method: options[key], value, work }
}
export function grade(id: Concept, variant: number, choice: number, value: number, probe: Probe = 'core') {
  const expected = problemData(id, variant, 'en', probe)
  const decision = choice === expected.key
  const calculation = value === expected.value
  return { decision, calculation, passed: decision && calculation }
}
