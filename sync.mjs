import vm from 'node:vm'
import {collect,cn,withHistory} from './parser.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const file='state.json'
const previous=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):null
const now=Date.now()
// Only the verified deployment writes this object. Keep an independent
// upstream fallback for an outage and for explicit show-time dispatches.
async function readMirror(){
 if(process.env.GITHUB_EVENT_NAME==='workflow_dispatch')return
 try{
  const r=await fetch('https://and-live-d8g4lkbzue507aba8-1425674124.tcloudbaseapp.com/and/feed/current.json?slot='+Math.floor(now/60000),
   {signal:AbortSignal.timeout(6500),redirect:'error',credentials:'omit',cache:'no-store'})
  if(!r.ok)return
  const text=await r.text()
  if(text.length>1500000)return
  const {v,schedule,sources,bulletins}=JSON.parse(text)
  const valid=vm.runInNewContext(fs.readFileSync('core.js','utf8')+'\nvalidSnapshot')
  if(v!==1||!valid(schedule)||!sources||!Array.isArray(bulletins)||schedule.issue||schedule.partial||
     schedule.checked<cn(now-22*60000)||schedule.checked>cn(now+60000)||schedule.latest>schedule.checked||
     previous&&(schedule.checked<previous.checked||schedule.latest<previous.latest))return
  if(!Object.keys(sources).every(k=>/^\d{15,19}$/.test(k)))return
  if(previous&&Object.keys(previous.sources).some(k=>!sources[k]&&!previous.sources[k].brief))return
  assert.equal(JSON.stringify(withHistory(sources,bulletins)),JSON.stringify(schedule.events))
  const {archiveNotes,...data}=schedule
  return {sources,bulletins,...data}
 }catch{}
}
const mirror=await readMirror()
if(mirror){
 fs.writeFileSync(file,JSON.stringify(mirror,null,2)+'\n')
 console.log('Tencent verified',mirror.checked,mirror.events.length,'shows')
}else{
const snap=await collect(previous,now)
assert.ok(snap.events.length&&snap.events.every(e=>e[0]&&e[2]&&e[3]))
assert.ok(!previous||snap.read>0||cn(now-24*86400000)>previous.latest||!Object.values(previous.sources).some(s=>!s.brief&&s.when>=cn(now-24*86400000)),'No known recent schedules in feed')
const next={...snap,checked:cn(now),attempted:cn(now),issue:snap.partial?'partial':null}
if(previous&&snap.partial&&!snap.read)throw Error('Unable to confirm schedule details')
fs.writeFileSync(file,JSON.stringify(next,null,2)+'\n')
console.log(next.checked,next.read,'posts checked,',next.events.length,'shows,',next.notices.length,'notices')
}
