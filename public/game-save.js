import {S,api} from './ui.js'
export const currentPlayer=()=>S.member?.uid||(S.admin?'@owner':null)
const storageKey=(item,trial)=>'esGame5:'+JSON.stringify([trial?'trial':currentPlayer()||'guest',item.id,item.package||'builtin'])
function read(key){
 try{return JSON.parse(localStorage.getItem(key))||{}}catch{return {}}
}
export function historyOf(item){
 if(localStorage.esPrivate==='1')return {}
 return read(storageKey(item,false))
}
function describe(rows){
 for(const [k,v] of rows){
  if(k==='Eugene.checkpoint.v1')return '继续上次进度'
  if(/^(level|stage|chapter|checkpoint|progress|currentLevel)$/i.test(k)&&/^\d+$/.test(v))return '已保存关卡数据'
 }
 return rows.length?'已保存游戏数据':'最近打开'
}
export async function launchGame(frame,item,src,trial=false){
 const key=storageKey(item,trial),player=trial?null:currentPlayer()
 const privateMode=localStorage.esPrivate==='1'
 if(privateMode){frame.src=src;return}
 const channel=crypto.randomUUID()
 const endpoint='game-state?'+new URLSearchParams({id:item.id,build:item.package||'builtin',player:player||''})
 const panel=frame.nextElementSibling?.querySelector('.save516')
 const label=panel?.querySelector('small'), push=panel?.querySelector('button'), restore=panel?.querySelector('[data-restore]')
 const stamp=at=>at?new Date(at).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}):''
 const say=text=>{if(label)label.textContent=text}
 if(panel){
   panel.hidden=false
   push.hidden=!player
   say(player?'正在读取云存档…':'游客仅在本机保存')
 }
 let conflict=false,state=read(key),connected=false,busy=false,timer,started=false,dead=false,previous,refetching=false,failures=0
 const valid=()=>!dead&&frame.isConnected&&localStorage.esPrivate!=='1'&&(trial||player===currentPlayer())
 const persist=()=>{
  try{localStorage.setItem(key,JSON.stringify(state));return true}
  catch{return false}
 }
 const cloudState=()=>api(endpoint,undefined,{signal:AbortSignal.timeout(5500)})
 const status=()=>{
   if(restore)restore.hidden=!(previous?.available||previous?.rows?.length)
   if(push)push.disabled=busy||refetching
   if(!player)return say(state.rows?.length?'已保存在本机':'游客仅在本机保存')
   if(conflict)return say('另一设备已更新 · 点同步选择存档')
   if(!connected)return say(state.dirty?'本机待同步 · 联网后重试':'未连接云存档 · 使用本机数据')
   if(busy)return say('正在同步…')
   if(state.dirty)return say('已保存在本机 · 待同步')
   say(state.cloudAt?'云端已同步 · '+stamp(state.cloudAt):'等待游戏写入进度')
 }
 const schedule=(delay=3500)=>{
   if(!player||timer||!valid())return
   timer=setTimeout(()=>{timer=null;sync()},delay)
 }
 async function choose(cloud){
   const dialog=document.createElement('dialog')
   dialog.className='saveChoice516'
   dialog.innerHTML='<form method="dialog"><h2>选择继续的存档</h2><p>这台设备和云端的进度不同。选择后将从对应存档重新载入。</p><button value="local">使用本机存档</button><button value="cloud">使用云端存档</button><button value="later">稍后再选</button></form>'
   for(const [i,t] of [state.at,cloud.data?.at].entries())dialog.querySelectorAll('button')[i].textContent+=' · '+stamp(t)
   document.body.append(dialog)
   const result=new Promise(resolve=>{
     const watcher=new MutationObserver(()=>{if(!frame.isConnected)dialog.close('later')})
     watcher.observe(document.body,{childList:true,subtree:true})
     dialog.onclose=()=>{watcher.disconnect();dialog.remove();resolve(dialog.returnValue)}
   })
   dialog.showModal()
   return result
 }
 const loadCloud=async(interactive=false)=>{
   if(!player||refetching||busy||!valid())return
   refetching=true
   try{
    const cloud=await cloudState()
    if(!valid())return
    previous=cloud.data?.previous
    const remote=cloud.data?.rows||[]
    const same=JSON.stringify(remote)===JSON.stringify(state.rows||[])
    if(!same&&(cloud.rev!== (state.rev||0))&&(state.dirty||started)){
      if(!interactive&&started){conflict=true;connected=false;say('另一设备已更新 · 点同步选择存档');return}
      const choice=await choose(cloud)
      if(!valid())return
      if(choice!=='local'&&choice!=='cloud'){
        conflict=true;connected=false;say('当前使用本机存档 · 点同步处理冲突');return
      }
      if(choice==='cloud'){
        try{localStorage.setItem(key+':recovery',JSON.stringify(state))}catch{say('本机备份空间不足，未覆盖');return}
        state.dirty=false
        if(started){dead=true;clearTimeout(timer);try{localStorage.removeItem(key)}catch{};location.reload();return}
      }else state.dirty=true
    }
    if(same||!state.dirty){
      state={...state,rows:remote,cloudAt:cloud.data?.at,dirty:false}
    }
    state.rev=cloud.rev
    conflict=false;connected=true;failures=0
    if(started)persist()
   }catch{connected=false;failures++}
   finally{refetching=false;if(push)push.disabled=false}
   status()
 }
 const sync=async(manual=false)=>{
  if(!player||busy||refetching||localStorage.esPrivate==='1'||player!==currentPlayer())return
  if(started&&read(key).channel!==channel){say('另一窗口正在游玩，已暂停同步');return}
  if(conflict&&manual!==true)return
  if(!connected||manual===true)await loadCloud(manual===true)
  if(!connected){if(!conflict&&state.dirty)schedule(30000);return}
  if(dead&&frame.isConnected||!state.dirty||busy)return
  const rows=state.rows, rev=state.rev||0
  const bytes=new TextEncoder().encode(JSON.stringify(rows)).length
  if(bytes>130900)return say('存档超过 128 KiB，仅在本机保存')
  busy=true;status()
  try{
   const result=await api(endpoint,{rows,rev},{keepalive:bytes<60000,signal:AbortSignal.timeout(12500)})
   if(state.rev)previous={available:true}
   state.rev=result.rev;state.cloudAt=result.at;failures=0
   if(rows===state.rows)state.dirty=false
   if(read(key).channel===channel&&localStorage.esPrivate!=='1')persist()
  }catch{connected=false;failures++}
  finally{
   busy=false;status()
   if(state.dirty)schedule(connected?3500:Math.min(60000,5000*2**Math.min(failures,4)))
  }
 }
 const retry=()=>{if(valid()&&player)sync()}
 if(push)push.onclick=()=>sync(true)
 if(restore)restore.onclick=async()=>{
   if(!valid()||busy||refetching||!player)return
   refetching=true;restore.disabled=true
   try{
     const cloud=await cloudState(),prior=cloud.data?.previous
     if(!prior?.rows?.length)return say('暂无可用的上一份存档')
     if(!valid()||read(key).channel!==channel||!confirm('恢复 '+stamp(prior.at)+' 的存档并重新加载游戏？当前云存档将作为上一份保留。'))return
     await api(endpoint,{rows:prior.rows,rev:cloud.rev})
     dead=true;state.dirty=false;clearTimeout(timer)
     try{localStorage.removeItem(key)}catch{}
     location.reload()
   }catch{say('恢复失败，请刷新后重试')}
   finally{refetching=false;restore.disabled=false}
 }
 if(player)await loadCloud()
 if(!valid())return
 const initial=state.rows||[]
 const commit=()=>{
  if(!valid()||started)return
  started=true
  state={...state,channel,rows:initial,label:describe(initial),at:Date.now(),plays:(state.plays||0)+1}
  if(!persist())say('本机存储空间不足')
  if(state.dirty&&!conflict)schedule(900)
 }
 const receive=e=>{
  if(e.source!==frame.contentWindow||e.origin!=='null'||!valid())return
  const data=e.data
  if(data?.spaceGame==='loaded')commit()
  if(data?.channel!==channel||typeof data?.spaceSave5!=='string'||data.spaceSave5.length>524288)return
  let rows
  try{rows=JSON.parse(data.spaceSave5)}catch{return}
  if(!Array.isArray(rows)||rows.length>1024||!rows.every(r=>Array.isArray(r)&&r.length===2&&r.every(v=>typeof v==='string')))return
  commit()
  if(read(key).channel!==channel)return
  state.rows=rows;state.at=Date.now();state.label=describe(rows);state.dirty=!!player
  if(!persist())return say('本机存储空间不足')
  status();schedule()
 }
 let activeAt=document.hidden?0:Date.now()
 const countTime=()=>{
  if(activeAt&&started&&localStorage.esPrivate!=='1'&&read(key).channel===channel){
   const y=new Date(activeAt+28800000).getUTCFullYear()
   state.durations||={}
   state.durations[y]=(state.durations[y]||0)+Math.max(0,Date.now()-activeAt)
   persist()
  }
  activeAt=document.hidden?0:Date.now()
 }
 const flush=()=>{countTime();if(document.hidden)sync()}
 window.addEventListener('pagehide',countTime)
 const watch=new MutationObserver(()=>{
  if(frame.isConnected)return
  countTime()
  window.removeEventListener('pagehide',countTime)
  dead=true;watch.disconnect();clearTimeout(timer);sync()
  window.removeEventListener('message',receive)
  document.removeEventListener('visibilitychange',flush)
  window.removeEventListener('pagehide',sync)
  window.removeEventListener('online',retry)
 })
 watch.observe(document.body,{subtree:true,childList:true})
 window.addEventListener('message',receive)
 window.addEventListener('online',retry)
 window.addEventListener('pagehide',sync)
 document.addEventListener('visibilitychange',flush)
 // Opaque sandbox navigation clears window.name on some Chromium builds.
 // The fragment remains local to this frame and is never sent to the server.
 const url=new URL(src,location.origin)
 if(url.origin!==location.origin||!(url.pathname.startsWith('/api/play/')||url.pathname.startsWith('/slick/')))return
 url.hash='esSave5='+encodeURIComponent(JSON.stringify({channel,rows:initial}))
 frame.src=url.href
}
