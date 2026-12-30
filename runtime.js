model=visibleSchedule(model)
choose(launchDay())
notices()
function labelUpdate(prefix){
 $('updated').textContent=prefix+' · '+model.checked
}
async function readData(url,timeout,wrapped=false){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeout)
 try{
  const r=await fetch(url,{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal,redirect:'error'})
  if(!r.ok)throw Error()
  const body=await r.text()
  if(body.length>1500000)throw Error()
  const parsed=JSON.parse(body),obj=wrapped?(parsed.v===1?parsed.schedule:null):parsed
  if(!accept(obj,model))throw Error()
  return visibleSchedule(obj)
 }finally{clearTimeout(timer)}
}
// Older cached snapshots and older producers may contain the promo and
// weekly listing separately. Merge only a shared activity link + stage slot,
// before evaluating live notices so a change has exactly one target.
function visibleSchedule(data){
 const slots=new Map(),events=[]
 for(const e of data.events){
  const eligible=/^https:\/\/t\.cn\/[A-Za-z0-9]+$/.test(e[9])&&/^\d{15,19}$/.test(e[10])&&/^\d\d:\d\d-\d\d:\d\d$/.test(e[3])
  const key=eligible&&[e[0],e[3],e[9],e[14]||''].join('|')
  if(!key||!slots.has(key)){
   if(key)slots.set(key,events.length)
   events.push(e);continue
  }
  const index=slots.get(key),prior=events[index]
  if(prior[10]===e[10]){events.push(e);continue}
  const [prev,recent]=prior[10].padStart(19,'0')<e[10].padStart(19,'0')?[prior,e]:[e,prior]
  const row=recent.slice()
  if(!row[11]&&!prev[11]&&!row[12]){
   if(!row[5]&&row[4]===prev[4])row[5]=prev[5]
   if(!row[15]?.length&&!row[8]&&(Array.isArray(prev[15])||prev[8])){
    if(Array.isArray(prev[15]))row[15]=prev[15].slice()
    row[8]=prev[8];row[12]=recent[10];row[10]=prev[10]
   }
  }
  events[index]=row
 }
 return events.length===data.events.length?data:{...data,events}
}
// Only two fixed origins participate. Page views read one shared static
// object. They cannot start a function or trigger a check of the upstream.
function cloudFrame(home){
 return new Promise((resolve,reject)=>{
  const frame=document.createElement('iframe')
  frame.hidden=true;frame.tabIndex=-1;frame.referrerPolicy='no-referrer'
  frame.title='排期同步'
  const timer=setTimeout(()=>finish(null),5000)
  function finish(obj){
   clearTimeout(timer)
   window.removeEventListener('message',read)
   frame.remove()
   if(obj&&accept(obj,model))resolve(visibleSchedule(obj))
   else reject(Error('mirror'))
  }
  function read(e){
   if(e.origin===home&&e.source===frame.contentWindow&&e.data?.type==='and-schedule-v1')finish(e.data.schedule)
  }
  window.addEventListener('message',read)
  frame.onerror=()=>finish(null)
  frame.src=home+'/and/feed/bridge.html?v=1'
  document.body.append(frame)
 })
}
async function ordinarySchedule(endpoint,t){
 const home='https://and-live-d8g4lkbzue507aba8-1425674124.tcloudbaseapp.com'
 let cloud
 try{
  if(location.origin===home)cloud=await readData('./feed/current.json?slot='+Math.floor(t/60000),5000,true)
  else if(location.origin==='https://kamikita-live.github.io')cloud=await cloudFrame(home)
  if(cloud&&!cloud.partial&&!cloud.issue&&t-at(cloud.checked.slice(0,10),cloud.checked.slice(11))<=22*60000)return cloud
 }catch{}
 try{
  const backup=await readData(endpoint,7000)
  if(!cloud||backup.checked>cloud.checked)return backup
 }catch{}
 return cloud||null
}
// A temporary official move can arrive before the ordinary Pages sync.
let lastMoves=null
function applyMoves(base,packet,t){
 const day=cnDay(t)
 if(packet?.v!==1||packet.day!==day||!Number.isSafeInteger(packet.observed)||packet.observed>t+120000||
    cnDay(packet.observed)!==day||!Array.isArray(packet.moves)||packet.moves.length>20)return base
 const out=base.events.slice()
 for(const m of packet.moves){
  if(!m||m.date!==day||typeof m.id!=='string'||!/^\d{15,19}$/.test(m.id)||
     typeof m.when!=='string'||!m.when.startsWith(day+' ')||!/^.{10} (?:[01]\d|2[0-3]):[0-5]\d$/.test(m.when)||
     at(day,m.when.slice(11))>packet.observed+60000||typeof m.to!=='string'||!m.to.trim()||m.to.length>48||
     /[<>\r\n/:]/.test(m.to)||typeof m.from!=='string'||m.from.length>100)continue
  const matches=base.events.filter(e=>e[0]===day&&e[10]===m.post&&e[2]===m.venue&&e[3]===m.stage&&!e[11])
  if(matches.length!==1)continue
  const e=matches[0],prior=e[13]?.area,win=watchInterval(e)
  if(!win||packet.observed<win[0]||(e[5]===m.to&&(!m.previous||m.previous===m.to))||e[5]!==m.from&&prior?.from!==m.from)continue
  if(prior&&(prior.when>m.when||prior.when===m.when&&prior.id>=m.id))continue
  if(base.checked>packet.checked&&base.latest>=m.when&&!base.issue&&!base.partial)continue
  const next=e.slice()
  next[5]=m.to
  next[13]={...e[13],area:{from:m.previous||e[5],to:m.to,id:m.id,when:m.when}}
  out[base.events.indexOf(e)]=next
 }
 return {...base,events:out}
}
function fromNotices(data,p,t){
 const day=86400000
const clean=s=>s.normalize('NFKC').replace(/\s+/g,'').toUpperCase()
const content=s=>s.split('//')[0].normalize('NFKC').split(/https?:/)[0].trim()

function onDay(post,text,events){
 const base=post.when.slice(0,10)
 const dates=new Set()
 if(/本周|下周|昨天|昨日|上周|后续|近期/.test(text)&&!/[月./]\d/.test(text))return
 for(const m of text.matchAll(/(?:^|[^\d])(?:(20\d\d)年)?(\d{1,2})[月/.](\d{1,2})(?:号|日)?(?!\d)/g)){
  const options=(m[1]?[+m[1]]:[+base.slice(0,4)-1,+base.slice(0,4),+base.slice(0,4)+1]).map(y=>y+'-'+m[2].padStart(2,'0')+'-'+m[3].padStart(2,'0'))
  for(const d of options)if(Math.abs(Date.parse(d)-Date.parse(base))<65*day)dates.add(d)
 }
 if(/今日|今天|本日/.test(text))dates.add(base)
 if(/明天|明日/.test(text))dates.add(new Date(Date.parse(base)+day).toISOString().slice(0,10))
 if(/后天|后日/.test(text))dates.add(new Date(Date.parse(base)+2*day).toISOString().slice(0,10))
 if(!dates.size){
  const only=text.match(/(?:^|[^\d])(\d{1,2})[日号](?!桌|位)/)
  if(only&&text.match(/\d+[日号]/g)?.length===1){const d=base.slice(0,8)+only[1].padStart(2,'0');if(Math.abs(Date.parse(d)-Date.parse(base))<10*day)dates.add(d)}
 }
 if(!dates.size){
  if(/\d{1,2}[号日]|本周|下周|昨天|昨日|上周|\d[./月]\d/.test(text))return
  if(!/本场|本次|现场|即将开始|临时|物贩|前特/.test(text))return
  dates.add(base)
 }
 if(dates.size!==1)return
 const candidates=events.filter(e=>dates.has(e[0])&&!e[11])
 const title=candidates.filter(e=>e[1]?.length>=3&&!/待宣|待公/.test(e[1])&&clean(text).includes(clean(e[1])))
 if(title.length===1)return title[0]
 if(/「|《/.test(text)&&!title.length)return
 const named=candidates.filter(e=>e[2]&&clean(text).includes(clean(e[2])))
 const possible=title.length?title:named.length?named:candidates
 return possible.length===1?possible[0]:undefined
}
function areaChange(text,old){
 const t=text.normalize('NFKC').replace(/物販/g,'物贩')
  .replace(/(物贩(?:区域|地点|区|位置|场所)?)(?:变更|调整|转场)?[: ]*([^,。;!:\n]{1,15}?)\s*(?:→|->|=>)\s*/,'$1由$2调整至')
  .replace(/(物贩(?:区域|地点|区|位置|场所)?)(?:转场|调整|变更):\s*(?=[A-Za-z0-9\u4e00-\u9fa5])/,'$1改至')
 if(!/物贩/.test(t)||/物贩(?:时间)?改为(?:终演后|演后|演出结束后)/.test(t)||/未变更|未调整|无需调整|不变更|不调整|没有变更|并未调整|地点不变|区域不变/.test(t))return
 if(!/调整|转场|改到|改为|改至|移至|更改|变更|换到|变为|改在|物贩(?:区域|地点|场所|位置|即将开始|区)?[ ,:]*在/.test(t))return
 if(/可能|预计|暂定|另行|恢复|待定|取消|作废|或将|部分成员|个人物贩|疑似|以现场为准|或在/.test(t))return {review:true}
 if((t.match(/调整至|调整到|调整为|变更至|变更为|移至|转场到|转场至|改至|改为|改到/g)||[]).length>1)return {review:true}
 const match=t.match(/物贩(?:区域|位置|地点|场所|摊位|区|即将开始)?[ ,:]*?(?:现已|临时|已|将|现)?\s*(?:(?:从|由|原)\s*([^,。;!\n]{1,22}?)[ ,]*)?(?:调整至|调整为|调整到|变更至|变更为|变更到|更改为|转场至|转场到|改至|改为|改到|改在|移至|换到|变为|在)[: ]*([^,。;!~\n🎁💌]{1,26})(?=$|[,。;!~\n🎁💌])/u)
 if(!match)return /物贩时间|时间调整/.test(t)&&!/区域|位置|地点|场所|摊位/.test(t)?null:{review:true}
 const from=match[1]?clean(match[1]):'',to=match[2].trim(),dest=clean(to),original=clean(old)
 if(dest===original)return
 if((from&&original&&original!==from&&!original.endsWith(from))||/或|待|请|注意|临时|见图|这里|尚未|不在|另行|变更|调整|^未|为准|[/:?~→]|[0-9]{4,}/.test(dest)||!/^([\u4e00-\u9fffA-Z0-9()·-]{0,18}(?:[A-Z0-9](?:桌|号桌|号位|号摊|摊位|区|区域|厅|馆|楼|层|号)?|场外|场内|大厅|楼梯口|入口|出口|走廊|区|场))$/.test(dest))return {review:true}
 if(!match[1]&&!/调整|变更|更改|移至|转场|改为|改至|改到|改在|换到/.test(t))return !original||dest.endsWith(original)?{extra:to}:{review:true}
 return {from:old||match[1]||'',to}
}

function analyze(events,posts,t){
 const d=cnDay(t),today=events.filter(e=>e[0]===d&&!e[11])
 const moves=new Map()
 for(const post of posts.slice().reverse()){
  if(!post.when.startsWith(d)||!post.id||!/^\d{15,19}$/.test(post.id))continue
  const text=content(post.text)
  if(!/物[贩販]/.test(text)||/日程\s*:|取消演出|活动取消|演出取消|演出延期/.test(text))continue
  const row=onDay(post,text,today)
  if(!row||/^(已取消|取消|无物贩|无)$/.test(row[4]))continue
  const window=watchInterval(row)
  if(!window||t<window[0]||t>Math.max(window[1]+3*60000,slot(row[0],row[4])?.[1]||0))continue
  const seen=row[13]?.area
  if(seen?.when&&(seen.when>post.when||seen.when===post.when&&seen.id>=post.id))continue
  const current=moves.get(row)?.to??row[5]
  const area=areaChange(text,current)
  if(!area?.to)continue
  moves.set(row,{date:d,post:row[10],stage:row[3],venue:row[2],from:row[5],previous:current,to:area.to,id:post.id,when:post.when})
 }
 return [...moves.values()].filter(v=>clean(v.previous)!==clean(v.to))
}

 if(p.v!==2||!Array.isArray(p.notices)||p.notices.length>20||typeof p.latest!=='string'||p.latest<data.latest)return
 if(!p.notices.every(n=>typeof n.text==='string'&&n.text.length<=600&&typeof n.when==='string'&&typeof n.id==='string'))return
 const moves=analyze(data.events,p.notices,t)
 return {v:1,moves,day:p.day,observed:p.observed,checked:data.checked}
}
async function readMoves(t,base){
 const mirrors=['https://and-live-d8g4lkbzue507aba8-1425674124.ap-shanghai.app.tcloudbase.com/and-merch',
  'https://and-live-probe.kamikita-live.workers.dev/v1/moves']
 for(const [idx,url] of mirrors.entries()){
  const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),idx?2300:4400)
  try{
   const res=await fetch(url,{credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',cache:'no-store',signal:ctrl.signal})
   if(!res.ok)continue
   const body=await res.text()
   if(body.length>16384)continue
   const raw=JSON.parse(body)
   if(!raw||raw.day!==cnDay(t)||!Number.isSafeInteger(raw.observed)||raw.observed<t-240000&&idx===0||raw.observed>t+120000)continue
   const p=raw.v===2?fromNotices(await base,raw,t):raw
   if(p?.v!==1||!Array.isArray(p.moves)||p.moves.length>20)continue
   if(p.moves.length&&p.observed>=(lastMoves?.observed||1))lastMoves=p
   return
  }catch{}finally{clearTimeout(timer)}
 }
}
async function sync(manual=false){
 if(busy)return
 if(offline){labelUpdate('离线快照');$('refresh').disabled=true;return}
 busy=true;$('refresh').disabled=true
 if(manual)$('updated').textContent='正在核对排期…'
 try{
  // Tencent checks the feed. GitHub Pages and the embedded data are fallbacks.
  const endpoint=location.hostname.endsWith('.tcloudbaseapp.com')
    ?'https://kamikita-live.github.io/and/schedule.json':'./schedule.json'
  const t=Date.now(),plan=pollPlan(model.events,t)
  const need=plan.active||model.events.some(e=>watchInterval(e)&&e[0]===cnDay(t)&&phase(e,t).type==='live')
  // Reconstruct the full chain of announcements against the incoming base, not an earlier overlay.
  const baseRead=ordinarySchedule(endpoint+(plan.active?'?minute='+plan.tick:''),t)
  const [main]=await Promise.all([baseRead,need?readMoves(t,baseRead.then(data=>data||model)):null])
  if(!main&&!lastMoves)throw Error()
  const next=applyMoves(main||model,lastMoves,t)
  if(!accept(next,model))throw Error()
  const changed=JSON.stringify([next.events,next.notices])!==JSON.stringify([model.events,model.notices])
  const launchBefore=launchDay()
  model=next
  try{localStorage.setItem(storage,JSON.stringify(model))}catch{}
  const stale=Date.now()-at(model.checked.slice(0,10),model.checked.slice(11))>86400000
  labelUpdate(!main?'同步失败，保留上次记录':stale?'请复核官博':(model.issue||model.partial)?'部分待核实':'云端核对')
  if(changed){
   if($('modal').open&&!model.events.some(e=>currentMove(e,t)))$('modal').close()
   const previousHome=selected===launchBefore
   if(previousHome)choose(launchDay())
   else draw()
   notices()
  }
  if(manual)msg(!main&&!changed?'暂时无法同步，请核对官博':changed?'排期已更新':'已读取最新可用排期')
 }catch{labelUpdate('同步失败，保留上次记录');if(manual)msg('暂时无法同步，请核对官博')}
 finally{busy=false;lastRead=Date.now();$('refresh').disabled=false;if(typeof moveAlerts!=='undefined')moveAlerts.check()}
}
$('refresh').onclick=()=>sync(true)
sync()
function heartbeat(){
 if(document.hidden)return
 if(minuteDrawn!==cnStamp(now()).slice(0,16)&&!$('modal').open&&!$('merchAlert').open&&!document.activeElement.closest('article, #calendar'))draw()
 tick()
 if($('merchAlert').open&&!busy&&minuteDrawn!==cnStamp(now()).slice(0,16)){minuteDrawn=cnStamp(now()).slice(0,16);moveAlerts.check()}
 if(!offline&&Date.now()-lastRead>=60000&&Date.now()-lastRead>=60000*pollPlan(model.events,now()).pageMinutes)sync()
}
setInterval(heartbeat,1000)
document.addEventListener('visibilitychange',()=>{heartbeat();if(!document.hidden&&!offline&&Date.now()-lastRead>60000)sync()})

// Daily pseudonym, scoped to this calendar and origin. No name, account or referrer.
;(()=>{
 if(!['https://and-live-d8g4lkbzue507aba8-1425674124.tcloudbaseapp.com','https://kamikita-live.github.io'].includes(location.origin)
    ||!/^\/and\/(?:index\.html)?$/.test(location.pathname))return
 const api='https://and-live-d8g4lkbzue507aba8-1425674124.ap-shanghai.app.tcloudbase.com/and-visit'
 const key='and:8219237641:day',opt='and:8219237641:skip'
 const privateMode=navigator.globalPrivacyControl===true||navigator.doNotTrack==='1'
 let opened=false,last=0,paused=false
 function disabled(){
  try{return privateMode||paused||localStorage.getItem(opt)==='1'}catch{return true}
 }
 async function report(){
  if(document.hidden||document.prerendering||disabled()||navigator.onLine===false||Date.now()-last<27000)return
  try{
   const day=new Date(Date.now()+28800000).toISOString().slice(0,10)
   let [stamp,id]=(localStorage.getItem(key)||'').split('/')
   if(stamp!==day||!/^[0-9a-f]{32}$/.test(id||'')){
    id=Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('')
    localStorage.setItem(key,day+'/'+id)
   }
   last=Date.now()
   const body=(opened?'p:':'o:')+id
   opened=true
   await fetch(api,{method:'POST',body,credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',
    redirect:'error',keepalive:true,mode:'cors'})
  }catch{} // A failed report must never block rendering or synchronization.
 }
 const row=document.querySelector('footer>div')
 node(row,'span',' · ')
 const info=btn(row,'隐私','',()=>{
  const p=modal('访问统计与隐私')
  node(p,'p','为了解日历的使用情况，本页按站点统计每日访客、浏览次数和近 60 秒活跃人数。仅在页面可见时向腾讯云发送每天更换的随机编号和打开或活跃标记。')
  node(p,'p','统计表不保存 IP、账号或来源网址。匿名去重记录在次日首次访问时清理，按日汇总保留最近 90 天。关闭统计不影响排期更新。')
  if(privateMode){node(p,'p','已按浏览器的隐私设置停用统计。');return}
  btn(p,disabled()?'开启本站统计':'关闭本站统计','primary',()=>{
   const stop=!disabled()
   try{
    if(stop){localStorage.setItem(opt,'1');localStorage.removeItem(key)}
    else localStorage.removeItem(opt)
    paused=stop
    $('modal').close();msg(stop?'已关闭本站统计':'已开启本站统计')
    if(!stop)report()
   }catch{paused=true;msg('浏览器限制了本地存储，统计已停用')}
  })
 })
 info.style.cssText='display:inline-flex;color:inherit;min-height:28px;vertical-align:baseline;padding:0 2px'
 setTimeout(report,350)
 setInterval(report,35000)
 document.addEventListener('visibilitychange',report)
 window.addEventListener('online',report)
})()
