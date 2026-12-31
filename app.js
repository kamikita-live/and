const icons={
 away:'M6 18 18 6M6 6h12v12',share:'M12 15V3m-5 5 5-5 5 5M5 11H3.5V20H20.5V11H19',
 left:'m15 6-6 6 6 6',right:'m9 6 6 6-6 6',up:'m6 15 6-6 6 6',down:'m6 9 6 6 6-6',
 cal:'M4 5h16v16H4zM8 3v4m8-4v4M4 10h16m-12 4h1m3 0h1m3 0h1M8 17h1m3 0h1',
 add:'M4 5h16v16H4zM8 3v4m8-4v4M4 10h16m-8 3v5m-2.5-2.5h5',
 close:'m6 6 12 12M6 18 18 6',
 refresh:'M20 10a8 8 0 1 0-2 8M20 4v6h-6',time:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 7v5l3 2',
 pin:'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 stage:'M14 4a4 4 0 1 1 6 6 4 4 0 1 1-6-6Zm-1 4L3 18l3 3 10-10M6 16l2 2',
 goods:'M4 8h16l1 13H3L4 8Zm4 2V6a4 4 0 1 1 8 0v4',
 people:'M12 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M2 20v-1a6 5 0 0 1 12 0v1M16 5a3.5 3.5 0 0 1 0 7m1 3q5 0 5 5',
 look:'M9 3a3 3 0 0 0 6 0l7 4-3 5-2-1v10H7V11l-2 1-3-5Z',
 zoom:'M4 10V4h6m4 0h6v6M4 14v6h6m4 0h6v-6',copy:'M9 8h12v13H9zM15 5V3H3v13h3',
 news:'M3 10v5h5l11 5V4L8 10ZM8 10v5l2 6H6l-2-6M22 10v4'
}
const $=id=>document.getElementById(id)
const node=(p,type,text='',cls='')=>{const a=document.createElement(type);a.className=cls;a.textContent=text;p?.append(a);return a}
function ico(key){
 const el=document.createElementNS('http://www.w3.org/2000/svg','svg')
 el.setAttribute('viewBox','0 0 24 24');el.setAttribute('aria-hidden','true');el.setAttribute('class','icon')
 el.innerHTML='<path d="'+icons[key]+'" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'
 return el
}
icons.move='M4 12h16m-6-6 6 6-6 6'
document.querySelectorAll('i[data-i]').forEach(i=>i.replaceWith(ico(i.dataset.i)))
function btn(p,label,cls,fn,icon,alt){
 const el=node(p,'button',label,cls);el.onclick=fn
 if(icon)el.prepend(ico(icon))
 if(alt){el.setAttribute('aria-label',alt);el.title=alt}
 return el
}
function link(p,label,href,icon=false){
 const a=node(p,'a',label);a.href=href;a.rel='noopener noreferrer';a.target='_blank'
 if(icon)a.append(ico('away'));return a
}
const sortRows=()=>[...model.events].sort((a,b)=>(a[0]+a[3]).localeCompare(b[0]+b[3]))
const byMonth=()=>sortRows().filter(e=>e[0].startsWith(month))
const offline=location.protocol==='file:'
const storage='and:8219237641:schedule:v1'
let model=snapshot,expanded=new Set(),selected,month,timers=[],nextShow=null,minuteDrawn='',lastRead=0,busy=false,toastTimer
if(!offline)try{const cached=JSON.parse(localStorage.getItem(storage));if(accept(cached,model))model=cached}catch{}
const now=()=>Date.now()
function msg(text){clearTimeout(toastTimer);$('toast').textContent=text;toastTimer=setTimeout(()=>$('toast').textContent='',2600)}
function modal(title,cls=''){
 const d=$('modal');d.className=cls;$('dialogTitle').textContent=title
 const el=$('dialogBody');el.replaceChildren()
 if(!d.open)d.showModal()
 d.scrollTop=0;return el
}
$('close').onclick=()=>$('modal').close()
$('modal').addEventListener('click',e=>{
 const d=$('modal'),r=d.getBoundingClientRect()
 if(e.target===d&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))d.close()
})
$('modal').onclose=()=>{$('dialogBody').replaceChildren()}
// The cross-year show's two images were checked against the original post.
// Unknown albums stay in post order without guessing which one is the timetable.
const verifiedArt=['1/008Yf5b3gy1ikhmj73o5jj31jk3e7u0y.jpg','3/008Yf5b3gy1ikhmj6dkfyj31jk3e7kjl.jpg']
function eventAlbum(e){
 const known=e[10]==='5381436431666901'&&e[0]==='2026-12-31'
 const pics=e[15]??(known?verifiedArt:null)
 if(!Array.isArray(pics)||!pics.length||pics.length>18||!pics.every(k=>typeof k==='string'&&/^[1-9]\/[A-Za-z0-9_-]{12,96}\.(?:jpg|jpeg|png|webp)$/.test(k)))return
 const verified=known&&pics.length===2&&pics.every((v,i)=>v===verifiedArt[i])
 const imgs=pics.map((key,i)=>{
  const [host,file]=key.split('/')
  const src=size=>'https://wx'+host+'.sinaimg.cn/'+size+'/'+file
  const local='https://and-live-d8g4lkbzue507aba8-1425674124.tcloudbaseapp.com/and/media/5381436431666901/'
  const list=(name,size)=>verified?[local+name+'.jpg',src(size)]:[src(size)]
  return {label:verified?['活动海报','全场时间表'][i]:'配图 '+(i+1),thumb:list(i?'schedule':'cover','middle'),full:list(i?'table':'poster','large')}
 })
 return {verified,imgs}
}
function loadArt(img,urls,fail){
 const queue=[...urls]
 img.referrerPolicy='no-referrer'
 function next(){
  if(queue.length){img.src=queue.shift();return}
  img.onerror=null
  fail()
 }
 img.onerror=next;next()
}
function openAlbum(e,album,i){
 const {imgs,verified}=album, art=imgs[i]
 const body=modal(verified?art.label:dateLabel(e[0])+' · 活动配图','pairViewer')
 const bar=node(body,'div','','pairBar'),tabs=node(bar,'div','','pairTabs')
 let active
 imgs.forEach(({label},index)=>{
   const tab=btn(tabs,label,'',()=>{if(i!==index)openAlbum(e,album,index)})
   tab.setAttribute('aria-pressed',String(i===index))
   if(i===index)active=tab
 })
 const view=node(body,'div','','pairStage')
 const im=node(view,'img')
 im.alt=e[1]+' · '+art.label
 im.draggable=false
 const zoom=btn(bar,'放大','pairZoom',()=>toggle(), 'zoom')
 function toggle(){
   const large=view.classList.toggle('enlarge')
   zoom.lastChild.textContent=large?'还原':'放大'
   zoom.setAttribute('aria-pressed',String(large))
   requestAnimationFrame(()=>{view.scrollLeft=(view.scrollWidth-view.clientWidth)/2})
 }
 im.onclick=toggle
 loadArt(im,art.thumb,()=>{im.hidden=true})
 const full=new Image()
 full.onload=()=>{im.onerror=null;im.hidden=false;im.src=full.src}
 loadArt(full,art.full,()=>{
   if(!body.contains(view))return
   const tip=node(view,'p','高清图暂时无法加载，','pairTip')
   link(tip,'查看官博原帖',postLink(e[10]),true)
 })
 tabs.scrollLeft=active.offsetLeft-tabs.offsetLeft-8
}
function albumCover(content,e,album){
 const b=btn(content,'','posterbtn pairThumb',()=>openAlbum(e,album,0),null,'查看'+album.imgs[0].label)
 const im=node(b,'img');im.alt=album.imgs[0].label;im.loading='lazy'
 loadArt(im,album.imgs[0].thumb,()=>{im.remove();b.classList.add('noCover')})
 const mark=node(b,'span',album.verified?'海报':'配图')
 mark.append(ico('zoom'))
}
function photo(e){
 const p=modal(e[1]+' · '+dateLabel(e[0]),'photo')
 const im=node(p,'img');im.alt='演出海报';im.src='optimized/poster-'+e[8]+'.webp'
 const full=new Image();full.onload=()=>im.src=full.src;full.onerror=()=>node(p,'p','高清图未加载，可稍后重试。')
 full.src=e[8]+'.jpg'
}
async function copySchedule(e,button){
 const text=calendarText(e)
 if(!text)return
 try{
  await navigator.clipboard.writeText(text)
  if(!button.isConnected)return
  button.textContent='已复制'
  setTimeout(()=>{if(button.isConnected)button.textContent='复制日程'},1800)
 }catch{
  if(!button.isConnected)return
  const p=modal('复制日程','calendarSheet')
  const box=node(p,'textarea')
  box.readOnly=true;box.setAttribute('aria-label','长按复制日程')
  box.value=text;box.rows=7
  box.focus();box.select()
 }
}
function calendarActions(tools,e){
 if(!calendarRange(e))return
 const copy=btn(tools,'复制日程','add',()=>copySchedule(e,copy))
}
const dayWord=(d,t)=>'周'+week(d)+(d===cnDay(t)?' · 今天':d===dayShift(cnDay(t),1)?' · 明天':'')
const eventKey=e=>JSON.stringify([e[0],e[1],e[2],e[3],e[10]])
const showTime=s=>s.replace(/(\d)-(\d)/,'$1–$2')
const motion=()=>matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'
icons.alert='M11 3.5 2.7 18a1.8 1.8 0 0 0 1.6 2.7h15.4a1.8 1.8 0 0 0 1.6-2.7L13 3.5a1.15 1.15 0 0 0-2 0ZM12 9v5m0 3v.2'
const printArea=s=>s.replace(/(走廊|场外|外部)([A-Za-z0-9])/g,'$1 $2')
function areaBanner(p,n,confirmed){
 const el=node(p,'div','','areaNotice'+(confirmed?'':' review'))
 const top=node(el,'div','','areaHeading')
 top.append(ico('alert'))
 node(top,'strong',confirmed?'物贩区域已变更':'物贩位置待核实')
 node(top,'time',n.when.slice(11,16)+' 公告')
 const bottom=node(el,'div','','areaBottom')
 const line=node(bottom,'div','','areaPath')
 if(confirmed){
  if(n.from)node(line,'del',printArea(n.from))
  line.append(ico('move'))
  node(line,'b',printArea(n.to))
 }else node(line,'span','请以现场指引为准')
 const source=link(bottom,'原帖',postLink(n.id))
 source.className='noticeSource'
 source.append(ico('right'))
}
function renderEvent(e,p){
 const [day,title,venue,stage,goods,stall,people,outfit,pic,url,post,status,change]=e
 const key=eventKey(e),open=expanded.has(key)
 const type=e[14],stageName=type==='活动'?'活动':'舞台'
 const slots=[...(type==='物贩'?[]:[[stageName,stage,'stage']]),...(type==='活动'?[]:[['物贩',goods,'goods']])]
 const meta=e[13],move=meta?.area?.to?meta.area:null
 const card=node(p,'article','','paper event'+(open?' open':'')+(day===selected?' chosen':''))
 card.dataset.date=day;card.dataset.eventKey=key;card.setAttribute('aria-label',dateLabel(day)+' '+title)
 const head=btn(card,'','rowHead',()=>{
   const top=card.getBoundingClientRect().top
   if(open)expanded.delete(key)
   else expanded.add(key)
   // Expanding another row never changes the selected date or moves the row.
   const box=document.createDocumentFragment()
   timers=timers.filter(r=>r.e!==e)
   renderEvent(e,box)
   const replacement=box.firstChild
   card.replaceWith(box);tick()
   replacement.firstChild.focus({preventScroll:true})
   if(day!==selected&&(top<0||(!open&&replacement.getBoundingClientRect().bottom>innerHeight-12)))replacement.scrollIntoView({block:'nearest',behavior:motion()})
 },null,(open?'收起':'展开')+dateLabel(day)+' '+title)
 head.setAttribute('aria-expanded',open)
 const date=node(head,'span','','when')
 node(date,'b',day.slice(5).replace('-','.'));node(date,'small',dayWord(day,now()))
 const compact=node(head,'span','','brief')
 node(compact,'b',title)
 node(compact,'small',venue).prepend(ico('pin'))
 if(move)node(compact,'span','物贩改至'+printArea(move.to),'changedHint')
 const briefTimes=node(head,'span','','briefTimes')
 if(!status){
  for(const [label,s] of slots){
   const a=node(briefTimes,'span');node(a,'small',label);node(a,'b',showTime(s))
  }
 }
 const st=node(head,'span','','status')
 timers.push({el:st,e,open})
 head.append(ico(open?'up':'down'))
 if(!open)return
 const content=node(card,'div','','eventrow'),info=node(content,'div','','info')
 node(info,'h3',title);node(info,'p',venue,'venue').prepend(ico('pin'))
 if(people||outfit||type==='初披露'){
  const tags=node(info,'div','','tags')
  if(type==='初披露')node(tags,'span','初披露','tag early')
  if(meta?.absent?.length||meta?.early?.length){
   const pair=node(tags,'div','','memberPair')
   for(const n of meta.absent)node(pair,'span',n+'缺席','tag warn').prepend(ico('people'))
   for(const n of meta.early)node(pair,'span',n+'前特','tag early').prepend(ico('time'))
  }else if(people)node(tags,'span',people,'tag'+(people.includes('缺席')?' warn':'')).prepend(ico('people'))
  if(outfit)node(tags,'span',outfit,'tag pink').prepend(ico('look'))
 }
 const album=eventAlbum(e)
 if(album)albumCover(content,e,album)
 else if(pic){
  const button=btn(content,'','posterbtn',()=>photo(e),null,'查看'+day+'演出海报')
  const img=node(button,'img');img.alt=title+' 海报';img.loading='lazy';img.src='optimized/poster-'+pic+'.webp'
  img.onerror=()=>{img.onerror=null;img.src=pic+'.jpg'}
  node(button,'span').append(ico('zoom'))
 }
 if(move)areaBanner(card,move,true)
 const hours=node(card,'div','','times')
 if(slots.length===1)hours.classList.add('oneTime')
 for(const [title,s,icon] of slots){
  const showPlace=icon==='goods'&&stall.length>5
  const label=title+(icon==='goods'&&stall&&!showPlace?' · '+printArea(stall):'')
  const col=node(hours,'div')
  if(move&&icon==='goods')col.classList.add('newArea')
  if(showPlace)col.classList.add('longPlace')
  node(col,'small',(status?'原':'')+label).prepend(ico(icon))
  node(col,'b',showTime(s))
  if(showPlace)node(col,'small',printArea(stall),'stallLine')
 }
 if(album&&album.imgs.length>1)btn(card,album.verified?'查看全场时间表':'查看活动配图（'+album.imgs.length+'）','pairLink',()=>openAlbum(e,album,album.verified?1:0),'time')
 const actions=node(card,'div','','actions'),links=node(actions,'div')
 link(links,'排期原帖',postLink(post),true)
 if(change)link(links,status?'变更公告':'补充原帖',postLink(change),true)
 else if(meta?.membersPost&&meta.membersPost!==post)link(links,'成员公告',postLink(meta.membersPost),true)
 if(url&&!status)link(links,'活动详情',url,true)
 if(links.childElementCount>2)links.classList.add('hasThree')
 const tools=node(actions,'div','','tools')
 calendarActions(tools,e)
}
function tick(){
 const t=now()
 for(const {el,e,open} of timers){
  const ph=phase(e,t),showClock=ph.type==='soon'&&(open||e===nextShow)
  const description=showClock||ph.type!=='soon'?ph.text:'未开始'
  if(el.dataset.phase!==description){
   el.dataset.phase=description;el.className='status '+ph.type
   el.replaceChildren();if(showClock)el.append(ico('time'))
   el.append(document.createTextNode(description))
   if(showClock)node(el,'strong')
  }
  if(showClock)el.lastChild.textContent=countdown(ph.until-t)
 }
}
function markSelected(){
 for(const day of $('days').children)day.setAttribute('aria-pressed',day.dataset.date===selected)
}
function choose(d,fromCalendar=false){
 const sameMonth=month===d.slice(0,7)
 const focused=fromCalendar&&document.activeElement.closest('#days')
 const changed=selected!==d
 month=d.slice(0,7);selected=d
 expanded=new Set(byMonth().filter(e=>e[0]===d).map(eventKey))
 // Reuse dates on taps only. A background refresh can change badges within the same month.
 draw(fromCalendar&&sameMonth)
 if(focused&&!sameMonth)$('days').querySelector('[aria-pressed=true]')?.focus({preventScroll:true})
 if(changed&&fromCalendar&&!matchMedia('(prefers-reduced-motion:reduce)').matches){
  $('picked').getAnimations?.().forEach(anim=>anim.cancel())
  $('picked').animate?.([{opacity:.42},{opacity:1}],{duration:155,easing:'ease-out'})
 }
}
function selectMonth(m){
 const days=sortRows().filter(e=>e[0].startsWith(m)),today=cnDay(now())
 return orderedRows(days,now())[0]?.[0]||(m===today.slice(0,7)?today:m+'-01')
}
function launchDay(){
 const all=sortRows(),today=cnDay(now())
 return all.find(e=>e[0]>=today&&!e[11]&&phase(e,now()).type!=='past')?.[0]||all.find(e=>e[0]===today)?.[0]||all.at(-1)?.[0]||today
}
function displayMonth(){
 const start=month+'-01',offset=(new Date(start).getUTCDay()+6)%7
 const n=new Date(Date.UTC(+month.slice(0,4),+month.slice(5),0)).getUTCDate()
 const days=$('days'),all=model.events;days.replaceChildren()
 for(let i=-offset;i<Math.ceil((offset+n)/7)*7-offset;i++){
   const d=dayShift(start,i),shows=all.filter(e=>e[0]===d),active=shows.some(e=>!e[11])
   const cls=[!d.startsWith(month)?'other':'',d===cnDay(now())?'today':'',active?'has':shows.length?'warn':''].join(' ')
   const b=btn(days,String(Number(d.slice(8))),cls,()=>choose(d,true),null,d+' 周'+week(d)+(shows.length?' · '+shows.length+' 场':''))
   b.dataset.date=d
   if(shows.some(e=>e[13]?.area?.to))b.classList.add('moved')
   if(d===cnDay(now()))b.setAttribute('aria-current','date')
   if(shows.length)node(b,'span',active?'✦':'!','star').setAttribute('aria-hidden','true')
 }
 $('month').setAttribute('aria-label',month.slice(0,4)+'年'+Number(month.slice(5))+'月，回看与预告')
 const total=byMonth().filter(e=>!e[11]).length
 $('monthTotal').textContent='本月 '+total+' 场'
 markSelected()
}
function draw(reuseGrid=false){
 const t=now()
 minuteDrawn=cnStamp(t).slice(0,16)
 timers=[]
 const list=$('events'),focus=$('picked'),rows=byMonth()
 const {picked,others}=monthGroups(rows,selected,t)
 nextShow=nextEvent(rows,t)
 if(reuseGrid)markSelected()
 else{
  $('month').replaceChildren(month.slice(0,4));node($('month'),'span','年');$('month').append(String(+month.slice(5)));node($('month'),'span','月')
  displayMonth()
 }
 focus.replaceChildren()
 list.replaceChildren()
 $('restHeading').hidden=!others.length
 $('listTitle').textContent=picked.length?'本月其他演出':'本月演出'
 $('selectionNote').textContent=dateLabel(selected)+(picked.length?'，'+picked.map(e=>e[1]).join('，'):'，暂无已确认的演出')
 if(!rows.length){
  const box=node(focus,'div','','empty paper')
  box.append(ico('cal'))
  node(box,'h3',month<cnDay(t).slice(0,7)?'本月暂无收录的活动':'本月暂无已确认的演出')
  const near=sortRows().filter(e=>!e[11]).sort((a,b)=>Math.abs(at(a[0])-at(selected))-Math.abs(at(b[0])-at(selected)))[0]
  if(near)btn(box,'查看 '+(near[0].slice(0,4)!==month.slice(0,4)?near[0].slice(0,4)+' 年 ':'')+dateLabel(near[0])+' 演出','',()=>choose(near[0],true))
 }
 if(rows.length&&!picked.length){
  const box=node(focus,'div','','paper dayEmpty')
  box.append(ico('cal'))
  node(box,'b',dateLabel(selected)+' 周'+week(selected))
  node(box,'span',selected<cnDay(t)?'当天暂无收录的活动':'暂无已确认的演出')
 }
 for(const e of picked)renderEvent(e,focus)
 for(const e of others)renderEvent(e,list)
 tick()
}
function openIndex(){
 const body=modal('回看与预告','archiveSheet')
 const t=now(),{future,months,first}=indexOfShows(model.events,t)
 const jump=d=>{ $('modal').close();choose(d,true) }
 const upcoming=node(body,'section','','nextDates')
 node(upcoming,'h3','未来预告')
 if(!future.length){
  const empty=node(upcoming,'div','','noDates')
  node(empty,'span','暂未收录新的预告')
  btn(empty,'看下月','',()=>jump(selectMonth(monthMove(cnDay(t).slice(0,7),1)))).append(ico('right'))
 }else for(const e of future){
  const go=btn(upcoming,'','futureEvent',()=>jump(e[0]))
  node(go,'b',dateLabel(e[0])+' 周'+week(e[0]))
  node(go,'span',e[1])
  go.append(ico('right'))
 }
 const history=node(body,'section','','pastDates')
 const label=node(history,'div','','pastLabel')
 node(label,'h3','按月回看')
 if(first)btn(label,'初披露 · '+first.slice(5).replace('-','.'),'debut',()=>jump(first)).prepend(ico('cal'))
 for(const year of new Set(months.map(([m])=>m.slice(0,4)))){
  const group=node(history,'div','','yearGroup')
  node(group,'h4',year+' 年')
  const grid=node(group,'div','','monthGrid')
  for(const [m,count] of months.filter(([m])=>m.startsWith(year))){
   const dest=btn(grid,'','',()=>jump(selectMonth(m)))
   dest.setAttribute('aria-pressed',String(m===month))
   node(dest,'b',Number(m.slice(5))+' 月')
   node(dest,'small',count+' 场')
  }
 }
 if(model.archiveNotes?.length){
  const info=node(body,'details','','extraNotes')
  node(info,'summary','日期待核实的官博补充').append(ico('down'))
  for(const n of model.archiveNotes){
   const source=link(info,'',postLink(n.id))
   node(source,'small',n.when+' 发布 ↗')
   node(source,'span',n.text)
  }
 }
}
$('month').onclick=openIndex
$('back').onclick=()=>choose(selectMonth(monthMove(month,-1)))
$('forward').onclick=()=>choose(selectMonth(monthMove(month,1)))
$('today').onclick=()=>choose(cnDay(now()),true)
const toCalendar=$('returnMonth')
function showReturn(rect){
 toCalendar.hidden=rect.bottom>0
}
if('IntersectionObserver' in window){
 const calendarObserver=new IntersectionObserver(([entry])=>showReturn(entry.boundingClientRect))
 calendarObserver.observe($('calendar'))
}else{
 const updateReturn=()=>showReturn($('calendar').getBoundingClientRect())
 window.addEventListener('scroll',updateReturn,{passive:true})
 window.addEventListener('resize',updateReturn)
 updateReturn()
}
toCalendar.onclick=()=>{
 const target=$('days').querySelector('[aria-pressed=true]')
 target?.focus({preventScroll:true})
 document.querySelector('.bar').scrollIntoView({block:'start',behavior:motion()})
}
function notices(){
 const expanded=$('news').querySelector('details')?.open
 $('news').replaceChildren()
 if(!model.notices.length)return
 const warn=model.notices.some(p=>/取消|延期|调整|改期|变更|无法确认|暂停演出/.test(p.text)||(/缺席|无法.{0,4}出席/.test(p.text)&&p.when.slice(0,10)>=dayShift(cnDay(now()),-1)))
 const group=node($('news'),'details')
 group.open=expanded??false
 const s=node(group,'summary',(warn?'演出公告':'官博动态')+' · '+model.notices.length)
 s.prepend(ico('news'));s.append(ico('down'))
 for(const post of model.notices){
  const a=link(group,'',postLink(post.id));node(a,'small',post.when+' · 查看原帖 ↗')
  a.append(post.text.slice(0,160)+(post.text.length>160?'…':''))
 }
}

async function sharePage(){
 const button=this
 if(button.disabled)return
 const url=location.origin+location.pathname
 button.disabled=true
 try{
  if(typeof navigator.share==='function'){
   try{
    await navigator.share({title:'And& · 演出日历',url})
    return
   }catch(err){if(err?.name==='AbortError')return}
  }
  try{
   await navigator.clipboard.writeText(url)
   button.replaceChildren('链接已复制')
   setTimeout(()=>button.replaceChildren(ico('share'),'分享链接'),1800)
  }catch{
   const box=node(modal('复制链接','calendarSheet'),'textarea')
   box.readOnly=true
   box.value=url
   box.setAttribute('aria-label','长按复制链接')
   box.focus();box.select()
  }
 }finally{button.disabled=false}
}
btn(document.querySelector('.navlinks'),'分享链接','primary',sharePage,'share')

// Link policy is pure. App launches only from a real tap on a link.
function profileRoutes(uid,ua) {
 if(!/^\d{10}$/.test(uid))throw TypeError('Invalid member UID')
 const desktop='https://weibo.com/u/'+uid
 const web='https://m.weibo.cn/u/'+uid
 const app='sinaweibo://userinfo?uid='+uid
 const intent='intent://userinfo?uid='+uid+'#Intent;scheme=sinaweibo;package=com.sina.weibo;S.browser_fallback_url='+encodeURIComponent(web)+';end'
 if(/MicroMessenger|WeChat|Weibo|MQQBrowser|\bQQ\/|AlipayClient|DingTalk|\bwv\b/i.test(ua))
   return {mode:'embedded',primary:web,web}
 if(/Android/i.test(ua))return {mode:'android',primary:intent,other:app,web}
 if(/iPhone|iPad|iPod/i.test(ua))return {mode:'ios',primary:app,web}
 return {mode:'desktop',primary:desktop,web:desktop}
}
function memberActions(card) {
 const ids={"黑猫Yuriko_And":"8397219172","七奈Nana_And":"8438431875","布谷Yuni_And":"7960133326","伊律Iri_And":"9193930541","卡绒Karon_And":"6909478477","冷冷Tsuki_And":"9012827373"}
 const ua=navigator.userAgent
 const help=document.createElement('div')
 help.className='weiboHelp'
 help.setAttribute('role','group')
 help.setAttribute('aria-label','其他打开方式')
 help.hidden=true
 card.after(help)
 let timer=0
 function reset(){
  clearTimeout(timer)
  help.hidden=true
  help.replaceChildren()
 }
 // Clipboard API usually needs HTTPS, unlike a LAN test over HTTP.
 function manual(handle) {
  const parent=modal('复制微博账号','calendarSheet')
  const box=node(parent,'textarea')
  box.readOnly=true
  box.rows=1
  box.value=handle
  box.setAttribute('aria-label','长按复制微博账号')
  box.focus();box.select()
  node(parent,'p','长按复制，在微博里搜索这个账号。','weiboCopyHint')
 }
 function copy(handle) {
  const done=()=>msg('已复制微博账号')
  if(window.isSecureContext && navigator.clipboard?.writeText) {
   navigator.clipboard.writeText(handle).then(done,()=>manual(handle))
   return
  }
  const box=document.createElement('textarea'),previous=document.activeElement
  box.className='weiboTemporary'
  box.readOnly=true;box.value=handle
  document.body.append(box)
  let ok=false
  try {
   box.focus({preventScroll:true});box.select()
   box.setSelectionRange(0,handle.length)
   ok=document.execCommand('copy')
  } catch {}
  finally {box.remove();previous?.focus({preventScroll:true})}
  if(ok)done()
  else manual(handle)
 }
 function show(routes,handle) {
  help.replaceChildren()
  if(routes.other) {
   const alt=node(help,'a','换种方式打开')
   alt.href=routes.other
   alt.setAttribute('aria-label','换种方式打开微博 App')
  }
  const web=node(help,'a','网页版')
  web.href=routes.web
  web.rel='noreferrer'
  const button=btn(help,'复制账号','',()=>copy(handle))
  button.type='button'
  help.hidden=false
 }
 function wire(member,anchor,label,handle) {
  const r=profileRoutes(ids[handle],ua)
  anchor.href=r.primary
  anchor.rel='noopener noreferrer'
  if(r.mode==='desktop'){anchor.target='_blank';return}
  const copyButton=node(label,'button','','copyWeibo')
  copyButton.type='button'
  copyButton.setAttribute('aria-label','复制'+member.name+'的微博账号')
  copyButton.append(ico('copy'))
  copyButton.addEventListener('click',()=>copy(handle))
  if(r.mode==='embedded'){
   anchor.textContent='微博网页版'
   return
  }
  // If the browser silently ignores the scheme, provide user-triggered choices
  // without forcing a second redirect or sending the visitor to an app store.
  anchor.addEventListener('click',()=>{
   clearTimeout(timer)
   timer=setTimeout(()=>{
    if(document.visibilityState==='visible' && !anchor.closest('[inert]'))show(r,handle)
   },1050)
  })
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden)clearTimeout(timer)})
 window.addEventListener('pagehide',()=>clearTimeout(timer))
 return {wire,reset}
}

// An inline disclosure, never a modal. A single row of six permanent controls.
// Every profile occupies the same grid cell, so changing the selection doesn't resize it.
;(() => {
 const people = [
 {
  "name": "黑猫",
  "latin": "Yuriko",
  "color": "蓝色",
  "ring": "#809af0",
  "tint": "#eef3ff",
  "avatar": [
   239,
   160,
   131
  ],
  "profile": [
   81,
   66,
   302
  ],
  "src": "optimized/and-yuriko-v1.webp"
 },
 {
  "name": "七奈",
  "latin": "Nana",
  "color": "紫色",
  "ring": "#bc9aeb",
  "tint": "#f5f1ff",
  "avatar": [
   208,
   166,
   135
  ],
  "profile": [
   58,
   70,
   310
  ],
  "src": "optimized/and-nana-v1.webp"
 },
 {
  "name": "布谷",
  "latin": "Yuni",
  "color": "浅蓝",
  "ring": "#6ac8e8",
  "tint": "#edf7ff",
  "avatar": [
   235,
   190,
   118
  ],
  "profile": [
   83,
   96,
   296
  ],
  "src": "optimized/and-yuni-v1.webp"
 },
 {
  "name": "伊律",
  "latin": "Iri",
  "color": "白色",
  "ring": "#b9c9df",
  "tint": "#f1f5fc",
  "avatar": [
   230,
   158,
   129
  ],
  "profile": [
   66,
   55,
   328
  ],
  "src": "optimized/and-iri-v1.webp"
 },
 {
  "name": "卡绒",
  "latin": "Karon",
  "color": "红色",
  "ring": "#f08c98",
  "tint": "#fff1f2",
  "avatar": [
   239,
   191,
   129
  ],
  "profile": [
   70,
   95,
   312
  ],
  "src": "optimized/and-karon-v1.webp"
 },
 {
  "name": "冷冷",
  "latin": "Tsuki",
  "color": "粉色",
  "ring": "#f3a7cb",
  "tint": "#fff1f7",
  "avatar": [
   242,
   136,
   130
  ],
  "profile": [
   81,
   33,
   316
  ],
  "src": "optimized/and-tsuki-v1.webp"
 }
]
 const gallery = document.getElementById('memberGallery')
 const row = document.getElementById('memberRow')
 const reveal = document.getElementById('memberReveal')
 const card = document.getElementById('memberCard')
 const status = document.getElementById('memberStatus')
 const actions=memberActions(card)
 let active = -1
 function crop(parent,person,alt,left,top,width) {
  const img=document.createElement('img')
  img.alt=alt
  img.draggable=false
  img.style.width=46000/width+'%'
  img.style.left=-100*left/width+'%'
  img.style.transform='translateY('+(-100*top/690)+'%)'
  img.src=person.src
  parent.append(img)
  return img
 }
 // The top row holds 6 x 160px faces, the bottom 6 x 64x80 previews.
 // Map by portrait file so rearranging the buttons never swaps faces.
 const tiles=['yuriko','nana','yuni','iri','karon','tsuki'].map(id=>'optimized/and-'+id+'-v1.webp')
 function thumbnail(parent,member,detail=false){
  const slot=tiles.indexOf(member.src)
  if(slot<0)return null
  const img=part(parent,'img','')
  img.alt=''
  img.draggable=false
  img.style.width=detail?'1500%':'600%'
  img.style.left=-100*slot+'%'
  if(detail)img.style.transform='translateY(-66.66666667%)'
  img.src='optimized/and-avatars-v1.webp'
  return img
 }
 function loadPortrait(panel,m){
  const frame=panel.querySelector('.memberPortrait')
  if(frame.querySelector('img[alt]:not([alt=""])'))return
  const preview=frame.firstElementChild||thumbnail(frame,m,true)
  if(preview)preview.onerror=()=>preview.remove()
  const photo=crop(frame,m,m.name+'的公式照',...m.profile)
  photo.onload=()=>preview?.remove()
  photo.onerror=()=>photo.remove()
 }
 function part(parent,tag,cls,text=''){
  const element=document.createElement(tag)
  element.className=cls
  element.textContent=text
  parent.append(element)
  return element
 }
 function avatar(member,i) {
  const button=part(row,'button','memberOption')
  button.type='button'
  button.style.setProperty('--ring',member.ring)
  button.setAttribute('aria-controls','memberReveal')
  button.setAttribute('aria-expanded','false')
  button.setAttribute('aria-label','查看'+member.name+'的介绍')
  button.title=member.name+' '+member.latin
  const ring=part(button,'span','memberRing')
  const [x,y,w]=member.avatar
  const face=part(ring,'span',''),icon=thumbnail(face,member)
  function fallback(){
   icon?.remove()
   crop(face,member,'',x-w/2,y-w/2,w)
  }
  if(icon)icon.onerror=fallback
  else fallback()
  button.addEventListener('click',()=>select(i===active?-1:i))
 }
 function profile(m) {
  const panel=part(card,'div','memberItem')
  panel.setAttribute('aria-hidden','true')
  panel.inert=true
  panel.style.setProperty('--member-color',m.color==='白色'?'white':m.ring)
  part(panel,'div','memberPortrait')
  const bio=part(panel,'div','memberDetails')
  const name=part(bio,'h2','memberHeading')
  part(name,'span','memberName',m.name)
  part(name,'span','memberLatin',m.latin).lang='en'
  const handle=m.name+m.latin+'_And'
  const label=part(bio,'p','memberHandle','@'+handle)
  const color=part(bio,'p','memberColor')
  part(color,'i','').setAttribute('aria-hidden','true')
  part(color,'span','','应援色 · '+m.color)
  const anchor=part(panel,'a','memberLink primary','个人微博')
  actions.wire(m,anchor,label,handle)
  anchor.setAttribute('aria-label','打开'+m.name+'的个人微博')
  anchor.append(ico('away'))
 }
 function select(index) {
  if(active===index)return
  actions.reset()
  const wasOpen=active>=0
  const open=index>=0
  active=index
  gallery.classList.toggle('memberSwap',wasOpen&&open)
  gallery.classList.toggle('memberOpen',open)
  reveal.inert=!open
  reveal.setAttribute('aria-hidden',String(!open))
  for(const [i,m] of people.entries()){
   const isCurrent=i===index, button=row.children[i], item=card.children[i]
   button.setAttribute('aria-expanded',String(isCurrent))
   button.setAttribute('aria-label',(isCurrent?'收起':'查看')+m.name+'的介绍')
   item.inert=!isCurrent
   item.setAttribute('aria-hidden',String(!isCurrent))
  }
  if(open){
   const current=people[index]
   loadPortrait(card.children[index],current)
   card.style.setProperty('--tint',current.tint)
   status.textContent=current.name+' '+current.latin+'，应援色'+current.color
  }else status.textContent='已收起成员介绍'
 }
 for(const [i,member] of people.entries()){
  avatar(member,i)
  profile(member)
 }
 gallery.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey)return
  if(e.key==='Escape'&&active>=0){
   e.preventDefault()
   row.children[active].focus({preventScroll:true})
   select(-1)
   return
  }
  if(!row.contains(e.target)||!['ArrowLeft','ArrowRight'].includes(e.key))return
  e.preventDefault()
  const old=Array.from(row.children).indexOf(e.target)
  const next=(old+(e.key==='ArrowLeft'?-1:1)+people.length)%people.length
  row.children[next].focus({preventScroll:true})
  if(active>=0)select(next)
 })
})()
