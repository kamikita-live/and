import fs from 'node:fs'
import vm from 'node:vm'
import assert from 'node:assert/strict'
const source=fs.readFileSync('core.js','utf8')
const c=vm.runInNewContext(source+'\n;({phase,at,calendarText,calendarPlatform,nativeCalendar,orderedRows,accept,cnDay})',{TextEncoder})
const sample=['2026-12-27','演出测试','测试场馆','13:20-13:40','14:00-15:30','','全员','',0,'','1234567890123456','']
const when=time=>c.at(sample[0],time)
for(const [time,label] of [['13:19','距开演'],['13:20','演出中'],['13:40','距物贩'],['14:00','物贩中'],['15:30','已结束']])assert.equal(c.phase(sample,when(time)).text,label)
const cancelled=[...sample];cancelled[11]='已取消'
assert.equal(c.nativeCalendar(cancelled,'android'), '')
assert.equal(c.calendarText(cancelled),'')
const androidUA='Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36'
const platform=(userAgent,userAgentData)=>c.calendarPlatform({userAgent,userAgentData})
assert.equal(platform(androidUA),'copy')
assert.equal(platform(androidUA+' EdgA/143.0.0.0'),'copy')
assert.equal(platform('Mozilla/5.0',{platform:'Android',brands:[{brand:'Google Chrome'}]}),'copy')
assert.equal(platform('Mozilla/5.0',{platform:'Android',brands:[{brand:'Microsoft Edge'}]}),'copy')
for(const suffix of [' MiuiBrowser/18.0',' SamsungBrowser/27.0',' Weibo (Xiaomi)',' MicroMessenger/8.0']){
 assert.equal(platform(androidUA+suffix),'android')
}
assert.equal(platform(androidUA.replace('K)','K; wv)')),'android')
assert.equal(platform('Mozilla/5.0 (Android 14; Mobile) Firefox/139.0'),'android')
assert.equal(platform('Mozilla/5.0 (iPhone) CriOS/140'),'ios')
assert.equal(platform('Mozilla/5.0 (Windows NT 10.0) Chrome/142.0.0.0 Safari/537.36'),'other')
assert.equal(c.nativeCalendar(sample,'copy'),'')
const special=[...sample];special[1]='特别场;end;S.title=其他 & #3'
const uri=c.nativeCalendar(special,'android')
assert.ok(uri.startsWith('intent://com.android.calendar/events#Intent;scheme=content;action=android.intent.action.INSERT;'))
assert.equal(uri.split(';S.title=').length,2)
assert.ok(uri.endsWith(';end')&&!uri.includes('browser_fallback_url'))
assert.ok(uri.includes('l.beginTime='+when('13:20')+';l.endTime='+when('15:30')))
assert.ok(uri.includes('S.eventLocation='+encodeURIComponent(sample[2])))
assert.equal(c.nativeCalendar(sample,'ios'),'calshow:'+Math.floor((when('13:20')-Date.UTC(2001,0,1))/1000))
assert.equal(c.nativeCalendar(sample,'desktop'),'')
const clipboard='演出测试\n2026年12月27日 星期日 13:20-15:30\n测试场馆'
assert.equal(c.calendarText(sample),clipboard)
const extra=[...sample]
extra[2]+=' https://t.cn/example'
extra[5]='走廊B';extra[7]='主题衣装';extra[9]='https://weibo.com/8219237641/example'
assert.equal(c.calendarText(extra),clipboard)
assert.equal(decodeURIComponent(c.nativeCalendar(extra,'android').split(';S.description=')[1].split(';')[0]),clipboard)
const stageOnly=[...sample];stageOnly[4]='待宣'
assert.equal(c.calendarText(stageOnly),'演出测试\n2026年12月27日 星期日 13:20-13:40\n测试场馆')
const weekday=[...sample];weekday[0]='2027-01-04'
assert.equal(c.calendarText(weekday),'演出测试\n2027年1月4日 星期一 13:20-15:30\n测试场馆')
const unknown=[...sample];unknown[3]=unknown[4]='待宣'
assert.equal(c.nativeCalendar(unknown,'android'),'')
assert.equal(c.calendarText(unknown),'')
assert.equal(c.cnDay(Date.parse('2026-12-31T16:00:00Z')),'2027-01-01')
const earlier=[...sample],later=[...sample]
earlier[0]='2026-12-26';later[0]='2026-12-28'
assert.deepEqual([...c.orderedRows([earlier,later,sample],when('13:30'))],[sample,later,earlier])
const data={events:[sample],notices:[],checked:'2020-01-01 12:00',attempted:'2020-01-01 12:00'}
const fresh={...data,checked:'2020-01-02 12:00',attempted:'2020-01-02 12:00'}
assert.ok(c.accept(fresh,data)&&!c.accept(data,fresh))
assert.ok(!c.accept({...fresh,events:[]},data))
const runtime=fs.readFileSync('runtime.js','utf8')
const sync=runtime.slice(runtime.indexOf('function labelUpdate'),runtime.indexOf("$('refresh').onclick="))
for(const [hostname,endpoint] of [['kamikita-live.github.io','./schedule.json'],['example.tcloudbaseapp.com','https://kamikita-live.github.io/and/schedule.json']]){
 const el={refresh:{},updated:{}}
 const ctx={Date:class extends Date {static now(){return Date.parse("2026-12-28T00:00:00Z")}},model:data,location:{hostname},offline:false,busy:false,lastRead:0,$:k=>el[k],launchDay:()=>sample[0],
  AbortController,setTimeout,clearTimeout,fetch:async(url,opts)=>{
    assert.equal(url,endpoint);assert.equal(opts.credentials,'omit')
    return {ok:true,text:async()=>JSON.stringify(fresh)}
  }}
 await vm.runInNewContext(source+'\n'+sync+'\nsync()',ctx)
 assert.equal(ctx.model.checked,fresh.checked)
 ctx.fetch=async()=>{throw Error('offline')}
 await vm.runInContext('sync()',ctx)
 assert.ok(el.updated.textContent.includes('保留'));assert.equal(ctx.model.checked,fresh.checked)
}
console.log('Calendar layout logic, time, native calendar and schedule refresh OK')

const groupFor=vm.runInNewContext(source+'\n;monthGroups')
const sorted=[earlier,sample,later]
const initial=groupFor(sorted,sample[0],when('13:30'))
assert.deepEqual([...initial.picked],[sample])
assert.deepEqual([...initial.others],[later,earlier])
const second=[...sample];second[3]='18:00-18:45';second[4]='待宣'
const group=groupFor([earlier,second,later,sample],sample[0],when('22:00'))
assert.deepEqual([...group.picked],[sample,second])
assert.deepEqual([...group.others],[later,earlier])
assert.equal(groupFor(sorted,'2026-12-01',when('22:00')).others.length,3)
assert.equal(groupFor([],sample[0],when('13:30')).picked.length,0)
const real=JSON.parse(fs.readFileSync('state.json','utf8')).events
for(const n of [27,5,19,4,6,27]){
 const day='2026-12-'+String(n).padStart(2,'0')
 const rows=real.filter(e=>e[0].startsWith(day.slice(0,7)))
 const out=groupFor(rows,day,when('17:00'))
 assert.equal(out.picked.length,rows.filter(e=>e[0]===day).length)
 assert.ok(out.others.every(e=>e[0]!==day))
 assert.equal(new Set([...out.picked,...out.others]).size,rows.length)
}
console.log('Selected date, multi-show days, empty dates and duplicate checks OK')

// A tap leaves the calendar in place. Fresh data must rebuild it even within the same month.
const ui=fs.readFileSync('app.js','utf8')
const select=ui.slice(ui.indexOf('function choose('),ui.indexOf('function selectMonth('))
const calls=[]
const chooser=vm.runInNewContext("let selected,month,expanded;\n"+select+"\nchoose",{
 document:{activeElement:{closest:()=>null}},matchMedia:()=>({matches:true}),
 byMonth:()=>[sample],eventKey:e=>e[0],draw:reuse=>calls.push(reuse)
})
chooser(sample[0])
chooser(earlier[0],true)
chooser(sample[0],true)
chooser(sample[0])
chooser('2027-01-01',true)
assert.deepEqual(calls,[false,true,true,false,false])
console.log('Calendar tap and same-month refresh OK')

// Isolated fast updates must preserve members, dates, stale data and cancellations.
{
 const main={...fresh,events:[[...sample]],latest:'2026-12-27 10:00'}
 main.events[0][5]='走廊B'
 main.events[0][13]={absent:['布谷'],early:['冷冷']}
 const t=when('13:35')
 const move={date:sample[0],post:sample[10],stage:sample[3],venue:sample[2],from:'走廊B',to:'走廊C',when:sample[0]+' 13:34',id:'1234567890123488'}
 const packet={v:1,day:sample[0],moves:[move],observed:t,checked:main.checked}
 const apply=vm.runInNewContext(source+'\n'+sync+'\napplyMoves')
 const merged=apply(main,packet,t)
 assert.equal(merged.events[0][5],'走廊C')
 assert.equal(merged.events[0][13].area.id,move.id)
 assert.equal(merged.events[0][13].early[0],'冷冷')
 assert.equal(merged.events[0][13].absent[0],'布谷')
 assert.equal(main.events[0][5],'走廊B')
 assert.equal(apply(main,packet,t+86400000).events[0][5],'走廊B')
 for(const change of [{id:'invalid'},{post:'999999999999999'},{stage:'14:00-14:30'},{venue:'不同场馆'},{date:'2026-12-29'},{from:'走廊A'},{to:'<script>'},{when:sample[0]+' 17:00'}]){
  assert.equal(apply(main,{...packet,moves:[{...move,...change}]},t).events[0][5],'走廊B')
 }
 const canceled=structuredClone(main);canceled.events[0][11]='已取消'
 assert.equal(apply(canceled,packet,t).events[0][5],'走廊B')
 assert.equal(apply({...main,checked:sample[0]+' 13:35',latest:move.when},packet,t).events[0][5],'走廊B')
 for(const hostname of ['kamikita-live.github.io','example.tcloudbaseapp.com']){
  const nodes={refresh:{},updated:{},modal:{open:false}}
  const ctx={Date:class extends Date {static now(){return t}},AbortController,setTimeout,clearTimeout,
   model:main,location:{hostname},offline:false,busy:false,lastRead:0,$:k=>nodes[k],launchDay:()=>sample[0],selected:sample[0],choose:()=>{},notices:()=>{},draw:()=>{},
   fetch:async(url,opts)=>{
    assert.equal(opts.credentials,'omit')
    if(url.endsWith('/and-merch'))return {ok:true,text:async()=>JSON.stringify(packet)}
    throw Error('Pages temporarily down')
   }}
  await vm.runInNewContext(source+'\n'+sync+'\nsync()',ctx)
  assert.equal(ctx.model.events[0][5],'走廊C')
  ctx.fetch=async url=>({ok:!url.endsWith('/and-merch'),text:async()=>JSON.stringify(main)})
  await vm.runInContext('sync()',ctx)
  assert.equal(ctx.model.events[0][5],'走廊C')
  ctx.fetch=async url=>({ok:!url.endsWith('/and-merch'),text:async()=>JSON.stringify(canceled)})
  await vm.runInContext('sync()',ctx)
  assert.equal(ctx.model.events[0][11],'已取消')
  assert.equal(ctx.model.events[0][5],'走廊B')
 }
 console.log('Fast moves, original source, timestamp checks, both origins, sync failures and cancellation OK')
}

{
 const row=[...sample];row[5]='走廊B'
 const data={...fresh,events:[row],latest:sample[0]+' 10:00'}
 const stamp=sample[0]+' 13:34',t=when('13:35')
 const packet={v:2,day:sample[0],latest:stamp,observed:t,notices:[{id:'1234567890123999',when:stamp,text:'本日物贩区域由走廊B调整至走廊C，请知悉'}]}
 const {applyMoves,fromNotices}=vm.runInNewContext(source+'\n'+sync+'\n;({applyMoves,fromNotices})')
 const update=fromNotices(data,packet,t)
 assert.equal(applyMoves(data,update,t).events[0][5],'走廊C')
 assert.equal(fromNotices({...data,events:[row,row]},packet,t).moves.length,0)
 assert.equal(fromNotices(data,{...packet,latest:'2026-12-01 12:00'},t),undefined)
 for(const failFirst of [false,true]){
  const nodes={refresh:{},updated:{},modal:{open:false}},calls=[]
  const ctx={Date:class extends Date {static now(){return t}},AbortController,setTimeout,clearTimeout,model:data,location:{hostname:'kamikita-live.github.io'},offline:false,busy:false,lastRead:0,$:k=>nodes[k],launchDay:()=>sample[0],selected:sample[0],choose:()=>{},notices:()=>{},draw:()=>{},
   fetch:async(url,opts)=>{
    calls.push(url);assert.equal(opts.credentials,'omit')
    if(url.endsWith('/and-merch')){if(failFirst)throw Error('timeout');return {ok:true,text:async()=>JSON.stringify(packet)}}
    if(url.endsWith('/v1/moves'))return {ok:true,text:async()=>JSON.stringify(update)}
    return {ok:true,text:async()=>JSON.stringify(data)}
   }}
  await vm.runInNewContext(source+'\n'+sync+'\nsync()',ctx)
  assert.equal(ctx.model.events[0][5],'走廊C')
  assert.equal(calls.some(u=>u.endsWith('/v1/moves')),failFirst)
 }
 console.log('Verified public notices, CloudBase priority and KV fallback OK')
}
