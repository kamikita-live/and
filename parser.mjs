import {annotate,memberChanges} from './notices.mjs'
import fs from 'node:fs'
const archive=JSON.parse(fs.readFileSync('archive.json','utf8'))
const SEED=JSON.parse(fs.readFileSync('seed.json','utf8'))
// The only upstream is the public Sina mirror of this exact Weibo account.
// No user-supplied URL, profile, event, credentials or headers are accepted.
const UID='8219237641', base='https://www.sina.cn', feed=base+'/media/'+UID
const seedId='5378923623352196'
const minute=60000, day=86400000
const cn = t => new Date(t+8*3600000).toISOString().slice(0,16).replace('T',' ')
function check(ok,msg){if(!ok)throw Error(msg)}
function clean(s){
  return s.replace(/<br\s*\/?>/gi,'\n').replace(/<[^>]*>/g,'')
    .replace(/&(?:nbsp|amp|quot|lt|gt|#39);/g,v=>({'&nbsp;':' ','&amp;':'&','&quot;':'"','&lt;':'<','&gt;':'>','&#39;':"'"})[v])
    .replace(/[\u200b-\u200f\ufeff]/g,'').trim()
}
function listing(html){
  check(html.includes('<title>And_Official的微博_新浪新闻</title>'),'source-format')
  const found=new Map()
  for(const [,id,body] of html.matchAll(/<a class="post-link" href="\/news\/detail\/(\d{15,19})\.html">([\s\S]*?)<\/article>/g)){
    if(!body.includes('class="uname">And_Official</div>'))continue
    const when=body.match(/class="time">(\d{4}-\d\d-\d\d \d\d:\d\d)</)?.[1]
    const text=clean(body.match(/class="post-text">([\s\S]*?)<\/div>/)?.[1]||'')
    if(when&&text)found.set(id,{id,when,text})
  }
  check(found.size>0,'no-posts')
  return [...found.values()].sort((a,b)=>b.when.localeCompare(a.when))
}
export function postImages(html){
 const article=html.match(/<article class="article-content">([\s\S]*?)<\/article>/)?.[1]||''
 const grid=article.match(/<div class="image-grid">([\s\S]*?)<\/div>/)?.[1]||''
 const photos=[...grid.matchAll(/<img\s+src="https?:\/\/wx([1-9])\.sinaimg\.cn\/(?:middle|large)\/([a-zA-Z0-9_-]{12,96}\.(?:jpg|jpeg|webp|png))"/g)]
 return [...new Set(photos.map(([,n,file])=>n+'/'+file))].slice(0,18)
}
function detail(html,post){
  check(html.includes('/news/detail/'+post.id+'.html')&&/class="username">\s*<span>And_Official<\/span>/.test(html)
        &&html.includes('class="pub-time">'+post.when.slice(2)+'</span>'),'source-mismatch')
  const article=html.match(/<article class="article-content">([\s\S]*?)<\/article>/)?.[1]||''
  const text=clean(article.match(/<p>([\s\S]*?)<\/p>/)?.[1]||'')
  check(text&&text.length<18000,'no-detail')
  return text
}
function range(value){
  const m=value.match(/^(\d{1,2})\s*[:：]?\s*(\d\d)\s*[-~～—–至－]\s*(\d{1,2})\s*[:：]?\s*(\d\d)(.*)$/)
  if(!m||+m[1]>23||+m[3]>23||+m[2]>59||+m[4]>59)return null
  const a=m[1].padStart(2,'0')+':'+m[2], b=m[3].padStart(2,'0')+':'+m[4]
  if(b<=a)return null
  return [a+'-'+b,m[5].trim().replace(/^[(（]|[)）]$/g,'').trim()]
}
// Single-show posters often put a short date in prose before the activity label.
function promoCandidate(text){
 const t=text.split(/\s+\/\/@/)[0]
 return /活动\s*[:：]/.test(t)&&/舞台\s*[:：]|地点\s*[:：]/.test(t)&&/\d{1,2}\s*[./月]\s*\d{1,2}/.test(t)
}
function normalizePromo(text,post){
 if(/日程\s*[:：]\s*20\d\d年/.test(text))return text
 const t=text.split(/\s+\/\/@/)[0], i=t.search(/活动\s*[:：]/)
 check(i>=0&&t.match(/活动\s*[:：]/g)?.length===1&&t.match(/舞台\s*[:：]/g)?.length===1,'ambiguous-promo')
 const head=t.slice(0,i).replace(/https?:\/\/\S+/g,'')
 const dates=[...head.matchAll(/(?<![\d./])(?:(20\d\d)[年./-])?(\d{1,2})\s*[./月]\s*(\d{1,2})(?![\d./])日?/g)]
 check(dates.length===1,'promo-date')
 const [,year,m,d]=dates[0], posted=Date.parse(post.when.slice(0,10)), y=+post.when.slice(0,4)
 const options=(year?[+year]:[y-1,y,y+1]).filter(a=>{
   const day=Date.UTC(a,+m-1,+d)
   return day>=posted-7*86400000&&day<posted+120*86400000
 })
 check(options.length===1,'promo-year')
 return '日程：'+options[0]+'年'+m+'月'+d+'日\n'+t.slice(i)
}
function rows(text,post){
  text=normalizePromo(text,post)
  const result=[]
  const blocks=text.split(/日程\s*[：:]/).slice(1)
  check(blocks.length>0&&blocks.length<=20,'schedule-format')
  for(const block of blocks){
    const m=block.match(/^\s*(20\d\d)年\s*(\d{1,2})月\s*(\d{1,2})日/)
    check(m,'date-format')
    const date=[m[1],m[2].padStart(2,'0'),m[3].padStart(2,'0')].join('-')
    check(Number.isFinite(Date.parse(date))&&new Date(date).toISOString().slice(0,10)===date&&Math.abs(Date.parse(date)-Date.parse(post.when.slice(0,10)))<120*day,'date-invalid')
    function field(label){
      return (block.match(new RegExp('(?:^|\\n|[🎧📍⏰🎁💃👗])\\s*'+label+'\\s*[:：]\\s*([^\\n🎧📍⏰🎁💃👗📅]*)','u'))?.[1]||'').trim().slice(0,110)
    }
    const event=field('活动'),link=event.match(/https?:\/\/t\.cn\/[A-Za-z0-9]+/)?.[0]?.replace(/^http:/,'https:')||''
    const name=event.replace(/https?:\/\/\S+/g,'').trim()||'活动名称待公布'
    const venue=field('地点'),s=field('舞台'),g=field('物贩')
    const stage=range(s), merch=range(g)
    const merchOnly=!s&&!!g&&(merch||/^([01]?\d|2[0-3])[:：][0-5]\d开始$/.test(g))
    const absent=field('缺席成员'), present=field('出席成员')
    const people=absent&&absent!=='无'?absent+' 缺席':present==='全员'?'全员出席':present?'出席 · '+present:''
    const status=/演出取消|取消演出/.test(name)||/^(?:已)?取消/.test(s)?'已取消':/延期|改期待定/.test(s)?'已延期':''
    check(venue&&(merchOnly||s)&&(merchOnly||stage||status||/待定|待宣|待公布|未定/.test(s)),'stage-format')
    check(!g||merchOnly||merch||/待定|待宣|待公布|未定|无|取消|另行|结束后/.test(g),'goods-format')
    const prior=post.id===seedId&&SEED.events.find(e=>e[0]===date&&e[2]===venue)
    const row=[date,name,venue,stage?.[0]||s||"未注明",merch?.[0]||g||'待公布',merch?.[1]||'',people,field('衣装')||field('特典衣装')||field('舞台衣装'),prior?.[8]||0,prior?.[9]||link,prior?.[10]||post.id,status]
    if(merchOnly)row[14]='物贩'
    const extra=memberChanges(block.split('//')[0]).filter(([,mode])=>mode==='early').map(([n])=>n+'前特')
    if(extra.length)row[6]=[...(absent&&absent!=='无'?[people]:[]),...new Set(extra)].join(' · ')
    result.push(row)
  }
  return result
}
// A single-show promo and the weekly bill can use different titles and
// abbreviations. Require an actual matching stage slot, never just a date.
function venueKey(s){
  return s.normalize('NFKC').toUpperCase().replace(/[\s,，·]/g,'')
    .replace(/[一二三四五六七八九](?=号[馆厅])/g,n=>'零一二三四五六七八九'.indexOf(n))
    .replace(/\d{1,2}(?:F|楼|层)(?=.{0,16}\d+号[馆厅])/g,'')
}
function sameSlot(a,b){
  if(a[0]!==b[0]||a[3]!==b[3]||!/^\d\d:\d\d-\d\d:\d\d$/.test(a[3])|| (a[14]||'')!==(b[14]||''))return false
  const x=venueKey(a[2]),y=venueKey(b[2])
  if(x===y)return true
  const sameLink=a[9]&&a[9]===b[9]&&/^https:\/\/t\.cn\//.test(a[9])
  if(sameLink)return true
  // Without a shared link, allow the long street address to precede the
  // same specific venue and hall. A common building name alone is too weak.
  return Math.min(x.length,y.length)>=6&&/\d+号[馆厅]$/.test(x)&&
    (x.endsWith(y)||y.endsWith(x))&&a[4]===b[4]&&/^\d\d:\d\d-/.test(a[4])
}
function keepShowArt(row,older){
  if(!older||row[11]||older[11]||row[12])return
  if(!row[9])row[9]=older[9]
  if(!row[5]&&row[4]===older[4])row[5]=older[5]
  if(!row[15]?.length&&!row[8]&&(older[15]?.length||older[8])){
    // The poster's original post stays attached to its images. The newer
    // weekly post is the supplementary source for stage and merch details.
    if(older[15]?.length)row[15]=older[15].slice()
    row[8]=older[8]
    if(row[10]!==older[10]){row[12]=row[10];row[10]=older[10]}
  }
}
function merge(sources,notices){
  const items=new Map()
  // Each post is an atomic revision. Re-reading an edited post replaces its old dates.
  for(const post of Object.values(sources).sort((a,b)=>a.when.localeCompare(b.when))){
    for(const e of post.events){
      const row=e.slice(), key=row[0]+'|'+row[2].replace(/\s/g,'')+'|'+row[3]
      const entries=[...items].filter(([,v])=>v.row[0]===row[0]&&v.post!==post)
      const matches=entries.filter(([,v])=>sameSlot(v.row,row))
      const same=entries.filter(([,v])=>v.row[2]===row[2]&&v.row[1]===row[1]&&v.when!==post.when)
      const exact=items.get(key)
      if(exact)keepShowArt(row,exact.row)
      else if(matches.length===1&&!post.events.some(x=>x!==e&&sameSlot(x,row))){
        keepShowArt(row,matches[0][1].row)
        items.delete(matches[0][0])
      }else if(!matches.length&&same.length===1&&!post.events.some(x=>x!==e&&x[0]===e[0]&&x[2]===e[2]&&x[1]===e[1])){
        items.delete(same[0][0])
      }
      items.set(key,{row,when:post.when,post})
    }
  }
  for(const notice of notices.slice().reverse()){
    const content=notice.text.split('//')[0]
    const dates=[...content.matchAll(/(?:^|[^\d])(?:(20\d\d)年)?(\d{1,2})[月/.](\d{1,2})(?:日|号)?(?!\d)/g)]
    if(dates.length!==1)continue
    const [,year,mo,d]=dates[0]
    const candidates=[...items.values()].filter(({row,when})=>when<=notice.when&&(!year||year===row[0].slice(0,4))&&+row[0].slice(5,7)===+mo&&+row[0].slice(-2)===+d&&Math.abs(Date.parse(row[0])-Date.parse(notice.when.slice(0,10)))<65*day)
    if(candidates.length!==1)continue
    const row=candidates[0].row
    if(!content.includes(row[1])&&!content.includes(row[2]))continue
    if(/(?:演出|演出活动|本场|活动)(?:已|临时|正式)?取消|取消(?:本场|此次|本次)?演出/.test(content)&&!/未取消|不取消|取消通知作废|恢复|不会取消/.test(content))row[11]='已取消'
    else if(/(?:演出|本场|活动)(?:将|已)?(?:延期|改期)/.test(content))row[11]='改期公告'
    else continue
    row[12]=notice.id
  }
  const merged=[...items.values()]
  return annotate(merged.map(i=>i.row),notices,new Map(merged.map(i=>[i.row,i.when]))).sort((a,b)=>(a[0]+a[3]).localeCompare(b[0]+b[3]))
}
// Plain-text announcements need an explicit month, day, venue and stage interval.
// Keep these as fallbacks. A matching weekly timetable has priority.
function shortSchedule(p){
 const text=p.text.split('//')[0].normalize('NFKC')
 if(/取消|延期|改期|待定|暂定|回顾|结束了/.test(text))return
 const m=text.match(/本次演出\s*(\d{1,2})[/.月](\d{1,2})(?:日|号)?(?:\s*\(周[一二三四五六日天]\))?\s*于\s*([^,。\n]{2,50})[, ]+\s*(\d{1,2}:\d{2}[-~至—]\d{1,2}:\d{2})/)
 if(!m||[...text.matchAll(/本次演出/g)].length!==1)return
 const y=Number(p.when.slice(0,4))
 const date=[y,y+1].map(yr=>yr+'-'+m[1].padStart(2,'0')+'-'+m[2].padStart(2,'0')).find(d=>Date.parse(d)>=Date.parse(p.when.slice(0,10))&&Date.parse(d)-Date.parse(p.when.slice(0,10))<80*day)
 const stage=range(m[4])
 if(!date||new Date(date).toISOString().slice(0,10)!==date||!stage)return
 const goods=text.match(/物贩\s*:?\s*(\d{1,2}:\d{2}[-~至—]\d{1,2}:\d{2})(\([^()\n]{1,25}\))?/)
 const merch=goods&&range(goods[1]+(goods[2]||''))
 return {when:p.when,brief:true,events:[[date,'And& 演出',m[3].trim(),stage[0],merch?.[0]||'待公布',merch?.[1]||'','','',0,'',p.id,'']]}
}
// The historical sources are verified once, not downloaded on each refresh.
// Match corrections by post AND date. A later official revision always wins.
function withHistory(sources,bulletins){
  const all={...archive.sources,...sources}
  for(const [id,dates] of Object.entries(archive.updates)){
    if(!all[id])continue
    const events=all[id].events.map(e=>{
      const patch=dates[e[0]]
      if(!patch||e[11]||!Object.entries(patch.was).every(([i,value])=>e[i]===value))return e
      return Object.assign([...e],patch.set)
    })
    all[id]={...all[id],events}
  }
  const detailed=Object.values(all).filter(p=>!p.brief).flatMap(p=>p.events)
  for(const [id,p] of Object.entries(all)){
    if(!p.brief)continue
    const e=p.events[0]
    if(detailed.some(d=>d[0]===e[0]&&(e[3]===d[3]||e[2]===d[2])))delete all[id]
  }
  const posts=new Map([...archive.bulletins,...bulletins].map(p=>[p.id,p]))
  return merge(all,[...posts.values()].sort((a,b)=>b.when.localeCompare(a.when)))
}
async function getPage(url){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),16000)
  try{
    const r=await fetch(url,{redirect:'error',signal:controller.signal,headers:{Accept:'text/html'}})
    check(r.ok,'sina-'+r.status)
    const html=await r.text()
    check(html.length<1200000,'source-size')
    return html
  }finally{clearTimeout(timer)}
}
const isSchedule=t=>/日程\s*[:：]\s*20\d\d年/.test(t)&&/活动\s*[:：]|演出情报/.test(t)
async function collect(old,now,get=getPage,fast=false){
  const list=listing(await get(feed))
  check(!old?.latest||list[0].when>=old.latest,'older-feed')
  const sources={...old?.sources}
  if(!sources[seedId])sources[seedId]={when:'2026-12-22 13:53',events:SEED.events}
  const cutoff=cn(now-24*day),today=cn(now).slice(0,10)
  const schedules=list.filter(p=>(isSchedule(p.text)||promoCandidate(p.text))&&(p.when>=cutoff||sources[p.id]?.events.some(e=>e[0]>=today)))
    .filter(p=>!fast||!sources[p.id]||sources[p.id].events.some(e=>e[0]===today)).slice(0,8)
  // Preserve dated bulletins after they leave the footer. A corrected post supersedes the same ID.
  const history=new Map([...(old?.bulletins||[]),...(old?.notices||[])].filter(p=>!p.text.includes('排期正文暂无法确认')).map(p=>[p.id,p]))
  for(const p of list){
    history.delete(p.id)
    if(p.when>=cutoff&&!archive.sources[p.id]&&!isSchedule(p.text)&&!promoCandidate(p.text)&&/本次演出/.test(p.text)){
      const brief=shortSchedule(p)
      if(brief&&(!sources[p.id]||sources[p.id].brief))sources[p.id]=brief
    }
    if(!isSchedule(p.text)&&!promoCandidate(p.text)&&/取消|改期|延期|缺席|变更|调整|无法.{0,5}(?:出席|参加|出演)|前特|前置特典|演出前物贩|舞台前物贩|请假|正常出席|恢复出席|暂停演出|恢复演出|演出情报|舞台[:：]|物[贩販].{0,22}(?:在|移至|转场|换到|变为|改|[:：])|本次演出/.test(p.text.split('//')[0]))history.set(p.id,p)
  }
  const bulletins=[...history.values()].sort((a,b)=>b.when.localeCompare(a.when))
  const notices=bulletins.filter(p=>p.when>=cn(now-8*day)).slice(0,10)
  const issues=[]
  await Promise.all(schedules.map(async p=>{
    try{
      const html=await get(base+'/news/detail/'+p.id+'.html')
      const full=detail(html,p)
      const events=rows(full,p)
      check(events.length>0,'empty-schedule')
      const pics=postImages(html)
      if(events.length===1&&pics.length)events[0][15]=pics
      sources[p.id]={when:p.when,events}
    }catch(err){issues.push({id:p.id,when:p.when,text:'排期正文暂无法确认，请查看原帖。'})}
  }))
  if(!schedules.length&&!old&&list.some(p=>p.id===seedId))throw Error('source-format')
  const events=withHistory(sources,bulletins)
  return {sources,bulletins,events,latest:list[0].when,notices:[...issues,...notices].sort((a,b)=>b.when.localeCompare(a.when)),partial:issues.length>0,read:schedules.length-issues.length}
}

export {shortSchedule,archive,withHistory,collect,cn,rows,merge,range,listing,detail,SEED}

