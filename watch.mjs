import {collect} from './parser.mjs'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {setTimeout as sleep} from 'node:timers/promises'
import {execFileSync} from 'node:child_process'
import {pathToFileURL} from 'node:url'
const {watchInterval,cnDay}=runInNewContext(readFileSync('core.js','utf8')+'\n;({watchInterval,cnDay})')
const minute=60000
export function windows(events){
 const out=[]
 for(const [from,end] of events.map(watchInterval).filter(Boolean).sort((a,b)=>a[0]-b[0])){
  const last=out.at(-1)
  if(last&&from<=last[1]+minute)last[1]=Math.max(end,last[1])
  else out.push([from,end])
 }
 return out
}
const fingerprint=s=>JSON.stringify([s.events,s.bulletins?.map(p=>[p.id,p.text])])
function load(){
 return JSON.parse(readFileSync('state.json','utf8'))
}
function dispatch(){
 execFileSync('gh',['workflow','run','calendar.yml','--ref','main'],{timeout:20000,stdio:'inherit'})
}
export async function watch(state,{clock=Date.now,wait=sleep,read=collect,publish=dispatch}={}){
 const start=clock(),limit=start+250*minute
 let previous=fingerprint(state),lastDispatch=0,count=0,errors=0
 const pending=windows(state.events).filter(([a,b])=>b>=start&&a<=start+90*minute)
 for(const [a,b] of pending){
  if(clock()<a)await wait(a-clock())
  while(clock()<=Math.min(b,limit)){
   const t=clock()
   try{
    const next=await read(state,t,undefined,true)
    count++
    const signature=fingerprint(next)
    if(signature!==previous||lastDispatch&&t-lastDispatch>=12*minute){
     // The published snapshot must confirm a requested refresh. Retry only while it differs.
     if(lastDispatch&&signature===previous){
      const response=await fetch('https://kamikita-live.github.io/and/schedule.json?check='+Math.floor(t/minute),{signal:AbortSignal.timeout(12000),redirect:'error'})
      if(response.ok&&JSON.stringify((await response.json()).events)===JSON.stringify(next.events))lastDispatch=0
     }
     if(signature!==previous||lastDispatch){
      await publish()
      lastDispatch=t
     }
     previous=signature
    }
    state=next
   }catch{errors++;console.warn('Public check unavailable. Keeping last verified snapshot.')}
   const due=t+3*minute
   if(due>Math.min(b,limit))break
   await wait(Math.max(0,due-clock()))
  }
 }
 console.log(cnDay(start),'monitored windows',pending.length,'checks',count,'failures',errors)
 if(errors&&!count)throw Error('No successful public checks in watch window')
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)await watch(load())
