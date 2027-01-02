import {S,api,esc,field,select,link,safe,toast,copy,modal,sheet,names} from './ui.js'
import {files,nav,check,showDate} from './edition.js'
import {submit,form,box,row} from './portal.js'
const option=(v,t)=>'<option value="'+esc(v)+'">'+esc(t)+'</option>'
const button=(key,t)=>'<button type="button" class="soft" data-choice="'+key+'">'+t+'</button>'
const stamp=x=>x.updated||x.publishAt||x.created||x.start||0
const dt=n=>n?new Date(n-new Date(n).getTimezoneOffset()*60000).toISOString().slice(0,16):''
const read=key=>{try{return JSON.parse(localStorage[key]||'{}')}catch{return {}}}
export async function collection(root,kind,id){
 const journal=kind==='journal5',video=kind==='videos'
 const me=S.admin&&!journal
 const items=journal?S.c.items.filter(x=>!S.c.hidden.includes(x.type)&&!x.draft&&!x.trash).map(x=>({...x,category:names[x.type]||x.type})):await api('next/collection?kind='+kind+(me?'&manage':''))
 const dates=new Date()
 const list=items.sort((a,b)=>(+!!b.pinned-+!!a.pinned)||stamp(b)-stamp(a))
 const categories=[...new Set(list.map(x=>x.category).filter(Boolean))]
 const key='video5',progress=localStorage.esPrivate==='1'?{}:read(key)
 root.innerHTML=nav(...(journal?['recent','updates']:['journal5']))+
 (journal?'<details class="box"><summary>v6.3.0_Beta_Ultra · 我的布局和小狗之家</summary><p>自定义首页和底部导航。新增实时 3D 小狗、站长总览、搜索趋势和头像历史。</p></details><details class="box"><summary>v6.2.0_Beta_Ultra · 手机启动动画与搜索管理</summary><p>新增游戏、项目与工具导读，改善放大和旋转屏幕时的签名显示。</p></details><details class="box"><summary>v6.1.1_Beta_Ultra · 头像修复</summary><p>默认显示昵称首字，修复已选头像在不同页面不一致的问题。</p></details><details class="box"><summary>v6.1.0_Beta_Ultra · 我的空间</summary><p>新增小狗之家、个性化主页、创客中心和分类入口。修正手机启动画面，细化运营提醒。</p></details><details class="box"><summary>v6.0.0_Beta_Ultra · 会员与社区</summary><p>新增头像、积分、好友、社区投稿、私人图库与内测管理，并拆分语言和回顶按钮。</p></details><details class="box"><summary>v5.1.7_Ultra · 右下角快捷操作</summary><p>点击圆形地球按钮切换语言或返回顶部。上滑按钮可直接回到顶部。</p></details><details class="box"><summary>v5.1.6_Ultra · 搜索与账号</summary><p>游戏和文章支持单页检查。新增报名收件信息开关、账号存档冲突选择和上一版恢复，修正首页管理员状态。</p></details><details class="box"><summary>v5.1.5_Ultra · 离线启动兼容</summary><p>优化浏览器隔离环境中的存档读取、离线加载和慢速启动提示。</p></details><details class="box"><summary>v5.1.4_Ultra · 游戏试玩和存档</summary><p>后台与独立试玩窗口共用主站沙箱。最近游玩区分游戏数据和可恢复的关卡，管理员试玩独立保存。</p></details><details class="box"><summary>v5.1.3_Ultra · 四季彩蛋</summary><p>全年自动模式按节日与季节变化。跨年加入灯笼和烟花，点开随机掉落的礼盒可收获一句祝福。</p></details><details class="box"><summary>v5.1.2_Ultra · 首屏自适应</summary><p>修复签名播放控件触发的页面跳动。旋转屏幕时重新匹配时钟和联系方式，节日装饰移至文字下层。</p></details><details class="box"><summary>v5.1.1_Ultra · 首屏与移动导航</summary><p>修正节日效果在首屏隐藏的问题，新增独立的立体河马开关，优化窄屏底栏和长验证码排版。</p></details><details class="box"><summary>v5.1.0_Ultra · 节日、表盘与审核</summary><p>新增按时区明暗切换、烟花和点击特效、立体河马。邮箱验证码支持混合字符和自填位数，后台新增 AI 初审。</p></details><details class="box"><summary>v5.0.0_Ultra · 视频库、阅读与桌面</summary><p>新增视频上传及链接播放、游戏次数榜、字体预设和分享海报。管理员可从设置搜索定位到具体选项。</p></details>':'')+
 (me?button('add',video?'添加视频':'新建记录')+'<section class="stack" id="compose5"></section>':'')+
 '<div class="row5"><input class="entry" type="search" placeholder="搜索标题、分类与说明" aria-label="搜索"><select class="entry" aria-label="分类">'+option('','全部分类')+categories.map(x=>option(x,x)).join('')+'</select><select class="entry" aria-label="排序">'+option('','最新优先')+option('old','最早优先')+(video?option('fav','我的收藏')+option('played','继续观看'):option('then','那年今日')+option('year','本年记录'))+'</select></div><small role="status"></small><section id="grid5" class="'+(journal?'stack':'grid5')+'"></section>'
 const [search,cat,order]=root.querySelectorAll('.row5>*'),grid=root.querySelector('#grid5')
 function edit(x={}){
   const target=root.querySelector('#compose5')
   const groups=['个人时间轴','开发看板','设备展示','数字藏品','旅行足迹','灵感','愿望清单','时光胶囊','今日状态','实验室']
   target.innerHTML=box(form(field('标题','title',x.title,'text','required maxlength=150')+
     (video?field('分类或系列','category',x.category):select('类型','category',x.category,Object.fromEntries(groups.map(v=>[v,v]))))+
     field(video?'视频直链或外部播放页':'相关链接','src',x.src)+
     (video?field('也可上传 MP4 / WebM · 文件将作为公开资源保存','media','','file','accept="video/mp4,video/webm"'):'')+
     field('封面链接','cover',x.cover)+field('上传公开封面','image','','file','accept="image/jpeg,image/png,image/webp"')+
     field('简介与详细内容','body',x.body,'area')+field('公开或胶囊开启时间','start',dt(x.start),'datetime-local')+field('结束时间','end',dt(x.end),'datetime-local')+
     check('pinned','置顶',x.pinned)+check('live','公开展示（未选则存为草稿）',x.live),'保存记录')+button('close','取消'))
   target.scrollIntoView({block:'start'})
   submit(target,async d=>{
     const media=target.querySelector('[name=media]')?.files[0],image=target.querySelector('[name=image]').files[0]
     if(video&&!d.src&&!media)throw Error('请选择视频或填写地址')
     if(media&&!/\.(mp4|webm)$/i.test(media.name))throw Error('请选择 MP4 或 WebM')
     if(media)d.src=await files(media,'视频库')
     if(image)d.cover=await files(image,'展柜封面')
     await api('next/collection',{kind,id:x.id,rev:x.rev,title:d.title,category:d.category,src:d.src,cover:d.cover,body:d.body,start:Date.parse(d.start)||0,end:Date.parse(d.end)||0,pinned:!!d.pinned,live:!!d.live})
     toast('记录已保存');await collection(root,kind)
   })
 }
 let shown=[]
 function draw(){
   const word=search.value.trim().toLowerCase()
   shown=list.filter(x=>{
     const when=new Date(stamp(x)),p=progress[x.id]
     if(order.value==='fav'&&!p?.fav||order.value==='played'&&!p?.at)return false
     if(order.value==='then'&&(when.getMonth()!==dates.getMonth()||when.getDate()!==dates.getDate()))return false
     if(order.value==='year'&&when.getFullYear()!==dates.getFullYear())return false
     return (!cat.value||x.category===cat.value)&&[x.title,x.category,x.body,x.subtitle].join(' ').toLowerCase().includes(word)
   })
   if(order.value==='old')shown.reverse()
   root.querySelector('small[role=status]').textContent=shown.length+' 条记录'
   grid.innerHTML=shown.map((x,i)=>{
     const hint=esc(x.category||'未分类')+' · '+(stamp(x)?showDate(stamp(x)):'早期记录')
     if(journal)return '<details class="box"><summary><small>'+hint+'</small><h3>'+esc(x.title)+'</h3>'+esc((x.subtitle||'').slice(0,80))+'</summary><p class="copy">'+esc((x.body||x.subtitle||x.version||'').slice(0,1500))+'</p>'+link('item/'+x.id,'打开详情','soft')+'</details>'
     return box((x.cover?'<img class="cover5" loading="lazy" src="'+esc(safe(x.cover))+'" alt="">':'')+'<small>'+hint+(me?(!x.live?' · 草稿':x.start>Date.now()?' · 定时':x.end&&x.end<Date.now()?' · 已结束':' · 公开'):'')+'</small><h3>'+esc(x.title)+'</h3><p class="copy">'+esc(x.body.slice(0,100))+'</p>'+row(button('view-'+i,video?(progress[x.id]?.at?'继续播放':'播放'):'查看')+(video?button('star-'+i,progress[x.id]?.fav?'已收藏':'收藏'):'')+(me?button('edit-'+i,'编辑'):'')+button('copy-'+i,'复制链接')))
   }).join('')||box('暂无匹配记录')
 }
 function save(){if(localStorage.esPrivate!=='1')try{localStorage[key]=JSON.stringify(progress)}catch{}}
 const view=i=>{
   const x=shown[i];if(!x)return
   const src=safe(x.src)
   modal(x.title,(video?'<video playsinline controls preload="metadata" class="movie5" src="'+esc(src)+'"></video><div class="flow">'+button('prev-'+i,'上一条')+button('next-'+i,'下一条')+'<select aria-label="播放速度">'+[.5,1,1.25,1.5,2].map(n=>'<option '+(n===1?'selected':'')+'>'+n+'×</option>').join('')+'</select></div>':x.cover?'<img class="cover5" src="'+esc(safe(x.cover))+'" alt="">':'')+'<p class="copy">'+esc(x.body)+'</p>'+(src?'<a class="soft" target="_blank" rel="noopener noreferrer" href="'+esc(src)+'">打开原始链接</a>':''))
   const player=sheet.querySelector('video')
   if(!player)return
   player.onloadedmetadata=()=>{const t=progress[x.id]?.at||0;if(t>0&&t<player.duration-3)player.currentTime=t}
   player.onerror=()=>{player.insertAdjacentText('afterend','此地址无法直接播放，请打开原始链接。')}
   player.onpause=()=>{if(player.readyState){progress[x.id]={...progress[x.id],at:player.ended?0:player.currentTime};save()}}
   sheet.querySelector('select').onchange=e=>player.playbackRate=parseFloat(e.target.value)
   const step=n=>{player.pause();view((i+n+shown.length)%shown.length)}
   sheet.querySelector('[data-choice^=prev]').onclick=()=>step(-1)
   sheet.querySelector('[data-choice^=next]').onclick=()=>step(1)
   sheet.addEventListener('close',()=>player.pause(),{once:true})
 }
 root.onclick=e=>{
   const action=e.target.closest('[data-choice]')?.dataset.choice
   if(!action)return
   const [a,n]=action.split('-'),x=shown[n]
   if(a==='add')edit()
   if(a==='close')root.querySelector('#compose5').replaceChildren()
   if(a==='edit')edit(x)
   if(a==='view')view(+n)
   if(a==='star'){progress[x.id]={...progress[x.id],fav:!progress[x.id]?.fav};save();draw()}
   if(a==='copy')copy(location.origin+'/#'+kind+'/'+x.id)
 }
 search.oninput=cat.onchange=order.onchange=draw
 draw()
 if(id){const i=shown.findIndex(x=>x.id===id);if(i>=0)view(i);else toast('记录未公开或已过期')}
}
