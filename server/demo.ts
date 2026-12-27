import type { Concept, Lang } from '../shared/course.ts'
import { tr } from '../shared/course.ts'
import { lesson, movementExample, sampleClaim } from '../shared/lessons.ts'
import { feedback } from '../shared/contracts.ts'
import { deniesOrder, ordered } from './checks.ts'

// These are deliberately limited, visible demo rules. Only the separate check awards mastery.
const extreme =
  /largest|smallest|maximum|minimum|बड़ा|छोटा|मोठ|लहान|सबसे|bada|மீதமுள்ள பெரிய|மிகப்பெரி|மிகச்சிறி|మిగిలిన వాటిలో పెద్ద|అతి పెద్ద|అతి చిన్న|সবচেয়ে|સૌથી|ಅತಿ ದೊಡ್ಡ|ಅತಿ ಚಿಕ್ಕ|ഏറ്റവും|ਸਭ ਤੋਂ|ସବୁଠୁ|ସବୁଠାରୁ/
const before = /before|पहले|आधी|முன்|ముంద|আগে|પહેલ|ಮೊದಲ|മുമ്പ|ਪਹਿਲ|ପୂର୍ବ/
const movement = /move|shift|बढ़|हट|सरक|हलव|badha|increment|நகர|కదప|সরা|ખસેડ|ಸರಿಸ|നീക്ക|ਖਿਸਕ|ਹਿਲਾ|ਘੁਮਾ|ଘୁଞ୍ଚ/
const patterns: Record<Concept, RegExp[]> = {
  pair: [ordered, movement, extreme],
  binary: [ordered, /mid|बीच|मध|நடு|మధ్య|মাঝ|મધ્ય|ಮಧ್ಯ|നടുവി|ਵਿਚਕਾਰ|ମଝି/, /mid *[+−-] *1|exclude|वगळ|हटा/],
  sort: [
    /adjacent|neighbo|पास|शेजार|அடுத்தடுத்த|పక్కపక్క|পাশাপাশি|પડોશી|ಅಕ್ಕಪಕ್ಕ|അടുത്തടുത്ത|ਨਾਲ-ਨਾਲ|ਨਾਲ ਲੱਗ|ପାଖାପାଖି/,
    /swap|बदल|மாற்ற|మార్|বদল|બદલ|ಬದಲ|മാറ്റ|ਬਦਲ|ବଦଳ/,
    extreme,
  ],
  range: [/start|शुरू|सुरुवात|zero|0/, before, /step|one|एक|1/],
  lists: [
    /zero|0|शून्य/,
    /end|last|अंत|आखिर|शेवट|இறுதி|கடைசி|முடிவ|చివర|শেষ|અંત|ಕೊನೆ|അവസാന|ਅੰਤ|ଶେଷ/,
    /bound|length|सीमा|लंबी|लंबाई|लांबी|நீள|పొడవు|দৈর্ঘ্য|લંબાઈ|ಉದ್ದ|നീള|ਲੰਬਾਈ|ଲମ୍ବ/,
  ],
  loops: [before, /add|\+=|जोड|जोड़|मिळव/, /sum|total|योग|बेरीज/],
  html: [/button|बटन|बटण/, /tab|focus|फोकस/, /enter|space|कीबोर्ड|keyboard/],
  css: [/content-box|content|सामग्री|मजकूर/, /padding|पॅडिंग/, /border|बॉर्डर/],
  events: [/reference|without|संदर्भ|कंस|बिना|,\s*increment\s*\)/, /click|क्लिक/, /count|increment|बढ़|वाढ/],
}

const mistakes: Partial<Record<Concept, RegExp>> = {
  sort: /one pass (always )?sorts|एक दौर.*हमेशा|एका फेरीत नेहमी/,
  range: /range (includes|counts) (the )?stop|stop (is )?included|stop भी शामिल है|stop सुद्धा येतो/,
  lists: /first index is (1|one)\b|indexing starts (at|from) (1|one)\b|पहला इंडेक्स 1|पहिला इंडेक्स 1/,
  loops: /^reset (the )?(sum|total) inside|लूप के अंदर total को 0 करें|लूपमध्ये total शून्य करा/,
  html: /div gets (keyboard )?focus by default|div पर अपने आप फोकस आता|div वर आपोआप फोकस येतो/,
  css: /content-box includes padding|content-box में padding चौड़ाई में शामिल है|content-box मध्ये padding रुंदीत धरले जाते/,
  events: /pass add\(\) as (the )?click listener|add\(\) को क्लिक लिसनर|add\(\) हा क्लिक लिसनर/,
}

function reversedMove(s: string) {
  return s.split(/[.।;!?]|\b(?:but|whereas|otherwise)\b/).some((clause) => {
    if (/\b(?:don't|do not|never|avoid)\b|मत |नका/.test(clause)) return false
    const low =
      /\bsum\s*<\s*target\b|\btarget\s*>\s*sum\b|sum (?:is )?(?:too )?(?:low|small|below|kam|less than (?:the )?target)|योग (?:लक्ष्य से )?कम|बेरीज (?:लक्ष्यापेक्षा )?कमी|தொகை குறை|మొత్తం తక్కువ|যোগফল কম|સરવાળો ઓછ|ಮೊತ್ತ ಕಡಿಮೆ|തുക കുറ|ਜੋੜ ਘੱਟ|ଯୋଗଫଳ କମ/.test(
        clause,
      )
    const high =
      /\bsum\s*>\s*target\b|\btarget\s*<\s*sum\b|sum (?:is )?(?:too )?(?:high|large|above|zyada|(?:greater|more) than (?:the )?target)|योग (?:लक्ष्य से )?(?:ज़?्यादा|अधिक)|बेरीज (?:लक्ष्यापेक्षा )?जास्त|தொகை அதிக|మొత్తం ఎక్కువ|যোগফল বেশি|સરવાળો વધ|ಮೊತ್ತ ಹೆಚ್ಚ|തുക കൂടുതൽ|ਜੋੜ ਵੱਧ|ଯୋଗଫଳ ଅଧିକ/.test(
        clause,
      )
    if (low === high) return false
    const moveRight =
      /move (?:the )?(?:right|r)\b|right ko (?:move|andar)|दाए?[ँं] (?:वाला|पॉइंटर)|उजवा (?:पॉइंटर|हलव)/.test(clause)
    const moveLeft =
      /move (?:the )?(?:left|l)\b|left ko (?:move|andar)|बाए?[ँं] (?:वाला|पॉइंटर)|डावा (?:पॉइंटर|हलव)/.test(clause)
    return (
      (low && (moveRight || (movement.test(clause) && /\br\b/.test(clause) && !/\bl\b/.test(clause)))) ||
      (high && (moveLeft || (movement.test(clause) && /\bl\b/.test(clause) && !/\br\b/.test(clause)))) ||
      /move both|dono ko move|दोन्ही टोके एकत्र|दोनों को एक साथ/.test(clause)
    )
  })
}

export function demoAssess(id: Concept, l: Lang, text: string) {
  const t = tr(l)
  const unit = lesson(id, l)
  const s = text.toLowerCase()
  const sample = sampleClaim(id, l).toLowerCase().replace(/[।.]$/, '')
  const matchesSample = s.trim().replace(/[।.!]$/, '') === sample
  const rejectsOrder = (id === 'pair' || id === 'binary') && deniesOrder(s)
  const wrongMove = id === 'pair' && reversedMove(s)
  const mistaken = matchesSample || (mistakes[id]?.test(s) && !/\b(not|never|false)\b|नहीं|नाही/.test(s))
  const met = patterns[id].map((re) => re.test(s))
  if (id === 'range') met[1] ||= /exclu|not includ|नहीं|नाही/.test(s)
  if (id === 'loops') met[0] ||= /outside|once|बाहर|बाहेर/.test(s)
  if (mistaken) met.fill(false)
  if (rejectsOrder) met[0] = false
  if (id === 'pair') {
    met[1] &&=
      !wrongMove &&
      /left|right|दाए|बाए|डाव|उजव|\b[lr]\b|இடது|வலது|ఎడమ|కుడి|বাঁদিক|ডানদিক|ડાબ|જમણ|ಎಡ|ಬಲ|ഇടത്|വലത്|ਖੱਬ|ਸੱਜ|ବାମ|ଡାହାଣ/.test(
        s,
      )
    met[2] = met[0] && met[1] && (met[2] || /cannot|शक्य नाही|अशक्य/.test(s))
  }
  const status =
    rejectsOrder || wrongMove || mistaken
      ? 'incorrect'
      : met.every(Boolean)
        ? 'correct'
        : met.some(Boolean)
          ? 'partial'
          : 'confused'
  const misconceptions = []
  if (mistaken && !rejectsOrder) misconceptions.push(sampleClaim(id, l))
  if (rejectsOrder) misconceptions.push(t('The rule works for every array.'))
  if (wrongMove) misconceptions.push(t('Discarding the wrong endpoint can hide a valid pair.'))
  const followUp = id === 'pair' && met[0] ? movementExample(l) : unit
  return feedback.parse({
    conceptId: id,
    rubricCriteria: unit.criteria,
    studentClaims: [text],
    correctElements: unit.criteria.filter((_, i) => met[i]),
    misconceptions,
    missingPrerequisites: unit.criteria.filter((_, i) => !met[i]),
    explanation: met[0] ? unit.body : unit.failure,
    counterexample: followUp.counterexample,
    nextQuestion: followUp.nextQuestion,
    evidenceStatus: status,
    recommendedAction: status === 'correct' ? 'practice' : status === 'confused' ? 'clarify' : 'review',
  })
}
