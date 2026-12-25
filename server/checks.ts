import { tr, type Check, type Lang, type Concept, type Probe, type Solution } from '../shared/course.ts'
import type { Feedback } from '../shared/contracts.ts'

export function selectProbe(f: Feedback): Probe {
  return f.conceptId === 'pair' && f.correctElements.includes(f.rubricCriteria[0]) ? 'pointer' : 'core'
}

function problemData(id: Concept, variant: number, l: Lang, probe: Probe) {
  const t = tr(l)
  const n = (variant % 6) + 1
  const target = t('Target', 'लक्ष्य', 'लक्ष्य')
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
          t(
            'Start at the two ends. Which pointer moves first? Enter the next sum after one move.',
            'दोनों सिरों से शुरू करें। पहले कौन सा पॉइंटर बदलेगा? एक कदम के बाद का योग लिखें।',
            'दोन्ही टोकांपासून सुरुवात करा. प्रथम कोणता पॉइंटर सरकेल? एका पावलानंतरची बेरीज लिहा.',
          ),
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
        t(
          'Before applying the pair-sum rule, what must you do? Enter the smaller value of the matching pair.',
          'जोड़ी खोजने का नियम लगाने से पहले क्या करें? सही जोड़ी का छोटा मान लिखें।',
          'जोडी शोधण्याचा नियम वापरण्यापूर्वी काय कराल? योग्य जोडीतील लहान संख्या लिहा.',
        ),
        [
          t('Keep the original order', 'मूल क्रम रखें', 'मूळ क्रम ठेवा'),
          t('Sort in ascending order', 'बढ़ते क्रम में लगाएँ', 'चढत्या क्रमाने मांडा'),
          t('Remove the last value', 'आखिरी मान हटाएँ', 'शेवटची संख्या काढा'),
        ],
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
        t(
          'With 0-based indices, which assignment follows the first comparison? Enter the new boundary index.',
          'इंडेक्स 0 से शुरू हैं। पहली तुलना के बाद कौन सी सीमा बदलेंगे? उसका नया इंडेक्स लिखें।',
          'इंडेक्स 0 पासून सुरू आहेत. पहिल्या तुलनेनंतर कोणती सीमा बदलाल? तिचा नवा इंडेक्स लिहा.',
        ),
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
        t(
          'What happens to the first pair? Enter the last value after a full left-to-right pass.',
          'पहली जोड़ी का क्या करेंगे? बाएँ से दाएँ पूरा दौर होने पर आखिरी मान लिखें।',
          'पहिल्या जोडीचे काय कराल? डावीकडून उजवीकडे पूर्ण फेरी झाल्यावर शेवटची संख्या लिहा.',
        ),
        [t('Keep it', 'रखें', 'ठेवा'), t('Swap it', 'बदलें', 'जागा बदला'), t('Delete it', 'हटाएँ', 'काढून टाका')],
        Number(values[0] > values[1]),
        Math.max(...values),
        `max(${values.join(', ')}) = ${Math.max(...values)}`,
      )
    }
    case 'range':
      return make(
        `range(${n}, ${n + 4})`,
        t(
          'Which boundary is excluded? Enter the last value visited.',
          'कौन सी सीमा शामिल नहीं है? आखिरी मान लिखें।',
          'कोणती मर्यादा वगळली आहे? शेवटची संख्या लिहा.',
        ),
        ['start', 'stop', t('Neither', 'कोई नहीं', 'एकही नाही')],
        1,
        n + 3,
        `stop − 1 = ${n + 4} − 1 = ${n + 3}`,
      )
    case 'lists':
      return make(
        `a = [${n + 2}, ${n + 6}, ${n + 1}, ${n}]\na[-2]`,
        t(
          'Which forward index is equivalent? Enter the value read.',
          'कौन सा इंडेक्स समान है? मिलने वाला मान लिखें।',
          'कोणता इंडेक्स समान आहे? मिळणारी संख्या लिहा.',
        ),
        ['a[3]', 'a[1]', 'a[2]'],
        2,
        n + 1,
        `a[4 − 2] = a[2] = ${n + 1}`,
      )
    case 'loops':
      return make(
        `for x in [${n}, 3, ${n + 1}]:\n    total += x`,
        t(
          'Where should total = 0 go to sum every item? Enter the final sum.',
          'सभी मान जोड़ने के लिए total = 0 कहाँ होगा? कुल योग लिखें।',
          'सर्व संख्या मिळवण्यासाठी total = 0 कुठे लिहाल? अंतिम बेरीज लिहा.',
        ),
        [
          t('Before the loop', 'लूप के पहले', 'लूपपूर्वी'),
          t('Inside the loop', 'लूप के अंदर', 'लूपमध्ये'),
          t('After the loop', 'लूप के बाद', 'लूपनंतर'),
        ],
        0,
        2 * n + 4,
        `0 + ${n} + 3 + ${n + 1} = ${2 * n + 4}`,
      )
    case 'html':
      return make(
        `${n + 1} × <button>   2 × <div>`,
        t(
          'Which element has native keyboard activation? How many elements here receive Tab focus by default?',
          'कौन सा तत्व कीबोर्ड से सीधे चलता है? Tab से मूल रूप से कितने तत्वों पर जा सकते हैं?',
          'कोणता घटक कीबोर्डने थेट चालतो? Tab ने मूळतः किती घटकांवर जाता येते?',
        ),
        ['<div>', '<button>', '<span>'],
        1,
        n + 1,
        `${n + 1} × 1 + 2 × 0 = ${n + 1}`,
      )
    case 'css':
      return make(
        `box-sizing: content-box;\nwidth: ${n * 10}px; padding: ${n + 1}px;\nborder: 2px solid;`,
        t(
          'What is added to the content width? Enter the outside width in px.',
          'सामग्री की चौड़ाई में क्या जोड़ेंगे? बाहरी चौड़ाई px में लिखें।',
          'मजकुराच्या रुंदीत काय मिळवाल? बाहेरची रुंदी px मध्ये लिहा.',
        ),
        ['padding', 'padding + border', '2 × (padding + border)'],
        2,
        n * 10 + 2 * (n + 1 + 2),
        `${n * 10} + 2 × (${n + 1} + 2) = ${n * 10 + 2 * (n + 3)}px`,
      )
    case 'events':
      return make(
        `let n = ${n};\nfunction add() { n += 2 }\n${n + 1} × click`,
        t(
          'Which listener argument runs add once per click? Enter the final n.',
          'किस लिसनर से हर क्लिक पर add एक बार चलेगा? अंतिम n लिखें।',
          'कोणत्या लिसनरमुळे प्रत्येक क्लिकवर add एकदा चालेल? अंतिम n लिहा.',
        ),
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
