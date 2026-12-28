// Only confirmed, current notices. Never send read status to analytics or the server.
function currentMove(row,ms){
 const a=row[13]?.area,day=cnDay(ms)
 if(row[0]!==day||row[11]||!a?.to?.trim()||a.review||!/^[a-z0-9]{6,19}$/i.test(a.id||''))return
 const win=watchInterval(row),sale=slot(day,row[4])
 if(!win||ms<win[0]||ms>=(sale?.[1]??(win[1]+1)))return
 if(!a.when?.startsWith(day+' ')||!Number.isFinite(at(day,a.when.slice(11)))||at(day,a.when.slice(11))>ms)return
 const norm=x=>(x||'').normalize('NFKC').replace(/\s+/g,'').toUpperCase()
 const to=norm(a.to)
 if(norm(a.from)===to||to!==norm(row[5]))return
 return {row,a,show:JSON.stringify([day,norm(row[2]),row[3]]),key:JSON.stringify([day,a.id,to]),to}
}
function moveLedger(storageKey){
 const memory=new Map()
 function read(key){
  const result=new Map(memory.get(key))
  for(const type of ['sessionStorage','localStorage'])try{
   const entry=JSON.parse(window[type].getItem(key))
   if(Array.isArray(entry))for(const [id,value] of new Map(entry))result.set(id,value)
  }catch{}
  return result
 }
 function select(events,t){
  const date=cnDay(t),key=storageKey+':merch-alerts:v1'
  const entries=read(key),rows=events.map(e=>currentMove(e,t)).filter(Boolean)
  for(const [id,v] of entries)if(!v||v.day!==date)entries.delete(id)
  const newer=(a,b)=>a.when>b.when||a.when===b.when&&a.id>b.id
  rows.sort((a,b)=>newer(a.a,b.a)?-1:newer(b.a,a.a)?1:0)
  for(const item of rows){
   if(entries.has(item.key))continue
   const prev=Array.from(entries.values()).filter(p=>p.show===item.show).reduce((a,b)=>!a||newer(b,a)?b:a,null)
   if(prev&&(prev.to===item.to||newer(prev,item.a)))continue
   return {item,mark(){
    entries.set(item.key,{day:date,when:item.a.when,id:item.a.id,to:item.to,show:item.show})
    memory.set(key,entries)
    for(const type of ['localStorage','sessionStorage'])try{
     window[type].setItem(key,JSON.stringify([...entries]));break
    }catch{}
   }}
  }
 }
 return select
}
const moveAlerts=(()=>{
 const dlg=$('merchAlert'),select=moveLedger(storage)
 let visible=null,checking=false
 function present(item){
  const {row,a}=item
  $('moveShow').textContent=row[1]
  $('moveClock').textContent=a.when.slice(11)+' 公告'
  $('moveFrom').textContent=printArea(a.from||'')
  $('movePath').classList.toggle('noOrigin',!a.from)
  $('movePath').classList.toggle('longArea',Math.max(a.from?.length||0,a.to.length)>7)
  $('moveTo').textContent=printArea(a.to)
  $('moveVenue').textContent=row[2]
  $('moveHours').textContent='物贩 '+showTime(row[4])
  $('moveSummary').setAttribute('aria-label',row[1]+'，物贩区域'+(a.from?'由'+a.from:'')+'改至'+a.to+'，'+row[4]+'，'+row[2])
  if(!dlg.open)dlg.showModal()
  else $('moveOK').focus({preventScroll:true})
  visible=item
 }
 function scan(){
  if(document.hidden||document.prerendering||$('modal').open||!document.body.isConnected)return
  const t=now(),events=model.events
  if(dlg.open&&visible){
   const current=events.map(e=>currentMove(e,t)).find(x=>x?.show===visible.show)
   if(!current){dlg.close();return}
   if(current.to===visible.to)return
   const newer=select([current.row],t)
   if(!newer){dlg.close();return}
   present(newer.item);newer.mark();return
  }
  const hit=select(events,t)
  if(hit&&!dlg.open){present(hit.item);hit.mark()}
 }
 async function check(){
  if(checking||document.hidden||typeof dlg?.showModal!=='function')return
  if(!dlg.open&&!model.events.some(row=>currentMove(row,now())))return
  checking=true
  try{
   if(navigator.locks?.request)await navigator.locks.request(storage+':move',scan)
   else scan()
  }catch{try{scan()}catch{}}
  finally{checking=false}
 }
 $('moveOK').onclick=()=>dlg.close()
 $('moveDetails').onclick=()=>{
  const row=visible?.row
  dlg.close()
  if(!row)return
  choose(row[0])
  const card=[...$('picked').querySelectorAll('article')].find(c=>c.dataset.eventKey===eventKey(row))
  if(card){
   card.querySelector('.rowHead')?.focus({preventScroll:true})
   card.scrollIntoView({block:'center',behavior:motion()})
  }
 }
 dlg.addEventListener('close',()=>{visible=null;check()})
 $('modal').addEventListener('close',()=>check())
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!busy&&Date.now()-lastRead<=60000)check()})
 window.addEventListener('pageshow',e=>{if(e.persisted&&!document.hidden&&!busy){if(Date.now()-lastRead>60000)sync();else check()}})
 return {check}
})()
