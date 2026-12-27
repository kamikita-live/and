// Matched only against public posts of the tracked account, never user input.
const day=86400000
const clean=s=>s.normalize('NFKC').replace(/\s+/g,'').toUpperCase()
const content=s=>s.split('//')[0].normalize('NFKC').split(/https?:/)[0].trim()
const names=['伊律','七奈','黑猫','冷冷','卡绒','布谷']
function people(text){
 const tags=[...names]
 for(const [,n] of text.matchAll(/@([\u4e00-\u9fff]{1,6})[a-z0-9]*_And\b/gi))if(!tags.includes(n))tags.push(n)
 return tags.map(n=>[n,text.indexOf(n)]).filter(x=>x[1]>=0).sort((a,b)=>a[1]-b[1]).map(x=>x[0])
}
export function memberChanges(text){
 const changes=[]
 const clauses=text.normalize('NFKC').split(/[·,;。!\n🎁👗📍⏰]/u)
 for(const clause of clauses){
  const members=people(clause)
  if(!members.length)continue
  const cleanClause=clause.replace(/@[\w\u4e00-\u9fff]+/g,'')
  if(/可能|预计|待定|不确定|如有|是否/.test(cleanClause))continue
  const re=/(?:取消前特|不再前特|无前特|恢复出席|恢复出演|正常出席|不缺席|不再缺席|不进行前特|无法.{0,5}(?:出席|参加|出演|到场)|不(?:出席|参加|出演)|缺席|请假|前特(?:典)?|前置特典|(?:演出|舞台)前物贩)/g
  const matches=[...cleanClause.matchAll(re)]
  if(!matches.length)continue
  for(const [i,m] of matches.entries()){
   const segment=cleanClause.slice(i?matches[i-1].index+matches[i-1][0].length:0,m.index)
   const who=matches.length===1?members:members.filter(n=>segment.includes(n))
   if(!who.length||/未$|不会$|不$/.test(segment))continue
   const mode=/取消前特|不再前特|无前特|不进行前特/.test(m[0])?'noEarly':/恢复|正常|不缺席|不再缺席/.test(m[0])?'present':/前特|前置|前物贩/.test(m[0])?'early':'absent'
   if(mode==='absent'&&/仅物贩|仅缺席物贩|只缺席物贩|物贩缺席|仅缺席特典/.test(clause))continue
   for(const name of who)changes.push([name,mode])
  }
 }
 return changes
}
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
export function areaChange(text,old){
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
export function annotate(events,notices,versions=new Map()){
 const flags=new Map()
 for(const e of events){
  const map=new Map()
  if(/缺席|前特|前置特典|前物贩/.test(e[6]))for(const [n,kind] of memberChanges(e[6]))map.set(n,kind)
  flags.set(e,map)
 }
 for(const post of [...notices].sort((a,b)=>a.when.localeCompare(b.when))){
  const text=content(post.text)
  const e=onDay(post,text,events)
  if(!e||versions.get(e)>post.when)continue
  const att=memberChanges(text)
  const area=/^(已取消|取消|无物贩|无)$/.test(e[4])?null:areaChange(text,e[5])
  if(area?.extra&&!att.length){e[5]=area.extra;continue}
  if(!att.length&&!area)continue
  const meta=e[13]??={}
  for(const [n,mode] of att){
   const map=flags.get(e)
   if(mode==='noEarly'){if(map.get(n)==='early')map.delete(n)}
   else if(mode==='present')map.delete(n)
   else map.set(n,mode)
   meta.membersPost=post.id
  }
  if(area?.extra)e[5]=area.extra
  else if(area){
   meta.area={...area,when:post.when,id:post.id}
   if(area.to)e[5]=area.to
  }
 }
 for(const [e,map] of flags){
  const absent=[],early=[]
  for(const [n,m] of map)if(m==='absent')absent.push(n);else if(m==='early')early.push(n)
  if(absent.length||early.length||e[13]?.membersPost){
   const meta=e[13]??={}
   meta.absent=absent
   meta.early=early
   e[6]=[...absent.map(n=>n+'缺席'),...early.map(n=>n+'前特')].join(' · ')
  }
 }
 return events
}
