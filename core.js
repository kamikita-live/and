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
function validSnapshot(o){
 const idOK=v=>typeof v==='string'&&/^[A-Za-z0-9]{6,19}$/.test(v),stamp=s=>typeof s==='string'&&goodDay(s.slice(0,10))&&/^.{10} (?:[01]\d|2[0-3]):[0-5]\d$/.test(s)
 return !!o&&!Object.hasOwn(o,'sources')&&stamp(o.checked)&&stamp(o.attempted)&&o.attempted>=o.checked&&Array.isArray(o.events)&&o.events.length>0&&o.events.length<2000&&
 o.events.every(e=>Array.isArray(e)&&e.length>=11&&goodDay(e[0])&&e.slice(1,8).every(v=>typeof v==='string'&&v.length<=240)&&e[1]&&e[2]&&e[3]&&
 [0,3,4].includes(e[8])&&typeof e[9]==='string'&&(!e[9]||/^https:\/\/(?:weibo\.com|m\.weibo\.cn|t\.cn|www\.weibo\.com)\/[^\s]+$/.test(e[9]))&&
 idOK(e[10])&&(!e[11]||['已取消','已延期','改期公告'].includes(e[11]))&&(!e[12]||idOK(e[12])))&&
 Array.isArray(o.notices)&&o.notices.every(n=>n&&stamp(n.when)&&idOK(n.id)&&typeof n.text==='string'&&n.text.length<50000)
}
function accept(o,prior){
 return validSnapshot(o)&&at(o.checked.slice(0,10),o.checked.slice(11))<=Date.now()+15*60000&&(!prior||o.checked>=prior.checked&&o.attempted>=prior.attempted)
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
const utcTime=t=>new Date(t).toISOString().replace(/[-:]/g,'').replace(/\.\d+Z$/,'Z')
const escapeIcs=s=>s.replace(/\\/g,'\\\\').replace(/\r\n|[\r\n]/g,'\\n').replace(/([;,])/g,'\\$1')
function fold(line){
 const enc=new TextEncoder()
 let part='',bytes=0
 for(const ch of line){
   const n=enc.encode(ch).length
   if(bytes+n>75){part+='\r\n ';bytes=1}
   part+=ch;bytes+=n
 }
 return part
}
function copySummary(e){
 return ['And& · '+e[0]+' 周'+week(e[0]),e[1],e[11],e[2],...(e[11]?[]:['舞台 '+e[3],'物贩 '+e[4]+(e[5]?' · '+e[5]:''),e[6],e[7]]),postLink(e[12]||e[10])].filter(Boolean).join('\n')
}
function ics(e,alarm,t=Date.now()){
 const range=calendarRange(e)
 if(!range)throw Error('待确认场次无法导出')
 const [start,end]=range
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//And Live//Schedule CN//ZH','CALSCALE:GREGORIAN','BEGIN:VEVENT',
 'UID:'+e[10]+'-'+utcTime(start)+'@and-live.calendar','DTSTAMP:'+utcTime(t),'DTSTART:'+utcTime(start),'DTEND:'+utcTime(end),
 'SUMMARY:'+escapeIcs('And& · '+e[1]),'LOCATION:'+escapeIcs(e[2]),'DESCRIPTION:'+escapeIcs(copySummary(e)),'URL:'+postLink(e[10])]
 if([60,1440].includes(alarm))lines.push('BEGIN:VALARM','TRIGGER:'+(alarm===60?'-PT1H':'-P1D'),'ACTION:DISPLAY','DESCRIPTION:'+escapeIcs('And& · '+e[1]),'END:VALARM')
 return lines.concat('END:VEVENT','END:VCALENDAR','').map(fold).join('\r\n')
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
