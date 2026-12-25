import type {Concept,Lang} from '../shared/course.ts'
import {tr} from '../shared/course.ts'
import {lesson} from '../shared/lessons.ts'
import {feedback} from '../shared/contracts.ts'

// These are deliberately limited, visible demo rules. Only the separate check awards mastery.
const patterns:Record<Concept,RegExp[]>={
  pair:[/\bsort(ed|ing)?\b|ascending|चढत्या|क्रमबद्ध|बढ़ते|सॉर्ट|चढता/,/move|shift|बढ़|हट|सरक|हलव|badha|increment/,/largest|smallest|maximum|minimum|cannot|बड़ा|छोटा|मोठ|लहान|शक्य नाही|सबसे|अशक्य|bada/],
  binary:[/sorted|ascending|क्रम|सॉर्ट/,/mid|बीच|मध/,/mid *[+-] *1|exclude|वगळ|हटा/],
  sort:[/adjacent|neighbo|पास|शेजार/,/swap|बदल/,/largest|max|बड़|मोठ/],
  range:[/start|शुरू|सुरुवात|zero|0/,/exclu|before|not includ|पहले|आधी|नहीं|नाही/,/step|one|एक|1/],
  lists:[/zero|0|शून्य/,/end|last|आखिर|शेवट/,/bound|length|लंबाई|लांबी/],
  loops:[/outside|before|once|पहले|बाहर|आधी|बाहेर/,/add|\+=|जोड|जोड़|मिळव/,/sum|total|योग|बेरीज/],
  html:[/button|बटन|बटण/,/tab|focus|फोकस/,/enter|space|कीबोर्ड|keyboard/],
  css:[/content-box|content|सामग्री|मजकूर/,/padding|पॅडिंग/,/border|बॉर्डर/],
  events:[/reference|without|संदर्भ|कंस|बिना/,/click|क्लिक/,/count|increment|बढ़|वाढ/]
}

export function demoAssess(id:Concept, l:Lang,text:string) {
  const t=tr(l)
  const unit=lesson(id,l)
  const s=text.toLowerCase()
  const exception=/not (?:work|valid|safe|true|reliable).*any array|cannot.*any array|doesn.t work.*any array|कोणत्याही.*चालत नाही|हर.*नहीं चलता|unsorted.*(fails|miss|नाही|नहीं)|needs? (a )?sorted/.test(s)
  const rejectsOrder=(id==='pair'||id==='binary')&&!exception&&/any array|every array|unsorted array (also )?works|without sorting|need not|doesn.t need|not (required|needed)|किसी भी|कोणत्याही|सभी|हर array|kisi bhi|zaroori nahi|जरूरी नहीं|गरज नाही/.test(s)
  const met=patterns[id].map(re=>re.test(s))
  if(rejectsOrder)met[0]=false
  if(id==='pair'){
    met[1] &&= /left|right|दाए|बाए|डाव|उजव|\b[lr]\b/.test(s)
    met[2] &&=met[0]&&met[1]
  }
  const status=rejectsOrder?'incorrect':met.every(Boolean)?'correct':met.some(Boolean)?'partial':'confused'
  return feedback.parse({
    conceptId:id, rubricCriteria:unit.criteria,studentClaims:[text],
    correctElements:unit.criteria.filter((_,i)=>met[i]),
    misconceptions:rejectsOrder?[t('The rule works for every array.','यह नियम हर array पर काम करता है।','हा नियम कोणत्याही array वर चालतो.')]:[],
    missingPrerequisites:unit.criteria.filter((_,i)=>!met[i]),
    explanation:met[0]?unit.body:unit.failure,
    counterexample:unit.counterexample,nextQuestion:unit.nextQuestion,evidenceStatus:status,
    recommendedAction:status==='correct'?'practice':status==='confused'?'clarify':'review'
  })
}
