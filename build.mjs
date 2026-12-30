import {archive,withHistory} from './parser.mjs'
import fs from 'node:fs'
import vm from 'node:vm'
import assert from 'node:assert/strict'
const read=p=>fs.readFileSync(p,'utf8')
const raw=JSON.parse(read('state.json'))
raw.events=withHistory(raw.sources,raw.bulletins||raw.notices)
const data=Object.fromEntries(['events','latest','notices','partial','read','checked','attempted','issue'].map(k=>[k,raw[k]]))
data.archiveNotes=archive.notes
const valid=vm.runInNewContext(read('core.js')+'\nvalidSnapshot')
assert.ok(valid(data),'Invalid calendar snapshot')
const json=JSON.stringify(data).replaceAll('<','\\u003c')
const js=['core.js','app.js','move-alert.js','runtime.js'].map(name=>{
 const code=read(name)
 return name==='core.js'?code.replace(/function copySummary[\s\S]*?(?=function calendarText)/,'').replace(/function calendarPlatform[\s\S]*?(?=function orderedRows)/,''):code
}).join('\n;\n')
let html=read('calendar.html')
for(const [token,value] of [['/*CSS*/',read('style.css')+'\n'+read('alert.css')],['/*JS*/',js],['/*SNAPSHOT*/',json]]){
 assert.equal(html.split(token).length,2)
 html=html.replace(token,()=>value)
}
new vm.Script([...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).join('\n'))
assert.ok(html.indexOf('id="calendar"')>0&&html.indexOf('id="calendar"')<html.indexOf('id="events"'))
assert.ok(!html.includes('分享排期')&&!html.includes('打开手机日历')&&html.includes('复制日程')&&!html.includes('BEGIN:VCALENDAR')&&!html.includes('下载日历文件')&&html.includes('https://kamikita-live.github.io/and/schedule.json'))
assert.ok(!/localMode|timeMode|phoneFrame|localhost|127\.0\.0\.1|分享长图|gridTab|listTab|fileAssets|clockDiff/.test(html))
fs.mkdirSync('public',{recursive:true})
fs.writeFileSync('public/index.html',html)
fs.writeFileSync('public/schedule.json',json)
for(let i=1;i<=4;i++)fs.copyFileSync('images/'+i+'.jpg','public/'+i+'.jpg')
fs.cpSync('images/optimized','public/optimized',{recursive:true})
for(const asset of ['logo-sm','group-sm','logo-lg','group-lg','poster-3','poster-4']){
 assert.ok(fs.statSync('public/optimized/'+asset+'.webp').size>0)
}
for(const id of [3,4])assert.ok(fs.statSync('public/optimized/poster-'+id+'.jpg').size>0)
console.log('Built',data.events.length,'shows, verified',data.checked)
