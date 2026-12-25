import {tr,type Check,type Lang} from '../shared/course.ts'

function pairCase(variant:number) {
  const low=1+variant%6
  const high=6+variant%4
  return {values:[high+2,low,high,high+1], target:low+high,low}
}
export function problem(_id:'pair', variant:number,language:Lang):Check {
  const t=tr(language)
  const {values,target}=pairCase(variant)
  return {
    question:t('Before applying the pair-sum rule, what must you do? Enter the smaller value of the matching pair.','जोड़ी खोजने का नियम लगाने से पहले क्या करें? सही जोड़ी का छोटा मान लिखें।','जोडी शोधण्याचा नियम वापरण्यापूर्वी काय कराल? योग्य जोडीतील लहान संख्या लिहा.'),
    input:`[${values.join(', ')}]   ·   ${t('Target','लक्ष्य','लक्ष्य')} ${target}`,
    options:[t('Keep the original order','मूल क्रम रखें','मूळ क्रम ठेवा'),t('Sort in ascending order','बढ़ते क्रम में लगाएँ','चढत्या क्रमाने मांडा'),t('Remove the last value','आखिरी मान हटाएँ','शेवटची संख्या काढा')]
  }
}
export function grade(_id:'pair', variant:number,choice:number,value:number) {
  const decision = choice===1
  const calculation = value===pairCase(variant).low
  return {decision,calculation,passed:decision && calculation}
}
