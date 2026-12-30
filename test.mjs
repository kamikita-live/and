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

import {withHistory,shortSchedule} from './parser.mjs'
import vm from 'node:vm'
import fs from 'node:fs'
const example=shortSchedule({...post,text:'本次演出1/1（周五）于示例场馆，15:30-15:50🎈物贩16:10-17:40（场外A）'})
assert.equal(example.events[0][0],'2027-01-01')
assert.equal(example.events[0][5],'场外A')
assert.equal(shortSchedule({...post,text:'本次演出1/1（周五）15:30-15:50'}),undefined)
assert.equal(apply('物贩区域变更：走廊A→走廊C')[5],'走廊C')
assert.equal(apply('今日冷冷演出前物贩')[6],'冷冷前特')
assert.equal(apply('今日布谷缺席，冷冷前特')[6],'布谷缺席 · 冷冷前特')
const restored=withHistory({},[])
assert.equal(restored[0][0],'2026-09-27')
assert.equal(restored.find(e=>e[0]==='2026-10-25')[6],'布谷前特')
assert.equal(restored.find(e=>e[0]==='2026-10-30')[4],'终演后')
const index=vm.runInNewContext(fs.readFileSync('core.js','utf8')+'\n;indexOfShows')
const nav=index([...restored,...example.events,merge(base,[notice])[0]],time('12:00'))
assert.equal(nav.first,'2026-09-27')
assert.equal(nav.future.length,1)
assert.equal(nav.future[0][0],'2027-01-01')
assert.equal(nav.months.find(([m])=>m==='2026-10')[1],5)
assert.equal(nav.months.find(([m])=>m==='2026-11')[1],8)
const matching={when:'2026-12-22 15:00',events:[example.events[0].map((v,i)=>i===1?'具体活动名':v)]}
assert.equal(withHistory({a:example,b:matching},[]).filter(e=>e[0]==='2027-01-01').length,1)
console.log('Verified archive, future previews, rollover, and short posts OK')
await import('./test-alert.mjs')

const promoPost={id:'5381436431666901',when:'2026-12-29 12:18'}
const promoText='12.31 上海，来偶像之夜和我们一起跨年吧！\n📅活动：【2026偶像之夜 in 上海】http://t.cn/AXQDl1K5\n地点：新世界城\n⏰舞台：17:20-17:40\n🎁物贩：18:00-19:30\n💃出席成员：全员\n👗衣装：公式服'
const promoRow=rows(promoText,promoPost)[0]
assert.deepEqual(promoRow.slice(0,5),['2026-12-31','【2026偶像之夜 in 上海】','新世界城','17:20-17:40','18:00-19:30'])
assert.equal(rows(promoText.replace('12.31','1月2日'),promoPost)[0][0],'2027-01-02')
for(const date of ['12.31、1.1','2月30日',''])assert.throws(()=>rows(promoText.replace('12.31',date),promoPost))

// Two announcements for one performance, plus a different show that evening.
{
 const cover=promoRow.slice()
 cover[2]='上海市黄浦区南京西路2-68号新世界城12F  聚一场8号馆'
 cover[15]=['1/officialPoster123.jpg','3/officialTable123.jpg']
 const week=['2026-12-31','偶像之夜','新世界城聚一场八号馆','17:20-17:40','18:00-19:30','场外D','全员出席','公式服',0,cover[9],'5381869447155464','']
 const night=['2026-12-31','尚音嘉年华','溧阳路611号1933老场坊','21:05-21:25','21:40-22:40','','全员出席','公式服',0,'https://t.cn/AX8iBDaI',week[10],'']
 const combine=(prior,next)=>merge({b:{when:'2026-12-30 16:58',events:next},a:{when:'2026-12-29 12:18',events:[prior]}},[])
 const result=combine(cover,[week,night])
 assert.equal(result.length,2)
 assert.equal(result[0][5],'场外D')
 assert.equal(result[0][10],cover[10])
 assert.equal(result[0][12],week[10])
 assert.deepEqual(result[0][15],cover[15])
 assert.deepEqual(result[1],night)
 assert.equal(week[12],undefined)
 const variant=changes=>Object.assign(week.slice(),changes)
 assert.equal(combine(cover,[variant({9:''})]).length,1)
 assert.equal(combine(cover,[variant({2:'新世界城聚一场九号馆',9:''})]).length,2)
 assert.equal(combine(cover,[variant({0:'2027-01-01'})]).length,2)
 assert.equal(combine(cover,[variant({3:'20:00-20:20'})]).length,2)
 assert.equal(combine(cover,[variant({2:'另一种地址写法'})]).length,1)
 assert.equal(combine(cover,[variant({5:'场外E'})])[0][5],'场外E')
 assert.equal(combine(week,[cover])[0][5],'场外D')
 console.log('OK: promo + weekly listing merged, poster and both source IDs kept, other slots retained')
}
