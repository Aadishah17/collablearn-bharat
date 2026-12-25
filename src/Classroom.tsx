import {useState} from 'react'
import {ArrowRight, CircleCheck, Lightbulb, Send, Sparkles} from 'lucide-react'
import {Link,Navigate,useParams} from 'react-router'
import {paths,prerequisite,titles,tr,type Check,type Lang,type Profile,type State} from '../shared/course'
import {lesson as getLesson} from '../shared/lessons'
import type {Feedback} from '../shared/contracts'
import {api,Status,useAction} from './api'
import {Example} from './Example'

type Review={feedback:Feedback, problem:Check, ticket:string}
type Result={passed:boolean,decision:boolean,calculation:boolean,retry:Pick<Review,'ticket'|'problem'>|null}
export function Question({problem,l,submit,busy}:{problem:Check,l:Lang,submit:(choice:number,value:number)=>void,busy:boolean}){
  const t=tr(l)
  return <form className="question" onSubmit={e=>{
    e.preventDefault()
    const data=new FormData(e.currentTarget)
    submit(Number(data.get('choice')),Number(data.get('value')))
  }}>
    <fieldset>
      <legend>{problem.question}</legend>
      <code>{problem.input}</code>
      {problem.options.map((opt,i)=><label key={i}><input type="radio" name="choice" required value={i}/>{opt}</label>)}
    </fieldset>
    <label>{t('Your answer','आपका उत्तर','तुमचे उत्तर')}<input type="number" name="value" required min="-99999" max="99999"/></label>
    <button className="primary full" disabled={busy}>{t('Check answer','उत्तर जाँचें','उत्तर तपासा')}<ArrowRight size={17}/></button>
  </form>
}
export function Classroom({p,reload,state}:{p:Profile,reload:()=>Promise<void>,state:State}){
  const l=p.language
  const t=tr(l)
  const {id}=useParams()
  const conceptId=paths[p.skill].find(c=>c===id)
  const [text,setText]=useState('')
  const [review,setReview]=useState<Review>()
  const [result,setResult]=useState<Result>()
  const task=useAction()
  if(!conceptId)return <Navigate to="/" replace/>
  const lesson=getLesson(conceptId,l)
  const required=prerequisite(p.skill,conceptId,state.history)
  const f=review?.feedback
  const label=t('Your explanation','आपका स्पष्टीकरण','तुमचे स्पष्टीकरण')
  return <div className="classroom">
    <div className="lesson">
      <nav className="tabs" aria-label={t('Lessons','पाठ','धडे')}>{paths[p.skill].map(c=><Link key={c} to={'/class/'+c} aria-current={conceptId===c?'page':undefined}>{titles(l)[c]}</Link>)}</nav>
      <h1>{titles(l)[conceptId]}</h1>
      <p className="objective">{lesson.objective}</p>
      <p>{lesson.body}</p>
      <Example l={l} id={conceptId}/>
      <details className="rubric"><summary>{t('Assessment criteria','मूल्यांकन के मानदंड','मूल्यमापनाचे निकष')}</summary>
        <ul>{lesson.criteria.map(c=><li key={c}>{c}</li>)}</ul>
      </details>
    </div>
    <section className="tutor panel">
      <h2 className="row"><Sparkles size={21}/>{t('AI tutor','AI शिक्षक','AI शिक्षक')}</h2>
      <p className="ask">{lesson.ask}</p>
      {required?<div className="hint">
        <p>{t('Complete '+titles(l)[required]+' first to unlock this check.','पहले '+titles(l)[required]+' पूरा करें।','आधी '+titles(l)[required]+' पूर्ण करा.')}</p>
        <Link className="link" to={'/class/'+required}>{titles(l)[required]}</Link>
      </div>:!review?<form onSubmit={e=>{
        e.preventDefault()
        void task.run(async signal=>setReview(await api('assess',{conceptId,text},signal)))
      }}>
        <textarea required aria-label={label} minLength={3} maxLength={1200} placeholder={t('Explain in your own words…','अपने शब्दों में समझाएँ…','तुमच्या शब्दांत समजावून सांगा…')} value={text} onChange={e=>setText(e.target.value)}/>
        <button className="primary full" disabled={task.busy||text.trim().length<3}>{t('Check explanation','स्पष्टीकरण जाँचें','स्पष्टीकरण तपासा')}<Send size={16}/></button>
      </form>:<div className="review">
        <blockquote>{text}</blockquote>
        {f&&<>
          {f.correctElements.length>0&&<div className="affirm"><b>{t('On track','सही तर्क','योग्य विचार')}</b><p>{f.correctElements.join(' · ')}</p></div>}
          {f.misconceptions.length>0&&<div className="gap"><b>{t('Misconception','गलतफ़हमी','गैरसमज')}</b><p>{f.misconceptions.join(' ')}</p></div>}
          {f.missingPrerequisites.length>0&&<p><b>{t('Missing','ज़रूरी बात','राहिलेला मुद्दा')} · </b>{f.missingPrerequisites.join(' · ')}</p>}
          <p>{f.explanation}</p><p className="hint row"><Lightbulb size={19}/>{f.counterexample}</p>
          <p>{f.nextQuestion}</p>
        </>}
        {!result?<Question problem={review.problem} l={l} busy={task.busy} submit={(choice,value)=>{
          void task.run(async signal=>{
            setResult(await api('check',{ticket:review.ticket,choice,value},signal))
            await reload()
          })
        }}/>:<div role="status" className={result.passed?'affirm':'gap'}>
          <h3 className="row">{result.passed?<><CircleCheck/>{t('Mastery confirmed','कौशल सिद्ध हुआ','कौशल्य सिद्ध झाले')}</>:t('Try a new check','फिर कोशिश करें','पुन्हा प्रयत्न करा')}</h3>
          <p>{result.passed?t('Both the method and value are correct.','तरीका और मान दोनों सही हैं।','पद्धत आणि संख्या दोन्ही योग्य आहेत.'):!result.decision?lesson.failure:t('Your method is right. Trace the values once more.','तरीका सही है। मान फिर जाँचें।','पद्धत बरोबर आहे. संख्या पुन्हा तपासा.')}</p>
          {result.retry&&<button className="primary full" onClick={()=>{setReview({...review,...result.retry});setResult(undefined)}}>{t('Try another check','दूसरा प्रश्न हल करें','पुढचा प्रश्न सोडवा')}</button>}
          <Link className="link" to="/">{t('My roadmap','मेरी योजना','माझी योजना')}</Link>
        </div>}
        <button className="link" disabled={task.busy} onClick={()=>{setReview(undefined);setResult(undefined)}}>{t('Revise explanation','स्पष्टीकरण बदलें','स्पष्टीकरण बदला')}</button>
      </div>}
      <Status task={task} l={l}/>
    </section>
  </div>
}
