$('share').onclick=()=>{
 const body=modal('分享排期')
 node(body,'h3','And& 演出日历')
 node(body,'p','好友打开链接即可查看公开排期。')
 btn(body,'复制日历链接','primary',()=>{clip(calendarLink);$('modal').close()},'copy')
 if(navigator.share)btn(body,'系统分享','altShare',async()=>{
  try{
   await navigator.share({title:'And& 演出日历',url:calendarLink})
   $('modal').close()
  }catch(e){
   if(e.name!=='AbortError')msg('请使用复制日历链接')
  }
 },'share')
}
