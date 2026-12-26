import {collect,cn} from './parser.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const file='state.json'
const previous=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):null
const now=Date.now()
const snap=await collect(previous,now)
assert.ok(snap.events.length&&snap.events.every(e=>e[0]&&e[2]&&e[3]))
assert.ok(!previous||snap.read>0||cn(now-24*86400000)>previous.latest||!Object.values(previous.sources).some(s=>s.when>=cn(now-24*86400000)),'No known recent schedules in feed')
const next={...snap,checked:cn(now),attempted:cn(now),issue:snap.partial?'partial':null}
if(previous&&snap.partial&&!snap.read)throw Error('Unable to confirm schedule details')
fs.writeFileSync(file,JSON.stringify(next,null,2)+'\n')
console.log(next.checked,next.read,'posts checked,',next.events.length,'shows,',next.notices.length,'notices')
