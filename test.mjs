import assert from 'node:assert/strict'
import {rows,merge,range} from './parser.mjs'
const sample='演出情报\n📅日程：2026年12月27日\n🎧活动：测试\n📍地点：示例场馆\n⏰舞台：1340-1400\n🎁物贩：14：20-15：50（走廊A）\n💃出席成员：全员\n👗衣装：测试'
const post={when:'2026-12-21 12:00',id:'1234567890123456'}
const events=rows(sample,post)
assert.equal(events[0][3],'13:40-14:00')
assert.equal(events[0][4],'14:20-15:50')
assert.equal(events[0][5],'走廊A')
assert.equal(range('25:00-28:00'),null)
assert.throws(()=>rows(sample.replace('1340-1400','99:77-88:55'),post))
const notice={when:'2026-12-25 08:00',id:'1234567890123457',text:'12月27日示例场馆演出取消'}
assert.equal(merge({a:{...post,events}},[notice])[0][11],'已取消')
assert.equal(merge({a:{...post,events}},[{...notice,text:'物贩取消'}])[0][11],'')
const changed=rows(sample.replace('1340-1400','1350-1410'),post)
assert.equal(merge({a:{...post,events},b:{when:'2026-12-22 08:00',events:changed}},[]).length,1)
console.log("OK")
await import('./test-calendar.mjs')

import {windows,watch} from './watch.mjs'
const base={a:{...post,events}}
const bulletin=text=>({...notice,when:'2026-12-27 13:40',text})
const apply=text=>merge(base,[bulletin(text)])[0]
const attendance=merge(base,[{...notice,when:'2026-12-26 19:25',text:'明日布谷yuni@布谷Yuni_And 因工作原因无法除出席演出/物贩，冷冷Tsuki@冷冷Tsuki_And 进行前特，造成不便请谅解~'}])[0]
assert.equal(attendance[6],'布谷缺席 · 冷冷前特')
assert.equal(apply('今日冷冷前特，布谷缺席')[6],attendance[6])
assert.equal(apply('明日冷冷前特')[6],'全员出席')
assert.equal(apply('今日布谷可能缺席')[6],'全员出席')
assert.equal(apply('谢谢大家//@And_Official:今日冷冷前特')[6],'全员出席')
const move='本日物贩区域由走廊 A 调整至走廊 C，请知悉'
assert.equal(apply(move)[5],'走廊 C')
assert.equal(apply(move)[13].area.from,'走廊A')
for(const t of ['明天物贩区域由走廊A调整至走廊B','物贩区域未变更','本场物贩可能改为B桌','物贩区域由走廊B调整至走廊C','物贩时间调整至14:00','12月26日物贩转场至B桌','物贩调整至A桌，另有物贩调整至C桌']){
 assert.equal(apply(t)[5],'走廊A',t)
}
const two=events.concat(rows(sample.replace('测试','另一场').replace('示例场馆','其他场馆'),post))
assert.ok(merge({a:{...post,events:two}},[bulletin(move)]).every(e=>e[5]==='走廊A'))
assert.equal(events[0][5],'走廊A')
const time=hm=>Date.parse('2026-12-27T'+hm+':00+08:00')
assert.deepEqual(windows(two),[[time('13:10'),time('14:50')]])
assert.equal(windows([merge(base,[notice])[0]]).length,0)
let t=time('13:00'),calls=[],sends=0
await watch({events},{clock:()=>t,wait:ms=>{t+=ms},read:async()=>{calls.push(t);return {events:t<time('14:45')?events:[apply(move)]}},publish:()=>sends++})
assert.equal(calls[0],time('13:10'))
assert.equal(calls[1]-calls[0],180000)
assert.equal(calls.at(-1),time('14:49'))
assert.equal(sends,1)
console.log('Notices, attendance, deduplication, three-minute window OK')
