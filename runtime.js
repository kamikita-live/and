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
  const plan=pollPlan(model.events,Date.now())
  const next=await readData(endpoint+(plan.active?'?minute='+plan.tick:''),7000)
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
