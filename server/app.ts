import express from 'express'
import {rateLimit} from 'express-rate-limit'
import {createHash,randomUUID} from 'node:crypto'
import {ZodError} from 'zod'
import {answer,explanation,profile} from '../shared/contracts.ts'
import {paths,prerequisite,type Concept,type Lang} from '../shared/course.ts'
import {demoAssess} from './demo.ts'
import {problem} from './checks.ts'
import type {Store} from './store.ts'

export class Fault extends Error {
  status:number
  constructor(status:number,code:string){ super(code); this.status=status }
}
export function createApp({db,mode,origin}:{db:Store,mode:'demo'|'live',origin?:string}){
  const app=express()
  app.disable('x-powered-by')
  app.use((_req,res,next)=>{
    res.set({'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',
      'Permissions-Policy':'camera=(), geolocation=(), microphone=(self)','X-Frame-Options':'DENY'})
    next()
  })
  const api=express.Router()
  app.use('/api',api)
  api.get('/health',(_req,res)=>{res.json({ok:true,mode})})
  api.use(rateLimit({windowMs:60000,limit:120,standardHeaders:'draft-7',legacyHeaders:false,message:{error:'rate'}}))
  api.use((req,res,next)=>{
    res.set('Cache-Control','no-store')
    const source = req.get('origin')
    if ((source && source !== (origin ?? 'http://'+req.get('host'))) || req.get('x-bharat')!=='1') throw new Fault(403,'origin')
    next()
  })
  api.use(express.json({limit:'32kb',inflate:false}))
  api.use((req,res,next)=>{
    let token=/(?:^|; *)bharat=([a-f0-9-]{36})(?:;|$)/.exec(req.get('cookie')??'')?.[1]
    const hash=(raw:string)=>createHash('sha256').update(raw).digest('hex')
    if(!token || !db.has(hash(token))) {
      if(req.path!=='/state' || req.method!=='GET')throw new Fault(401,'session')
      token=randomUUID()
      db.add(hash(token))
      res.cookie('bharat',token,{httpOnly:true,secure:origin?.startsWith('https://'),sameSite:'lax',maxAge:2592000000,path:'/'})
    }
    res.locals.guest=hash(token)
    next()
  })
  api.get('/state',(_req,res)=>{
    const guest=res.locals.guest
    res.json({mode,profile:db.profile(guest),history:db.history(guest)})
  })
  api.post('/profile',(req,res)=>{
    const p=profile.parse(req.body)
    db.save(res.locals.guest,p)
    res.json(p)
  })
  api.delete('/state',(_req,res)=>{
    db.remove(res.locals.guest)
    res.clearCookie('bharat',{path:'/'}).json({deleted:true})
  })
  function issue(guest:string,id:Concept,l:Lang){
    const {ticket,variant}=db.issue(guest,id)
    return {ticket,problem:problem(id,variant,l)}
  }
  api.post('/assess',(req,res)=>{
    const guest=res.locals.guest
    const {conceptId,text}=explanation.parse(req.body)
    const p=db.profile(guest)
    if (!p || !paths[p.skill].some(id=>id===conceptId))throw new Fault(400,'profile')
    if (prerequisite(p.skill,conceptId,db.history(guest)))throw new Fault(409,'prerequisite')
    if (mode==='live')throw new Fault(503,'credentials')
    const feedback=demoAssess(conceptId,p.language,text)
    res.json({feedback,...issue(guest,conceptId,p.language)})
  })
  api.post('/check',(req,res)=>{
    const {ticket,choice,value}=answer.parse(req.body)
    const result=db.check(res.locals.guest,ticket,choice,value)
    if(!result) throw new Fault(409,'expired')
    const p=db.profile(res.locals.guest)
    res.json({...result,retry:p&&!result.passed?issue(res.locals.guest,result.conceptId,p.language):null})
  })
  api.use((_req,res)=>{res.status(404).json({error:'not_found'})})
  const errors:express.ErrorRequestHandler=(err,_req,res,_next)=>{
    if(err instanceof Fault)res.status(err.status).json({error:err.message})
    else if(err instanceof ZodError || err.type==='entity.parse.failed')res.status(400).json({error:'invalid'})
    else if(err.status===413)res.status(413).json({error:'large'})
    else res.status(500).json({error:'internal'})
  }
  api.use(errors)
  return app
}
