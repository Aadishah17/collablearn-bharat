import type { Concept, Lang } from '../shared/course.ts'
import { tr } from '../shared/course.ts'
import { lesson, sampleClaim } from '../shared/lessons.ts'
import { feedback } from '../shared/contracts.ts'

// These are deliberately limited, visible demo rules. Only the separate check awards mastery.
const patterns: Record<Concept, RegExp[]> = {
  pair: [
    /\bsort(ed|ing)?\b|ascending|चढत्या|क्रमबद्ध|बढ़ते|सॉर्ट|चढता/,
    /move|shift|बढ़|हट|सरक|हलव|badha|increment/,
    /largest|smallest|maximum|minimum|cannot|बड़ा|छोटा|मोठ|लहान|शक्य नाही|सबसे|अशक्य|bada/,
  ],
  binary: [/\bsorted\b|ascending|क्रमबद्ध|चढत्या|बढ़ते|सॉर्ट/, /mid|बीच|मध/, /mid *[+-] *1|exclude|वगळ|हटा/],
  sort: [/adjacent|neighbo|पास|शेजार/, /swap|बदल/, /largest|max|बड़|मोठ/],
  range: [/start|शुरू|सुरुवात|zero|0/, /exclu|before|not includ|पहले|आधी|नहीं|नाही/, /step|one|एक|1/],
  lists: [/zero|0|शून्य/, /end|last|आखिर|शेवट/, /bound|length|लंबाई|लांबी/],
  loops: [/outside|before|once|पहले|बाहर|आधी|बाहेर/, /add|\+=|जोड|जोड़|मिळव/, /sum|total|योग|बेरीज/],
  html: [/button|बटन|बटण/, /tab|focus|फोकस/, /enter|space|कीबोर्ड|keyboard/],
  css: [/content-box|content|सामग्री|मजकूर/, /padding|पॅडिंग/, /border|बॉर्डर/],
  events: [/reference|without|संदर्भ|कंस|बिना/, /click|क्लिक/, /count|increment|बढ़|वाढ/],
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
    const low = /sum (?:is )?(?:too )?(?:low|small|below|kam)|योग कम|बेरीज कमी/.test(clause)
    const high = /sum (?:is )?(?:too )?(?:high|large|above|zyada)|योग (?:ज़्यादा|अधिक)|बेरीज जास्त/.test(clause)
    if (low === high) return false
    const moveRight =
      /move (?:the )?(?:right|r)\b|right ko (?:move|andar)|दाए?[ँं] (?:वाला|पॉइंटर)|उजवा (?:पॉइंटर|हलव)/.test(clause)
    const moveLeft =
      /move (?:the )?(?:left|l)\b|left ko (?:move|andar)|बाए?[ँं] (?:वाला|पॉइंटर)|डावा (?:पॉइंटर|हलव)/.test(clause)
    return (
      (low && moveRight) ||
      (high && moveLeft) ||
      /move both|dono ko move|दोन्ही टोके एकत्र|दोनों को एक साथ/.test(clause)
    )
  })
}

export function demoAssess(id: Concept, l: Lang, text: string) {
  const t = tr(l)
  const unit = lesson(id, l)
  const s = text.toLowerCase()
  const exception =
    /not (?:work|valid|safe|true|reliable).*any array|cannot.*any array|doesn.t work.*any array|कोणत्याही.*चालत नाही|हर.*नहीं चलता|unsorted.*(fails|miss|नाही|नहीं)|needs? (a )?sorted/.test(
      s,
    )
  const rejectsOrder =
    (id === 'pair' || id === 'binary') &&
    !exception &&
    /any array|every array|unsorted array (also )?works|works (?:on|for) (?:an? )?unsorted|without sorting|need not (?:be )?sort|doesn.t need (?:to be )?sort|sort\w* (?:is )?not (required|needed)|किसी भी|कोणत्याही|सभी array|हर array|kisi bhi|zaroori nahi|जरूरी नहीं|गरज नाही/.test(
      s,
    )
  const wrongMove = id === 'pair' && reversedMove(s)
  const mistaken = mistakes[id]?.test(s) && !/\b(not|never|false)\b|नहीं|नाही/.test(s)
  const met = patterns[id].map((re) => re.test(s))
  if (mistaken) met.fill(false)
  if (rejectsOrder) met[0] = false
  if (id === 'pair') {
    met[1] &&= !wrongMove && /left|right|दाए|बाए|डाव|उजव|\b[lr]\b/.test(s)
    met[2] &&= met[0] && met[1]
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
  if (mistaken) misconceptions.push(sampleClaim(id, l))
  if (rejectsOrder)
    misconceptions.push(
      t('The rule works for every array.', 'यह नियम हर array पर काम करता है।', 'हा नियम कोणत्याही array वर चालतो.'),
    )
  if (wrongMove)
    misconceptions.push(
      t(
        'Discarding the wrong endpoint can hide a valid pair.',
        'गलत सिरा हटाने से सही जोड़ी छूट सकती है।',
        'चुकीचे टोक वगळल्यास योग्य जोडी चुकू शकते.',
      ),
    )
  return feedback.parse({
    conceptId: id,
    rubricCriteria: unit.criteria,
    studentClaims: [text],
    correctElements: unit.criteria.filter((_, i) => met[i]),
    misconceptions,
    missingPrerequisites: unit.criteria.filter((_, i) => !met[i]),
    explanation: met[0] ? unit.body : unit.failure,
    counterexample:
      wrongMove && met[0]
        ? t(
            'In [1, 3, 6] for 9, discarding 6 at 1 + 6 loses the pair 3 + 6.',
            '[1, 3, 6] में 9 के लिए 1 + 6 पर 6 हटाने से 3 + 6 छूटता है।',
            '[1, 3, 6] मध्ये 9 साठी 1 + 6 नंतर 6 वगळल्यास 3 + 6 चुकते.',
          )
        : unit.counterexample,
    nextQuestion:
      wrongMove && met[0]
        ? t(
            'Which end can you discard when the sum is too small?',
            'योग कम हो तो कौन सा सिरा हटा सकते हैं?',
            'बेरीज कमी असल्यास कोणते टोक वगळू शकता?',
          )
        : unit.nextQuestion,
    evidenceStatus: status,
    recommendedAction: status === 'correct' ? 'practice' : status === 'confused' ? 'clarify' : 'review',
  })
}
