import fs from 'node:fs'
import assert from 'node:assert/strict'
const {sources,...d}=JSON.parse(fs.readFileSync('state.json','utf8'))
const json=JSON.stringify(d).replaceAll('<','\\u003c')
const page=fs.readFileSync('calendar.html','utf8').replace('/*SNAPSHOT*/',()=>json)
assert.ok(d.events.length&&page.includes('And&')&&!page.includes('chatgpt.site'))
for(const m of page.matchAll(/<script>([\s\S]*?)<\/script>/g))new Function(m[1])
fs.mkdirSync('public',{recursive:true})
fs.writeFileSync('public/index.html',page)
fs.writeFileSync('public/schedule.json',json)
for(let i=1;i<=4;i++)fs.copyFileSync((fs.existsSync('images/'+i+'.jpg')?'images/':'')+i+'.jpg','public/'+i+'.jpg')
fs.cpSync('images/optimized','public/optimized',{recursive:true})
for(const asset of ['logo-sm','group-sm','logo-lg','group-lg','poster-3','poster-4']){
  assert.ok(fs.statSync('public/optimized/'+asset+'.webp').size>0)
}
for(const id of [3,4])assert.ok(fs.statSync('public/optimized/poster-'+id+'.jpg').size>0)
console.log('Built',d.events.length,'shows, verified',d.checked)

