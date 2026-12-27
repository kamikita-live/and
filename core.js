// All calendar dates refer to Beijing time. An event is the original parser row.
const two=n=>String(n).padStart(2,'0')
const cnStamp=ms=>new Date(ms+28800000).toISOString().slice(0,19)
const cnDay=ms=>cnStamp(ms).slice(0,10)
const at=(day,hour='00:00')=>Date.parse(day+'T'+hour+':00+08:00')
const dayShift=(day,delta)=>cnDay(at(day)+delta*86400000)
const week=d=>'日一二三四五六'[new Date(d).getUTCDay()]
const monthMove=(m,n)=>new Date(Date.UTC(+m.slice(0,4),+m.slice(5)-1+n,1)).toISOString().slice(0,7)
const dateLabel=d=>Number(d.slice(5,7))+'月'+Number(d.slice(8))+'日'
const postLink=id=>/^\d{15,19}$/.test(id)?'https://m.weibo.cn/status/'+id:'https://weibo.com/8219237641/'+id
function slot(day,str){
 if(!/^(?:[01]\d|2[0-3]):[0-5]\d-(?:[01]\d|2[0-3]):[0-5]\d$/.test(str||''))return null
 const [a,b]=str.split('-').map(s=>at(day,s))
 return b>a?[a,b]:null
}
function phase(e,t){
 const [d,,,stage,goods]=e,show=slot(d,stage),sale=slot(d,goods)
 if(e[11])return {text:e[11],type:'warn'}
 if(d<cnDay(t))return {text:'已结束',type:'past'}
 const times=[[show,'演出中','距开演'],[sale,'物贩中','距物贩']].filter(a=>a[0]).sort((a,b)=>a[0][0]-b[0][0])
 for(const [[from,to],text] of times)if(t>=from&&t<to)return {text,type:'live',until:to}
 for(const [[from],,label] of times)if(t<from)return {text:label,type:'soon',until:from}
 if(!show||(!sale&&!/取消|无物贩|^无$/.test(goods)))return {text:show?'物贩待确认':'时间待确认',type:'unknown'}
 return {text:'已结束',type:'past'}
}
function nextEvent(events,t){
 return events.filter(e=>['soon','live'].includes(phase(e,t).type))
 .sort((a,b)=>(phase(b,t).type==='live')-(phase(a,t).type==='live')||phase(a,t).until-phase(b,t).until)[0]
}
function countdown(ms){
 const total=Math.ceil(Math.max(ms,0)/1000),days=Math.floor(total/86400)
 return (days?days+' 天 ':'')+[Math.floor(total/3600)%24,Math.floor(total/60)%60,total%60].map(two).join(':')
}
const goodDay=d=>typeof d==='string'&&/^20\d\d-\d\d-\d\d$/.test(d)&&Number.isFinite(at(d))&&cnDay(at(d))===d
function validChange(x,idOK,stamp){
 if(x==null)return true
 const tags=a=>a==null||Array.isArray(a)&&a.every(v=>typeof v==='string'&&v.length<=12)
 const area=x.area
 return typeof x==='object'&&tags(x.absent)&&tags(x.early)&&(!x.membersPost||idOK(x.membersPost))&&
  (!area||idOK(area.id)&&stamp(area.when)&&(area.review===true||[area.from,area.to].every(s=>typeof s==='string'&&s.length<120)&&!!area.to))
}
function validSnapshot(o){
 const idOK=v=>typeof v==='string'&&/^[A-Za-z0-9]{6,19}$/.test(v),stamp=s=>typeof s==='string'&&goodDay(s.slice(0,10))&&/^.{10} (?:[01]\d|2[0-3]):[0-5]\d$/.test(s)
 return !!o&&!Object.hasOwn(o,'sources')&&stamp(o.checked)&&stamp(o.attempted)&&o.attempted>=o.checked&&Array.isArray(o.events)&&o.events.length>0&&o.events.length<2000&&
 o.events.every(e=>Array.isArray(e)&&e.length>=11&&goodDay(e[0])&&e.slice(1,8).every(v=>typeof v==='string'&&v.length<=240)&&e[1]&&e[2]&&e[3]&&
 [0,3,4].includes(e[8])&&typeof e[9]==='string'&&(!e[9]||/^https:\/\/(?:weibo\.com|m\.weibo\.cn|t\.cn|www\.weibo\.com)\/[^\s]+$/.test(e[9]))&&
 idOK(e[10])&&(!e[11]||['已取消','已延期','改期公告'].includes(e[11]))&&(!e[12]||idOK(e[12]))&&(!e[14]||['初披露','物贩','活动'].includes(e[14]))&&validChange(e[13],idOK,stamp))&&
 Array.isArray(o.notices)&&(!o.archiveNotes||Array.isArray(o.archiveNotes))&&[...o.notices,...(o.archiveNotes||[])].every(n=>n&&stamp(n.when)&&idOK(n.id)&&typeof n.text==='string'&&n.text.length<50000)
}
function accept(o,prior){
 return validSnapshot(o)&&(!prior?.archiveNotes||o.archiveNotes)&&at(o.checked.slice(0,10),o.checked.slice(11))<=Date.now()+15*60000&&(!prior||o.checked>=prior.checked&&o.attempted>=prior.attempted)
}
function weekRange(day,skip=0){
 const start=dayShift(day,-((new Date(day).getUTCDay()+6)%7)+7*skip)
 return [start,dayShift(start,6)]
}
function calendarRange(e){
 if(e[11])return null
 const ranges=[slot(e[0],e[3]),slot(e[0],e[4])].filter(Boolean)
 if(!ranges.length)return null
 return [Math.min(...ranges.map(x=>x[0])),Math.max(...ranges.map(x=>x[1]))]
}
function copySummary(e){
 return ['And& · '+e[0]+' 周'+week(e[0]),e[1],e[11],e[2],...(e[11]?[]:[e[14]==='物贩'?'':(e[14]==='活动'?'活动 ':'舞台 ')+e[3],e[14]==='活动'?'':'物贩 '+e[4]+(e[5]?' · '+e[5]:''),e[6],e[7]]),postLink(e[12]||e[10])].filter(Boolean).join('\n')
}
function calendarText(e){
 const range=calendarRange(e)
 if(!range)return ''
 const time=t=>cnStamp(t).slice(11,16)
 const date=e[0].slice(0,4)+'年'+dateLabel(e[0])+' 星期'+week(e[0])
 const plain=s=>s.replace(/https?:\/\/\S+/gi,'').replace(/\s+/g,' ').trim()
 return [plain(e[1]),date+' '+time(range[0])+'-'+time(range[1]),plain(e[2])].join('\n')
}
// Chrome and Edge on Android cannot open the content: calendar editor from a web page.
// Other browsers and in-app WebViews can include the Chrome compatibility token too.
function calendarPlatform(nav){
 const ua=nav.userAgent||'',hints=nav.userAgentData
 if(/iPhone|iPad|iPod/i.test(ua)||(/Macintosh/i.test(ua)&&nav.maxTouchPoints>1))return 'ios'
 if(!/Android/i.test(ua)&&hints?.platform!=='Android')return 'other'
 const brands=(hints?.brands||[]).map(v=>v.brand)
 if(/\bEdg(?:A|e)?\//i.test(ua)||brands.includes('Microsoft Edge'))return 'copy'
 if(/\bwv\b|MiuiBrowser|XiaoMi\/|SamsungBrowser|HuaweiBrowser|HeyTapBrowser|VivoBrowser|OPPOBrowser|UCBrowser|MQQBrowser|QQ\/|Quark|baiduboxapp|Weibo|MicroMessenger|AlipayClient|DingTalk|Firefox\/|OPR\/|YaBrowser|DuckDuckGo|Vivaldi/i.test(ua))return 'android'
 if(brands.includes('Google Chrome')||/\bChrome\/[\d.]+(?: Mobile)? Safari\/[\d.]+\s*$/i.test(ua))return 'copy'
 return 'android'
}
function nativeCalendar(e,platform){
 const range=calendarRange(e)
 if(!range)return ''
 const [start,end]=range
 // calshow navigates to a date only. The user pastes the copied schedule.
 if(platform==='ios')return 'calshow:'+Math.floor((start-Date.UTC(2001,0,1))/1000)
 if(platform!=='android')return ''
 const param=s=>encodeURIComponent(s)
 return ['intent://com.android.calendar/events#Intent','scheme=content',
  'action=android.intent.action.INSERT','type=vnd.android.cursor.dir/event',
  'l.beginTime='+start,'l.endTime='+end,'B.allDay=false',
  'S.title='+param('And& · '+e[1]),'S.eventLocation='+param(e[2]),
  'S.description='+param(calendarText(e)),
  'end'].join(';')
}
// Today's live shows and upcoming dates first. Completed shows run newest first.
function orderedRows(rows,t){
 const kind=e=>{
  const ph=phase(e,t)
  if(ph.type==='live')return 0
  if(ph.type==='past'||e[0]<cnDay(t))return 2
  return 1
 }
 return [...rows].sort((a,b)=>{
  const order=kind(a)-kind(b)
  if(order)return order
  const stamp=e=>e[0]+(slot(e[0],e[3])?e[3]:slot(e[0],e[4])?e[4]:'99')
  return (kind(a)===2?-1:1)*stamp(a).localeCompare(stamp(b))
 })
}
// Selected shows stay together in start order. Other shows keep the normal monthly order.
function monthGroups(rows,day,t){
 const picked=rows.filter(e=>e[0]===day)
 picked.sort((a,b)=>(calendarRange(a)?.[0]??Infinity)-(calendarRange(b)?.[0]??Infinity))
 return {picked,others:orderedRows(rows.filter(e=>e[0]!==day),t)}
}

const merchMinute=60000
function watchInterval(e){
 if(e[11]||e[14]==='活动'||/^(?:无|取消|已取消|无物贩)$/.test(e[4]))return null
 const stage=slot(e[0],e[3]),sale=slot(e[0],e[4])
 const startOnly=/^([01]?\d|2[0-3]):[0-5]\d开始$/.test(e[4])?at(e[0],e[4].slice(0,-2).padStart(5,'0')):null
 const starts=[stage?.[0],sale?.[0]??startOnly].filter(Number.isFinite)
 if(!starts.length)return null
 return [Math.max(at(e[0]),Math.min(...starts)-30*merchMinute),
   Math.min(at(dayShift(e[0],1))-1,Math.max(...starts)+30*merchMinute)]
}
function pollPlan(events,t){
 const active=events.some(e=>{const win=watchInterval(e);return win&&t>=win[0]&&t<=win[1]})
 const tick=Math.floor(t/merchMinute)
 return {active,checkSource:!!active&&tick%3===0,pageMinutes:active?1:10,tick}
}

function indexOfShows(events,t){
 const today=cnDay(t)
 const future=[],months=new Map()
 let first
 for(const e of events){
  const m=e[0].slice(0,7)
  if(e[14]==='初披露')first=e[0]
  if(e[0]>=today&&!e[11]&&phase(e,t).type!=='past')future.push(e)
  if(m<=today.slice(0,7))months.set(m,(months.get(m)||0)+Number(!e[11]))
 }
 future.sort((a,b)=>a[0].localeCompare(b[0])||(calendarRange(a)?.[0]??Infinity)-(calendarRange(b)?.[0]??Infinity))
 return {future,first,months:[...months].sort(([a],[b])=>b.localeCompare(a))}
}
