choose(launchDay())
notices()
function labelUpdate(prefix){
 $('updated').textContent=prefix+' · '+model.checked
}
async function readData(url,timeout){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeout)
 try{
  const r=await fetch(url,{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal,redirect:'error'})
  if(!r.ok)throw Error()
  const body=await r.text()
  if(body.length>1500000)throw Error()
  const obj=JSON.parse(body);if(!accept(obj,model))throw Error()
  return obj
 }finally{clearTimeout(timer)}
}
async function sync(manual=false){
 if(busy)return
 if(offline){labelUpdate('离线快照');$('refresh').disabled=true;return}
 busy=true;$('refresh').disabled=true
 if(manual)$('updated').textContent='正在核对排期…'
 try{
  // GitHub Actions maintains the shared schedule. Both sites keep an inline fallback.
  const endpoint=location.hostname.endsWith('.tcloudbaseapp.com')
    ?'https://kamikita-live.github.io/and/schedule.json':'./schedule.json'
  const next=await readData(endpoint,7000)
  const changed=JSON.stringify([next.events,next.notices])!==JSON.stringify([model.events,model.notices])
  const launchBefore=launchDay()
  model=next
  try{localStorage.setItem(storage,JSON.stringify(model))}catch{}
  const stale=Date.now()-at(model.checked.slice(0,10),model.checked.slice(11))>86400000
  labelUpdate(stale?'请复核官博':(model.issue||model.partial)?'部分待核实':'云端核对')
  if(changed){
   if($('modal').open)$('modal').close()
   const previousHome=selected===launchBefore
   if(previousHome)choose(launchDay())
   else draw()
   notices()
  }
  if(manual)msg(changed?'排期已更新':'已读取最新可用排期')
 }catch{labelUpdate('同步失败，保留上次记录');if(manual)msg('暂时无法同步，请核对官博')}
 finally{busy=false;lastRead=Date.now();$('refresh').disabled=false}
}
$('refresh').onclick=()=>sync(true)
sync()
function heartbeat(){
 if(document.hidden)return
 if(minuteDrawn!==cnStamp(now()).slice(0,16)&&!$('modal').open&&!document.activeElement.closest('article, #calendar'))draw()
 tick()
 if(!offline&&Date.now()-lastRead>600000)sync()
}
setInterval(heartbeat,1000)
document.addEventListener('visibilitychange',()=>{heartbeat();if(!document.hidden&&!offline&&Date.now()-lastRead>60000)sync()})
