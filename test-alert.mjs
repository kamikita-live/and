import fs from 'node:fs'
import vm from 'node:vm'
import assert from 'node:assert/strict'
const file=p=>fs.readFileSync(p,'utf8')
const logic=file('core.js')+'\n'+file('move-alert.js').split('const moveAlerts=')[0]+'\n;({currentMove,moveLedger,at})'
const memory=()=>{const m=new Map();return {getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v)}}
const store=memory(), env={localStorage:store,sessionStorage:memory()}
const make=(window=env)=>vm.runInNewContext(logic,{window})
const {moveLedger,at,currentMove}=make()
const day='2026-12-27',t=at(day,'13:35')
const row=(id='1111111111111111',from='走廊B',to='走廊C',when='13:34')=>[day,'绮丽偶像日','新世界城聚八场','13:20-13:40','14:00-15:30',to,'全员出席','',4,'','Rx7aae43G','',null,{area:{id,from,to,when:day+' '+when}}]
const a=row(),b=row('2222222222222222','走廊C','走廊D','13:38')
const read=moveLedger('preview')
const first=read([a],t)
assert.ok(first);assert.ok(read([a],t),'only mark after successful display');first.mark()
assert.equal(read([a],t),undefined)
assert.equal(make().moveLedger('preview')([a],t),undefined,'reload')
const otherView=make({localStorage:store,sessionStorage:memory()}).moveLedger('preview')
assert.equal(otherView([a],t),undefined,'another tab')
assert.equal(otherView([row('1111111111111111','走廊 B','走廊 Ｃ')],t),undefined,'normalized')
assert.equal(otherView([row('3333333333333333','走廊 B','走廊Ｃ')],t),undefined,'same place repost')
assert.equal(otherView([b],t),undefined,'future')
const later=at(day,'13:40')
const next=otherView([b],later)
assert.equal(next.item.a.to,'走廊D');next.mark()
assert.equal(read([b],later),undefined)
assert.equal(read([a],later),undefined)
assert.equal(read([row('1111111111111112','走廊A','走廊E','13:33')],later),undefined)
const back=read([row('3333333333333333','走廊D','走廊C','13:39')],later)
assert.equal(back.item.a.to,'走廊C')
for(const i of [at(day,'12:35'),at(day,'15:30'),at('2026-12-28','13:35')])assert.equal(currentMove(a,i),undefined)
for(const change of [e=>e[11]='已取消',e=>e[13].area.review=true,e=>e[13].area.id='',e=>e[4]='无物贩',e=>e[5]='其他场地',e=>e[13].area.when='2026-12-26 12:00']){const r=row();change(r);assert.equal(currentMove(r,t),undefined)}
const deny=()=>{throw Error('blocked')}
const secure={getItem:deny,setItem:deny}
for(const window of [{localStorage:secure,sessionStorage:secure},{localStorage:secure,sessionStorage:memory()},{localStorage:{getItem:()=>'[]',setItem:deny},sessionStorage:memory()}]){
 const tab=make(window).moveLedger('test');tab([a],t).mark();assert.equal(tab([a],t),undefined)
 if(window.sessionStorage!==secure)assert.equal(make(window).moveLedger('test')([a],t),undefined)
}
const rt=file('runtime.js')
const {fromNotices,applyMoves}=vm.runInNewContext(file('core.js')+'\n'+rt.slice(rt.indexOf('function labelUpdate'),rt.indexOf("$('refresh').onclick="))+'\n;({fromNotices,applyMoves})')
const original=row();original[5]='走廊B';original[13]=null
const data={events:[original],checked:day+' 13:00',latest:day+' 12:00'}
const posts={v:2,day,observed:later,latest:day+' 13:38',notices:[b,a].map(e=>({...e[13].area,text:'本日物贩区域由'+e[13].area.from+'调整至'+e[13].area.to+'，请知悉'}))}
const got=applyMoves(data,fromNotices(data,posts,later),later).events[0]
assert.equal(got[13].area.from,'走廊C');assert.equal(got[5],'走廊D')
console.log('Alert tests passed: reload, duplicate, another tab, reversion, ordering, time window, unsupported storage, consecutive moves')
