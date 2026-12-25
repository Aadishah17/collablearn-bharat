import { useEffect, useRef, useState } from 'react'
import { AlertCircle, LoaderCircle } from 'lucide-react'
import { tr,type Lang } from '../shared/course'

export async function api<T>(path:string, body?:unknown, signal?:AbortSignal):Promise<T> {
  const raw = body instanceof Blob
  const response=await fetch('/api/'+path,{
    method: body===undefined?'GET':body===null?'DELETE':'POST',
    headers:{'X-Bharat':'1',...(!raw && body?{'Content-Type':'application/json'}:{})},
    signal:AbortSignal.any([AbortSignal.timeout(60000),...(signal?[signal]:[])]),
    body:raw?body:body?JSON.stringify(body):undefined
  })
  if(!response.ok) throw Error((await response.json().catch(()=>null))?.error ?? 'network')
  return response.json()
}

export function useAction(){
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const controller=useRef<AbortController|null>(null)
  useEffect(()=>()=>controller.current?.abort(),[])
  async function run(action:(signal:AbortSignal)=>Promise<void>){
    controller.current?.abort()
    const request=controller.current=new AbortController()
    setError('')
    setBusy(true)
    try {await action(request.signal)}
    catch(e){if(!request.signal.aborted)setError(e instanceof Error?e.message:'network')}
    finally {if(controller.current===request)setBusy(false)}
  }
  function cancel(){
    controller.current?.abort()
    controller.current=null
    setBusy(false)
  }
  return {run,busy,error,cancel}
}
export function Status({l,task}:{l:Lang,task:ReturnType<typeof useAction>}){
  const t=tr(l)
  if(task.busy)return <div className="status" role="status"><LoaderCircle className="spin" size={18}/>{t('Working…','काम जारी है…','काम सुरू आहे…')} <button type="button" className="link" onClick={task.cancel}>{t('Cancel','रद्द करें','रद्द करा')}</button></div>
  if(!task.error)return null
  const messages:Record<string,string>={
    rate:t('Too many requests. Wait a minute and try again.','बहुत से अनुरोध हैं। एक मिनट बाद फिर कोशिश करें।','एक मिनिट थांबून पुन्हा प्रयत्न करा.'),
    credentials:t('Live mode needs a server API key.','लाइव मोड के लिए सर्वर पर API key चाहिए।','लाइव्ह मोडसाठी सर्व्हरवर API key हवी.'),
    expired:t('This check expired or was used. Submit your explanation again.','यह अभ्यास खत्म हुआ। अपना स्पष्टीकरण फिर भेजें।','हा सराव संपला. तुमचे स्पष्टीकरण पुन्हा पाठवा.'),
    invalid:t('Check your input and retry.','अपनी जानकारी जाँचकर फिर भेजें।','माहिती तपासून पुन्हा पाठवा.')
  }
  return <p role="alert" className="status error"><AlertCircle size={17}/>{messages[task.error]??t('Could not finish. Please try again.','पूरा नहीं हुआ। फिर कोशिश करें।','पूर्ण झाले नाही. पुन्हा प्रयत्न करा.')}</p>
}
