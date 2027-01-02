import {clocks,deviceClock} from './dials40.js'
import {badge} from './symbols40.js'
import {
  $,
  $$,
  S,
  esc,
  link,
  safe,
  names,
  modal,
  sheet,
  copy,
  toast,
  on,
  api,
  merge,
  fileUrl,
  app,
} from './ui.js'
export const titles = {
  atlas: '全站入口',personal63:'个性化与同步',summary63:'站长数据总览',
  puppy:'小狗之家',maker:'硬件创客中心',years:'网站时光机',plus:'工具工坊',garden:'我的个性主页',u:'个人空间',games61:'游戏挑战',club:'社区广场',copilot:'智能管家',ops61:'运营与功能管理',
  support: '赞赏支持',
  recent: '网站动态',
  forms: '表单中心',
  respond: '填写表单',
  memory: '纪念册',
  albumview: '翻阅纪念册',
  go40: '访问短链接',
  rank: '游戏数据',
  lab40: '外观、时钟与桌面',
  create40: '统一发布',
  draw40: '字体与排版',
  load40: '离线下载',
  links40: '短链接管理',
  events40: '事件记录',
  auto40: 'AI 管家',
  search40: '联网研究',
  work40: 'AI 工作台',
  media40: '图片与水印',
  inbox40: '通知中心',
  export40: '备份与恢复',
  look40: '显示偏好',
  bots40: 'AI 配置',
  social40: '社交名片',
  form40: '表单设计',
  memo40: '制作纪念册',
  games40: '项目下载',
  channel40: '版本档案',
  auth40: 'Google 授权与绑定', videos:'视频库', journal5:'更新记录', cabinet5:'个人展柜',
}
Object.assign(names, titles,{'six/profile':'头像与隐私','six/translations':'翻译管理','six/connect/sms':'手机验证码登录与绑定','six/connect':'微信、QQ 与 GitHub','six/panel/sms':'短信服务设置','users/register':'注册设置','users/guard':'人机验证'})
export const stations = {
  账号与验证: ['account','six/connect/sms','six/connect'],
  会员与装扮: ['personal63','six/me','six/profile','garden','puppy','look40','preferences','inbox40'],
  首页与个人: [
    'years',
    'home',
    'about',
    'recent','journal5','cabinet5',
    'support',

  ],
  内容与创作: [
    'blog',
    'works',
    'moments',
    'photos',
    'updates',
    'notice',
    'roadmap',
  ],
  软件与工程: [
    'projects',
    'hardware','maker',
    'models',
    'firmware',
    'web',
    'experiments',
  ],
  游戏与排行: ['games','games61','rank'],
  影音与活动: ['videos','music','cinema','memory','forms','event'],
  资源与工具: [
    'files',
    'gallery',
    'tools','plus',
    'kits',
    'desk',
    'links',

  ],
  人工智能: ['copilot','assistant', 'studio', 'workshop'],
  社区与交流: ['club','six/community','six/friends',
    'rooms',
    'messages',
    'guest',
    'friends',
    'mine',
  ],
}
export const staff = {
  账号与验证管理:['six/panel/sms','auth40','users/register','users/guard','mailadmin','users','admin/security'],
  工作台:['summary63','ops61','six/panel','six/review','admin','recent','admin/overview'],
  外观设计:['lab40','layout','admin/profile','social40','draw40','admin/appearance','support'],
  内容与应用:['create40','publish','posts','library','admin/content','admin/games','admin/web','admin/projects','memo40','memory','admin/photos','admin/music','admin/cinema','videos','load40','media40','storage','admin/files','gallery','shares','games40','kits'],
  'AI 中心':['work40','auto40','search40','bots40','admin/assistant','studio','workshop','clone'],
  用户与社区:['six/translations','friendAdmin','admin/messages','rooms','look40'],
  运营与消息:['admin/popups','admin/notice','admin/event','form40','forms','links40','event','admin/links','updates'],
  数据与监控:['pulse','events40','rank','seo','diagnose','cost'],
  系统设置:['export40','backup','admin/system','control','languages','records'],
}
const adminTitle = {'six/panel':'内测与服务配置','six/review':'社区审核与订单',
  event: '活动管理',
  photos: '相册',
  notice: '公告',
  music: '音乐',
  links: '网址',
  cinema: '放映厅',
  content: '内容',
  games: '游戏管理',
  web: '网页项目',
  projects: '开源项目',
  profile: '个人资料',
  appearance: '外观',
  assistant: '模型 API',
  files: '文件',
  security: '安全中心',
  messages: '留言与 AI 审核',
  popups: '弹窗公告',
  overview: '概览',
  system: '系统',
}
export const menuName = (k) => names[k] || adminTitle[k.split('/')[1]] || k
export const cfg = () => {
  const v=S.c?.edition||{}
  // Legacy settings only had a single clock; preserve an explicit opt-out.
  return v.clockCount||v.clock==='off'?v:{...v,clock:'dial',clockCount:2,clockPlace:'top'}
}
export const go = (k, t = menuName(k)) => link(k, esc(t), 'soft')
export const button = (k, t, cl = 'soft') =>
  '<button type="button" data-e4="' +
  esc(k) +
  '" class="' +
  cl +
  '">' +
  esc(t) +
  '</button>'
export const safeRun = (fn) => async (e) => {
  try {
    await fn(e)
  } catch (err) {
    toast(err.message)
  }
}
export function listen(el, fn) {
  el.addEventListener(
    'click',
    safeRun(async (e) => {
      const b = e.target.closest('[data-e4]')
      if (!b || b.disabled) return
      b.disabled = true
      try {
        const [a, id] = b.dataset.e4.split(':')
        await fn(a, id, b)
      } finally {
        b.disabled = false
      }
    }),
  )
}
export async function settings(update) {
  const { site } = await api('admin/dashboard?section=content'),
    c = merge(site.data)
  const changed = update.dark && c.theme !== update.dark
  if(update.dark)c.theme=update.dark
  c.edition = { ...c.edition, ...update }
  const { storeSite } = await import('./portal.js')
  await storeSite(site, c)
  if(changed){localStorage.removeItem('esTheme');S.apply()}
  toast('设置已保存')
  skin()
}
export const files = async (f, folder = '站点素材', access = 'public') =>
  fileUrl(await (await import('./importer.js')).upload(f, { folder, access }))
export const hints40={'six/profile':'头像 个人资料 修改 上传 更换 裁剪 表情 昵称首字','six/panel/sms':'手机验证码 sms 短信服务 商户 通道 twilio unimatrix vonage','six/connect/sms':'手机号码 登录 区号 验证码 sms 绑定','account':'密码 邮箱验证码 注册 找回','maker':'串口 烧录 esp32 ota 固件','garden':'头像框 签名 主页 等级 成就','plus':'图片 文档 批量 压缩 拼图 裁剪 取色 EXIF GIF 音视频 录屏 截帧 音量 开发 JSON 正则 表格 简历 时间戳 单词卡 错题 密码 文件加密 脱敏 测速 电阻 电池 进制 课程表','puppy':'宠物 喂食 洗澡 狗狗','copilot':'AI OCR 语音 文档识别 记忆 摘要','ops61':'功能开关 灰度 测试 运营 后台','users':'普通测试账号 分配 用户管理','admin/files':'上传 网盘 文件','gallery':'上传 图片 图床','admin/games':'上传 游戏包','admin/web':'上传 网页','create40':'写文章 发博客 固件 发布','lab40':'时钟 时间 桌面 左上角 菜单','draw40':'手写 字体','social40':'微信 联系方式 QQ 赞赏','export40':'恢复 备份 维护','bots40':'API 密钥 模型','events40':'访客 记录 日志','pulse':'通知 邮箱 邮件','memo40':'纪念册 相册 模板','load40':'离线 转存 下载','links40':'短链','admin/profile':'Logo 头像 简介'}
export const groups = (lists, filter = '') =>
  Object.entries(lists)
    .map(([t, a]) => {
      const links = a
        .filter(
          (k) =>
            !(k === 'desk' && cfg().beta === 'hide') &&
            on(k) &&
            (!filter || (menuName(k)+t+k+(hints40[k]||'')).toLowerCase().includes(filter)),
        )
        .map((k) => go(k))
        .join('')
      return links
        ? '<section><h3>' +
            esc(t) +
            '</h3><div class="flow">' +
            links +
            '</div></section>'
        : ''
    })
    .join('')
export function convenience(root) {
  root.innerHTML =
    '<div class="line40">' +
    [
      ...new Set([
        ...JSON.parse(localStorage.fav40 || '[]'),
        ...(localStorage.esPrivate==='1'?[]:JSON.parse(localStorage.last40 || '[]')),
      ]),
    ]
      .filter((k) => names[k] && on(k) && Object.values(stations).flat().includes(k))
      .slice(0, 7)
      .map((k) => go(k))
      .join('') +
    '</div><input type="search" placeholder="搜索名称、分类或关键词" aria-label="查找功能"><div class="stack"></div>'
  const draw = () => {
    const q = input.value.trim().toLowerCase()
    $('.stack', root).innerHTML =
      groups(stations, q) +
        (S.admin && !root.closest('.drawer40') ? groups(staff, q) : '') +
        (!q
          ? '<a class="soft" href="https://status.duyuanjin2009.site" target="_blank" rel="noopener">服务状态 ↗</a>'
          : '') || '<small>未找到入口</small>'
  }
  const input=$('input',root),bar=document.createElement('div')
  bar.className='seek40'
  bar.innerHTML='<span aria-hidden="true">⌕</span><button type="button" aria-label="清空搜索">×</button>'
  input.className='entry'
  bar.insertBefore(input,bar.lastChild)
  const host=root.closest('.drawer40')?.querySelector('.sheetbody>.stack')||root
  host.prepend(bar)
  const update=()=>{bar.lastChild.hidden=!input.value;draw()
    const seen=new Set()
    for(const link of $$('.stack section a',root)){
      if(seen.has(link.href))link.remove()
      else seen.add(link.href)
    }
    for(const group of $$('section',root))if(!group.querySelector('a'))group.remove()
    if(host!==root)for(const el of host.children)if(el!==bar&&el!==root)el.hidden=!!input.value
    $('.line40',root).hidden=!!input.value
  }
  bar.lastChild.onclick=()=>{input.value='';update();input.focus()}
  input.onkeydown=e=>{
    if(e.isComposing||e.keyCode===229)return
    if(e.key==='Enter'&&input.value.trim()){e.preventDefault();$('.stack section a',root)?.click()}
    if(e.key==='Escape'&&input.value){e.preventDefault();bar.lastChild.click()}
  }
  input.oninput=update
  update()
}
export const fontPresets={
  han:['思源黑体 · 多语言中文','"Noto Sans CJK SC","Source Han Sans SC","PingFang SC","Microsoft YaHei",sans-serif'],
  elegant:['思源宋体 · 长文阅读','"Noto Serif CJK SC","Source Han Serif SC","Songti SC",SimSun,serif'],
  round:['建站计时 · 圆润','NunitoClock,MaruClock,ui-rounded,system-ui'],
  clean:['简洁黑体','system-ui,"PingFang SC","Microsoft YaHei",sans-serif'],
  serif:['杂志宋体','Georgia,"Songti SC",SimSun,serif'],
  script:['人文楷体','KaiTi,"STKaiti","Kaiti SC",cursive'],
  mono:['等宽数字','ui-monospace,Consolas,monospace']
}
export function skin() {
  const c = cfg(),
    dark =
      localStorage.esTheme === 'black' ||
      (!localStorage.esTheme && (S.c.theme||c.dark) === 'black')
  document.body.classList.toggle('black40', dark)
  document.body.dataset.chat40 = c.chat || 'original'
  document.body.classList.toggle('still40', localStorage.still40 === 'yes')
  $('#type40')?.remove()
  const selectors = {
    body: 'body,button,input,textarea,select,.welcome,.magazine',
    article: '.textbody,.rich',
    header: 'h1,h2,h3,.info37 strong',
    clock: '.elapsed37 b,.elapsed37 u,.clock40',
    code: 'pre,code',
    chat: '.studio3,.msg,.chat4,.messenger,.payload4',
    admin: '.console,#page40',
    status: '.w-status,.w-links',
    nav: 'nav,.bottom',
    popup: '.newsCard',
  }
  const st = document.createElement('style')
  st.id = 'type40'
  for(const [key,value] of Object.entries(c.typePresets||{})){
    if(Object.hasOwn(selectors,key)&&Object.hasOwn(fontPresets,value))st.textContent+=selectors[key]+'{font-family:'+fontPresets[value][1]+'!important}'
  }
  for (const [i, x] of (c.fonts || []).entries()) {
    const target = selectors[x.scope]
    if (Object.hasOwn(fontPresets,c.typePresets?.[x.scope]) || !target || x.off || !/^\/api\/file\/[a-z0-9-]+$/i.test(x.url)) continue
    const font = 'LocalSpace' + i
    st.textContent +=
      '@font-face{font-family:' +
      font +
      ';font-display:swap;src:url("' +
      x.url +
      '")}' +
      target +
      '{font-family:' +
      font +
      ',system-ui,sans-serif!important;--mag-sans:' +
      font +
      ',system-ui,sans-serif!important;letter-spacing:' +
      (+x.gap || 0) +
      'px;' +
      (x.weight ? 'font-weight:' + (+x.weight || 500) + ';' : '') +
      (+x.size ? 'font-size:' + +x.size + 'px!important;' : '') +
      (+x.leading ? 'line-height:' + +x.leading + ';' : '') +
      '}@media(max-width:760px){' +
      target +
      '{' +
      (+x.phone ? 'font-size:' + +x.phone + 'px!important' : '') +
      '}}'
  }
  document.head.append(st)
}
export function personal(root) {
  const c = deviceClock(cfg()),
    center = $('.w-center', root)
  if (!center || S.gate) return () => {}
  let clock,release,socialRow
  if (c.clock !== 'off') {
    clock = document.createElement('div')
    clock.className='dialset'
    release=clocks(clock,c)
    const pill = $('.elapsed37', root)
    if (pill && (c.clockPlace==='left'||(!c.clockPlace&&c.clock&&c.clock!=='dial')) && clock.childElementCount===1) {
      const row = document.createElement('div')
      row.className = 'time40'
      pill.before(row)
      row.append(clock, pill)
    } else center.prepend(clock)
  }
  const list = (c.social || []).filter(
    (x) =>
      x.visible !== 'no' &&
      x.device !== (innerWidth < 761 ? 'desktop' : 'mobile') &&
      (x.value || x.empty === 'show'),
  )
  if (list.length) {
    const row = document.createElement('div')
    socialRow=row
    row.className = 'social40'
    list.forEach((x) => {
      const b = document.createElement('button')
      b.type = 'button'
      b.title = b.ariaLabel = x.name
      b.innerHTML = safe(x.icon)
        ? '<img alt="" src="' + esc(safe(x.icon)) + '">'
        : badge(x)
      const image=b.querySelector('img')
      if(image)image.onerror=()=>{b.innerHTML=badge({...x,icon:''})}
      if (/^#[0-9a-f]{6}$/i.test(x.color))
        b.style.setProperty('--brand40', x.color)
      b.onclick = safeRun(async () => {
        if (!x.value) return toast('暂未配置')
        if (x.action === 'copy') return copy(x.value)
        if (['link', 'same'].includes(x.action) && safe(x.value))
          return x.action === 'same'
            ? location.assign(safe(x.value))
            : window.open(safe(x.value), '_blank', 'noopener')
        modal(
          x.name,
          x.action === 'qr' && safe(x.value)
            ? '<img style="max-width:100%" alt="二维码" src="' +
                esc(safe(x.value)) +
                '">'
            : '<p class="copy">' +
                esc(x.value) +
                '</p>' +
                button('copy', '复制'),
        )
        const btn = $('[data-e4=copy]', sheet)
        if (btn) btn.onclick = () => copy(x.value)
      })
      row.append(b)
    })
    center.append(row)
  }
  const countdown=document.createElement('small')
  if(c.until5){countdown.className='countdown5';center.append(countdown)}
  const event = c.activity
  const promo = document.createElement('div')
  let action, measurePromo
  if (event?.title) {
    promo.className =
      'promo40 ' +
      (event.pos === 'float' ? 'float40' : '') +
      (event.pulse ? ' live40' : '')
    const a = document.createElement('a')
    a.href = safe(event.href) || '#event'
    a.textContent = event.title
    a.style.fontSize = Math.max(12, Math.min(28, +event.size || 15)) + 'px'
    if (/^#[0-9a-f]{6}$/i.test(event.color)) a.style.background = event.color
    action = a
    promo.append(a)
    if (event.pos === 'logo') $('.w-logo', root).after(promo)
    else center.append(promo)
    if (event.pos === 'float' && window.ResizeObserver) {
      measurePromo = new ResizeObserver(() => {
        if (promo.isConnected) document.body.style.setProperty('--promoHeight6', promo.offsetHeight + 'px')
      })
      measurePromo.observe(promo)
    }
    if (root.id === 'welcome') import('./six.js').then(m => m.promoTip(root, promo, event, a)).catch(() => {})
  }
  function tick() {
    const now=Date.now()+(S.clockOffset||0)
    if(c.until5){
      const seconds=Math.max(0,Math.ceil((c.until5-now)/1000))
      countdown.textContent=(c.untilTitle||'倒计时')+' · '+(seconds?Math.floor(seconds/86400)+' 天 '+new Date(seconds%86400*1000).toISOString().slice(11,19):'已到达')
    }
    if (action) {
      promo.hidden = !!(event.start > now || (event.end && event.end <= now))
      if (!promo.hidden && event.count && event.end) {
        const remaining = Math.ceil((event.end - now) / 60000) + ' 分钟'
        if (!action.lastElementChild) {
          const title = document.createElement('span')
          title.textContent = event.title
          const timer = document.createElement('span')
          timer.className = 'remaining6'
          action.replaceChildren(title, timer)
        }
        if (action.lastElementChild.textContent !== remaining)
          action.lastElementChild.textContent = remaining
      }
    }
  }
  tick()
  const t = setInterval(tick, 1000)
  return () => {
    clearInterval(t)
    release?.()
    const row=clock?.closest('.time40')
    const pill=row?.querySelector('.elapsed37')
    if(pill)row.replaceWith(pill)
    clock?.remove()
    socialRow?.remove()
    if (measurePromo) {
      measurePromo.disconnect()
      document.body.style.removeProperty('--promoHeight6')
    }
    promo.remove()
    countdown.remove()
  }
}
export function shell(k) {
  $('#entry40')?.remove()
  if (
    window.parent !== window ||
    ['desk', 'screen', 'play'].includes(k) ||
    (S.gate && !S.admin)
  )
    return
  let recent = JSON.parse(localStorage.last40 || '[]')
  if (localStorage.esPrivate!=='1' && Object.values(stations).flat().includes(k) && k !== 'home' && !['messages','rooms','account'].includes(k))
    localStorage.last40 = JSON.stringify(
      [k, ...recent.filter((x) => x !== k)].slice(0, 6),
    )
  const b = document.createElement('button')
  b.id = 'entry40'
  b.ariaLabel = '全站菜单'
  b.innerHTML = '<i></i><i></i><i></i>'
  if (k !== 'home' && $('.top')) {
    $('.top').prepend(b)
    b.className = 'inline40'
  } else document.body.append(b)
  b.onclick = () => {
    const extra = (cfg().menu || []).filter((x) => safe(x.url))
    const fav = JSON.parse(localStorage.fav40 || '[]')
    modal(
      'Eugene Du.',
      '<div class="stack">' +
        (S.admin?'<button class="soft" type="button" data-act="adminMenu">管理员 · 已登录</button>':go('account', S.member?.nick || '账号与登录')) +
        '<div class="flow">' +
        go('atlas','全部功能')+go('six/connect/sms',S.member?'绑定手机':'手机验证码登录')+(S.admin?go('six/panel/sms','短信服务设置'):'')+
        go('home') +
        go('about') +
        go('support') +
        go('admin', S.admin ? '后台' : '管理登录') +
        '</div><div class="flow">' +
        extra
          .map(
            (x) =>
              '<a class="soft" href="' +
              esc(safe(x.url)) +
              '">' +
              esc(x.name) +
              '</a>',
          )
          .join('') +
        '</div>' +
        (names[k]
          ? button('fav', fav.includes(k) ? '取消常用' : '加入常用')
          : '') +
        '<div class="stack quick40"></div></div>',
      'drawer40',
    )
    convenience($('.quick40', sheet))
    const f = $('[data-e4=fav]', sheet)
    if (f)
      f.onclick = () => {
        localStorage.fav40 = JSON.stringify(
          fav.includes(k) ? fav.filter((x) => x !== k) : [k, ...fav],
        )
        sheet.close()
        toast('常用入口已更新')
      }
    sheet.querySelector('.sheetbody').onclick = (e) => {
      if (e.target.closest('a')) sheet.close()
    }
    let x
    sheet.ontouchstart = (e) => (x = e.touches[0].clientX)
    sheet.ontouchend = (e) => {
      if (
        sheet.classList.contains('drawer40') &&
        x - e.changedTouches[0].clientX > 75
      )
        sheet.close()
    }
  }
}
export async function page(k, id, wrap) {
  if(['personal63','summary63'].includes(k)){
    wrap(names[k],'<div class="stack" id="hub63"></div>',k==='personal63'?'preferences':'admin')
    $('.container').classList.add('ready')
    const root=$('#hub63'),m=await import('./ux63.js')
    if(root.isConnected)await (k==='personal63'?m.personal(root):m.overview(root))
    return
  }
  if(['puppy','maker','years','plus','garden','u','games61','club','copilot','ops61'].includes(k)){
    wrap(names[k],'<div id="space61" class="stack"></div>','atlas')
    $('.container').classList.add('ready')
    const root=$('#space61')
    const mod=await import('./space61.js')
    if(root.isConnected)await mod.open61(root,k,id)
    return
  }
  if(['videos','journal5','cabinet5'].includes(k)){
    wrap(names[k],'<div id="page40" class="stack"></div>','home');$('.container').classList.add('ready')
    return (await import('./collections.js')).collection($('#page40'),k,id)
  }
  const pub = [
    'support',
    'atlas',
    'recent',
    'forms',
    'respond',
    'memory',
    'albumview',
    'go40',
    'rank',
    'work40',
    'search40',
    'look40',
    'inbox40',
    'channel40',
  ]
  wrap(names[k], '<div id="page40" class="stack"></div>', 'home')
  const root = $('#page40')
  $('.container').classList.add('ready')
  if (!pub.includes(k) && !S.admin) {
    root.innerHTML = go('admin', '请先登录管理员')
    return
  }
  if (k === 'atlas') return convenience(root)
  const file = [
    'forms',
    'respond',
    'links40',
    'go40',
    'form40',
    'memory',
    'memo40',
    'albumview',
  ].includes(k)
    ? 'apps40'
    : ['search40', 'work40', 'bots40', 'auto40'].includes(k)
      ? 'mind40'
      : ['load40', 'games40', 'export40', 'events40'].includes(k)
        ? 'ops40'
        : ['media40', 'draw40'].includes(k)
          ? 'art40'
          : 'panel40'
  return (await import('./' + file + '.js')).open(root, k, id)
}

export const check = (key, title, value) =>
  '<label><input type="checkbox" name="' +
  key +
  '" ' +
  (value ? 'checked' : '') +
  '> ' +
  esc(title) +
  '</label>'
export const when = (t) =>
  t
    ? new Date(t - new Date(t).getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16)
    : ''
export const pair = (html) => '<div class="pair40">' + html + '</div>'
export const blank = (t) => '<p class="box copy">' + esc(t) + '</p>'
export const nav = (...a) =>
  '<div class="flow">' + a.map((k) => go(k)).join('') + '</div>'
export const showDate = (t) =>
  t ? new Date(t).toLocaleString('zh-CN', { hour12: false }) : '—'
export const wrap40 = async (root, fn) => {
  const view = document.createElement('div')
  view.className = 'stack'
  root.replaceChildren(view)
  await fn(view)
}
