import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { concepts, languages, names, tr } from '../shared/course.ts'
import hi from '../shared/locales/hi.ts'
import { lesson, sampleClaim } from '../shared/lessons.ts'
import { language } from '../shared/contracts.ts'
import { parseArray, parseInteger } from '../shared/trace.ts'
import { Sarvam } from '../server/sarvam.ts'
import { assess, generateLesson, demoHint } from '../server/tutor.ts'
import { demoAssess } from '../server/demo.ts'
import { deniesOrder, problem } from '../server/checks.ts'
import { encodeWav } from '../shared/audio.ts'

const supported = ['en', 'hi', 'mr', 'ta', 'te', 'bn', 'gu', 'kn', 'ml', 'pa', 'or']
const zeros = [...'0००௦౦০૦೦൦੦୦']

test('catalogs preserve placeholders, code, equations, limits and lesson examples', async () => {
  const tokens = (s: string) =>
    s
      .match(
        /\{\w+\}|\[[0-9, LR]+\]|a\[-?\d+\]|range\([^)]+\)|IndexError|<button type="button">|<div>|addEventListener\("click", increment\)|(?:add|increment)\(\)|total (?:\+= x|= 0)|mid [−+] 1|L > R|(?:stop|n) − 1|content-box|border-box|45|6,000|1,200|1998|Sarvam|Saaras|Bulbul|Document AI|\b(?:Tab|Space|HTML|API|Python|CSS|PNG|L|R|DSA)\b/g,
      )
      ?.sort() ?? []
  const keys = Object.keys(hi).sort()
  for (const l of languages.slice(1)) {
    const catalog: Record<string, string> = (await import(`../shared/locales/${l}.ts`)).default
    assert.deepEqual(Object.keys(catalog).sort(), keys)
    for (const key of keys) {
      const message = catalog[key]
      assert.ok(message.trim() && !message.includes('�'), l + ' ' + key)
      assert.equal(message.trim(), message, l + ' ' + key)
      assert.deepEqual(tokens(message), tokens(key), l + ' ' + key)
      if (key.includes('Enter or Space')) assert.match(message, /\bEnter\b/, l)
    }
    assert.notEqual(tr(l)('Array'), 'Array')
    assert.ok(tr(l)('Search failed. It missed {match}.').includes('{match}'))
  }
})

test('the offline tutor understands native paraphrases as well as its fixed recordings', () => {
  const trials = {
    ta: [
      'எந்த array ஆனாலும் இது சரி',
      'ஏறுவரிசையில் மிகப்பெரிய எண்ணைக் கூட்டியும் தொகை குறைவு என்றால் L நகரும்',
      'தொகை குறைவாக இருந்தால் R நகரும்',
      'ஏன்?',
    ],
    te: [
      'ఏ array లోనైనా ఇది సరిపోతుంది',
      'ఆరోహణ క్రమంలో అతి పెద్ద విలువతో కూడా మొత్తం తక్కువైతే L కదపాలి',
      'మొత్తం తక్కువైతే R కదపాలి',
      'ఎందుకు?',
    ],
    bn: [
      'যেকোনো array নিলেই হবে',
      'সাজানো array-তে সবচেয়ে বড় মান দিয়েও যোগফল কম হলে L সরাই',
      'যোগফল কম হলে R সরাই',
      'কেন?',
    ],
    gu: [
      'કોઈ પણ array માં જવાબ મળે',
      'ચડતા ક્રમમાં સૌથી મોટી સંખ્યા સાથે પણ સરવાળો ઓછો હોય તો L ખસેડું',
      'સરવાળો ઓછો હોય તો R ખસેડું',
      'કેમ?',
    ],
    kn: [
      'ಯಾವುದೇ array ಆದರೂ ಸಾಕು',
      'ಏರಿಕೆ ಕ್ರಮದಲ್ಲಿ ಅತಿ ದೊಡ್ಡ ಮೌಲ್ಯ ಸೇರಿಸಿದರೂ ಮೊತ್ತ ಕಡಿಮೆಯಾದರೆ L ಸರಿಸಬೇಕು',
      'ಮೊತ್ತ ಕಡಿಮೆಯಾದರೆ R ಸರಿಸಬೇಕು',
      'ಏಕೆ?',
    ],
    ml: [
      'ഏത് അറേയിലും ഉത്തരം കിട്ടും',
      'ആരോഹണക്രമത്തിൽ ഏറ്റവും വലിയ സംഖ്യ കൂട്ടിയിട്ടും തുക കുറവാണെങ്കിൽ L നീക്കണം',
      'തുക കുറവാണെങ്കിൽ R നീക്കണം',
      'എന്തുകൊണ്ട്?',
    ],
    pa: [
      'ਕਿਸੇ ਵੀ array ਵਿੱਚ ਜਵਾਬ ਮਿਲੇਗਾ',
      'ਵਧਦੇ ਕ੍ਰਮ ਵਿੱਚ ਸਭ ਤੋਂ ਵੱਡਾ ਅੰਕ ਜੋੜ ਕੇ ਵੀ ਜੋੜ ਘੱਟ ਹੋਵੇ ਤਾਂ L ਖਿਸਕਾਓ',
      'ਜੋੜ ਘੱਟ ਹੋਵੇ ਤਾਂ R ਖਿਸਕਾਓ',
      'ਕਿਉਂ?',
    ],
    or: [
      'ଯେକୌଣସି array ରେ ଉତ୍ତର ମିଳିବ',
      'ବଢ଼ୁଥିବା କ୍ରମରେ ସବୁଠୁ ବଡ଼ ମାନ ସହ ଯୋଗଫଳ କମ୍ ହେଲେ L ଘୁଞ୍ଚାନ୍ତୁ',
      'ଯୋଗଫଳ କମ୍ ହେଲେ R ଘୁଞ୍ଚାନ୍ତୁ',
      'କାହିଁକି?',
    ],
  }
  for (const l of Object.keys(trials) as Array<keyof typeof trials>) {
    const [falseClaim, valid, wrong, why] = trials[l]
    for (const id of ['pair', 'binary'] as const)
      assert.equal(demoAssess(id, l, falseClaim).evidenceStatus, 'incorrect', l)
    assert.equal(demoAssess('pair', l, valid).evidenceStatus, 'correct', l)
    assert.equal(demoAssess('pair', l, wrong).evidenceStatus, 'incorrect', l)
    assert.equal(
      demoHint('pair', { language: l, skill: 'dsa', level: 'beginner', goal: 'basics' }, why),
      lesson('pair', l).failure,
    )
  }
})

test('the offline tutor distinguishes all lesson explanations from their sample misconceptions', () => {
  for (const l of languages) {
    for (const id of concepts) {
      const status = (claim: string) => demoAssess(id, l, claim).evidenceStatus
      assert.equal(status(lesson(id, l).body), 'correct', l + ' ' + id)
      assert.equal(status(sampleClaim(id, l)), 'incorrect', l + ' ' + id)
    }
  }
})

test('all eleven languages have real lessons, checks, captions and offline audio', () => {
  assert.deepEqual([...languages].sort(), [...supported].sort())
  assert.equal(language.safeParse('od').success, false)
  for (const l of languages) {
    const base = zeros[supported.indexOf(l)].charCodeAt(0)
    const script =
      l === 'en'
        ? /[a-zA-Z]/
        : new RegExp('[' + String.fromCharCode(base - 0x66) + '-' + String.fromCharCode(base + 0x19) + ']')
    assert.match(names[l], script)
    for (const id of concepts) {
      const unit = lesson(id, l)
      for (const text of [
        unit.objective,
        unit.body,
        unit.ask,
        unit.failure,
        unit.nextQuestion,
        sampleClaim(id, l),
        problem(id, 0, l).question,
      ]) {
        assert.match(text, script, l + ' ' + id + ' ' + text)
      }
      for (const part of ['body', 'failure'])
        assert.ok(readFileSync('public/spoken/' + l + '-' + id + '-' + part + '.mp3').length > 1000)
    }
    const captions = readFileSync('public/walkthrough/' + l + '.vtt', 'utf8')
    const timing = (s: string) => s.match(/^.* --> .*$/gm)
    assert.deepEqual(timing(captions), timing(readFileSync('public/walkthrough/en.vtt', 'utf8')))
    assert.equal(captions.match(/ --> /g)?.length, 44)
    assert.match(captions, script)
    const cues = captions.trim().split(/\r?\n\r?\n/)
    for (const [i, cue] of cues.slice(1).entries()) {
      const [id, , ...lines] = cue.split(/\r?\n/)
      assert.equal(Number(id), i + 1)
      assert.ok(lines.length > 0 && lines.every((line) => line.trim() && !line.includes('�')))
    }
    if (l !== 'en') {
      assert.ok(cues[9].includes('1 + 15 = 16') && cues[9].includes('10'), l)
    }
  }
})

test('all native digits work in arrays and checks without accepting decimal or code syntax', () => {
  for (const zero of zeros) {
    const digit = (n: number) => String.fromCharCode(zero.charCodeAt(0) + n)
    assert.deepEqual(parseArray('−' + digit(4) + ', ' + zero + ', ' + digit(9) + digit(1)), [-4, 0, 91])
    assert.equal(parseInteger(digit(8) + '.' + digit(1), 999), null)
    assert.equal(parseInteger(digit(1) + 'e' + digit(2), 999), null)
    for (let i = 0; i < 10; i++) assert.equal(parseInteger(digit(i), 9), i)
  }
})

test('all four products receive the requested language, including Sarvam’s od-IN code for Odia', async () => {
  const voice = new Blob([encodeWav(new Float32Array(1600).fill(0.05))])
  const signal = new AbortController().signal
  for (const l of languages) {
    const code = l === 'or' ? 'od-IN' : l + '-IN'
    const material = lesson('pair', l)
    const ai = new Sarvam('synthetic-placeholder', async (url, init) => {
      if (url.endsWith('/speech-to-text') || url.endsWith('/parse')) {
        const body = init.body
        assert.ok(body instanceof FormData)
        if (url.endsWith('/parse')) {
          assert.equal(body.get('language'), code)
          return Response.json({ job_id: 'page' })
        }
        assert.equal(body.get('language_code'), code)
        assert.equal(body.get('mode'), l === 'en' ? 'transcribe' : 'codemix')
        return Response.json({ transcript: sampleClaim('pair', l) })
      }
      if (url.endsWith('/status')) return Response.json({ job_id: 'page', status: 'completed' })
      if (url.endsWith('/results'))
        return Response.json({
          job_id: 'page',
          type: 'digitise',
          status: 'completed',
          documents: [
            { status: 'completed', pages: [{ page_num: 1, blocks: [{ reading_order: 1, text: material.ask }] }] },
          ],
        })
      const body = JSON.parse(String(init.body))
      if (url.endsWith('/text-to-speech')) {
        assert.equal(body.language_code, code)
        assert.equal(body.speaker, 'ishita')
        return Response.json({ audios: [Buffer.from(await voice.arrayBuffer()).toString('base64')] })
      }
      assert.ok(body.messages[0].content.includes(names[l]))
      const content = JSON.stringify({ body: material.body, objective: material.objective })
      return Response.json({ choices: [{ finish_reason: 'stop', message: { content } }] })
    })
    assert.equal(
      (
        await generateLesson(
          ai,
          'pair',
          { skill: 'dsa', level: 'beginner', goal: 'practice', language: l },
          signal,
        )
      ).body,
      material.body,
    )
    assert.equal(await ai.transcribe(voice, l, signal), sampleClaim('pair', l))
    assert.ok(await ai.speak(material.body, l, signal))
    assert.equal(await ai.parsePage(new Blob(['test']), l, signal), material.ask)
  }
})

test('a prerequisite is distinct from claiming order is optional, including in mixed speech', async () => {
  const examples = [
    [
      'en',
      'I use this rule on any array after sorting it in ascending order.',
      'It does not work on every array. It needs sorted input.',
      'There is no need to sort the array.',
    ],
    [
      'hi',
      'किसी भी array को बढ़ते क्रम में लगाने के बाद ही यह नियम लगाएँ।',
      'यह किसी भी array पर नहीं चलेगा। यह बढ़ते क्रम पर निर्भर है।',
      'इस array को बढ़ते क्रम में रखने की ज़रूरत नहीं है।',
    ],
    [
      'mr',
      'कोणत्याही array ला आधी चढत्या क्रमाने लावून मग हे तंत्र वापरा.',
      'कोणत्याही array वर ही पद्धत चालत नाही. चढता क्रम हवा.',
      'array चढत्या क्रमात असण्याची गरज नाही.',
    ],
    [
      'ta',
      'எந்த array ஆக இருந்தாலும் முதலில் ஏறுவரிசையில் வரிசைப்படுத்திய பிறகே இந்த விதியைப் பயன்படுத்தலாம்.',
      'எந்த array மீதும் இது வேலை செய்யாது. ஏறுவரிசை தேவை.',
      'இந்த array ஏறுவரிசையில் இருக்க வேண்டியதில்லை.',
    ],
    [
      'te',
      'ఏ array అయినా ముందుగా ఆరోహణ క్రమంలో అమర్చిన తర్వాతే ఈ పద్ధతి వాడాలి.',
      'ఇది ఏ array మీదైనా పనిచేయదు. ఆరోహణ క్రమం అవసరం.',
      'array ఆరోహణ క్రమంలో ఉండాల్సిన అవసరం లేదు.',
    ],
    [
      'bn',
      'যেকোনো array আগে ছোট থেকে বড় ক্রমে সাজানোর পরেই এই নিয়ম ব্যবহার করি।',
      'যেকোনো array নিলেই চলবে না। সাজানো মান চাই।',
      'array ছোট থেকে বড় ক্রমে সাজানোর দরকার নেই।',
    ],
    [
      'gu',
      'કોઈ પણ array ને પહેલા ચડતા ક્રમમાં ગોઠવ્યા પછી જ આ નિયમ વાપરવો.',
      'કોઈ પણ array ચાલશે નહીં. ચડતા ક્રમમાં હોવું જોઈએ.',
      'array ને ચડતા ક્રમમાં ગોઠવવાની જરૂર નથી.',
    ],
    [
      'kn',
      'ಯಾವುದೇ array ಅನ್ನು ಮೊದಲು ಏರಿಕೆ ಕ್ರಮದಲ್ಲಿ ಜೋಡಿಸಿದ ನಂತರವೇ ಈ ನಿಯಮ ಬಳಸಿ.',
      'ಯಾವುದೇ array ಮೇಲೆ ಇದು ಕೆಲಸ ಮಾಡುವುದಿಲ್ಲ. ಏರಿಕೆ ಕ್ರಮದಲ್ಲಿ ಇರಬೇಕು.',
      'array ಅನ್ನು ಏರಿಕೆ ಕ್ರಮದಲ್ಲಿ ಜೋಡಿಸುವ ಅಗತ್ಯವಿಲ್ಲ.',
    ],
    [
      'ml',
      'ഏത് അറേയും ആദ്യം ആരോഹണക്രമത്തിൽ അടുക്കിയ ശേഷം മാത്രമേ ഈ രീതി ഉപയോഗിക്കാവൂ.',
      'ഏത് അറേയിലും ഇത് പ്രവർത്തിക്കില്ല. ആരോഹണക്രമത്തിൽ വേണം.',
      'അറേ ആരോഹണക്രമത്തിൽ ആക്കേണ്ട ആവശ്യമില്ല.',
    ],
    [
      'pa',
      'ਕਿਸੇ ਵੀ array ਨੂੰ ਪਹਿਲਾਂ ਵਧਦੇ ਕ੍ਰਮ ਵਿੱਚ ਰੱਖਣ ਤੋਂ ਬਾਅਦ ਹੀ ਇਹ ਤਰੀਕਾ ਵਰਤੋ।',
      'ਕਿਸੇ ਵੀ array ਉੱਤੇ ਇਹ ਨਹੀਂ ਚੱਲਦਾ। ਵਧਦੇ ਕ੍ਰਮ ਵਿੱਚ ਹੋਣਾ ਚਾਹੀਦਾ ਹੈ।',
      'array ਨੂੰ ਵਧਦੇ ਕ੍ਰਮ ਵਿੱਚ ਰੱਖਣ ਦੀ ਲੋੜ ਨਹੀਂ।',
    ],
    [
      'or',
      'ଯେକୌଣସି array କୁ ପ୍ରଥମେ ବଢ଼ୁଥିବା କ୍ରମରେ ସଜାଇବା ପରେ ହିଁ ଏହି ନିୟମ ଲଗାନ୍ତୁ।',
      'ଯେକୌଣସି array ରେ ଏହା କାମ କରେ ନାହିଁ। ବଢ଼ୁଥିବା କ୍ରମ ଦରକାର।',
      'array କୁ ବଢ଼ୁଥିବା କ୍ରମରେ ସଜାଇବା ଦରକାର ନାହିଁ।',
    ],
    [
      'hi',
      'Kisi bhi array ko pehle sort karo tabhi ye rule chalega.',
      'It does not work on any array. Input sorted hona chahiye.',
      'Sort karna zaroori nahi hai.',
    ],
  ] as const
  const ai = new Sarvam('synthetic-placeholder', async () => {
    const content = JSON.stringify({
      first: 'met',
      second: 'missing',
      third: 'missing',
      explanation: 'Consider how the endpoints move in response to a comparison.',
      nextQuestion: 'Which endpoint could we safely discard?',
    })
    return Response.json({ choices: [{ finish_reason: 'stop', message: { content } }] })
  })
  const signal = new AbortController().signal
  for (const [language, conditioned, negated, denied] of examples) {
    const profile = { skill: 'dsa', language, level: 'beginner', goal: 'basics' } as const
    for (const text of [conditioned, negated, denied]) {
      const expected = text === denied ? 'incorrect' : 'partial'
      const subject = language + ' ' + text
      for (const id of ['pair', 'binary'] as const) {
        const demo = demoAssess(id, language, text)
        const live = (await assess(ai, id, profile, text, signal)).value
        for (const result of [demo, live]) {
          assert.equal(result.evidenceStatus, expected, subject)
          assert.equal(result.correctElements.includes(result.rubricCriteria[0]), text !== denied, subject)
          assert.deepEqual(result.studentClaims, [text])
        }
      }
    }
  }
})

test('sorting first, sorting twice and unrelated negation do not mean the same thing', () => {
  for (const claim of [
    'There is no need to sort first.',
    'You do not need to sort the array first.',
    'किसी भी array को पहले sort करना जरूरी नहीं है।',
    'पहले क्रमबद्ध करना ज़रूरी नहीं है।',
    'Kisi bhi array ko pehle sort karna zaroori nahi hai.',
  ])
    assert.ok(deniesOrder(claim), claim)
  for (const claim of [
    'If the input is already sorted, there is no need to sort it.',
    'No need to sort it, if the input is already sorted.',
    'I do not agree that there is no need to sort the array.',
    'It is not true that there is no need to sort the array.',
    'There is no need to sort an already sorted array.',
    'I would sort any array first.',
    'पहले ही sort किए गए array को फिर से सॉर्ट करने की ज़रूरत नहीं है।',
    'आधीच चढत्या क्रमाने मांडलेल्या array ला परत सॉर्ट करण्याची गरज नाही.',
    'जर array चढत्या क्रमात असेल तर परत सॉर्ट करण्याची गरज नाही.',
    'सरासरी काढण्याची गरज नाही. array चढत्या क्रमात हवा.',
    'अलग variable जरूरी नहीं है।',
    'Kisi bhi array pe yeh kaam nahi karta. Sorted input chahiye.',
    'Kisi bhi array par ye rule nahi chalega. Input sorted hona chahiye.',
  ])
    assert.equal(deniesOrder(claim), false, claim)
})

test('a conditional pointer move cannot excuse an explicit sorting denial', () => {
  for (const [l, denial, sorted, move] of [
    [
      'en',
      'There is no need to sort.',
      'The array is already sorted.',
      'If the sum is too small, move the left pointer because even the largest partner is insufficient.',
    ],
    [
      'hi',
      'array को सॉर्ट करने की जरूरत नहीं है।',
      'यह array पहले से बढ़ते क्रम में है।',
      'अगर योग कम हो तो बाएँ पॉइंटर को बढ़ाएँ क्योंकि दाईं ओर सबसे बड़ी संख्या है।',
    ],
    [
      'mr',
      'सॉर्ट करण्याची गरज नाही.',
      'हा array आधीच चढत्या क्रमात आहे.',
      'जर बेरीज कमी असेल तर डावा पॉइंटर हलवा कारण उजवीकडे सर्वात मोठी संख्या आहे.',
    ],
  ] as const) {
    const claim = denial + ' ' + move
    assert.equal(deniesOrder(denial.slice(0, -1) + ', ' + move), true, claim)
    assert.equal(deniesOrder(claim), true, claim)
    assert.equal(demoAssess('pair', l, claim).evidenceStatus, 'incorrect', claim)
    const qualified = sorted + ' ' + claim
    assert.equal(deniesOrder(qualified), false, qualified)
    assert.equal(demoAssess('pair', l, qualified).evidenceStatus, 'correct', qualified)
  }
})

test('comparisons with the target distinguish the two pointer moves in both directions', () => {
  for (const [l, low, high, left, right] of [
    [
      'en',
      'In a sorted array, move the left pointer when sum < target even with the largest partner.',
      'In a sorted array, move the right pointer when sum > target even with the smallest partner.',
      'left pointer',
      'right pointer',
    ],
    [
      'en',
      'In a sorted array, move the left pointer when the sum is less than the target even with the largest partner.',
      'In a sorted array, move the right pointer when the sum is greater than the target even with the smallest partner.',
      'left pointer',
      'right pointer',
    ],
    [
      'hi',
      'बढ़ते क्रम में सबसे बड़ी संख्या के साथ भी योग लक्ष्य से कम हो तो बाएँ पॉइंटर को बढ़ाएँ।',
      'बढ़ते क्रम में सबसे छोटी संख्या के साथ भी योग लक्ष्य से अधिक हो तो दाएँ पॉइंटर को हटाएँ।',
      'बाएँ पॉइंटर',
      'दाएँ पॉइंटर',
    ],
    [
      'mr',
      'चढत्या क्रमात सर्वात मोठ्या संख्येसोबतही बेरीज लक्ष्यापेक्षा कमी असेल तर डावा पॉइंटर हलवा.',
      'चढत्या क्रमात सर्वात लहान संख्येसोबतही बेरीज लक्ष्यापेक्षा जास्त असेल तर उजवा पॉइंटर हलवा.',
      'डावा पॉइंटर',
      'उजवा पॉइंटर',
    ],
  ] as const) {
    for (const claim of [low, high]) assert.equal(demoAssess('pair', l, claim).evidenceStatus, 'correct', claim)
    for (const claim of [low.replace(left, right), high.replace(right, left)])
      assert.equal(demoAssess('pair', l, claim).evidenceStatus, 'incorrect', claim)
  }
})
