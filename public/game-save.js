import {S,api} from './ui.js'
const storageKey=(item,trial)=>'esGame5:'+JSON.stringify([trial?'trial':S.member?.uid||'guest',item.id,item.package||'builtin'])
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
 const key=storageKey(item,trial),player=trial?null:S.member?.uid
 const privateMode=localStorage.esPrivate==='1'
 if(privateMode){frame.src=src;return}
 const channel=crypto.randomUUID()
 const endpoint='game-state?'+new URLSearchParams({id:item.id,build:item.package||'builtin',player:player||''})
 let state=read(key),connected=false,busy=false,timer,started=false,dead=false
 const valid=()=>!dead&&frame.isConnected&&localStorage.esPrivate!=='1'&&(trial||player===S.member?.uid)
 const persist=()=>{
  try{localStorage.setItem(key,JSON.stringify(state));return true}
  catch{return false}
 }
 const sync=async()=>{
  if(!connected||busy||!state.dirty||localStorage.esPrivate==='1')return
  const rows=state.rows, rev=state.rev||0
  if(new TextEncoder().encode(JSON.stringify(rows)).length>130900)return
  busy=true
  try{
   const result=await api(endpoint,{rows,rev},{keepalive:JSON.stringify(rows).length<16000})
   state.rev=result.rev
   if(rows===state.rows)state.dirty=false
   if(read(key).channel===channel&&localStorage.esPrivate!=='1')persist()
  }catch{connected=false}
  finally{busy=false;if(state.dirty&&connected)timer=setTimeout(sync,3500)}
 }
 if(player){
  try{
   const cloud=await api(endpoint,undefined,{signal:AbortSignal.timeout(2800)})
   if(!state.dirty){state={...state,rows:cloud.data?.rows||[],rev:cloud.rev};connected=true}
   else connected=cloud.rev===(state.rev||0)
  }catch{}
 }
 if(!valid())return
 const initial=state.rows||[]
 const commit=()=>{
  if(!valid()||started)return
  started=true
  state={...state,channel,rows:initial,label:describe(initial),at:Date.now(),plays:(state.plays||0)+1}
  persist()
  if(state.dirty)sync()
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
  persist()
  if(connected&&!timer)timer=setTimeout(()=>{timer=null;sync()},3800)
 }
 const flush=()=>{if(document.hidden)sync()}
 const watch=new MutationObserver(()=>{
  if(frame.isConnected)return
  dead=true;watch.disconnect();clearTimeout(timer);sync()
  window.removeEventListener('message',receive)
  document.removeEventListener('visibilitychange',flush)
  window.removeEventListener('pagehide',sync)
 })
 watch.observe(document.body,{subtree:true,childList:true})
 window.addEventListener('message',receive)
 window.addEventListener('pagehide',sync)
 document.addEventListener('visibilitychange',flush)
 // Opaque sandbox navigation clears window.name on some Chromium builds.
 // The fragment remains local to this frame and is never sent to the server.
 const url=new URL(src,location.origin)
 if(url.origin!==location.origin||!(url.pathname.startsWith('/api/play/')||url.pathname.startsWith('/slick/')))return
 url.hash='esSave5='+encodeURIComponent(JSON.stringify({channel,rows:initial}))
 frame.src=url.href
}
