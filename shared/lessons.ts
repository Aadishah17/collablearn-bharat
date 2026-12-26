import {
  pairLesson,
  tr,
  nextConcept,
  paths,
  type Attempt,
  type Concept,
  type Lang,
  type Profile,
} from './course.ts'

export type Lesson = ReturnType<typeof pairLesson>

export function movementExample(l: Lang) {
  const t = tr(l)
  return {
    counterexample: t(
      'In [1, 3, 6] for 9, discarding 6 at 1 + 6 loses the pair 3 + 6.',
      '[1, 3, 6] में 9 के लिए 1 + 6 पर 6 हटाने से 3 + 6 छूटता है।',
      '[1, 3, 6] मध्ये 9 साठी 1 + 6 नंतर 6 वगळल्यास 3 + 6 चुकते.',
    ),
    nextQuestion: t(
      'Which end can you discard when the sum is too small?',
      'योग कम हो तो कौन सा सिरा हटा सकते हैं?',
      'बेरीज कमी असल्यास कोणते टोक वगळू शकता?',
    ),
  }
}

export function sampleClaim(id: Concept, l: Lang) {
  const t = tr(l)
  return {
    pair: t(
      'Two pointers work on any array.',
      'दो पॉइंटर किसी भी array पर काम करते हैं।',
      'दोन पॉइंटर्स कोणत्याही array वर चालतात.',
    ),
    binary: t(
      'Binary search works on any array.',
      'बाइनरी सर्च किसी भी array पर काम करता है।',
      'बायनरी सर्च कोणत्याही array वर चालतो.',
    ),
    sort: t(
      'One pass always sorts the entire array.',
      'एक दौर में हमेशा पूरा array क्रमबद्ध हो जाता है।',
      'एका फेरीत नेहमी पूर्ण array क्रमाने लागतो.',
    ),
    range: t('range includes the stop value.', 'range में stop भी शामिल है।', 'range मध्ये stop सुद्धा येतो.'),
    lists: t('The first index is 1.', 'पहला इंडेक्स 1 होता है।', 'पहिला इंडेक्स 1 असतो.'),
    loops: t('Reset total inside the loop.', 'लूप के अंदर total को 0 करें।', 'लूपमध्ये total शून्य करा.'),
    html: t('A div gets keyboard focus by default.', 'div पर अपने आप फोकस आता है।', 'div वर आपोआप फोकस येतो.'),
    css: t(
      'content-box includes padding in the width.',
      'content-box में padding चौड़ाई में शामिल है।',
      'content-box मध्ये padding रुंदीत धरले जाते.',
    ),
    events: t(
      'I pass add() as the click listener.',
      'मैं add() को क्लिक लिसनर बनाता हूँ।',
      'मी add() हा क्लिक लिसनर देतो.',
    ),
  }[id]
}

export function lesson(id: Concept, l: Lang): Lesson {
  const t = tr(l)
  switch (id) {
    case 'pair':
      return pairLesson(l)
    case 'binary':
      return {
        objective: t(
          'Find a target by halving the search interval.',
          'खोज का दायरा आधा करते हुए लक्ष्य खोजें।',
          'शोधाची व्याप्ती निम्मी करत लक्ष्य शोधा.',
        ),
        body: t(
          'In an ascending array, compare the middle value with the target. If it is smaller, everything to its left is too small too. Set L to mid + 1. For a larger value set R to mid − 1. Stop on a match or when L > R.',
          'बढ़ते क्रम में बीच के मान से लक्ष्य की तुलना करें। बीच का मान छोटा हो तो उसके बाएँ के सभी मान भी छोटे होंगे। L को mid + 1 करें। मान बड़ा हो तो R को mid − 1 करें। मेल मिले या L > R हो तो रुकें।',
          'चढत्या क्रमात मधली संख्या लक्ष्याशी तुलना करा. ती लहान असल्यास तिच्या डावीकडच्या संख्याही लहान असतात. L ला mid + 1 करा. ती मोठी असल्यास R ला mid − 1 करा. उत्तर मिळाले किंवा L > R झाले की थांबा.',
        ),
        criteria: [
          t('Sorted input', 'क्रमबद्ध इनपुट', 'क्रमबद्ध इनपुट'),
          t('Middle comparison', 'बीच के मान की तुलना', 'मधल्या संख्येची तुलना'),
          t('Exclude mid on a mismatch', 'गलत mid हटाना', 'चुकीचा mid वगळणे'),
        ],
        ask: t(
          'When can you discard the entire left half, including mid?',
          'mid सहित बायाँ आधा भाग कब हटा सकते हैं?',
          'mid सह डावा अर्धा भाग कधी वगळता येतो?',
        ),
        failure: t(
          'Without sorted values, comparing the middle cannot rule out a half. Move past mid on a mismatch.',
          'क्रम न हो तो बीच का मान देखकर आधा भाग नहीं हटा सकते। मेल न हो तो mid को छोड़ें।',
          'क्रम नसेल तर मधल्या संख्येवरून अर्धा भाग वगळता येत नाही. उत्तर चुकले तर mid वगळा.',
        ),
        counterexample: t(
          'In [9, 2, 5], searching for 9 skips index 0 after comparing 2.',
          '[9, 2, 5] में 9 खोजते समय 2 से तुलना के बाद इंडेक्स 0 छूट जाता है।',
          '[9, 2, 5] मध्ये 9 शोधताना 2 शी तुलना केल्यावर इंडेक्स 0 सुटतो.',
        ),
        nextQuestion: t(
          'Which boundary changes, and which index becomes the new edge?',
          'कौन सी सीमा बदलेगी और उसका नया इंडेक्स क्या होगा?',
          'कोणती सीमा बदलेल आणि तिचा नवा इंडेक्स काय असेल?',
        ),
      }
    case 'sort':
      return {
        objective: t(
          'Trace one pass of bubble sort and predict what it fixes.',
          'बबल सॉर्ट का एक दौर देखकर पहचानें कि कौन सा मान तय होता है।',
          'बबल सॉर्टच्या एका फेरीत कोणती संख्या स्थिर होते ते ओळखा.',
        ),
        body: t(
          'Compare neighbours from left to right. Swap only if the left value is larger. Each pass moves the largest remaining value to the right end of the unsorted region. A full pass without swaps means the array is sorted.',
          'बाएँ से दाएँ पास के दो मान जाँचें। बायाँ बड़ा हो तभी जगह बदलें। हर दौर में सबसे बड़ा बचा मान दाएँ सिरे पर पहुँचता है। पूरा दौर बिना बदलाव पूरा हो तो क्रम सही है।',
          'डावीकडून उजवीकडे शेजारच्या दोन संख्यांची तुलना करा. डावी मोठी असेल तरच जागा बदला. प्रत्येक फेरीत उरलेली सर्वात मोठी संख्या उजव्या टोकाला पोहोचते. एकाही बदलाशिवाय फेरी पूर्ण झाली की क्रम योग्य आहे.',
        ),
        criteria: [
          t('Adjacent comparison', 'पड़ोसी मानों की तुलना', 'शेजारील तुलना'),
          t('Conditional swap', 'शर्त पर अदला-बदली', 'अटीवर जागा बदलणे'),
          t('Fixed maximum', 'सबसे बड़ा मान तय', 'मोठी संख्या स्थिर'),
        ],
        ask: t(
          'Why does a single pass fix the largest value but sometimes leave the rest unsorted?',
          'एक दौर में सबसे बड़ा मान तय होने पर भी बाकी क्रम गलत क्यों हो सकता है?',
          'एका फेरीत सर्वात मोठी संख्या स्थिर झाली तरी उरलेला क्रम का चुकू शकतो?',
        ),
        failure: t(
          'One adjacent swap fixes one inversion. A pass only guarantees the largest remaining value is in place.',
          'एक अदला-बदली से एक उलटी जोड़ी ठीक होती है। एक दौर में सिर्फ सबसे बड़े बचे मान की जगह पक्की होती है।',
          'एक बदल एक उलटी जोडी सुधारतो. एका फेरीत फक्त उरलेल्या सर्वात मोठ्या संख्येची जागा निश्चित होते.',
        ),
        counterexample: t(
          'After one pass [3, 2, 1] becomes [2, 1, 3].',
          'एक दौर के बाद [3, 2, 1] से [2, 1, 3] मिलता है।',
          'एका फेरीनंतर [3, 2, 1] चे [2, 1, 3] होते.',
        ),
        nextQuestion: t(
          'Can you predict the final position after just one pass?',
          'एक दौर में अंतिम स्थान पर क्या होगा?',
          'एका फेरीनंतर शेवटच्या जागी काय असेल?',
        ),
      }
    case 'range':
      return {
        objective: t(
          'Predict the integers Python visits in a loop.',
          'जानें कि Python लूप में किन पूर्णांकों पर जाता है।',
          'Python च्या लूपमध्ये कोणते पूर्णांक येतील ते ठरवा.',
        ),
        body: t(
          'range(start, stop) begins at start and takes steps of 1. It stops before stop. range(n) starts at zero. A loop visits each produced value once.',
          'range(start, stop) में गिनती start से एक-एक बढ़ती है और stop से पहले रुकती है। range(n) शून्य से शुरू होता है। लूप हर मान पर एक बार जाता है।',
          'range(start, stop) मध्ये start पासून एकेक वाढ होते आणि stop च्या आधी ती थांबते. range(n) शून्यापासून सुरू होते. लूप प्रत्येक संख्येला एकदा भेट देतो.',
        ),
        criteria: [
          t('Starting value', 'शुरुआत', 'सुरुवात'),
          t('Exclusive stop', 'अंतिम सीमा बाहर', 'शेवटची मर्यादा वगळली'),
          t('Step size', 'कदम का आकार', 'वाढीचे अंतर'),
        ],
        ask: t(
          'How do you know which value the loop visits last?',
          'लूप का आखिरी मान कैसे पहचानते हैं?',
          'लूपमधील शेवटची संख्या कशी ओळखाल?',
        ),
        failure: t(
          'The stop value is excluded. With a step of one, the last value in a nonempty range is stop − 1.',
          'stop शामिल नहीं होता। एक की बढ़त वाले गैर-खाली range का आखिरी मान stop − 1 है।',
          'stop समाविष्ट नसतो. एकेक वाढणाऱ्या रिकाम्या नसलेल्या range मधील शेवटची संख्या stop − 1 असते.',
        ),
        counterexample: t(
          'range(3, 3) visits nothing, even though the bounds match.',
          'range(3, 3) में एक भी मान नहीं है।',
          'range(3, 3) मध्ये एकही संख्या येत नाही.',
        ),
        nextQuestion: t(
          'Write down the values before counting them. Where do you stop?',
          'मान लिखकर गिनें। कहाँ रुकेंगे?',
          'संख्या लिहून मोजा. कुठे थांबाल?',
        ),
      }
    case 'lists':
      return {
        objective: t(
          'Read a list from either end using Python indices.',
          'Python इंडेक्स से लिस्ट के दोनों सिरों के मान पढ़ें।',
          'Python इंडेक्स वापरून लिस्टच्या दोन्ही टोकांवरील संख्या वाचा.',
        ),
        body: t(
          'For a list of length n, forward indices run from 0 to n − 1. A negative index counts backward from the end. Add n to it once to get its forward position, then check bounds.',
          'n लंबी लिस्ट में इंडेक्स 0 से n − 1 तक हैं। ऋणात्मक इंडेक्स अंत से गिनता है। उसमें एक बार n जोड़ें और सीमा जाँचें।',
          'n लांबीच्या लिस्टचे इंडेक्स 0 ते n − 1 असतात. ऋण इंडेक्स शेवटापासून मोजतो. त्यात एकदा n मिळवा आणि मर्यादा तपासा.',
        ),
        criteria: [
          t('Zero-based start', 'शुरुआत शून्य से', 'शून्यापासून सुरुवात'),
          t('Count from the end', 'अंत से गिनना', 'शेवटापासून मोजणे'),
          t('Bounds check', 'सीमा जाँच', 'मर्यादा तपासणी'),
        ],
        ask: t(
          'How can you express a negative index as a nonnegative index?',
          'ऋणात्मक इंडेक्स को धनात्मक या शून्य में कैसे बदलेंगे?',
          'ऋण इंडेक्सचे शून्य किंवा धन इंडेक्समध्ये रूपांतर कसे कराल?',
        ),
        failure: t(
          'The last valid forward index is one less than the length. Index −1 selects the final item.',
          'आखिरी मान का इंडेक्स लंबाई से एक कम है। −1 आखिरी मान चुनता है।',
          'शेवटचा इंडेक्स लांबीपेक्षा एक कमी असतो. −1 शेवटची संख्या निवडतो.',
        ),
        counterexample: t(
          'For a = [4, 9], a[2] raises IndexError while a[-1] is 9.',
          'a = [4, 9] पर a[2] से IndexError आता है और a[-1] से 9।',
          'a = [4, 9] साठी a[2] ला IndexError येतो आणि a[-1] म्हणजे 9.',
        ),
        nextQuestion: t('Which item is two places from the end?', 'अंत से दूसरा मान क्या है?', 'शेवटून दुसरी संख्या कोणती?'),
      }
    case 'loops':
      return {
        objective: t(
          'Track an accumulator as it processes a list.',
          'लिस्ट में चलते समय कुल योग पर नज़र रखें।',
          'लिस्टमधून जाताना एकूण बेरजेचा मागोवा घ्या.',
        ),
        body: t(
          'Set total = 0 once before the loop. For each x, total += x keeps the previous sum and adds x. After k iterations, total is the sum of the first k items.',
          'लूप से पहले एक बार total = 0 रखें। हर x पर total += x पिछले योग में x जोड़ता है। k बार के बाद total पहले k मानों का योग है।',
          'लूपच्या आधी एकदाच total = 0 ठेवा. प्रत्येक x साठी total += x आधीच्या बेरजेत x मिळवते. k फेऱ्यांनंतर total ही पहिल्या k संख्यांची बेरीज असते.',
        ),
        criteria: [
          t('Initialize once', 'एक बार शुरुआत', 'एकदाच सुरुवात'),
          t('Add each item', 'हर मान जोड़ना', 'प्रत्येक संख्या मिळवणे'),
          t('Running sum', 'अब तक का योग', 'आतापर्यंतची बेरीज'),
        ],
        ask: t(
          'What goes wrong if you reset total inside the loop?',
          'लूप के अंदर total को शून्य करने से क्या होगा?',
          'लूपमध्येच total पुन्हा शून्य केले तर काय चुकते?',
        ),
        failure: t(
          'Resetting inside the loop discards previous additions. Initialize once outside.',
          'लूप के अंदर शून्य करने से पुराना योग मिट जाता है। बाहर एक बार शुरुआत करें।',
          'लूपमध्ये पुन्हा शून्य केल्यास आधीची बेरीज जाते. बाहेर एकदाच सुरुवात करा.',
        ),
        counterexample: t(
          'With [2, 7], a reset each time leaves 7 instead of 9.',
          '[2, 7] में हर बार शून्य करने से 9 की जगह 7 मिलता है।',
          '[2, 7] साठी दरवेळी शून्य केल्यास 9 ऐवजी 7 येते.',
        ),
        nextQuestion: t(
          'Where should initialization happen to keep every contribution?',
          'हर मान जोड़ने के लिए शुरुआत कहाँ करें?',
          'सर्व संख्या मिळवण्यासाठी सुरुवात कुठे कराल?',
        ),
      }
    case 'html':
      return {
        objective: t(
          'Choose HTML that supports keyboard users by default.',
          'ऐसा HTML चुनें जो कीबोर्ड से सीधे काम करे।',
          'कीबोर्डने वापरता येणारे HTML निवडा.',
        ),
        body: t(
          'Use <button type="button"> for an action. An enabled button receives focus with Tab and works with Enter or Space. A plain <div> has no built-in button behavior.',
          'क्रिया के लिए <button type="button"> चुनें। सक्रिय बटन पर Tab से जा सकते हैं और Enter या Space से चला सकते हैं। साधारण <div> में यह सुविधा नहीं है।',
          'कृतीसाठी <button type="button"> निवडा. सक्रिय बटणावर Tab ने जा आणि Enter किंवा Space ने कृती करा. साध्या <div> मध्ये हे वर्तन नसते.',
        ),
        criteria: [
          t('Native control', 'मूल कंट्रोल', 'मूळ नियंत्रण'),
          t('Keyboard focus', 'कीबोर्ड फ़ोकस', 'कीबोर्ड फोकस'),
          t('Key activation', 'कुंजी से चलाना', 'कळीने कृती'),
        ],
        ask: t(
          'Why choose a button over a clickable div?',
          'क्लिक करने वाले div की जगह button क्यों?',
          'क्लिक करता येणाऱ्या div ऐवजी button का निवडाल?',
        ),
        failure: t(
          'Styling a div like a button does not add keyboard behavior. Use a real button for an action.',
          'div को बटन जैसा दिखाने से कीबोर्ड काम नहीं करता। बटन का उपयोग करें।',
          'div ला बटणासारखा रंग दिल्याने कीबोर्डची सोय मिळत नाही. कृतीसाठी बटण वापरा.',
        ),
        counterexample: t(
          'Tab skips a plain div even if it has a click listener.',
          'क्लिक लिसनर वाले साधारण div को भी Tab छोड़ देता है।',
          'क्लिक लिसनर असलेला साधा div देखील Tab वगळतो.',
        ),
        nextQuestion: t(
          'How many actions can you reach using Tab alone?',
          'केवल Tab से कितनी क्रियाओं तक पहुँचेंगे?',
          'फक्त Tab ने किती कृतींपर्यंत पोहोचाल?',
        ),
      }
    case 'css':
      return {
        objective: t(
          'Predict a box’s rendered width before adding margin.',
          'मार्जिन से पहले बॉक्स की चौड़ाई निकालें।',
          'मार्जिनपूर्वी बॉक्सची रुंदी मोजा.',
        ),
        body: t(
          'With content-box, width covers content alone. Add padding and border on both sides to get the outer width. With border-box, width already includes padding and border when they fit.',
          'content-box में width केवल सामग्री की है। दोनों ओर का padding और border जोड़ें। border-box में जगह होने पर ये width में शामिल हैं।',
          'content-box मध्ये width फक्त मजकुराची असते. दोन्ही बाजूंचे padding व border मिळवा. border-box मध्ये जागा पुरेशी असल्यास ते width मध्येच असतात.',
        ),
        criteria: [
          t('Width model', 'चौड़ाई मॉडल', 'रुंदीचे मॉडेल'),
          t('Two paddings', 'दोनों ओर padding', 'दोन्हीकडे padding'),
          t('Two borders', 'दोनों ओर border', 'दोन्हीकडे border'),
        ],
        ask: t(
          'Which edges count toward the width of a content-box element?',
          'content-box की बाहरी चौड़ाई में क्या जोड़ना होगा?',
          'content-box च्या बाह्य रुंदीत काय मोजाल?',
        ),
        failure: t(
          'For content-box, count the left and right padding and both borders. Margin is outside.',
          'content-box में बाएँ और दाएँ का padding और border जोड़ें। margin बाहर है।',
          'content-box मध्ये डावे व उजवे padding आणि दोन्ही border मोजा. margin बाहेर असते.',
        ),
        counterexample: t(
          'A 40px content width with 5px padding and no border occupies 50px.',
          '40px की सामग्री और 5px padding बिना border के 50px जगह लेते हैं।',
          '40px मजकूर आणि 5px padding ला border शिवाय 50px जागा लागते.',
        ),
        nextQuestion: t(
          'What width would a ruler measure from border to border?',
          'दोनों बाहरी किनारों के बीच कितनी चौड़ाई है?',
          'दोन्ही बाह्य कडांमधील रुंदी किती?',
        ),
      }
    case 'events':
      return {
        objective: t(
          'Predict how a click listener updates a counter.',
          'क्लिक पर काउंटर का बदलाव समझें।',
          'क्लिकमुळे काउंटर कसा बदलतो ते ओळखा.',
        ),
        body: t(
          'addEventListener("click", increment) registers a function. The browser calls it on each click. Passing increment() would run the function immediately and pass its return value.',
          'addEventListener("click", increment) फ़ंक्शन दर्ज करता है। ब्राउज़र हर क्लिक पर उसे चलाता है। increment() लिखने से फ़ंक्शन तुरंत चलता है और उसका परिणाम भेजा जाता है।',
          'addEventListener("click", increment) फंक्शन नोंदवते. ब्राउझर प्रत्येक क्लिकवर ते चालवतो. increment() लिहिल्यास फंक्शन लगेच चालते आणि त्याचे उत्तर पाठवले जाते.',
        ),
        criteria: [
          t('Function reference', 'फ़ंक्शन का संदर्भ', 'फंक्शनचा संदर्भ'),
          t('Click dispatch', 'क्लिक पर क्रिया', 'क्लिकवर कृती'),
          t('Counter update', 'काउंटर में बदलाव', 'काउंटरमधील बदल'),
        ],
        ask: t(
          'Why do we pass a function without calling it?',
          'फ़ंक्शन बिना चलाए क्यों देते हैं?',
          'फंक्शन न चालवता त्याचा संदर्भ का देतो?',
        ),
        failure: t(
          'A listener must be callable when the event arrives. Pass the function itself, without parentheses.',
          'इवेंट आने पर लिसनर चलना चाहिए। फ़ंक्शन का नाम बिना कोष्ठक दें।',
          'इव्हेंट आल्यावर लिसनर चालायला हवा. कंस न लावता फंक्शन द्या.',
        ),
        counterexample: t(
          'If increment returns undefined, registering increment() adds no working handler.',
          'increment से undefined मिले तो increment() देने पर कोई हैंडलर नहीं जुड़ता।',
          'increment ने undefined दिले तर increment() नोंदवल्यास हँडलर जोडला जात नाही.',
        ),
        nextQuestion: t(
          'How many times will a single registered handler run?',
          'एक लिसनर कितनी बार चलेगा?',
          'एक नोंदवलेला हँडलर किती वेळा चालेल?',
        ),
      }
  }
}

export function focus(p: Profile) {
  const t = tr(p.language)
  const style = {
    beginner: t('Trace each step.', 'हर कदम जाँचें।', 'प्रत्येक पाऊल तपासा.'),
    intermediate: t(
      'Predict the next step before running.',
      'चलाने से पहले अगला कदम सोचें।',
      'चालवण्याआधी पुढचे पाऊल ओळखा.',
    ),
    advanced: t('Find a boundary case.', 'सीमा का एक उदाहरण खोजें।', 'सीमेवरचे उदाहरण शोधा.'),
  }
  const goal = {
    basics: t('Explain why it works.', 'समझाएँ कि यह क्यों काम करता है।', 'हे का चालते ते सांगा.'),
    practice: t('Practice with different inputs.', 'अलग इनपुट से अभ्यास करें।', 'वेगळे इनपुट वापरून सराव करा.'),
    interview: t('Defend your reasoning aloud.', 'अपना तर्क बोलकर बताएँ।', 'तुमचा तर्क बोलून स्पष्ट करा.'),
  }
  return style[p.level] + ' ' + goal[p.goal]
}

export function plan(p: Profile, history: Attempt[]) {
  const t = tr(p.language)
  const next = nextConcept(p.skill, history)
  const path = paths[p.skill]
  const practice = {
    basics: t('Explain the rule', 'नियम समझाएँ', 'नियम समजावून सांगा'),
    practice: t('Try another input', 'नया इनपुट आज़माएँ', 'वेगळे इनपुट वापरा'),
    interview: t('Think aloud', 'बोलकर तर्क दें', 'तर्क बोलून सांगा'),
  }[p.goal]
  return path.map((id, i) => {
    const unit = lesson(id, p.language)
    const attempts = history.filter((a) => a.conceptId === id)
    const status = attempts.some((a) => a.passed) ? 'done' : next === id ? 'current' : 'locked'
    const task =
      p.level === 'beginner' ? unit.objective : p.level === 'intermediate' ? unit.ask : unit.nextQuestion
    const retry = attempts.length > 0 && status === 'current'
    let activity = practice + ' · ' + task
    if (retry) {
      const a = attempts[0]
      activity = a.decision
        ? t(
            'Your method worked. Trace the values again.',
            'तरीका सही था। मान दोबारा जाँचें।',
            'पद्धत योग्य होती. संख्या पुन्हा तपासा.',
          )
        : t('Review the method', 'तरीका दोहराएँ', 'पद्धत पुन्हा तपासा') +
          ' · ' +
          (a.probe === 'pointer' ? unit.criteria[1] : unit.ask)
    }
    return { id, after: path[i - 1], status, activity, retry }
  })
}
