import type { Feedback } from '../shared/contracts.ts'
import type { Lang } from '../shared/course.ts'

export type Example = {
  group: 'English' | 'Hindi' | 'Marathi' | 'Mixed'
  language: Lang
  text: string
  expected: Feedback['evidenceStatus']
  // Scripted check on [8, 1, 6, 7] for target 7. No simulated learner gain.
  attempt: [number, number]
}
export const cases: Example[] = [
  {
    group: 'English',
    language: 'en',
    expected: 'correct',
    text: 'Sorted values put the largest at the right. If even that sum is low, move left inward. For excess, discard the largest because even the smallest partner is too big.',
    attempt: [1, 1],
  },
  {
    group: 'English',
    language: 'en',
    expected: 'partial',
    text: 'First sort the numbers, then look in from both ends.',
    attempt: [1, 6],
  },
  {
    group: 'English',
    language: 'en',
    expected: 'confused',
    text: 'Are these addresses in memory or two running threads?',
    attempt: [2, 2],
  },
  {
    group: 'English',
    language: 'en',
    expected: 'incorrect',
    text: 'The endpoints can find a target in any array. No preprocessing.',
    attempt: [0, 1],
  },
  {
    group: 'English',
    language: 'en',
    expected: 'incorrect',
    text: 'On a sorted array move the right pointer inward when the sum is too small because it has the largest value.',
    attempt: [0, 6],
  },
  {
    group: 'Hindi',
    language: 'hi',
    expected: 'correct',
    text: 'बढ़ते क्रम में योग कम हो तो सबसे बड़ा साथी भी कम है, इसलिए बाएँ पॉइंटर को आगे बढ़ाएँ। योग ज़्यादा हो तो दाएँ वाला हटाएँ।',
    attempt: [1, 1],
  },
  {
    group: 'Hindi',
    language: 'hi',
    expected: 'partial',
    text: 'दोनों तरफ से शुरुआत करके कम योग पर बाएँ वाला बढ़ता है।',
    attempt: [0, 1],
  },
  {
    group: 'Hindi',
    language: 'hi',
    expected: 'confused',
    text: 'क्या यहाँ कोई पेड़ बनाना है? मुझे समझ नहीं आया।',
    attempt: [0, 8],
  },
  {
    group: 'Hindi',
    language: 'hi',
    expected: 'incorrect',
    text: 'किसी भी क्रम में दो पॉइंटर सही जोड़ी निकालेंगे।',
    attempt: [1, 1],
  },
  {
    group: 'Hindi',
    language: 'hi',
    expected: 'partial',
    text: 'पहले क्रमबद्ध करूँगा। फिर दो मान जोड़ूँगा।',
    attempt: [1, 1],
  },
  {
    group: 'Marathi',
    language: 'mr',
    expected: 'correct',
    text: 'चढत्या क्रमात सर्वात मोठा जोडीदार घेऊनही बेरीज कमी असेल तर डावा पॉइंटर सरकवतो. बेरीज जास्त असेल तर उजवा डावीकडे आणतो.',
    attempt: [1, 1],
  },
  {
    group: 'Marathi',
    language: 'mr',
    expected: 'partial',
    text: 'आधी चढत्या क्रमाने संख्या मांडतो आणि दोन्ही टोके बघतो.',
    attempt: [1, 7],
  },
  {
    group: 'Marathi',
    language: 'mr',
    expected: 'confused',
    text: 'पॉइंटर म्हणजे माऊसचा बाण का? पुढे काय?',
    attempt: [2, 3],
  },
  {
    group: 'Marathi',
    language: 'mr',
    expected: 'incorrect',
    text: 'दोन पॉइंटर्स कोणत्याही array वर चालतात.',
    attempt: [0, 6],
  },
  {
    group: 'Marathi',
    language: 'mr',
    expected: 'incorrect',
    text: 'या प्रश्नाला क्रमाची गरज नाही. प्रत्येक वेळी दोन्ही टोके एकत्र हलवतो.',
    attempt: [2, 7],
  },
  {
    group: 'Mixed',
    language: 'hi',
    expected: 'correct',
    text: 'Sorted array mein sum low ho to left ko move karo, largest partner bhi chhota hai. High ho to right ko andar lao.',
    attempt: [1, 1],
  },
  {
    group: 'Mixed',
    language: 'hi',
    expected: 'partial',
    text: 'Input sorted hona chahiye, phir endpoints ko add karenge.',
    attempt: [1, 6],
  },
  {
    group: 'Mixed',
    language: 'mr',
    expected: 'confused',
    text: 'Pointer matlab variable? Loop कधी संपतो हेच कळत नाही.',
    attempt: [0, 0],
  },
  {
    group: 'Mixed',
    language: 'hi',
    expected: 'incorrect',
    text: 'Sort karna zaroori nahi, kisi bhi array mein same logic chalega.',
    attempt: [0, 1],
  },
  {
    group: 'Mixed',
    language: 'mr',
    expected: 'partial',
    text: 'Left आणि right चा sum जास्त असेल तर right एक घर हलवतो.',
    attempt: [1, 1],
  },
  {
    group: 'English',
    language: 'en',
    expected: 'correct',
    text: 'Nondecreasing input makes the outer pair extremal for each partner. Discard the lower endpoint on a deficit, the upper on an excess, as no remaining partner can bridge the gap.',
    attempt: [1, 1],
  },
  {
    group: 'Hindi',
    language: 'hi',
    expected: 'confused',
    text: 'क्या यहाँ क्रमबद्ध का मतलब सब संख्याएँ बराबर हैं? मैं अटका हूँ।',
    attempt: [2, 4],
  },
  {
    group: 'Marathi',
    language: 'mr',
    expected: 'partial',
    text: 'पहिल्या संख्येला शेवटची जोडून पाहतो. उत्तर मोठे आले तर शेवटची संख्या वगळतो.',
    attempt: [1, 1],
  },
  {
    group: 'Mixed',
    language: 'hi',
    expected: 'incorrect',
    text: 'Sorted list mein sum low ho tab bhi L aur R dono ko move karna safe hai because largest already try kiya.',
    attempt: [2, 6],
  },
]
