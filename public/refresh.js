import {cleanPath} from './paths.js'
import {historyOf,currentPlayer} from './game-save.js?v=516'
import {S,esc,api,modal,sheet,list,link,toast,safe,blobDownload} from './ui.js'
import {go,staff,menuName,hints40,cfg} from './edition.js'
const $=(q,r=document)=>r.querySelector(q)
const fields=[
 ['six/panel/sms','gateway','账号与验证 · 手机验证码 / 短信服务商 / SMS'],
 ['six/panel','social','账号与验证 · 开放快捷登录'],
 ['users','query','用户与权限 · 普通测试账号'],
 ['pulse','to','邮件提醒 · 收件人、事件和频率'],
 ['lab40','clock','时钟 · 显示方式 / clock / sz / shizhong'],
 ['lab40','clockPlace','时钟 · 显示位置'],['lab40','dialStyle','时钟 · 表盘样式'],
 ['lab40','serverZone','时钟 · 服务器时间'],['lab40','zoneCustom','时钟 · 自定义时区'],
 ['lab40','hand','时钟 · 秒针颜色'],['lab40','clockPhone','时钟 · 手机独立设置'],
 ['lab40','mobileOS','桌面小组件 · 时钟与布局'],['lab40','chat','聊天中心 · QQ / 微信外观'],
 ['admin/appearance','giftRate','节日特效 · 随机彩蛋 礼物'],['admin/appearance','tapStyle','点击特效 · 涟漪 碎星 爱心'],['lab40','dialTone','时钟 · 按时间切换深色浅色'],['mailadmin','codeStyle','验证码 · 字符 位数'],['admin/messages','reviewMode','AI 审核'],['lab40','pet','浮屏小宠物'],['lab40','title','活动入口'],['lab40','menu','三条杠菜单'],
 ['auth40','client','第三方授权 · Google 谷歌登录'],['auth40','enabled','Google 授权开关'],
 ['draw40','preset5','预设字体 · 运行时间同款'],['draw40','font','上传字体'],
 ['admin/appearance','startAt37','时钟 · 建站日期与运行时间格式'],['admin/appearance','holiday','节日效果'],
 ['publish','title','博客 · 文章发布'],['publish','subtitle','发布 · 摘要'],['publish','cover','发布 · 封面']
]
const local=(name,def=[])=>{try{return JSON.parse(localStorage[name]||'null')||def}catch{return def}}
function save(name,data){if(localStorage.esPrivate!=='1')try{localStorage[name]=JSON.stringify(data)}catch{}}
function focusField(name){
 const el=document.getElementsByName(name)[0]
 if(!el)return false
 for(let p=el;p;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true
 el.scrollIntoView({block:'center'});el.focus({preventScroll:true})
 el.animate([{outline:'3px solid #1eba92'},{outline:'3px solid transparent'}],{duration:1800})
 return true
}
function searchPanel(el){
 const records=fields.concat(Object.entries(staff).flatMap(([cat,paths])=>paths.map(k=>[k,'',cat+' / '+menuName(k)])))
 const terms=records.map(([k,name,label])=>(label+' '+(hints40[k]||'')+' '+k+' '+name).toLowerCase())
 const input=$('input',el)
 const results=document.createElement('div')
 input.parentNode.after(results)
 const groups=$('.pair40',el)
 const paint=()=>{
   if(!el.isConnected)return
   let word=input.value.trim().toLowerCase()
   let pins=local('pins5'),recent=local('history5')
   if(localStorage.esPrivate==='1'){pins=[];recent=[]}
   groups.hidden=!!word
   results.innerHTML=records.map(([k,name,label],i)=>({k,name,label,i,key:k+'#'+name})).filter(o=>word?word.split(/\s+/).every(v=>terms[o.i].includes(v)):pins.includes(o.key)||recent.includes(o.key)).sort((a,b)=>Number(pins.includes(b.key))-Number(pins.includes(a.key))||pins.indexOf(a.key)-pins.indexOf(b.key)||recent.indexOf(a.key)-recent.indexOf(b.key)).map(({k,label,i,key})=>'<div class="hit5" data-key="'+key+'" draggable="'+pins.includes(key)+'"><a href="#'+k+'" data-ref="'+i+'">'+esc(label)+'</a><button type="button" data-pin="'+key+'" aria-label="收藏此项">'+(pins.includes(key)?'★':'☆')+'</button></div>').join('')||(word?'<p>没有匹配结果</p>':'')
   if(!word&&recent.length)results.insertAdjacentHTML('beforeend','<button class="soft" type="button" data-clear5>清空最近访问</button>')
 }
 let moving
 results.ondragstart=e=>{moving=e.target.closest('[draggable=true]')?.dataset.key;if(moving)e.dataTransfer.setData('text/plain',moving)}
 results.ondragover=e=>{if(moving)e.preventDefault()}
 results.ondrop=e=>{
   if(!moving)return
   e.preventDefault()
   const dest=e.target.closest('[data-key]')?.dataset.key
   const pins=local('pins5'),i=pins.indexOf(moving),j=pins.indexOf(dest)
   if(i!==-1&&j!==-1){pins.splice(i,1);pins.splice(j,0,moving);save('pins5',pins);paint()}
   moving=null
 }
 results.ondragend=()=>moving=null
 input.oninput=paint
 results.onclick=e=>{
   if(e.target.hasAttribute('data-clear5')){localStorage.removeItem('history5');paint();return}
   const p=e.target.dataset.pin
   if(p){const pins=local('pins5');save('pins5',pins.includes(p)?pins.filter(v=>v!==p):[p,...pins]);paint();return}
   const rec=records[e.target.dataset.ref]
   if(!rec)return
   const [k,n]=rec,key=k+'#'+n
   if(n){S.focus5=[k,n];if(location.hash==='#'+k){focusField(n);S.focus5=null}}
   save('history5',[key,...local('history5').filter(v=>v!==key)].slice(0,6))
   if(sheet.open)sheet.close()
 }
 paint()
 input.onfocus=async()=>{
   input.onfocus=null
   const {pinyin}=await import('./vendor/pinyin.js')
   terms.forEach((t,i)=>{const zh=t.replace(/[^\u4e00-\u9fa5]/g,'')
     const syllables=pinyin(zh,{toneType:'none',type:'array'})
     terms[i]+=' '+syllables.join('')+' '+syllables.map(w=>w[0]).join('')})
   paint()
 }
}
function openSettings(){
   modal('查找设置','<div class="seek40"><input class="entry" type="search" placeholder="搜索功能、拼音或具体开关" aria-label="查找设置"></div><div class="pair40"></div>')
   searchPanel(sheet);$('input',sheet).focus()
}
document.addEventListener('keydown',e=>{
 if(S.admin&&S.page!=='home'&&(e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'&&!e.isComposing&&!sheet.open&&!e.target.closest('input,textarea,[contenteditable=true]')){
   e.preventDefault()
   openSettings()
 }
})
async function leaderboard(bar){
 const panel=document.createElement('section')
 panel.className='box stack leader5'
 panel.innerHTML='<div class="spread"><h2>游玩次数榜</h2>'+go('rank','完整榜单')+'</div><div class="flow">'+['今日','近七日','累计'].map((t,i)=>'<button class="soft" data-span="'+i+'">'+t+'</button>').join('')+'</div><ol></ol>'
 bar.before(panel)
 const section=document.createElement('section')
 section.className='box stack resume514'
 const showRecent=(remote=[])=>{
   const byId=new Map(remote.map(v=>[v.id,v]))
   const recent=list('games').map(g=>{
     const h=historyOf(g),cloud=byId.get(g.id)
     const text=h.dirty?'本机待同步':cloud&&(!h.at||cloud.rev>h.rev)?'云端存档':cloud?'已同步':h.label
     return {g,at:Math.max(h.at||0,cloud?.at||0),text,plays:h.plays}
   }).filter(h=>h.at).sort((a,b)=>b.at-a.at).slice(0,6)
   if(!recent.length){section.remove();return}
   section.innerHTML='<h2>最近游玩</h2>'+recent.map(({g,at,text,plays})=>'<a class="soft" href="/play.html?id='+encodeURIComponent(g.id)+'"><b>'+esc(g.title)+'</b><small>'+esc(text||'最近打开')+' · '+new Date(at).toLocaleDateString()+(plays?' · 本机 '+Number(plays)+' 次':'')+'</small></a>').join('')
   panel.before(section)
 }
 if(localStorage.esPrivate!=='1'){
   showRecent()
   if(currentPlayer())api('game-state?list=1').then(d=>{
     if(d.player===currentPlayer()&&localStorage.esPrivate!=='1'&&panel.isConnected)showRecent(d.saves)
   }).catch(()=>{})
 }
 let latest=0
 const paint=async n=>{
   const run=++latest
   const dest=$('ol',panel)
   dest.textContent='正在读取游玩记录…'
   try{
     const stats=await api('next/rank')
     if(run!==latest)return
     const counts=new Map(stats.map(x=>[x.id,x[['today','week','total'][n]]]))
     const top=list('games').map(x=>({...x,n:counts.get(x.id)||0})).sort((a,b)=>b.n-a.n).slice(0,5)
     dest.innerHTML=top.map((x,i)=>'<li><a href="'+esc(cleanPath('item/'+x.id,x))+'"><b>0'+(i+1)+'</b><span>'+esc(x.title)+'</span><strong>'+x.n+' 次</strong></a></li>').join('')||'暂时没有公开游戏'
     panel.querySelectorAll('button').forEach((b,j)=>b.className=j===n?'primary':'soft')
   }catch{if(run===latest)dest.textContent='暂时无法获取数据，点击时间范围重试'}
 }
 panel.onclick=e=>{if(e.target.dataset.span)paint(+e.target.dataset.span)}
 paint(1)
}
async function poster(x){
 const canvas=document.createElement('canvas'),g=canvas.getContext('2d')
 canvas.width=960;canvas.height=1320
 modal('分享海报','<div class="stack"><div id="post5"></div><button class="primary" disabled>保存海报</button></div>')
 const target=$('#post5'),saveButton=target.nextElementSibling
 target.append(canvas)
 const grad=g.createLinearGradient(0,0,960,1320)
 grad.addColorStop(0,'#1f4264');grad.addColorStop(.5,'#122337');grad.addColorStop(1,'#13202a')
 g.fillStyle=grad;g.fillRect(0,0,960,1320)
 g.save();g.beginPath();g.roundRect(52,54,856,528,36);g.clip()
 g.fillStyle='#24685d';g.fillRect(50,50,860,540)
 for(let j=0;j<15;j++){g.strokeStyle='#94e8db66';g.lineWidth=3;g.beginPath();g.arc(680,440,80+34*j,0,Math.PI*2);g.stroke()}
 g.font='bold 90px system-ui';g.fillStyle='white';g.fillText('Eugene Du.',110,344)
 try{
   if(x.cover&&new URL(x.cover,location.href).origin===location.origin){
     const img=new Image();img.src=safe(x.cover);await img.decode()
     const r=Math.max(856/img.width,528/img.height)
     g.drawImage(img,480-img.width*r/2,318-img.height*r/2,img.width*r,img.height*r)
   }
 }catch{}
 g.restore()
 g.fillStyle='#70ebc3';g.font='bold 32px system-ui';g.fillText(namesafe(x.type),68,666)
 function namesafe(t){return menuName(t)||'精选内容'}
 g.fillStyle='white';g.font='bold 58px system-ui'
 let text='',rows=[]
 for(const ch of x.title){if(g.measureText(text+ch).width>820){rows.push(text);text=''}text+=ch}
 rows.push(text)
 rows.slice(0,3).forEach((line,i)=>g.fillText(line+(i===2&&rows.length>3?'…':''),68,762+i*78,820))
 const q=document.createElement('canvas')
 ;(await import('./qr.js')).default(q,location.origin+(cleanPath('item/'+x.id,x)||'/#item/'+x.id))
 g.imageSmoothingEnabled=false;g.drawImage(q,624,980,274,274)
 g.font='bold 44px NunitoClock,system-ui';g.fillText(S.c.brand||'Eugene Du.',68,1095,510)
 g.fillStyle='#ceddeb';g.font='28px system-ui';g.fillText('扫码查看完整内容',68,1175)
 saveButton.disabled=false
 saveButton.onclick=()=>canvas.toBlob(b=>blobDownload(b,x.title+'.png'))
}
function pet(){
 const el=document.createElement('button'),img=new Image()
 el.type='button';el.className='pet5';el.classList.toggle('tiny63',localStorage.petSize63==='small')
 el.setAttribute('aria-label','小狗，轻触互动，长按进入小狗之家，双击收起，拖动换边')
 const path='/pet/puppy/'+({winter:'winter',christmas:'winter',spring:'spring',autumn:'autumn',moon:'autumn',newyear:'newyear',lantern:'newyear',fireworks:'newyear'}[document.body.dataset.season5]||'daily')
 img.alt='';img.src=path+'0.webp';img.draggable=false
 el.append(img);document.body.append(el)
 const dock=(left,y)=>{
   el.classList.toggle('left5',!!left)
   if(Number.isFinite(y))el.style.insetBlockStart='clamp(56px,'+Math.round(y)+'px,calc(100dvh - '+(left?112:190)+'px - var(--hippo)))'
   if(Number.isFinite(y))el.style.bottom='auto'
 }
 const pos=local('hippoDock5',{})
 if(Number.isFinite(pos.x)){el.style.left='clamp(4px,'+pos.x+'%,calc(100vw - var(--hippo) - 4px))';el.style.right='auto'}
 dock(pos.left,pos.y)
 let timer,drag,moved,reset,hold
 const wake=()=>{
   clearTimeout(timer);if(el.classList.contains('sleep5'))img.src=path+'0.webp';el.classList.remove('sleep5')
   timer=setTimeout(()=>{if(el.isConnected&&!drag&&!el.matches(':focus-visible')){el.classList.add('sleep5');img.src=path+'2.webp'}},5200)
 }
 wake();el.onpointerenter=el.onfocus=el.onblur=wake
 el.onpointerdown=e=>{
   if(!e.isPrimary)return
   wake();el.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY];moved=false
   clearTimeout(hold)
   hold=setTimeout(()=>{if(drag&&!moved&&el.isConnected){drag=null;location.hash='puppy'}},680)
 }
 el.onpointermove=e=>{
   if(!drag||!e.isPrimary)return
   if(Math.hypot(e.clientX-drag[0],e.clientY-drag[1])>6)moved=true
   if(moved){
     el.style.left=Math.max(4,Math.min(innerWidth-el.offsetWidth-4,e.clientX-el.offsetWidth/2))+'px'
     el.style.right='auto'
     dock(e.clientX<innerWidth/2,e.clientY-el.offsetHeight/2)
   }
 }
 el.onpointerup=e=>{
   clearTimeout(hold)
   if(moved&&drag)save('hippoDock5',{x:parseFloat(el.style.left)/innerWidth*100,left:e.clientX<innerWidth/2,y:e.clientY-el.offsetHeight/2})
   drag=null;wake()
 }
 el.onpointercancel=()=>{drag=null;wake()}
 el.onclick=e=>{
   if(moved&&e.detail)return
   wake();clearTimeout(reset);img.src=path+'1.webp'
   reset=setTimeout(()=>img.src=path+'0.webp',1350)
   if(!matchMedia('(prefers-reduced-motion: reduce)').matches&&localStorage.still40!=='yes'){
     img.animate([{transform:'scale(1.06,.94)'},{transform:'translateY(-18%) rotate(-9deg)'},{transform:'rotate(6deg)'},{transform:'none'}],{duration:540})
   }
 }
 el.ondblclick=()=>{el.remove();sessionStorage.hidePet5='1'}
}
export function refresh(k,id){
 if(!S.gate||S.admin)import('./six.js').then(m=>m.hooks(k,id)).catch(e=>console.warn(e.message))
 document.querySelectorAll('.pet5,.release5').forEach(e=>e.remove())
 if(window!==window.parent||S.gate&&!S.admin)return
 const bar=$('#short40')
 if(k==='item'){
   const fw=S.c.items.find(x=>x.id===id&&x.type==='firmware')
   if(fw&&fw.model5){const section=document.createElement('section');section.className='box stack';section.innerHTML='<h2>固件与兼容性</h2><p>'+esc([fw.model5,fw.hw5,fw.channel5].join(' · '))+'</p><h3>升级步骤</h3><p class="copy">'+esc(fw.steps5)+'</p><h3>回退说明</h3><p class="copy">'+esc(fw.rollback5)+'</p>'+list('firmware').filter(x=>x.id!==id&&x.model5===fw.model5).map(x=>go('item/'+x.id,x.title+' '+x.version)).join('');($('#app main')||$('#app')).append(section)}
 }
 if(bar&&k==='admin'&&S.admin&&$('.pair40',bar))searchPanel(bar)
 if(S.admin&&Object.values(staff).flat().includes(k)){
   const dest=bar||$('#app .section-title')
   if(dest&&!$('.findSetting5',dest)){
     const b=document.createElement('button')
     b.className='soft findSetting5';b.type='button'
     b.textContent='查找设置'+(innerWidth>800?'　Ctrl / ⌘ K':'')
     b.onclick=openSettings
     dest.prepend(b)
   }
 }
 if(S.focus5&&S.focus5[0].split('/')[0]===k){focusField(S.focus5[1]);S.focus5=null}
 const entry={games:'games61',firmware:'maker',hardware:'maker',tools:'plus',kits:'plus',account:'garden',assistant:'copilot',updates:'years',six:id==='community'?'club':id==='me'?'garden':''}[k]
 if(entry&&$('#app .section-title'))$('#app .section-title').insertAdjacentHTML('afterend','<div class="flow">'+go(entry)+'</div>')
 if(k==='games')leaderboard(bar||$('#app main')?.firstElementChild||$('#app'))
 if(k==='item'){
   const x=S.c.items.find(v=>v.id===id)
   if(x&&!x.draft&&!x.trash&&!x.password){
     const b=document.createElement('button')
     b.className='soft';b.textContent='分享海报';b.onclick=()=>poster(x).catch(e=>toast(e.message))
     ;($('#app main')||$('#app')).append(b)
   }
 }
 if(!['desk','play','messages','rooms','admin','account','publish','studio','assistant'].includes(k)){
   const footer=document.createElement('footer')
   footer.className='release5'
   footer.innerHTML=go('atlas','全部功能')+go('six/connect/sms',S.member?'绑定手机':'手机验证码登录')+go('puppy')+go('garden')+go('journal5','更新记录')+go('videos')+go('cabinet5')
   ;($('#app main')||$('#app')).append(footer)
   if(!['summary63','personal63','seo','puppy','account','atlas','six','ops61','users','garden','plus','maker','copilot'].includes(k)&&cfg().hippo5!==false&&!sessionStorage.hidePet5&&localStorage.dogHide61!=='yes')pet()
 }
}
