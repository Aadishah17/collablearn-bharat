import {pairLesson, tr, type Lang} from '../shared/course.ts'
import {feedback} from '../shared/contracts.ts'

export function demoAssess(id:'pair', l:Lang,text:string) {
  const t=tr(l)
  const lesson=pairLesson(l)
  const s=text.toLowerCase()
  const rejectsOrder = /any array|every array|without sorting|need not|doesn.t need|not (required|needed)|किसी भी|कोणत्याही|सभी|हर array|kisi bhi|zaroori nahi|जरूरी नहीं|गरज नाही/.test(s)
  const order=!rejectsOrder && /\bsort(ed|ing)?\b|ascending|चढत्या|क्रमबद्ध|बढ़ते|सॉर्ट|चढता/.test(s)
  const motion=/move|shift|बढ़|हट|सरक|हलव|badha/.test(s) && /left|right|दाए|बाए|डाव|उजव|\b[lरr]\b/.test(s)
  const reason=/largest|smallest|maximum|minimum|cannot|बड़ा|छोटा|मोठ|लहान|शक्य नाही|सबसे|अशक्य/.test(s)
  const status=rejectsOrder?'incorrect':order && motion && reason?'correct':order||motion?'partial':'confused'
  return feedback.parse({
    conceptId:id, rubricCriteria:lesson.criteria,studentClaims:[text],
    correctElements:[order,motion,reason && motion && order].flatMap((ok,i)=>ok?[lesson.criteria[i]]:[]),
    misconceptions:rejectsOrder?[t('The rule works for every array.','यह नियम हर array पर काम करता है।','हा नियम कोणत्याही array वर चालतो.')]:[],
    missingPrerequisites:order?[]:[t('Ascending order','बढ़ता क्रम','चढता क्रम')],
    explanation:order?lesson.body:lesson.failure,
    counterexample:lesson.counterexample,nextQuestion:lesson.nextQuestion,evidenceStatus:status,
    recommendedAction:status==='correct'?'practice':status==='confused'?'clarify':'review'
  })
}
