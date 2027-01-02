import {$,$$,S,esc,api,names,link,field,select,toast,merge,date,copy,safe,external,fileUrl,size,blobDownload,modal,sheet,list,on} from './ui.js'
import {kitName} from './tool-list.js'
import {challenges} from './pages.js'
import {en,translated} from './languages.js'
import {markdown} from './rich.js'
export const kinds=['experiments','hardware','models','firmware','moments','updates','roadmap']
export const b=(id,label,c='soft')=>`<button type=button class="${c}" data-do="${esc(id)}">${esc(label)}</button>`
export const row=(html)=>'<div class="flow">'+html+'</div>'
export const box=(html)=>'<section class="box stack vbox">'+html+'</section>'
export const form=(html,title='保存')=>`<form class="stack vform">${html}<button class="primary" type=submit>${esc(title)}</button><small role=status></small></form>`
export const values=f=>Object.fromEntries(new FormData(f))
export const saveFile=(text,name)=>blobDownload(new Blob([text],{type:'text/plain'}),name)
export const dashboard=(k='files')=>api('admin/dashboard?section='+k)
export function bind(el,fn){
 el.onclick=async e=>{
  const button=e.target.closest('[data-do]')
  if(!button||button.disabled)return
  button.disabled=true
  try{const [act,id]=button.dataset.do.split(':');await fn(act,id,button)}
  catch(e){toast(e.message)}finally{button.disabled=false}
 }
}
export function submit(el,fn){
 const f=el.matches('form')?el:$('form',el)
 f.onsubmit=async e=>{
   e.preventDefault();e.stopPropagation()
   const button=$('button[type=submit]',f),status=$('[role=status]',f)
   if(button.disabled)return
   button.disabled=true;status.textContent='处理中…'
   try{await fn(values(f),f);status.textContent='已完成'}
   catch(e){status.textContent=e.message;toast(e.message);if(window.turnstile&&$('.turn',f))window.turnstile.reset($('.turn',f))}
   finally{button.disabled=false}
 }
 return f
}
export async function storeSite(site,c){
 const r=await api('admin/save',{id:'site',rev:site.rev,data:c})
 site.rev=S.rev=r.rev;site.data=c;S.c=structuredClone(c);S.c.items=S.c.items.filter(x=>!x.draft&&(!x.publishAt||x.publishAt<=Date.now())&&(!x.endAt||x.endAt>Date.now()))
 S.apply()
}
export async function addItem(x){
 const {site}=await dashboard('content'),c=merge(site.data)
 x.id ||= crypto.randomUUID()
 x.updated=Date.now()
 c.items.unshift(x);await storeSite(site,c)
 return x.id
}
const adminPages=['control','users','mailadmin','layout','library','storage','records','languages','shares','cost','backup','publish','posts','journal','clone']
const tabs=keys=>row(keys.filter(on).map(k=>link(k,names[k],S.page===k?'primary':'soft')).join(''))
import {locales as languages} from './locale6.js'
export async function route(k,id,wrap){
 if(adminPages.includes(k)&&!S.admin)return wrap(names[k],link('admin','管理登录','primary'))
 const nav=['layout','publish','users','mailadmin'].includes(k)?'':adminPages.includes(k)?'<div class="adminStrip4">'+tabs([...adminPages,'admin'])+'</div>':kinds.includes(k)||k==='timeline'?tabs([...kinds,'timeline']):''
 const tool=k==='kits'&&kitName(id)
 wrap(tool||names[k]||'分享',`<div class="stack v3">${nav}<div id="portal" class="stack"></div></div>`,tool?'tools':'home')
 const root=$('#portal')
 const activeTab=$('.adminStrip4 .primary')
 if(activeTab)activeTab.parentElement.scrollLeft=activeTab.offsetLeft-activeTab.parentElement.offsetLeft-12
 if(['mine','messages','rooms','clone','posts','publish','kits','journal','cost','backup'].includes(k))return (await import('./space4.js')).openSection(root,k,id)
 if(k==='gallery')return (await import('./gallery.js')).gallery(root,id)
 if(['account','member','users','mailadmin'].includes(k))return (await import('./accounts.js')).accountPage(root,k,id)
 if(k==='layout')return (await import('./layout-editor.js')).editor(root)
 if(k==='preferences'){
  root.innerHTML=row(link('personal63','自定义首页与导航','soft')+link('account','账号与设备','soft'))+box(form(select('网络模式','light',localStorage.light63||'auto',{auto:'自动识别省流模式',on:'弱网 · 简化动效和图片',off:'标准'})+select('首页版本 · 此设备','homeVersion',localStorage.esHomeVersion||'',{'':'跟随站点',new:'新版首页 · 功能直达',original:'原版首页 · 恢复原布局'})+(S.admin?link('layout','首页编辑器 · Beta','soft'):'')+select('语言','language',localStorage.esLang||'zh-CN',languages)+select('启动动画','intro',localStorage.fastIntro==='1'?'off':localStorage.introMode||'auto',{auto:'默认 · 直接显示主页首屏',compact:'精简版 · 快速签名',session:'完整版 · 每次会话',day:'完整版 · 每天一次',always:'完整版 · 每次访问',off:'不播放'})+select('播放速度','speed',localStorage.introSpeed||'1',{'0.75':'0.75×','1':'1×','1.25':'1.25×','1.5':'1.5×'})+select('首页模板','layout',localStorage.esHome||'',{'':'站点默认',B1:'B1',B2:'B2',B3:'B3',M:'独立杂志'})+b('replay','重播动画'),'应用'))
  const save=d=>{localStorage.light63=d.light;localStorage.esHomeVersion=d.homeVersion;localStorage.esLang=d.language;localStorage.introMode=d.intro==='auto'?'':d.intro;localStorage.introSpeed=d.speed;localStorage.fastIntro=d.intro==='off'?'1':'0';if(S.c.visitor)localStorage.esHome=d.layout}
  if(!S.c.visitor)$('[name=layout]').closest('label').hidden=true
  submit(root,d=>{save(d);location.reload()})
  bind(root,()=>{save(values($('form',root)));sessionStorage.replay='1';location.reload()})
 }else if(k==='studio'||k==='workshop')await (await import('./studio3.js')).studio(root,k==='workshop')
 else if(k==='shares'||k==='storage'||k==='share')await (await import('./sharing.js')).sharing(root,k,id)
 else if(k==='library')await library(root,id)
 else if(k==='languages')await translations(root)
 else if(k==='control'||k==='records')await management(root,k)
 else if(k==='diagnose')await diagnostics(root)
 else if(k==='report'){
   root.innerHTML=box(form(field('问题页面','page',id||'home')+field('问题描述','body','','area','required maxlength=1100')+'<small>仅管理员可见。请勿填写密码和个人敏感信息。</small>'+(S.admin?'':'<div class="turn"></div>'),'提交'))
   challenges()
   submit(root,async d=>{await api('v3/report',{...d,token:d['cf-turnstile-response']});root.textContent='谢谢，问题已提交。'})
 }else{
   const items=(k==='timeline'?S.c.items.filter(x=>on(x.type)):list(k)).map(translated).sort((a,b)=>(b.updated||0)-(a.updated||0))
   root.innerHTML=(S.admin?row(link('library/'+k,'管理内容','soft')):'')+(k==='updates'?box('<small>2027.01.02　/　v6.3.0_Beta_Ultra</small><h2>个性化、站长总览与 3D 小狗</h2><p>自定义首页与底栏，恢复历史头像，跨设备保存成长和偏好。新增收录趋势、图片地图和弱网模式。</p><small>2027.01.01　/　v6.2.0_Beta_Ultra</small><h2>手机启动动画与搜索管理</h2><p>启动动画跟随可见区域调整，公开页面新增操作提示和相关推荐。搜索管理中心支持双平台巡检、限流重试和邮件提醒。</p><small>2027.01.01　/　v6.1.1_Beta_Ultra</small><h2>用户头像与聊天表情</h2><p>未设置头像时显示昵称首字。账号、会员和个性主页同步显示所选图案、上传图片、小狗预设或 Google 头像。聊天室、AI 消息、好友私聊新增星球表情。</p><small>2026.12.31　/　v6.1.0_Beta_Ultra</small><h2>小狗之家、个性化主页与创客中心</h2><p>从全站入口查找手机验证码、个性主页和工具。体验白色绒毛小狗、游戏挑战、创客中心与桌面同步。优化手机启动画面、账号导航和邮件提醒。</p><small>2026.12.31　/　v5.1.7_Ultra</small><h2>阅读、创作与个人桌面</h2><p>新增文章朗读和批注、视频库、知识库权限、游戏次数榜和虚拟桌面。搜索管理中心分开显示来源、抓取与无效请求。</p><small>2026.12.29　/　v4.0.0_Alpha_Ultra</small><h2>个人空间与创作工具</h2><p>首屏加入本地与服务器时钟，桌面和导航适配不同设备。纪念册可先看模板再添加照片，文章与固件共用发布中心。</p><small>2026.12.29　/　3.7.0</small><h2>分类首页与快速定位</h2><p>向下浏览博客、游戏、作品和工具。使用左侧短线切换栏目，手机可按住滑动选择。公告提醒由站点统一管理。</p><small>2026.12.28　/　3.5.0</small><h2>搜索与分享</h2><p>公开内容与在线工具有了独立网址。新增搜索管理、分享封面和收录控制，统一菜单图标，并支持首屏拨号。</p><small>2026.12.28　/　3.4.3</small><h2>邮件中心</h2><p>更新账号邮件样式和验证码提示，新增公告订阅、分组发送和定时任务。</p><small>2026.12.28　/　3.4.2</small><h2>游戏帧率和杂志首屏</h2><p>在游戏右下角可选择原帧率、30 或 20 FPS。首屏联系方式沿用杂志样式，支持跟随外观、浅色、暗色与纯黑。</p><small>2026.12.28　/　3.4.1</small><h2>手写首屏与登录切换</h2><p>向下滑动即可浏览主页。管理员可在资料与首屏中预览、更换 Logo 或关闭首屏。用户登录页新增管理员登录入口。</p><small>2026.12.28　/　3.4.0</small><h2>首页登录、公共图床与工具箱</h2><p>各版首页右上角可登录。图床支持批量发布照片、滑动浏览和复制直链。十项实用工具可从工具箱直接打开。导入单个 HTML 游戏时可预览截图作为封面。</p>'+row(link('gallery','公共图床','soft')+link('tools','工具箱','soft')))+box('<small>2026.12.28　/　3.3.0</small><h2>统一账号与个人中心</h2><p>支持用户名注册和邮箱验证。登录后可管理资料、设备和云端副本。管理员可配置发信服务和人机验证。</p>'+link('account','打开个人中心','soft'))+box('<small>2026.12.28　/　3.2.0</small><h2>首页功能直达</h2><p>新版首页提供常用功能和分类导航。偏好设置可切换原版。站主可以使用首页编辑器 Beta 分别调整手机和电脑布局。</p>')+box('<small>2026.12.28　/　3.1.1</small><h2>聊天与桌面</h2><p>修复连续问答与异常网页提示。桌面支持明暗切换，补齐功能图标，杂志首页增加 AI 入口。</p>')+box('<small>2026.12.27　/　3.1.0</small><h2>消息与创作</h2><p>新增消息、公共聊天室、个人中心、文章编辑和费用控制。搜索支持拼音与网页直达。</p>')+box('<small>2026.12.26　/　3.0.1</small><h2>启动动画兼容性</h2><p>修复低帧率时签名长时间停留的问题。切回前台后继续播放，完整字标出现后再淡出。</p>')+box('<small>2026.12.26　/　3.0.0</small><h2>创作与分享</h2><p>新增创作台、独立分享链接、文件收集和网站诊断。改进启动签名，新增语言和播放偏好。</p>'):'')+(k==='roadmap'?'<small>计划中的功能和进度由站主维护</small>':'')+
    (items.length?`<div class="${k==='timeline'?'timeline37':'vgrid'}">${items.map(x=>link('item/'+x.id,`<small>${esc([names[x.type],x.version,x.updated&&date(x.updated)].filter(Boolean).join(' · '))}</small>${safe(x.cover)?'<img class="vcov" src="'+esc(safe(x.cover))+'" alt="">':''}<h2>${esc(x.title)}</h2><p>${esc(x.subtitle||x.body?.slice(0,100))}</p>${progress(x)}`,'box stack vbox')).join('')}</div>`:k==='updates'?'':'<p class="empty">暂无内容</p>')
 }
}
const progress=x=>['experiments','roadmap'].includes(x.type)?`<progress max="100" value="${+x.progress||0}"></progress><small>${+x.progress||0}%</small>`:''
export async function detail(a,wrap){
 const x=translated(a)
 const past=list(x.type).filter(v=>v.id!==x.id&&v.platform&&v.platform===x.platform)
 wrap(x.title,`<div class="stack textbody v3">${box(`<small>${esc([x.platform,x.version,x.updated&&date(x.updated)].filter(Boolean).join(' · '))}</small><p>${esc(x.subtitle)}</p>${x.type==='moments'?(safe(x.cover)?'<img class="vcov" alt="" src="'+esc(safe(x.cover))+'">':'')+(safe(x.momentVideo)?'<video controls playsinline preload="metadata" style="width:100%;max-height:65dvh" src="'+esc(safe(x.momentVideo))+'"></video>':''):''}${progress(x)}${x.type==='models'&&x.download?'<div id="model3"></div>':''}<div id="prose"></div>${x.sha?'<small>SHA-256　'+esc(x.sha)+'</small>':''}${row((x.url?external(x.url,'查看详情'):'')+(x.download?external(x.download,'下载文件'):'')+(S.admin?link((['firmware','updates','notice','blog'].includes(x.type)?'publish/':'library/')+x.id,'编辑','soft'):''))}`)}${past.length?box('<h3>相关版本</h3>'+past.map(y=>link('item/'+y.id,esc(y.title+' '+(y.version||'')))).join('')):''}</div>`,x.type)
 markdown($('#prose'),x.body||'')
 if($('#model3'))(await import('./model.js')).viewer($('#model3'),x)
}
export async function digest(file){
 return [...new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer()))].map(x=>x.toString(16).padStart(2,'0')).join('')
}
async function library(root,id){
 const {site}=await dashboard('content'),c=merge(site.data)
 const categories=Object.fromEntries([...kinds,'works','blog','notice'].map(k=>[k,names[k]]))
 const items=()=>c.items.filter(x=>Object.hasOwn(categories,x.type))
 function show(){
  root.innerHTML=box(row(b('new','新建','primary')+b('github','从 GitHub 起草日志')+b('batch','发布选中草稿')+link('studio','AI 创作台','soft'))+items().map(x=>`<div class="spread"><label><input type=checkbox value="${x.id}" ${x.draft?'':'disabled'}> ${esc(x.title)} · ${names[x.type]} ${x.draft?'草稿':''}</label>${b('edit:'+x.id,'编辑')}</div>`).join(''))
 }
 function edit(x={}){
   root.innerHTML=box(form(select('栏目','type',x.type||'moments',categories)+field('标题','title',x.title,'text','required')+field('简介','subtitle',x.subtitle)+field('正文','body',x.body,'area','rows=9')+row(b('preview','Markdown 预览')+b('back','返回'))+'<div id="bodyPreview"></div>'+select('状态','state',x.draft===false?'live':'draft',{draft:'草稿',live:'公开'})+'<details open><summary>版本与资源</summary>'+field('硬件 / 型号','platform',x.platform)+field('版本','version',x.version)+field('进度 %','progress',x.progress||0,'number','min=0 max=100')+field('封面 URL','cover',x.cover)+field('动态视频 · MP4 / WebM 地址','momentVideo',x.momentVideo,'url')+field('相关链接','url',x.url)+field('下载地址','download',x.download)+field('公开附件 · 固件或 STL / OBJ / GLB','asset','','file')+'</details>'))
   submit(root,async(d,f)=>{
    const {asset,state,...props}=d
    const next={...x,...props,draft:state!=='live',updated:Date.now()}
    if(asset.size){
     if(asset.size>90000000)throw Error('请使用网盘上传大附件')
     if(!confirm('这个附件将独立公开，包括文章为草稿时。确认上传？'))return
     const {upload}=await import('./importer.js')
     next.sha=await digest(asset)
     next.download=fileUrl(await upload(asset,{access:'public',folder:names[d.type]}));next.filename=asset.name
    }else if(next.download!==x.download){delete next.sha;delete next.filename}
    const data=structuredClone(c)
    if(!x.id){next.id=crypto.randomUUID();data.items.unshift(next)}
    else data.items[data.items.findIndex(y=>y.id===x.id)]=next
    await storeSite(site,data);Object.assign(c,data);show();toast('已保存')
   })
 }
 bind(root,async(a,key)=>{
   if(a==='new')edit()
   if(a==='back')show()
   if(a==='preview')await markdown($('#bodyPreview'),$('[name=body]',root).value)
   if(a==='edit')edit(items().find(x=>x.id===key))
   if(a==='github'){
    const r=await api('admin/system?check=1')
    if(!r.latest)throw Error(r.gitError||'仓库暂时不可用')
    edit({type:'updates',title:'版本更新 '+r.latest.slice(0,7),body:r.summary,version:r.latest.slice(0,7)})
   }
   if(a==='batch'){
    const ids=$$('input:checked',root).map(x=>x.value)
    if(!ids.length||!confirm('公开选中的 '+ids.length+' 条草稿？'))return
    const data=structuredClone(c)
    data.items.forEach(x=>{if(ids.includes(x.id))x.draft=false})
    await storeSite(site,data);Object.assign(c,data);show()
   }
 })
 const target=items().find(x=>x.id===id)
 if(target||kinds.includes(id))edit(target||{type:id})
 else show()
}
async function translations(root){
 const {site}=await dashboard('content'),c=merge(site.data)
 root.innerHTML=box(form(select('语言','language','en',{en:'English','zh-TW':'繁體中文'})+select('内容','item','',{'':'界面词典',...Object.fromEntries(c.items.map(x=>[x.id,x.title]))})+'<small id="coverage"></small>'+field('翻译 JSON · 保留左侧原文或字段名','words','','area','rows=12')+row(b('translate','AI 翻译')+b('export','导出'))+field('导入 JSON','import','','file')))
 const f=submit(root,async d=>{
   const obj=JSON.parse(d.words)
   if(!obj||Array.isArray(obj)||typeof obj!=='object'||Object.values(obj).some(x=>typeof x!=='string'))throw Error('仅支持文字词典')
   if(d.item){
    const x=c.items.find(x=>x.id===d.item)
    x.i18n??={};x.i18n[d.language]=Object.fromEntries(['title','subtitle','body'].filter(k=>obj[k]).map(k=>[k,obj[k]]))
   }else{c.words??={};c.words[d.language]=obj}
   await storeSite(site,c);toast('已保存，刷新后生效');load()
 })
 const el=f.elements
 function load(){
  const l=el.language.value,x=c.items.find(x=>x.id===el.item.value)
  el.words.value=JSON.stringify(x?x.i18n?.[l]||{title:x.title,subtitle:x.subtitle,body:x.body}:c.words?.[l]|| (l==='en'?en:{}),null,2)
  $('#coverage').textContent='已译内容 '+c.items.filter(x=>x.i18n?.[l]?.title).length+' / '+c.items.length
 }
 el.language.onchange=el.item.onchange=load;load()
 el.import.onchange=async()=>el.words.value=await el.import.files[0].text()
 bind(root,async a=>{
  if(a==='export')return saveFile(el.words.value,'translations.json')
  const {ask}=await import('./studio3.js')
  el.words.value=(await ask('请将以下 JSON 值翻译成 '+el.language.value+'。保留所有键，仅输出 JSON。\n'+el.words.value)).replace(/^```\w*|```$/gm,'').trim()
 })
}
async function management(root,k){
 if(k==='records'){
  const logs=await api('v3/log')
  root.innerHTML=box(row(b('export','导出')+'<small>保留最近 90 天，显示最新 500 条</small>')+logs.map(x=>`<p>${esc(new Date(x.at).toLocaleString())} · ${esc(x.kind)} · ${esc(x.info||x.target)}</p>`).join(''))
  bind(root,()=>saveFile(JSON.stringify(logs,null,2),'activity.json'));return
 }
 const [{site,used,traffic},tasks]=await Promise.all([dashboard('overview'),api('v3/tasks')]),c=merge(site.data)
 const cards={content:'内容',r2:'网盘',visits:'访问统计'}
 const draw=()=>{
 root.innerHTML=tabs(['studio','diagnose','preferences'])+'<div class="vgrid">'+Object.entries(cards).filter(([k])=>!c.hideCards?.includes(k)).map(([k,v])=>box('<small>'+v+'</small><h2>'+({content:c.items.length+' 项 · '+c.items.filter(x=>x.draft).length+' 草稿',r2:size(used)+' / 9 GB',visits:traffic.filter(x=>x.item.startsWith('visit:')).reduce((n,x)=>n+x.n,0)+' 次'}[k])+'</h2>')).join('')+'</div>'+box(form(field('全站维护提示 · 留空正常开放','maintenance',c.maintenance)+field('页脚文字','footerNote',c.footerNote)+link('friendAdmin','管理友情链接','soft')+field('品牌图标 URL','symbol',c.symbol)+row(Object.entries(cards).map(([k,v])=>`<label><input type=checkbox name="${k}" ${c.hideCards?.includes(k)?'':'checked'}> ${v}</label>`).join(''))+'<details><summary>导航显示</summary>'+row([...kinds,'studio','workshop','timeline','report'].map(k=>`<label><input type=checkbox name="show-${k}" ${on(k)?'checked':''}> ${names[k]}</label>`).join(''))+'</details><label><input type=checkbox name="daily" '+(tasks.data?.enabled?'checked':'')+'> 定时检查存储与临期文件</label>'+field('每日执行小时 · 北京时间该小时的第 17 分钟','hour',tasks.data?.hour??8,'number','required min=0 max=23')))
 submit(root,async d=>{
 const keys=[...kinds,'studio','workshop','timeline','report']
 c.hidden=c.hidden.filter(k=>!keys.includes(k)).concat(keys.filter(k=>!d['show-'+k]))
 c.hideCards=Object.keys(cards).filter(k=>!d[k]);c.footerNote=d.footerNote;c.symbol=d.symbol;c.maintenance=d.maintenance
 await storeSite(site,c);await api('v3/tasks',{enabled:!!d.daily,hour:+d.hour});toast('已保存')
 })
 };draw()
}
async function diagnostics(root){
 root.innerHTML=box('<h2>本机与站点</h2><div class="stack" id="checks"></div>'+row(b('again','重新检查')+b('export','导出')+link('report/diagnose','问题反馈','soft')+(S.admin?link('admin/system','版本核对','soft'):'')+'<a class="soft" href="https://status.duyuanjin2009.site" target="_blank" rel="noopener">Status ↗</a>'))
 const log=[],add=(label,v)=>{log.push([label,v]);$('#checks',root).insertAdjacentHTML('beforeend','<div class="spread"><span>'+esc(label)+'</span><strong>'+esc(v)+'</strong></div>')}
 bind(root,a=>a==='again'?diagnostics(root):saveFile(JSON.stringify(log,null,2),'diagnostics.json'))
 let info=window.esIntro||{}
 try{info=JSON.parse(localStorage.introStats||'{}')}catch{}
 const hints={complete:'完整播放',static:'静态展示',skipped:'主动跳过',interrupted:'提前退出',timeout:'等待超时'}
 const ua=navigator.userAgent
 add('浏览器',ua.match(/(?:Edg|Firefox|CriOS|FxiOS)\/[\d.]+/)?.[0]||ua.match(/(?:Chrome|Version)\/[\d.]+/)?.[0]||navigator.appName)
 add('系统',navigator.userAgentData?.platform||navigator.platform)
 add('Cookie',navigator.cookieEnabled?'已允许':'不可用')
 try{localStorage.setItem('es-test','1');localStorage.removeItem('es-test');add('本地存储','可写')}catch{add('本地存储','不可写')}
 add('WebAssembly',typeof WebAssembly==='object'?'可用':'不可用')
 const loaded=performance.getEntriesByType('resource').filter(x=>x.name.startsWith(location.origin+'/'))
 add('本站资源',loaded.length+' 项 · HTTP 错误 '+loaded.filter(x=>x.responseStatus>=400).length)
 const start=performance.now()
 let frames=0
 await new Promise(resolve=>requestAnimationFrame(function sample(n){if(++frames>=36||n-start>1250)resolve();else requestAnimationFrame(sample)}))
 if(!root.isConnected)return
 add('当前刷新率',Math.round(frames*1000/(performance.now()-start))+' fps')
 add('指针输入',navigator.maxTouchPoints?'支持触摸':'鼠标 / 键盘')
 add('启动动画',info.result?(hints[info.result]||'')+' · '+info.mode+' · '+info.ms+' ms · 定格 '+info.hold+' ms':'尚未完整播放')
 add('屏幕',innerWidth+' × '+innerHeight+' @'+devicePixelRatio)
 add('语言',document.documentElement.lang)
 add('WebGL 2',document.createElement('canvas').getContext('webgl2')?'可用':'不可用')
 add('存储',navigator.storage?.estimate?size((await navigator.storage.estimate()).usage||0):'未提供')
 for(const key of ['site?lite','files','web']){
  const start=performance.now()
  try{await api(key,undefined,{signal:AbortSignal.timeout(8000)});add(key,Math.round(performance.now()-start)+' ms')}catch(e){add(key,e.message)}
 }
 if(S.admin){
 const data=await dashboard(),ids=new Set(data.files.filter(f=>!f.access.startsWith('trash:')).map(x=>x.id))
 for(const x of data.site.data?.items||[]){
  const missing=[x.package,...[...JSON.stringify(x).matchAll(/\/api\/file\/([a-f0-9-]{36})/gi)].map(x=>x[1])].filter(id=>id&&!ids.has(id))
  if(missing.length)add('缺少资源',x.title)
 }
 const sys=await api('admin/system')
 const stats=await api('admin/health')
 add('Worker / D1','正常 · 查询 '+stats.queryMs+' ms')
 add('R2 抽查',stats.r2+' · '+stats.r2Ms+' ms')
 for(const x of stats.metrics){
  const [cat,key]=x.item.split(':')
  add(({intro:'启动动画',fault:'异常',ai:'AI'})[cat]+' · '+(hints[key]||key)+'（近 7 天）',x.n)
 }
 const analyze=b('analyze','AI 分析诊断摘要')
 $('#checks',root).insertAdjacentHTML('afterend',analyze+'<div id=advice3></div>')
 elAnalysis()
 function elAnalysis(){
  const btn=$('[data-do=analyze]',root)
  btn.onclick=async e=>{
    e.stopPropagation()
    if(!confirm('将以上诊断数据发送给配置的模型进行分析？'))return
    btn.disabled=true
    try{const {ask}=await import('./studio3.js');await markdown($('#advice3',root),await ask('请分析诊断数据，按优先级给出修复建议。'+JSON.stringify(log)))}catch(e){toast(e.message)}finally{btn.disabled=false}
  }
 }
 add('发布版本',sys.version+' · '+sys.sha?.slice(0,7))
 }
}
export function gameExtras(x){
 const el=$('.textbody .box')
 if(!el)return
 const state=JSON.parse(localStorage.games3||'{}')
 const val=state[x.id]||{}
 el.insertAdjacentHTML('beforeend',row(b('star',val.star?'★ 已收藏':'☆ 收藏')+select('本机评分','rate',String(val.rate||0),{0:'—',1:'★',2:'★★',3:'★★★',4:'★★★★',5:'★★★★★'})+'<small>'+esc(x.orientation||'自动方向')+'</small>'))
 const store=()=>{state[x.id]=val;localStorage.games3=JSON.stringify(state)}
 bind(el,(a,_,btn)=>{if(a==='star'){val.star=!val.star;btn.textContent=val.star?'★ 已收藏':'☆ 收藏';store()}})
 $('[name=rate]',el).onchange=e=>{val.rate=+e.target.value;store()}
 $('a[href^="/play"]',el)?.addEventListener('click',()=>{val.at=Date.now();store()})
}
