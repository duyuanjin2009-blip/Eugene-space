import {glyph,painted} from './symbols40.js'
import {
  $,
  $$,
  S,
  app,
  esc,
  safe,
  names,
  icon,
  on,
  link,
  btn,
  sheet,
  modal,
  field,
  toast, api,
  phone,
} from './ui.js'
import { tile, player, weather, themeButton, accountEntry } from './home.js'
const available = [
  'puppy','garden','years','maker','plus','club','games61','copilot',
  'works',
  'projects',
  'assistant',
  'messages',
  'rooms',
  'games',
  'cinema',
  'web',
  'tools',
  'files',
  'music',
  'photos','gallery','videos','cabinet5','journal5',
  'blog',
  'links',
  'guest',
  'activity',
  'event',
  'memo',
  'clip',
  'qr',
  'compress',
  'convert',
  'calc',
  'count',
  'stats',
  'vault',
  'admin',
  'about',
  'mine','account','users','mailadmin',
  'kits',
  'studio',
  'workshop',
  'drop',
  'clock',
  'preferences',
  'diagnose',
  'experiments',
  'hardware',
  'models',
  'firmware',
  'moments',
  'timeline',
  'notice',
  'updates',
  'roadmap',
  'report',
  'layout',
  'journal',
  'publish',
  'posts',
  'clone',
  'control',
  'cost',
  'backup',
  'library',
  'storage',
  'shares',
  'records',
  'languages','atlas','work40','search40','support','recent','rank','forms','memory','look40','inbox40','lab40','create40','events40','auto40','load40',
]
const ownerApps = new Set(['users','mailadmin','lab40','create40','events40','auto40','load40',
  'layout',
  'journal',
  'publish',
  'posts',
  'clone',
  'control',
  'cost',
  'backup',
  'library',
  'storage',
  'shares',
  'records',
  'languages',
])
const color = [
  '#448fff',
  '#806dff',
  '#6456df',
  '#fb9238',
  '#269be9',
  '#ec5178',
  '#ee744e',
  '#0cb697',
  '#1a91d5',
  '#17aa84',
]
const symbol = (k) =>
  `<i class="${painted(k)?'artIcon':''}" style="--tone:${color[available.indexOf(k) % 10] || '#447ff2'}">${painted(k)||glyph(k)}</i>`
const button = (k, txt, cls = '') =>
  `<button type="button" data-os="${esc(k)}" class="${cls}">${txt}</button>`
export function desktop() {
  if (window.parent !== window) {
    location.replace('#home')
    return
  }
  if(S.c.edition?.beta==='hide'){location.hash='home';return}
  app.className = 'deskspace'
  const auto =
    phone.matches ||
    (matchMedia('(pointer:coarse)').matches &&
      Math.min(innerWidth, innerHeight) < 650)
  const mobile = localStorage.esDevice
    ? localStorage.esDevice === 'mobile'
    : auto
  const store = 'esDesktop' + (mobile ? 'Phone' : 'PC')
  let pref = {}
  try {
    pref = JSON.parse(localStorage[store] || '{}')
  } catch {}
  const save = () => (localStorage[store] = JSON.stringify(pref))
  const catalog = available.filter((k) => on(k) && (S.admin || !ownerApps.has(k)))
  const keys=catalog.filter(k=>!pref.hidden?.includes(k))
  let order = [...new Set([...(pref.order || []), ...keys])].filter((k) =>
    keys.includes(k),
  )
  const pins = () =>
    (pref.pins || ['files', 'music', 'games', 'tools']).filter((k) =>
      keys.includes(k),
    )
  const windows = new Map()
  let workspace=1
  const desktops=new Map(),minimized=new Set()
  function switchWorkspace(n){
    if(mobile||n<1||n>4)return
    sheet.close()
    workspace=n
    for(const [key,w] of windows){
      const away=desktops.get(key)!==workspace||minimized.has(key)
      if(away&&!w.hidden)suspend(w)
      w.hidden=away
    }
    topKey=mru.find(k=>!windows.get(k)?.hidden)||''
    if(topKey)focus(topKey);else controls()
    toast('桌面 '+n)
  }
  function board(){
    const privateMode=localStorage.esPrivate==='1'
    const key='desk-notes5:'+(S.member?.uid||'guest')
    let data={}
    if(!privateMode)try{data=JSON.parse(localStorage[key]||'{}')||{}}catch{}
    data.todos||=[]
    const latest=S.c.items.filter(x=>x.type==='blog'&&!x.draft&&!x.trash&&!x.private&&!x.password&&on(x.type)).sort((a,b)=>b.updated-a.updated).slice(0,3)
    modal('我的小组件','<section class="stack board5"><div class="box"><strong>'+new Date().toLocaleDateString('zh-CN',{dateStyle:'full'})+'</strong><p id="until5"></p>'+field('倒计时目标','until5',data.until,'datetime-local')+'</div><div class="box stack"><label>便签<textarea class="entry" maxlength="5000" rows="3">'+esc(data.note||'')+'</textarea></label><small>'+(privateMode?'隐私模式下关闭即清除':'仅保存在本机')+'</small><form class="flow"><input class="entry" required maxlength="140" aria-label="新待办" placeholder="添加待办"><button class="primary">添加</button></form><div class="stack" id="todos5"></div></div><section class="box stack"><strong>最近文章</strong>'+latest.map(v=>link('item/'+v.id,esc(v.title),'soft')).join('')+'<div class="flow">'+link('photos','相册','soft')+link('status','站点状态','soft')+link('work40','AI 工作台','soft')+'</div></section></section>')
    const el=$('.board5',sheet),tasks=$('#todos5',el)
    const save=()=>{if(!privateMode)try{localStorage[key]=JSON.stringify(data)}catch{toast('浏览器存储空间不足')}}
    const poll=()=>{
      const diff=Date.parse(data.until)-Date.now()
      $('#until5',el).textContent=!data.until?'可添加重要日程':diff<=0?'目标时间已到':'还有 '+Math.floor(diff/86400000)+' 天 '+Math.floor(diff/3600000%24)+' 小时 '+Math.floor(diff/60000%60)+' 分钟'
    }
    const draw=()=>{tasks.innerHTML=data.todos.map((v,i)=>'<div class="spread"><label><input type="checkbox" data-idx="'+i+'" '+(v.done?'checked':'')+'> '+esc(v.text)+'</label><button class="soft" data-del="'+i+'">移除</button></div>').join('')}
    poll();draw()
    const interval=setInterval(()=>el.isConnected&&sheet.open?poll():clearInterval(interval),15000)
    $('textarea',el).oninput=e=>{data.note=e.target.value;save()}
    $('[name=until5]',el).onchange=e=>{data.until=e.target.value;save();poll()}
    $('form',el).onsubmit=e=>{
      e.preventDefault();e.stopPropagation()
      const field=$('input',e.target)
      if(field.value.trim())data.todos.unshift({text:field.value.trim(),done:false})
      field.value='';draw();save()
    }
    tasks.onchange=e=>{data.todos[e.target.dataset.idx].done=e.target.checked;save()}
    tasks.onclick=e=>{const i=e.target.dataset.del;if(i!=null){data.todos.splice(+i,1);draw();save()}}
  }
  let z = 10,
    topKey = '',
    selected = '',
    dragged = false
  const os = document.createElement('div')
  document.body.dataset.osStyle =
    S.c.deskStyle === 'classic' ? 'classic' : 'retro'
  os.className = 'os ' + (mobile ? 'mobile' : 'computer')
  const edition=S.c.edition||{}
  os.dataset.flavor=edition.beta==='off'?'':mobile?(edition.mobileOS||'hyper'):(edition.pcOS||'win')
  const platform=os.dataset.flavor
  const ios=platform==='ios', mac=platform==='mac', win=platform==='win', hyper=platform==='hyper'
  const label={ios:'应用资源库',hyper:'全部应用',win:'开始',mac:'启动台'}[platform]||'所有应用'
  const size=()=> Math.max(3,Math.min(6,+pref.cols|| (innerWidth>=600?6:4)))
  const syncGrid=()=>os.style.setProperty('--columns',size())
  syncGrid()
  os.classList.toggle('live61', !!pref.motion)
  os.classList.toggle('has-wall', !!safe(pref.wall || S.c.background))
  os.style.setProperty(
    '--wall',
    `url("${safe(pref.wall || S.c.background) || '/media/alpine.webp'}")`,
  )
  app.replaceChildren(os)
  os.innerHTML = `<div class="osbar">${link('home', icon('left') + '主页')}<b>Eugene Du.</b>${mac?button('start','应用')+button('tasks','窗口'):''}${button('start',icon('search'),'finder')}${button('control',glyph('preferences'),'controlOS')}${mobile ? '' : btn('restore', '个人名片')}${themeButton()}${button('settings', icon('admin') + ' 设置')}${accountEntry()}</div>
 <div class="ospages"></div><div class="osdots"></div><div id="windows"></div>
 <div class="ostask">${button('start',win?'<i class="winmark"></i>':glyph('atlas'), 'start')}<div class="ospins"></div><div class="osrunning"></div>${button('tasks', icon('list'), 'recent')}${button('home', mobile ? '<i></i>' : '返回桌面', 'oshome')}<time></time></div>`
  const q = (s) => $(s, os)
  const labels={start:label,settings:'设置',tasks:'最近任务',control:'控制中心',home:'回到桌面',close:'关闭',hide:'最小化',left:'靠左',right:'靠右',max:'最大化',page:'切换页'}
  function describe(){
    for(const el of $$('[data-os]',os)){
      const [a,v]=el.dataset.os.split(':')
      el.title=el.ariaLabel= a==='open'?names[v]: a==='page'?'第 '+(+v+1)+' 页':labels[a]||v||a
    }
  }
  let mru=[]
  function controls() {
    q('.ospins').innerHTML = pins()
      .map((k) =>
        button(
          'open:' + k,
          symbol(k) + '<span>' + names[k] + '</span>',
          'osicon',
        ),
      )
      .join('')
    q('.osrunning').innerHTML = [...windows.keys()]
      .filter((k) => !pins().includes(k))
      .map((k) => button('open:' + k, mac?symbol(k):esc(names[k]), mac?'osicon':'taskname'))
      .join('')
    for (const el of $$('[data-os^="open:"]', q('.ostask'))) {
      const k = el.dataset.os.slice(5)
      el.classList.toggle('running', windows.has(k))
      el.classList.toggle('active', k === topKey)
    }
    describe()
    os.classList.toggle('osinside', mobile && !!topKey)
  }
  function pages() {
    const groups = Object.fromEntries(Object.entries(pref.groups||{}).map(([g,a])=>[g,a.filter(x=>keys.includes(x))]).filter(([,a])=>a.length)),
      items = order.filter((k) => !Object.values(groups).flat().includes(k))
    const icons = [
      ...Object.keys(groups).map((g) =>
        button(
          'folder:' + g,
          `<i class="osfolder">${groups[g]
            .slice(0, 4)
            .map((k) => glyph(k))
            .join('')}</i><span>${esc(g)}</span>`,
          'osicon',
        ),
      ),
      ...items.map((k) =>
        button(
          'open:' + k,
          symbol(k) + '<span>' + names[k] + '</span>',
          'osicon',
        ),
      ),
    ]
    let body = ''
    syncGrid()
    const visibleHeight=innerHeight-(innerHeight<=550?130:158)
    const across=innerHeight<=550?6:size()
    const rowH=innerHeight<=550?83:Math.min(65,Math.max(45,innerWidth*.14))+44
    const first=across*Math.max(2,Math.floor((visibleHeight-(innerHeight<=550?0:155)-18)/rowH))
    const count = mobile
      ? across*Math.max(2,Math.floor((visibleHeight-18)/rowH))
      : Math.max(
          8,
          Math.floor((innerWidth - 370) / 106) *
            Math.floor((innerHeight - 170) / 100),
        )
    for (let i = 0; i < icons.length; i += mobile&&!i?first:count)
      body += `<div class="ospage"><div class="osicons">${icons.slice(i, i + (mobile&&!i?first:count)).join('')}</div>${i === 0 ? `<div class="widgets"><button data-os="open:clock"><time></time><small>${esc(S.c.city)}　<b data-temp>${esc(S.temp || '—°')}</b></small></button>${on('music') ? player() : ''}</div>` : ''}</div>`
    q('.ospages').innerHTML = body
    if(hyper)q('.widgets [data-os="open:clock"]')?.insertAdjacentHTML('beforeend','<small class="widgetDate5">'+new Date().toLocaleDateString('zh-CN',{month:'long',day:'numeric',weekday:'short'})+'</small>')
    q('.osdots').innerHTML = $$('.ospage', os)
      .map((_, i) => button('page:' + i, '<i></i>', i ? '' : 'active'))
      .join('')
    q('.ospages').onscroll = () => {
      $$('.osdots button', os).forEach((el, i) =>
        el.classList.toggle(
          'active',
          i ===
            Math.round(q('.ospages').scrollLeft / q('.ospages').clientWidth),
        ),
      )
    }
    for (const el of $$('.osicons [data-os^="open:"]', os)) {
      const k = el.dataset.os.slice(5)
      el.draggable = !mobile
      el.ondragstart = (e) => {
        selected = k
        e.dataTransfer.setData('text/plain', k)
      }
      el.ondragover = (e) => e.preventDefault()
      el.ondrop = (e) => {
        e.preventDefault()
        if (!selected || k === selected) return
        order.splice(order.indexOf(selected), 1)
        order.splice(order.indexOf(k), 0, selected)
        pref.order = order
        save()
        pages()
      }
      let timer
      el.onpointerdown = (e) => {
        if (e.pointerType === 'mouse') return
        dragged = false
        timer = setTimeout(() => {
          dragged = true
          arrange(k)
        }, 550)
      }
      el.onpointercancel = el.onpointerup = () => clearTimeout(timer)
      el.onpointermove=e=>{if(Math.abs(e.movementX)+Math.abs(e.movementY)>3)clearTimeout(timer)}
      el.oncontextmenu = (e) => {
        e.preventDefault()
        arrange(k)
      }
    }
    controls()
    tick()
  }
  function tick() {
    for(const t of $$('time',os)){
      if(t.closest('.dialset'))continue
      t.textContent=new Date(Date.now()+(S.clockOffset||0)).toTimeString().slice(0,5)
    }
    const cell=q('.widgets [data-os="open:clock"]')
    if(cell&&!cell.dataset.clock5&&S.c.edition?.clock!=='off'){
      cell.dataset.clock5='1'
      import('./dials40.js').then(({clocks})=>{
        if(!cell.isConnected)return
        const mount=document.createElement('span')
        mount.className='dialset'
        cell.querySelector('time')?.replaceWith(mount)
        const stop=clocks(mount,{...S.c.edition,clockCount:1,diameter:62,date:false,zone:'device',digital:false})
        const watcher=new MutationObserver(()=>{if(!mount.isConnected){stop();watcher.disconnect()}})
        watcher.observe(app,{childList:true,subtree:true})
      })
    }
  }
  function arrange(k) {
    const pin = pins().includes(k)
    modal(
      names[k],
      `<div class="stack">${button('pin:' + k, pin ? '从常用栏移除' : '固定到常用栏', 'soft')}${button('first:' + k, '移到第一位', 'soft')}${field('桌面文件夹名称', 'folder', '', 'text', 'maxlength=14 placeholder="输入已有名称可合并"')}${button('group:' + k, '移入文件夹', 'primary')}</div>`,
    )
  }
  function launch(k) {
    const origin=[...os.querySelectorAll('[data-os]')].find(el=>el.dataset.os==='open:'+k && el.getBoundingClientRect().left>=0 && el.getBoundingClientRect().right<=innerWidth)
    if(origin){const r=origin.getBoundingClientRect();os.style.setProperty('--from', (r.x+r.width/2)+'px '+(r.y+r.height/2)+'px')}
    sheet.close()
    if (k === 'cinema')
      return window.open('/#cinema', '_blank', 'noopener,noreferrer')
    if (k === 'home') {
      hideAll()
      return
    }
    if (![...keys, 'clock'].includes(k)) return
    if (windows.has(k)) {
      if(!mobile&&desktops.get(k)!==workspace)switchWorkspace(desktops.get(k))
      focus(k)
      return
    }
    const el = document.createElement('section')
    desktops.set(k,workspace)
    el.className = 'oswindow'
    el.innerHTML = `<div class="wbar">${button('hide:' + k, icon('left'), 'mobileback')}<b>${esc(names[k])}</b>${mobile ? '' : button('left:' + k, '◧') + button('right:' + k, '◨') + button('hide:' + k, '−') + button('max:' + k, '□')}${button('close:' + k, '×')}</div><iframe title="${esc(names[k])}" allow="fullscreen; autoplay" src="/#${k}"></iframe>`
    if(mac){
      const head=$('.wbar',el)
      for(const action of ['max','hide','close']) head.prepend(head.querySelector('[data-os^="'+action+':"]'))
    }
    if (!mobile) {
      el.style.left = 8 + (windows.size % 5) * 4 + '%'
      el.style.top = 8 + (windows.size % 5) * 4 + '%'
    }
    q('#windows').append(el)
    windows.set(k, el)
    focus(k)
    if (mobile) {
      const bar = $('.wbar', el)
      let start
      bar.ontouchstart = (e) => (start = e.touches[0].clientX)
      bar.ontouchend = (e) => {
        if (e.changedTouches[0].clientX - start > 90) hide(k)
      }
    }
    el.onpointerdown = () => focus(k)
    const handle = $('.wbar', el)
    handle.onpointerdown = (e) => {
      if (mobile || e.target.closest('button') || el.dataset.snap) return
      const r = el.getBoundingClientRect()
      handle.setPointerCapture(e.pointerId)
      handle.onpointermove = (m) => {
        el.style.left =
          Math.max(
            0,
            Math.min(innerWidth - r.width, r.left + m.clientX - e.clientX),
          ) + 'px'
        el.style.top =
          Math.max(
            0,
            Math.min(innerHeight - 105, r.top + m.clientY - e.clientY),
          ) + 'px'
      }
      handle.onlostpointercapture = () => (handle.onpointermove = null)
    }
    const frame = $('iframe', el)
    frame.onload = () => {
      try {
        const win = frame.contentWindow
        win.addEventListener('focus', () => focus(k))
        win.addEventListener('hashchange', () => {
          if (['#desk', '#home', ''].includes(win.location.hash)) hide(k, true)
        })
        win.document.addEventListener(
          'click',
          (e) => {
            const a = e.target.closest('a')
            if (a && ['#home', '#desk'].includes(a.hash)) {
              e.preventDefault()
              e.stopPropagation()
              hide(k, true)
            }
          },
          true,
        )
      } catch {}
    }
  }
  function suspend(el) {
    try {
      const doc = el.querySelector('iframe').contentDocument
      for (const media of doc.querySelectorAll('video,audio:not(#music)'))
        media.pause()
      doc
        .querySelector('.gamebox iframe')
        ?.contentWindow.postMessage({ type: 'visibility', hidden: true }, '*')
    } catch {}
  }
  function focus(k) {
    if(!mobile&&desktops.has(k)&&desktops.get(k)!==workspace)switchWorkspace(desktops.get(k))
    minimized.delete(k)
    const el = windows.get(k)
    if (!el) return
    if (mobile)
      for (const x of windows.values()) {
        if (x !== el && !x.hidden) suspend(x)
        x.hidden = x !== el
      }
    try {
      el.querySelector('iframe')
        .contentDocument?.querySelector('.gamebox iframe')
        ?.contentWindow.postMessage({ type: 'visibility', hidden: false }, '*')
    } catch {}
    const card = q('.windowpane')
    if (card && mobile) card.hidden = true
    el.hidden = false
    el.style.zIndex = ++z
    mru=[k,...mru.filter(v=>v!==k)]
    topKey = k
    controls()
  }
  function hide(k, close = false) {
    const el = windows.get(k)
    if (!el) return
    if(close){desktops.delete(k);minimized.delete(k)}
    else minimized.add(k)
    if (!close) suspend(el)
    el.hidden = true
    if (close) {
      el.remove()
      windows.delete(k)
      mru=mru.filter(x=>x!==k)
    }
    if (topKey === k) topKey = mru.find(v=>!windows.get(v)?.hidden)||''
    controls()
  }
  function hideAll() {
    for (const k of windows.keys()) hide(k)
    const card = q('.windowpane')
    if (card) card.hidden = true
  }
  let activeAt=Date.now(), audio
  for(const ev of ['pointerdown','keydown','wheel','touchstart'])os.addEventListener(ev,()=>activeAt=Date.now(),{passive:true})
  function store61(){
    modal('应用商店','<p>添加到本机桌面或移除图标。移除后数据会保留。</p><div class="stack">'+catalog.map(v=>'<div class="spread">'+esc(names[v]||v)+button('install:'+v,keys.includes(v)?'移除':'添加',keys.includes(v)?'soft':'primary')+'</div>').join('')+'</div>')
  }
  async function sync61(upload){
    if(!S.member)return toast('请先登录普通会员账号')
    const path='space61?op=desk&device='+(mobile?'phone':'pc')
    const {rev,data}=await api(path)
    if(!upload&&!data)return toast('该设备类型暂无云端布局')
    if(!confirm(upload?'用本机布局覆盖同类设备云端设置？壁纸链接也会同步。':'用云端布局替换本机设置并关闭桌面窗口？'))return
    if(upload)await api(path,{op:'desk',layout:pref,rev})
    else{pref=data;save();sheet.close();desktop()}
    toast('桌面已同步')
  }
  function settings() {
    modal(
      '桌面设置',
      `<div class="stack"><small>当前为${mobile ? '手机' : '电脑'}桌面，偏好保存在本机。长按或右键图标可以整理。</small><div class="flow">${button('shop61','应用商店','primary')+button('push61','上传布局','soft')+button('pull61','下载布局','soft')+['motion','sound','idle'].map((k,i)=>button('option:'+k,['动态壁纸','轻触音效','闲置 5 分钟遮挡'][i]+(pref[k]?' · 开':' · 关'),'soft')).join('')}</div><div class="flow">${[
        ['', '自动'],
        ['mobile', '手机'],
        ['pc', '电脑'],
      ]
        .map(([v, t]) =>
          button(
            'mode:' + v,
            t,
            (localStorage.esDevice || '') === v ? 'primary' : 'soft',
          ),
        )
        .join(
          '',
        )}</div>${mobile?'<label>每行应用数 <select id="columnsOS" class="entry">'+[3,4,5,6].map(v=>'<option '+(size()===v?'selected':'')+'>'+v+'</option>').join('')+'</select></label>':''}${field('壁纸地址 · 留空使用站点背景', 'wall', pref.wall || '')}${button('wall', '应用壁纸', 'primary')}${btn('theme', '切换明暗主题', 'soft')}${button('reset', '恢复本机桌面布局', 'soft')}</div>`,
    )
  }
  function handle(e) {
    const el = e.target.closest('[data-os]')
    if (!el) return
    const a = el.dataset.os.split(':')[0],
      k = el.dataset.os.slice(a.length + 1)
    if (dragged && el.closest('.osicons')) {
      dragged = false
      return
    }
    if(pref.sound&&window.AudioContext){
      audio ||= new AudioContext()
      const o=audio.createOscillator(),g=audio.createGain()
      g.gain.value=.025;g.gain.exponentialRampToValueAtTime(.0001,audio.currentTime+.05)
      o.connect(g).connect(audio.destination);o.start();o.stop(audio.currentTime+.05)
    }
    if(a==='shop61')store61()
    if(a==='install'&&catalog.includes(k)){
      const i=keys.indexOf(k)
      if(i>=0){
        if(keys.length<=1)return toast('请保留一个应用')
        keys.splice(i,1);order=order.filter(v=>v!==k)
      }else{keys.push(k);order.push(k)}
      pref.hidden=catalog.filter(v=>!keys.includes(v))
      pref.order=order;save();pages();store61()
    }
    if(a==='option'&&['idle','motion','sound'].includes(k)){
      pref[k]=!pref[k];save();activeAt=Date.now()
      os.classList.toggle('live61',!!pref.motion);settings()
    }
    if(a==='push61'||a==='pull61')sync61(a==='push61').catch(e=>toast(e.message))
    if (a === 'open') launch(k)
    if (a === 'page')
      q('.ospages').scrollTo({
        left: Number(k) * q('.ospages').clientWidth,
        behavior: 'smooth',
      })
    if (a === 'home') hideAll()
    if (a === 'close' || a === 'hide') hide(k, a === 'close')
    if (['left', 'right', 'max'].includes(a)) {
      const win = windows.get(k)
      win.dataset.snap = win.dataset.snap === a ? '' : a
    }
    if (a === 'settings') settings()
    if(a==='switch5')switchWorkspace(Number(k))
    if(a==='board5')board()
    if(a==='lock5'){
      hideAll()
      modal('已遮挡桌面','<div class="stack"><strong>'+new Date().toLocaleTimeString()+'</strong><small>临时遮挡窗口，账号仍保持登录。离开公共设备前请退出账号。</small>'+button('unlock5','返回桌面','primary')+'</div>')
    }
    if(a==='unlock5')sheet.close()
    if (a==='control') {
      modal('控制中心','<div class="quick ctrlOS">'+btn('theme','切换日夜','soft')+button('shop61','应用商店','soft')+button('settings','壁纸与云同步','soft')+button('open:clock','时间与天气','soft')+button('open:inbox40','通知中心','soft')+button('open:music','音乐','soft')+button('tasks','最近任务','soft')+button('board5','日历与待办','soft')+button('lock5','遮挡桌面','soft')+'</div>'+(mobile?'':'<h3>虚拟桌面</h3><div class="flow">'+[1,2,3,4].map(n=>button('switch5:'+n,'桌面 '+n+(n===workspace?' · 当前':''),n===workspace?'primary':'soft')).join('')+'</div>'))
    }
    if (a === 'tasks' || a === 'start') {
      const tasks = a === 'tasks'
      modal(
        tasks ? '最近任务' : label,
        `<div class="stack">${
          tasks
            ? mru
                .map(
                  (v) =>
                    '<div class="spread">' +
                    button('open:' + v, symbol(v)+esc(names[v]), 'soft taskOS') +
                    button('dismiss:' + v, '关闭', 'soft') +
                    '</div>',
                )
                .join('') || '暂无运行中的应用'
            : '<input id="findOS" class="entry" type="search" placeholder="搜索应用" aria-label="搜索应用"><div class="launcherOS">' +
              keys
                .map((v) => button('open:' + v, symbol(v) + esc(names[v])))
                .join('') +
              '</div>'
        }${button('settings', '桌面设置', 'soft')}</div>`,
        'launchOS '+platform
      )
      const finder=$('#findOS',sheet)
      if(finder){
        if(!mobile)finder.focus()
        finder.oninput=()=>{for(const el of $$('.launcherOS button',sheet))el.hidden=!(el.textContent+el.dataset.os).toLowerCase().includes(finder.value.trim().toLowerCase())}
        finder.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)$('.launcherOS button:not([hidden])',sheet)?.click()}
      }
    }
    if (a === 'dismiss') {
      hide(k, true)
      sheet.close()
    }
    if (a === 'folder')
      modal(
        k,
        '<div class="launcherOS">' +
          pref.groups[k]
            .filter(x=>keys.includes(x))
            .map((v) => button('open:' + v, symbol(v) + esc(names[v])))
            .join('') +
          '</div>' +
          button('ungroup:' + k, '解散文件夹', 'soft'),
      )
    if (a === 'mode' || a === 'wall' || a === 'reset') {
      if (a!=='wall' && windows.size && !confirm('重新加载桌面将关闭当前窗口，是否继续？'))
        return
      if (a === 'mode') localStorage.esDevice = k
      if (a === 'wall') {
        const value = $('[name=wall]', sheet).value.trim()
        if (value && !safe(value)) return toast('请输入 HTTPS 图片地址')
        pref.wall = value
        const col=$('#columnsOS',sheet)
        if(col&&pref.cols!==+col.value){pref.cols=+col.value;pages()}
        os.style.setProperty('--wall','url("'+(value||safe(S.c.background)||'/media/alpine.webp').replace(/["\\]/g,encodeURIComponent)+'")')
        save()
        sheet.close()
        return
      }
      if (a === 'reset') localStorage.removeItem(store)
      sheet.close()
      desktop()
    }
    if (['pin', 'group', 'ungroup', 'first'].includes(a)) {
      if (a === 'pin') {
        const p = pins()
        pref.pins = p.includes(k)
          ? p.filter((v) => v !== k)
          : [k, ...p].slice(0, 4)
      }
      if (a === 'first') {
        order = [k, ...order.filter((v) => v !== k)]
        pref.order = order
      }
      if (a === 'group') {
        const title = $('[name=folder]', sheet).value.trim()
        if (!title || title in Object.prototype) return
        pref.groups ||= {}
        ;(pref.groups[title] ||= []).push(k)
      }
      if (a === 'ungroup') delete pref.groups[k]
      save()
      sheet.close()
      pages()
    }
  }
  os.onclick = handle
  sheet.onclick = (e) => {
    if (os.isConnected) handle(e)
  }
  os.oncontextmenu = (e) => {
    if (e.target.closest('button,iframe,.windowpane')) return
    e.preventDefault()
    settings()
  }
  if (!mobile)
    os.insertAdjacentHTML(
      'beforeend',
      `<div class="windowpane" hidden><div class="spread"><b>个人名片</b><div>${btn('min', '—', 'round', '最小化')}${btn('max', '□', 'round', '放大')}${btn('min', '×', 'round', '关闭')}</div></div><div class="stack"><h2>${esc(S.c.name)}</h2>${esc(S.c.tagline)}${button('open:about', '关于我', 'soft')}</div></div>`,
    )
  let touch
  os.addEventListener('touchstart',e=>{touch=mobile&&!topKey&&!e.target.closest('button,input,iframe')?e.touches[0]:null},{passive:true})
  os.addEventListener('touchend',e=>{
    if(!touch)return
    const t=e.changedTouches[0],dy=t.clientY-touch.clientY
    if(Math.abs(dy)>85 && Math.abs(t.clientX-touch.clientX)<45 && !e.target.closest('.ospage')?.scrollTop)
      q(dy<0?'.start':touch.clientX>innerWidth*.65?'.controlOS':'.finder').click()
    touch=null
  },{passive:true})
  const abort=new AbortController()
  addEventListener('keydown',e=>{
    if(!os.isConnected||sheet.open)return
    if(!mobile&&e.altKey&&/^[1234]$/.test(e.key)){e.preventDefault();switchWorkspace(+e.key)}
    if(e.altKey&&e.key===' '){e.preventDefault();q('.finder').click()}
    if(e.key==='Escape'&&topKey)hide(topKey)
    if(e.altKey&&!mobile&&windows.size&&!e.target.closest('input,textarea,select')){
      if(e.key.toLowerCase()==='m'&&topKey){e.preventDefault();hide(topKey)}
      if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
        e.preventDefault()
        const ids=[...windows.keys()],index=ids.indexOf(topKey)
        const next=ids[(index+ids.length+(e.key==='ArrowLeft'?-1:1))%ids.length]
        focus(next)
      }
    }
  },{signal:abort.signal})
  let resize
  addEventListener('resize',()=>{
    clearTimeout(resize)
    resize=setTimeout(()=>{
      if(!os.isConnected)return
      if(!topKey)pages()
      for(const el of windows.values()){
        if(mobile||el.hidden||el.dataset.snap)continue
        const r=el.getBoundingClientRect()
        if(r.right>innerWidth)el.style.left=Math.max(0,innerWidth-r.width)+'px'
        if(r.bottom>innerHeight)el.style.top=Math.max(42,innerHeight-r.height-76)+'px'
      }
    },180)
  },{signal:abort.signal})
  addEventListener('hashchange',()=>{abort.abort();clearTimeout(resize)},{once:true})
  pages()
  weather()
  const timer = setInterval(() => {
    if (!os.isConnected){clearInterval(timer);audio?.close()}
    else{
      tick()
      if(pref.idle&&!sheet.open&&Date.now()-activeAt>=300000&&!document.activeElement?.matches('iframe')){
        activeAt=Date.now();hideAll()
        modal('休息一下','<h2>'+new Date().toLocaleTimeString()+'</h2><p>屏幕遮挡期间账号保持登录。</p>'+button('unlock5','继续','primary'))
      }
    }
  }, 15000)
}
