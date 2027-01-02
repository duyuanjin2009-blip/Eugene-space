import {effects} from './effects5.js?v=513'
import {brandedTitle,cleanPath} from './paths.js'
import {guide,recommendations} from './reading62.js'
import {clearRail} from './floors.js'
import {observe} from './observe.js'
import {showWelcome,removeWelcome} from './welcome.js?v=630'
import {kitName} from './tool-list.js'
import { localize } from './languages.js?v=517'
import { quickActions } from './quick517.js'
import {
  $,
  $$,
  S,
  esc,
  app,
  sheet,
  phone,
  safe,
  names,
  icon,
  link,
  btn,
  on,
  list,
  find,
  toast,
  api,
  modal,
  metric,
  field,
  select,
  save,
  htmlForm,
  fileUrl,
  external,
  copy,
  date,
  size,
  urlFor,
  blobDownload,
  merge,
} from './ui.js'
import {titles,skin,shell,page as page40} from './edition.js'
import { accountEntry, home, chosen, play, slideshow } from './home.js'
import {
  wrap,showPage,
  userSubmit,
  menu,
  search,
  challenges,
  previewFile,
  group,
  rows,
  headline,
} from './pages.js'
// Only send bounded counters. No page URL, file name, error text, or visitor ID.
const faultKinds=new Set()
function countFault(kind){
 if(faultKinds.has(kind)||navigator.doNotTrack==='1')return
 faultKinds.add(kind)
 const ua=navigator.userAgent
 const engine=/Edg/.test(ua)?'edge':/Firefox|FxiOS/.test(ua)?'firefox':/Chrome|CriOS/.test(ua)?'chrome':/Safari/.test(ua)?'safari':'other'
 metric('fault:'+kind+'-'+engine)
}
addEventListener('error',e=>countFault(e.target===window?'script':'asset'),true)
addEventListener('unhandledrejection',()=>countFault('script'))
addEventListener('es-fault',e=>countFault(e.detail))
const loadAdmin = () => import('./admin.js')
const night = matchMedia('(prefers-color-scheme: dark)')
function setSkin(mode) {
  const c = S.c || {}
  const magazine = mode ? mode === 'M' : c.skin === 'magazine'
  const day = document.body.classList.contains('day')
  document.body.dataset.skin = magazine ? 'magazine' : 'classic'
  const tc = document.querySelector('meta[name="theme-color"]')
  if (tc)
    tc.content = magazine
      ? day
        ? '#f5f4ef'
        : '#0d100f'
      : day
        ? '#edf3fa'
        : '#070b13'
  const accent = /^#[0-9a-f]{6}$/i.test(c.accent) ? c.accent : '#389bff'
  document.documentElement.style.setProperty('--accent', accent)
  const style = document.body.style
  style.removeProperty('--accent')
  style.removeProperty('--accent-ink')
  if (
    magazine &&
    (c.accentSelected || !['#389bff', '#3699ff'].includes(accent.toLowerCase()))
  ) {
    style.setProperty('--accent', accent)
    const [r, g, b] = accent
      .slice(1)
      .match(/../g)
      .map((v) => parseInt(v, 16) / 255)
      .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    style.setProperty(
      '--accent-ink',
      r * 0.2126 + g * 0.7152 + b * 0.0722 > 0.179 ? '#080d0c' : '#fff',
    )
  }
}
S.setSkin = setSkin
function apply() {
  const c = S.c
  skin()
  const theme = localStorage.esTheme || c.theme || c.edition?.dark
  const h=new Date().getHours()
  const isDay = (theme==='cycle'&&h>=7&&h<19)||theme === 'day' || (theme === 'auto' && !night.matches)
  document.body.classList.toggle('day', isDay)
  setSkin(S.preview || S.page === 'home' ? chosen() : null)
  document.body.classList.toggle('motion', !!c.motion)
  document.documentElement.style.setProperty(
    '--glass',
    Math.max(0.25, Math.min(1, Number(c.glass) / 100)),
  )
  document.documentElement.style.setProperty(
    '--mountain',
    `url("${safe(c.background) || '/media/alpine.webp'}")`,
  )
  effects(c)
}
S.apply = apply
function error(e) {
  const message = e?.message || String(e)
  const dest = sheet.open ? $('.sheetbody') : $('main')
  if (dest) {
    dest.querySelector('.failure')?.remove()
    const t = document.createElement('p')
    t.className = 'failure warning'
    t.role = 'alert'
    t.textContent = message
    dest.append(t)
  }
  toast(message)
}
import {remember,enhance} from './navigation.js'
async function render() {
  if (!S.c) return // boot renders the latest hash once site data is ready
  const firstPage=!S.page
  clearRail()
  remember()
  removeWelcome()
  if (sheet.open) sheet.close()
  S.preview = null
  const raw=location.hash.slice(1).replace(/^\/+|\/+$/g,'')||document.querySelector('meta[name=space-route]')?.content||'home'
  const aliases={login:'account',register:'account/register',signup:'account/register',profile:'account',member:'account',preview:'preferences',screen:'cinema',ask:'assistant',settings:'preferences',chat:'rooms',album:'gallery',images:'gallery','admin/users':'users','admin/mailadmin':'mailadmin'}
  const panel=['more','search','contact'].includes(raw)?raw:''
  const dest=panel?'home':Object.hasOwn(aliases,raw)?aliases[raw]:raw
  if(location.hash&&dest!==location.hash.slice(1))history.replaceState(null,'','#'+dest)
  const [k,id]=dest.split('/')
  if (k === 'desk' && window.parent !== window) {
    location.replace('#home')
    return
  }
  S.page = k
  if (k !== 'home') setSkin(null)
  document.body.dataset.page = k
  window.scrollTo(0, 0)
  if(location.hash||!document.querySelector('meta[name=space-route]'))document.title = brandedTitle(
    (k === 'home' ? '' : ((k==='kits'&&kitName(id)) || names[k] || find(id)?.title || '页面') + ' · ') +
    S.c.brand)
  if (!S.gate&&(k === 'projects' || (k === 'item' && (!find(id)||find(id)?.type === 'projects')))) {
    try{
      const full=await api('site',undefined,{signal:AbortSignal.timeout(5000)})
      if(S.page!==k)return
      S.c=merge(full.data)
    }catch{
      if(!location.hash&&app.querySelector('.static516'))return
      if(S.page!==k)return
      toast('暂时无法读取完整项目资料')
    }
  }
  $('#entry40')?.remove()
  if(S.gate&&!S.admin&&k!=='admin'){
    const g=S.gate
    app.className='inside'
    app.innerHTML='<main class="container ready"><section class="box stack"><h1>'+esc(g.title)+'</h1><p class="copy">'+esc(g.text)+'</p><small>'+esc(g.end?'预计恢复 '+new Date(g.end).toLocaleString():'恢复时间待定')+'</small>'+link('admin','管理登录','soft')+'</section></main>'
    S.page='home';showWelcome(true)
    if(!sessionStorage['maint40'+g.stamp]){sessionStorage['maint40'+g.stamp]='1';modal(g.title,'<p class="copy">'+esc(g.text)+'</p>')}
    return
  }
  if(S.c.maintenance&&!S.admin&&!['admin','diagnose','preferences'].includes(k)){app.innerHTML='<main class="container ready"><section class="box stack"><h1>维护中</h1><p>'+esc(S.c.maintenance)+'</p>'+link('diagnose','网站诊断')+link('admin','管理登录')+'</section></main>';return}
  if(Object.hasOwn(titles,k))await page40(k,id,wrap)
  else if(k==='six'){
    const m=await import('./six.js')
    if(S.page!==k)return
    wrap(m.titles[id]||'会员中心','<div class="stack" id="six"></div>',id==='panel'?'admin':'account')
    $('.container').classList.add('ready')
    await m.show(id)
  }
  else if (k==='pulse'){wrap('通知与访客','<div id="pulse354"></div>','admin');$('.container').classList.add('ready');await (await import('./pulse.js')).panel(document.getElementById('pulse354'))}else if (k==='seo'){
    wrap('搜索管理中心','<div id="seo35" class="stack"></div>','admin')
    $('.container').classList.add('ready')
    await (await import('./seo.js?v=630')).panel(document.getElementById('seo35'))
  }else if (k === 'home') home(chosen())
  else if (['vault', 'admin'].includes(k)) {
    app.innerHTML = '<p class="loading">正在读取管理数据…</p>'
    await (await loadAdmin()).admin(k === 'vault' ? 'vault' : id)
  } else {
    if (!S.admin && Object.hasOwn(names, k)) metric('page:' + k)
    await showPage(k, id)
    if (S.page === k && $('.container')) $('.container').classList.add('ready')
  }
  if(k==='home'&&S.page===k)showWelcome(firstPage&&!panel)
  if(S.page===k)shell(k)
  if(S.page===k&&['admin','account','games','projects','files','gallery','studio','rooms','preferences','item','assistant','seo','backup','post','users','control','web','event','library','workshop','publish','posts','storage'].includes(k))await (await import('./bridges40.js')).enhance40(k,id)
  if(S.page===k){enhance(k,id);observe(S.analytics,k,id)
    if(!embedded && !S.gate)import('./ux63.js').then(m=>m.enhance63(k)).catch(()=>{})
    import('./refresh.js').then(m=>{if(S.page===k)m.refresh(k,id)}).catch(e=>console.warn('页面扩展加载失败',e.message))
  }
  if(S.page===k && k!=='home' && !S.gate && !S.c.maintenance){
    const item=k==='item'?find(id):null
    const path=cleanPath(dest,item)
    const container=app.querySelector('main.container')
    if(path && container){
      const directory=JSON.parse(document.querySelector('meta[name=space-directory]')?.content||'[]')
      const title=item?.title||directory.find(([href])=>href===path)?.[1]||''
      const tip=guide(path,title)
      const related=location.hash?recommendations(path,title,directory):
        JSON.parse(document.querySelector('meta[name=space-related]')?.content||'[]')
      if(tip||related.length){
        const section=document.createElement('section')
        section.className='box stack reading62'
        if(tip){
          const text=document.createElement('p')
          text.textContent=tip
          section.append(text)
        }
        if(related.length){
          const h=document.createElement('h2')
          h.textContent='继续浏览'
          section.append(h)
          for(const [href,name] of related){
            const a=document.createElement('a')
            a.href=href
            a.textContent=name.replace(/ · 杜源锦$/,'')
            section.append(a)
          }
        }
        container.append(section)
      }
    }
  }
  if(!location.hash&&k==='item'){
    const alt=document.querySelector('meta[property="og:image:alt"]')?.content
    const img=app.querySelector('.articlepic img,.textbody img')
    if(img&&alt)img.alt=alt
  }
  if(panel&&S.page==='home')await click({dataset:{act:panel}})
}
async function boot() {
  try {
    let first = false
    try {
      first = !sessionStorage.visited
    } catch {}
    const data = await api(
      first && !embedded ? 'site?visit=1&lite' : 'site?lite',
      undefined,
      { signal: AbortSignal.timeout(9000) },
    )
    if (first) sessionStorage.visited = '1'
    S.clockOffset=data.serverTime?data.serverTime-Date.now():0
    S.gate=data.gate; S.google=data.google; S.popups = data.popups
    S.ai = data.ai
    S.models=data.models||[]
    S.vision = data.vision
    S.admin = data.admin;S.analytics=data.analytics
    S.member = data.member || null
    S.key = data.key
    S.rev = data.rev
    S.c = merge(data.data)
  } catch {
    if (!location.hash && app.querySelector('.static516')) {
      document.getElementById('launch')?.remove()
      if(!navigator.onLine)window.addEventListener('online',()=>location.reload(),{once:true})
      app.querySelector('main').insertAdjacentHTML('afterbegin','<p>当前为简版阅读。<a href="">重试完整页面</a></p>')
      return
    }
    S.c = merge()
    toast('暂时无法同步站点数据，显示内置首页')
  }
  document.body.classList.toggle('aiOffline', !S.ai)
  apply()
  await localize()
  await render()
  if(!S.gate||S.admin)quickActions()
  if(embedded && location.search==='?layout-preview' && S.page==='home'){
    const parent=window.parent
    const preview=(e)=>{
      if(e.source!==parent||e.origin!==location.origin||e.data?.type!=='es-layout-preview')return
      if(!['B1','B2','B3','M'].includes(e.data.mode)||!S.admin)return
      S.previewDesign=e.data.design
      home(e.data.mode)
      app.inert=true
    }
    window.addEventListener('message',preview)
    parent.postMessage({type:'es-layout-ready'},location.origin)
    return
  }
  if (S.popups?.length) (await import('./popups.js')).announcements(S.popups)
}
async function share(href = location.href, title = S.c.name) {
  modal(
    '分享',
    rows(
      headline(title) +
        '<canvas class="qr-result" aria-label="分享二维码"></canvas>' +
        field('分享链接', 'shared', href, 'text', 'readonly') +
        group(
          btn('copyshare', '复制链接', 'soft') +
            btn('savecard', '保存分享图', 'soft'),
        ),
    ),
  )
  const qr = (await import('./qr.js')).default
  qr($('.qr-result'), href)
  const preview=shareCard(true)
  preview.style.cssText='width:min(100%,280px);display:block;margin:auto;border-radius:16px'
  $('.qr-result').hidden=true
  $('.qr-result').after(preview)
}
function shareCard(preview=false) {
  const c = document.createElement('canvas')
  c.width = 900
  c.height = 1200
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#0b1525'
  ctx.fillRect(0, 0, 900, 1200)
  ctx.fillStyle = 'white'
  ctx.textAlign = 'center'
  ctx.font = 'bold 54px Arial'
  ctx.fillText(S.c.brand, 450, 122, 790)
  ctx.font = 'bold 40px sans-serif'
  ctx.fillText($('.sheetbody h2')?.textContent || S.c.name, 450, 226, 820)
  ctx.drawImage($('.qr-result'), 110, 305, 680, 680)
  ctx.font = '32px sans-serif'
  ctx.fillText('扫码访问 · ' + location.host, 450, 1100, 800)
  const a = document.createElement('a')
  if(preview)return c
  a.href = c.toDataURL()
  a.download = 'Eugene-Space.png'
  a.click()
}
async function click(el) {
  const [action, id] = el.dataset.act.split(':')
  switch (action) {
    case 'adminMenu':
      if(!S.admin)return
      return modal('管理员',rows('<strong>管理员已登录</strong>'+link('admin','进入管理后台','primary')+link('preferences','偏好设置','soft')+(S.member?btn('memberMenu','用户账号 · '+esc(S.member.nick),'soft'):link('account/login','另行登录普通用户','soft'))+btn('adminSignOut','退出管理员登录','danger')))
    case 'adminSignOut':
      if(!S.admin)return
      await api('logout',{})
      S.admin=false
      try{
        for(const k of Object.keys(sessionStorage))if(/^(draft:|webDraft:|esChat)/.test(k))sessionStorage.removeItem(k)
        localStorage.esAdminChanged=Date.now()
      }catch{}
      location.reload()
      return
    case 'memberMenu':
      return modal('我的账号',rows('<strong>'+esc(S.member?.nick)+'</strong>'+link('six/me','会员中心','primary')+link('account','账号与安全','soft')+link('personal63','个性化与同步','soft')+link('mine','收藏和历史','soft')+(on('gallery')?link('gallery/mine','我的图床','soft'):'')+link('preferences','偏好设置','soft')+btn('memberLogout','退出用户登录','soft')))
    case 'memberLogout':
      await api('account/logout',{})
      try{localStorage.esMemberChanged=Date.now()}catch{}
      location.reload()
      break
    case 'ask': {
      const query = $('#query')?.value || ''
      if (sheet.open) sheet.close()
      return (await import('./assistant.js')).openAssistant(query)
    }
    case 'shareurl':
      return share(el.dataset.url, el.dataset.title)
    case 'search':
      search()
      break
    case 'more':
      menu()
      break
    case 'close':
      sheet.close()
      break
    case 'switch':
      if (!S.c.visitor || S.preview) return
      if (id === '默认') delete localStorage.esHome
      else localStorage.esHome = id
      sheet.close()
      if (S.page === 'home') home(chosen())
      else location.hash = 'home'
      break
    case 'theme':
      localStorage.esTheme = document.body.classList.contains('day')
        ? 'dark'
        : 'day'
      apply()
      sheet.close()
      if (S.page === 'home' && document.body.dataset.skin === 'magazine')
        home(chosen())
      else
        $$('[data-act="theme"]').forEach(
          (b) =>
            (b.innerHTML = icon(
              localStorage.esTheme === 'day' ? 'sun' : 'moon',
            )),
        )
      break

    case 'contact':
      if (S.c.mail)
        modal(
          '联系我',
          rows(
            `<a class="soft" href="mailto:${esc(S.c.mail)}">${esc(S.c.mail)}</a>` +
              btn('copymail', '复制邮箱', 'primary'),
          ),
        )
      else if (on('guest') || on('about'))
        location.hash = on('guest') ? 'guest' : 'about'
      else toast('暂无公开联系方式')
      break
    case 'copymail':
      await copy(S.c.mail)
      sheet.close()
      break
    case 'prev':
      play(-1)
      break
    case 'next':
      play(1)
      break
    case 'play':
      play()
      break
    case 'song':
      play(Number(id), true)
      break
    case 'slide':
      S.slide = Number(id)
      $('.feature').outerHTML = slideshow()
      break
    case 'share':
      await share(
        location.href,
        find((location.hash||document.querySelector('meta[name=space-route]')?.content||'').split('/')[1])?.title || S.c.name,
      )
      break
    case 'sharefile': {
      const f = S.files.find((x) => x.id === id)
      await share(
        f.access === 'code'
          ? urlFor('receive/' + id)
          : location.origin + fileUrl(id),
        f.name,
      )
      break
    }
    case 'copyshare':
      await copy($('[name=shared]').value)
      sheet.close()
      break
    case 'savecard':
      shareCard()
      break
    case 'copyclip':
      await copy($('[name=text]').value)
      break
    case 'info':
      return (await import('./drive.js')).fileInfo(S.files.find((f) => f.id === id))
    case 'view':
      previewFile(S.files.find((f) => f.id === id))
      break
    case 'heart': {
      const r = await api('heart', { id })
      if (r.added)
        el.textContent = '♥ ' + (Number(el.textContent.slice(2)) + 1)
      else toast('已经点赞了')
      break
    }
    case 'fullscreen':
      if (document.fullscreenElement) await document.exitFullscreen()
      else if ($('.gamebox').requestFullscreen)
        await $('.gamebox').requestFullscreen()
      else $('.gamebox').classList.toggle('maxgame')
      break
    case 'min':
      $('.windowpane').hidden = true
      break
    case 'max':
      $('.windowpane').removeAttribute('style')
      $('.windowpane').classList.toggle('max')
      break
    case 'restore':
      if (S.page === 'desk') {
        $('.windowpane').hidden = false
        break
      }
    case 'filter':
      break
    default:
      if (S.admin) await (await loadAdmin()).adminClick(action, id, el)
  }
}
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]'),
    a = e.target.closest('a[href^="#"]')
  if (a) {
    if (a.target === '_blank') return
    if (sheet.open) sheet.close()
    if (a.hash === location.hash) {
      e.preventDefault()
      render().catch(error)
    }
    return
  }
  if (!el || el.disabled) return
  el.disabled = true
  click(el)
    .catch(error)
    .finally(() => (el.disabled = false))
})
document.addEventListener('submit', async (e) => {
  const form = e.target,
    name = form.dataset.form
  if (!name) return
  e.preventDefault()
  const b = $('button[type=submit]', form)
  if (b?.disabled) return
  if (b) b.disabled = true
  const d = Object.fromEntries(new FormData(form))
  try {
    if (
      [
        'login',
        'appearance',
        'profile',
        'package',
        'content',
        'upload',
        'editfile',
        'moderate',
        'eventEdit',
        'vault',
        'note',
        'password',
        'restore',
      ].includes(name)
    )
      await (await loadAdmin()).adminSubmit(form, name, d)
    else await userSubmit(form, name, d)
  } catch (e) {
    if(name==='login' && window.turnstile && $('.turn',form))window.turnstile.reset($('.turn',form))
    error(e)
  } finally {
    if (b) b.disabled = false
  }
})
sheet.addEventListener('close', () => {
  if (!sheet.open) sheet.innerHTML = ''
})
sheet.addEventListener('click', (e) => {
  if (e.target === sheet) {
    const r = sheet.getBoundingClientRect()
    if (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    )
      sheet.close()
  }
})
document.addEventListener('keydown', (e) => {
  if ((!S.admin||S.page==='home') && !e.isComposing && !e.target.closest('input,textarea,[contenteditable=true]') && (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault()
    search()
  }
  if (e.key === 'Escape') $('.maxgame')?.classList.remove('maxgame')
  if (
    S.page === 'home' &&
    $('.feature') &&
    !sheet.open &&
    ['ArrowLeft', 'ArrowRight'].includes(e.key)
  )
    $$('.slider button')[e.key === 'ArrowLeft' ? 0 : 1]?.click()
})
let touch
document.addEventListener(
  'touchstart',
  (e) => {
    touch = e.target.closest('.feature') ? e.touches[0].clientX : null
  },
  { passive: true },
)
document.addEventListener(
  'touchend',
  (e) => {
    if (touch == null) return
    const x = e.changedTouches[0].clientX - touch
    touch = null
    if (Math.abs(x) > 50) $$('.slider button')[x > 0 ? 0 : 1]?.click()
  },
  { passive: true },
)
window.addEventListener('message', (e) => {
  if (
    e.source !== $('.gameframe')?.contentWindow ||
    location.hash !== '#play/slick' ||
    e.data?.game !== 'slick' ||
    !Number.isInteger(e.data.score)
  )
    return
  S.score = e.data.score
  modal(
    '通关成功 · ' + S.score,
    htmlForm(
      'rank',
      field('昵称', 'name', '', 'text', 'required maxlength=16') +
        '<div class="turn"></div>',
      '提交到排行榜',
    ),
  )
  challenges()
})
window.addEventListener('hashchange', () => render().catch(error))
phone.addEventListener('change', () => {
  if (S.page === 'home' || S.preview) {
    const preview = !!S.preview
    home(chosen())
    if (preview)
      app.insertAdjacentHTML(
        'beforeend',
        '<div class="previewbar">' +
          btn('exitpreview', '返回设置', 'primary') +
          '</div>',
      )
  }
})
let authRequest
async function reconcileAdmin(){
 if(!S.c||document.hidden||authRequest)return
 try{
   authRequest=api('auth',undefined,{signal:AbortSignal.timeout(6500)})
   const {admin}=await authRequest
   if(typeof admin!=='boolean'||admin===!!S.admin)return
   S.admin=admin
   if(!admin&&sheet.open)sheet.close()
   if(['home','desk','account','mine','games','admin','vault'].includes(S.page))location.reload()
   else document.querySelectorAll('.accountEntry').forEach(el=>{el.outerHTML=accountEntry()})
 }catch{}finally{authRequest=null}
}
window.addEventListener('pageshow',e=>{if(e.persisted)reconcileAdmin()})
document.addEventListener('visibilitychange',()=>{if(!document.hidden)reconcileAdmin()})
window.addEventListener('focus',reconcileAdmin)
window.addEventListener('storage', e=>{
  if(e.key==='esAdminChanged')reconcileAdmin()
  if(e.key==='esMemberChanged'&&S.c){
    if(['home','desk','mine','account','gallery','rooms','messages','member','u','garden','six'].includes(S.page))location.reload()
    else api('site?lite').then(v=>{S.member=v.member||null}).catch(()=>{})
    return
  }
  if(e.key!=='esTheme'||!S.c)return
  apply()
  if(S.page==='home') home(chosen())
  else $$('[data-act="theme"]').forEach(b=>b.innerHTML=icon(document.body.classList.contains('day')?'sun':'moon'))
})
night.addEventListener('change', () => {
  if(!S.c)return
  apply()
  if (S.page === 'home') home(chosen())
})
function reminder() {
  if(S.c&&(localStorage.esTheme||S.c.theme||S.c.edition?.dark)==='cycle'){
    const h=new Date().getHours()
    if(document.body.classList.contains('day')!==(h>=7&&h<19)){
      apply()
      if(S.page==='home'&&!S.gate)home(chosen())
    }
  }
  const due = localStorage['guest-due']
  if (due && Date.parse(due) <= Date.now()) {
    delete localStorage['guest-due']
    toast('备忘提醒 · ' + localStorage['guest-memo']?.slice(0, 45))
  }
}
setInterval(reminder, 30000)
const embedded = window.parent !== window
if (embedded) document.body.classList.add('embedded')
boot()
  .then(reminder)
  .catch((e) => {
    if(!location.hash&&app.querySelector('.static516'))return
    app.innerHTML = '<p class="loading">加载未完成 <button class="soft">重新加载</button></p>'
    $('button',app).onclick=()=>location.reload()
    error(e)
  })
  .finally(() => {
    window.readyIntro?.()
  })
if('serviceWorker' in navigator && !embedded && location.protocol==='https:'){
 window.addEventListener('load',()=>navigator.serviceWorker.register('/service-worker.js').catch(()=>countFault('asset')),{once:true})
}
