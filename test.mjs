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
