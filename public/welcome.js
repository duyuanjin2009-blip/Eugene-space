import { $, S, app, esc, safe, icon, field, select } from './ui.js'
const e = 'M0 64 C43 60 78 27 66 9 C53 -11 12 11 2 55 C-10 107 36 119 81 81'
const u = 'M22 0 C15 26 -12 105 14 104 C41 103 70 45 84 1 C74 39 50 124 91 98'
// Letter origins and the timing of each pen stroke in milliseconds.
const ink = [
  [
    0,
    0,
    0,
    570,
    'M131 42 C135 10 53 22 42 64 C36 86 57 91 91 83 C45 88 16 111 17 139 C18 175 74 177 114 141',
  ],
  [138, 61, 420, 470, u],
  [
    252,
    61,
    740,
    640,
    'M86 22 C82 -15 25 -2 5 57 C-11 111 25 132 68 52 M91 1 C75 58 58 153 23 172 C-12 192 -27 144 37 124 Q77 110 91 89',
  ],
  [361, 61, 1230, 435, e],
  [463, 61, 1530, 470, 'M27 2 L0 100 C14 59 55 -4 77 2 C101 9 52 116 94 99'],
  [579, 61, 1870, 420, e],
  [
    721,
    0,
    2270,
    535,
    'M53 36 L14 163 M4 48 C46 15 127 9 117 79 C110 125 48 174 1 162',
  ],
  [851, 61, 2690, 465, u],
  [975, 0, 3120, 300, 'M0 154 l-1 3'],
]
const palettes = {
  prism: [
    '#008c97',
    '#28b09c',
    '#acc928',
    '#ffb000',
    '#ff6150',
    '#df4487',
    '#855bc5',
    '#177fdb',
  ],
  ocean: ['#07afa9', '#1c87de', '#6060de'],
  mono: ['currentColor', 'currentColor'],
}
const reduce = matchMedia('(prefers-reduced-motion: reduce)')
function signature(palette, id) {
  const colors = palettes[palette] || palettes.prism
  return `<svg viewBox="0 0 1000 258" role="img" aria-label="Eugene Du." xmlns="http://www.w3.org/2000/svg">
 <defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" x2="1000" y1="0" y2="0">
 ${colors.map((v, i) => `<stop offset="${i / (colors.length - 1)}" stop-color="${v}"/>`).join('')}</linearGradient>
 ${ink.map(([x], i) => `<linearGradient id="${id}${i}" href="#${id}" gradientTransform="translate(-${x} 0)"/>`).join('')}</defs>
 <g fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="17">
 ${ink.map(([x, y, , , path], i) => `<path stroke="url(#${id}${i})" transform="translate(${x} ${y})" pathLength="1" d="${path}" ${i === 8 ? 'stroke-width="22"' : ''}/>`).join('')}</g></svg>`
}
function contact(w, key, value) {
  const git = key === 'git',
    mode = w[key + 'Mode'] || 'label'
  if (
    !value ||
    mode === 'hide' ||
    (!git && !/^[^\s@?#%]+@[^\s@?#%]+$/.test(value))
  )
    return ''
  const name = String(w[key + 'Text'] || '').trim() || (git ? 'GitHub' : '邮箱')
  const label =
    mode === 'full'
      ? value.replace(/^https?:\/\//, '').replace(/\/$/, '')
      : name
  const target = git ? 'target="_blank" rel="noopener noreferrer"' : ''
  return `<a class="${mode === 'icon' ? 'w-icon' : mode === 'full' ? 'w-full' : ''}" href="${esc(git ? value : 'mailto:' + value)}" ${target} aria-label="${esc(label)}" title="${esc(name)}">${icon(git ? 'github' : 'contact')}${mode === 'icon' ? '' : `<span>${esc(label)}</span><span aria-hidden="true">→</span>`}</a>`
}
const opened37=Date.parse('2026-12-24T00:37:13Z')
const since37=w=>Number.isFinite(+w.startAt)&&+w.startAt>0?+w.startAt:opened37
function clock37(w){
 const s=Math.max(0,Math.floor((Date.now()+(S.clockOffset||0)-since37(w))/1000))
 return [Math.floor(s/86400),... [3600,60,1].map(n=>String(Math.floor(s/n)%(n===3600?24:60)).padStart(2,'0'))]
}
function counter37(w){
 const [day,h,m,s]=clock37(w)
 return w.counter===false?'':`<div class="elapsed37" role="timer" aria-live="off" title="起始时间 · ${new Date(since37(w)).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai'})}（北京时间）" translate="no"><i></i><span>建站至今</span><b>${day}</b><span>天</span><em></em><b>${h}</b><u>:</u><b>${m}</b><u>:</u><b>${s}</b></div>`
}
function frontClock37(){
 const now=new Date(Date.now()+(S.clockOffset||0))
 const hour=(now.getHours()%12)+(now.getMinutes()/60)
 const minute=now.getMinutes()+(now.getSeconds()/60)
 const second=now.getSeconds()+(now.getMilliseconds()/1000)
 const use12=localStorage.getItem('esClock12')==='1'
 const time=now.toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:use12})
 const date=now.toLocaleDateString('zh-CN',{year:'numeric',month:'long',day:'numeric',weekday:'short'})
 const marks=Array.from({length:12},(_,i)=>`<i style="--mark:${i}"></i>`).join('')
 return `<div class="front-clock37" aria-label="当前时间 ${esc(time)}，${esc(date)}" translate="no"><div class="analog-clock37" data-front-clock style="--clock-hour:${hour*30};--clock-minute:${minute*6};--clock-second:${second*6}"><div class="clock-marks37" aria-hidden="true">${marks}</div><span class="clock-number37 n12" aria-hidden="true">12</span><span class="clock-number37 n3" aria-hidden="true">3</span><span class="clock-number37 n6" aria-hidden="true">6</span><span class="clock-number37 n9" aria-hidden="true">9</span><i class="clock-hand37 hour" aria-hidden="true"></i><i class="clock-hand37 minute" aria-hidden="true"></i><i class="clock-hand37 second" aria-hidden="true"></i><i class="clock-center37" aria-hidden="true"></i></div><span class="front-clock37-date" data-front-date>${date}</span><time data-front-time hidden>${time}</time></div>`
}
function welcomeHTML(c, preview = false) {
  const w = c.welcome || {},
    theme = ['day', 'night', 'black', 'auto'].includes(w.theme)
      ? w.theme
      : 'auto'
  const phone=(w.phone??'+44 7522 626063').trim()
  const git = safe(c.github),
    mail = (c.mail || '').trim()
  const style = ['prism', 'ocean', 'mono', 'image'].includes(w.ink)
    ? w.ink
    : 'prism'
  const img =
    style === 'image' &&
    (preview && w.image?.startsWith('blob:') ? w.image : safe(w.image))
  const mark = signature(style, preview ? 'inkSample' : 'inkFront')
  const width = w.size === 'small' ? 54 : w.size === 'large' ? 81 : 68
  return `<section class="welcome w-${theme} size-${width}" aria-label="${esc(c.name)} 的首页封面" ${preview ? 'inert' : 'id="welcome"'}>
 <div class="w-center">
 ${counter37(w)}
 ${frontClock37()}
 <div class="w-logo">${img ? `<img src="${esc(img)}" alt="${esc(c.name)}" referrerpolicy="no-referrer"><div hidden>${mark}</div>` : mark}</div>
 ${c.status ? `<p class="w-status"><i aria-hidden="true">★</i><span>${esc(c.status)}</span></p>` : ''}
 ${/^\+?[0-9 ()-]{6,25}$/.test(phone)?`<a class="w-phone" href="tel:${phone.replace(/[^0-9+]/g,'')}" translate="no"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 3h4l2 5-3 3q2 4 6 6l3-3 5 2v4q0 2-3 2Q4 20 2 6q0-3 2-3Z"/></svg>${esc(phone)}</a>`:''}
 <div class="w-links" translate="no">${contact(w, 'git', git)}${contact(w, 'email', mail)}</div></div>
 ${preview ? '' : `<button type="button" class="w-down" aria-label="向下浏览主页">${icon('down')}</button><button type="button" class="w-control" hidden aria-label="暂停书写">${icon('pause')}</button>`}
 </section>`
}
function fallback(root) {
  const img = $('.w-logo img', root)
  if (!img) return
  const fail = () => {
    img.hidden = true
    img.nextElementSibling.hidden = false
  }
  img.onerror = fail
  if (img.complete && !img.naturalWidth) fail()
}
function animate(root, w) {
  const control = $('.w-control', root)
  if (
    w.ink === 'image' ||
    w.motion === 'still' ||
    !S.c.motion ||
    reduce.matches ||
    !Element.prototype.animate
  )
    return
  const speed = Math.max(0.5, Math.min(2, Number(localStorage.introSpeed) || 1))
  const loop = w.motion === 'loop',
    duration = loop ? 10000 : 3450
  const lines = [...root.querySelectorAll('.w-logo path')].map((path, i) => {
    const [, , start, len] = ink[i],
      size = i === 8 ? 22 : 17
    const frames = [
      { offset: 0, strokeDashoffset: 1.1, strokeWidth: 0, opacity: 0 },
      {
        offset: start / duration,
        strokeDashoffset: 1.1,
        strokeWidth: 1,
        opacity: 1,
      },
      {
        offset: (start + len * 0.64) / duration,
        strokeDashoffset: 0.24,
        strokeWidth: 3,
        opacity: 1,
      },
      {
        offset: (start + len) / duration,
        strokeDashoffset: 0,
        strokeWidth: size,
        opacity: 1,
      },
      {
        offset: loop ? 0.93 : 1,
        strokeDashoffset: 0,
        strokeWidth: size,
        opacity: 1,
      },
    ]
    if (loop) frames.push({ ...frames.at(-1), offset: 1, opacity: 0 })
    return path.animate(
      frames.map((f) => ({ ...f, strokeDasharray: '1 1.2' })),
      { duration: duration / speed, iterations: loop ? Infinity : 1 },
    )
  })
  control.hidden = false
  let paused = false,
    done = false
  const label = (key, name) => {
    control.innerHTML = icon(key)
    control.setAttribute('aria-label', name)
    control.title = name
  }
  if (!loop)
    lines.at(-1).onfinish = () => {
      done = true
      label('play', '重播书写')
    }
  control.onclick = () => {
    paused = !done && !paused
    done = false
    lines.forEach((a) => (paused ? a.pause() : a.play()))
    if (paused) label('play', '继续书写')
    else label('pause', '暂停书写')
  }
  return () => lines.forEach((a) => a.cancel())
}
let clear
export function showWelcome(initial) {
  clear?.()
  if (
    window !== parent ||
    S.page !== 'home' ||
    S.preview ||
    S.c.welcome?.enabled === false
  )
    return
  app.insertAdjacentHTML('beforebegin', welcomeHTML(S.c))
  const root = $('#welcome'),
    jump = $('.w-down', root)
  fallback(root)
  const digits=root.querySelectorAll('.elapsed37 b')
  const frontClock=$('[data-front-clock]',root), frontTime=$('[data-front-time]',root), frontDate=$('[data-front-date]',root)
  function update(){
    if(document.hidden)return
    if(digits.length)clock37(S.c.welcome||{}).forEach((v,i)=>{if(digits[i].textContent!==String(v))digits[i].textContent=v})
    if(frontClock){
      const now=new Date(Date.now()+(S.clockOffset||0))
      const hour=(now.getHours()%12)+(now.getMinutes()/60)
      const minute=now.getMinutes()+(now.getSeconds()/60)
      const second=now.getSeconds()+(now.getMilliseconds()/1000)
      const use12=localStorage.getItem('esClock12')==='1'
      const time=now.toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:use12})
      frontClock.style.setProperty('--clock-hour',String(hour*30))
      frontClock.style.setProperty('--clock-minute',String(minute*6))
      frontClock.style.setProperty('--clock-second',String(second*6))
      frontClock.parentElement?.setAttribute('aria-label',`当前时间 ${time}，${now.toLocaleDateString('zh-CN',{year:'numeric',month:'long',day:'numeric',weekday:'short'})}`)
      if(frontTime)frontTime.textContent=time
      if(frontDate)frontDate.textContent=now.toLocaleDateString('zh-CN',{year:'numeric',month:'long',day:'numeric',weekday:'short'})
    }
  }
  update()
  const timer=(digits.length||frontClock)?setInterval(update,1000):0
  document.addEventListener('visibilitychange',update)
  let stop
  const start = () => {
    if (root.isConnected && scrollY < root.offsetHeight)
      stop = animate(root, S.c.welcome || {})
  }
  if (initial) {
    if ($('#launch') && !$('#launch.short')) {
      root.classList.add('w-wait')
      window.addEventListener('esIntroEnd', begin, { once: true })
    } else start()
  }
  function begin() {
    root.classList.remove('w-wait')
    start()
  }
  jump.onclick = () => {
    app.setAttribute('tabindex', '-1')
    app.focus({ preventScroll: true })
    app.scrollIntoView({
      behavior: reduce.matches || !S.c.motion ? 'instant' : 'smooth',
    })
  }
  const check = () => {
    if (root.isConnected)
      document.body.classList.toggle(
        'onCover',
        scrollY < root.offsetHeight - innerHeight * 0.45,
      )
  }
  if (!initial) app.scrollIntoView({ behavior: 'instant' })
  check()
  addEventListener('scroll', check, { passive: true })
  addEventListener('resize', check)
  clear = () => {
    clearInterval(timer)
    document.removeEventListener('visibilitychange',update)
    removeEventListener('scroll', check)
    removeEventListener('resize', check)
    window.removeEventListener('esIntroEnd', begin)
    if (stop) stop()
    document.body.classList.remove('onCover')
    root.remove()
    app.removeAttribute('tabindex')
    clear = null
  }
}
export function removeWelcome() {
  clear?.()
}

export function welcomeSettings(d) {
  return {
    counter:d.frontCounter!=='off',
    startAt:Date.parse((d.startAt37||'')+'+08:00')||opened37,
    enabled: d.frontEnabled !== 'off',
    theme: d.frontTheme,
    gitMode: d.gitMode,
    gitText: (d.gitText || '').trim(),
    phone:(d.frontPhone??'+44 7522 626063').trim(),
    emailMode: d.emailMode,
    emailText: (d.emailText || '').trim(),
    ink: d.frontInk,
    size: d.frontSize,
    motion: d.frontMotion,
    image: (d.frontImage || '').trim(),
  }
}
export function welcomeFields(c) {
  const w = c.welcome || {}
  const display = {
    label: '图标＋文字',
    icon: '仅图标',
    full: '完整地址',
    hide: '隐藏',
  }
  const pair = (a, b) => `<div class="split">${a}${b}</div>`
  return (
    '<h2>首页首屏</h2><small>向下滑动后进入原主页。这里的设置不改变启动动画，保存后对访客生效。</small>' +
    pair(
      select('显示方式', 'frontEnabled', w.enabled === false ? 'off' : 'on', {
        on: '显示整屏 Logo',
        off: '直接进入原主页',
      }),
      select('首屏主题', 'frontTheme', w.theme || 'auto', {
        auto: '跟随网站明暗',
        day: '浅色 · 杂志暖白',
        night: '暗色 · 杂志深灰',
        black: '深色 · 纯黑',
      }),
    ) +
    pair(select('建站计时','frontCounter',w.counter===false?'off':'on',{on:'在 Logo 上方显示',off:'隐藏'}),
      field('起始时间 · 北京时间','startAt37',new Date(since37(w)+28800000).toISOString().slice(0,19),'datetime-local','step=1'))+
    pair(
      select('Logo 样式', 'frontInk', w.ink || 'prism', {
        prism: '彩色手写 · Eugene Du.',
        ocean: '蓝绿手写',
        mono: '单色手写',
        image: '自定义图片',
      }),
      select('Logo 尺寸', 'frontSize', w.size || 'medium', {
        small: '小',
        medium: '标准',
        large: '大',
      }),
    ) +
    '<div class="stack" id="wImage">' +
    field(
      '图片地址',
      'frontImage',
      w.image || '',
      'text',
      'maxlength=2048 placeholder="https://…"',
    ) +
    field(
      '或上传图片',
      'logoFile',
      '',
      'file',
      'accept="image/png,image/jpeg,image/webp"',
    ) +
    '<small>上传优先，推荐透明横版 PNG，最大 12 MB。图片加载失败会显示手写 Logo。</small></div>' +
    select('书写效果', 'frontMotion', w.motion || 'once', {
      once: '写一次后保留',
      loop: '循环书写',
      still: '静态显示',
    }) +
    field('公开电话 · 留空隐藏','frontPhone',w.phone??'+44 7522 626063','tel','maxlength=25')+
    field('状态', 'status', c.status, 'text', 'maxlength=32') +
    pair(
      field('GitHub 地址', 'github', c.github, 'url', 'maxlength=256'),
      field('公开邮箱', 'mail', c.mail, 'email', 'maxlength=254'),
    ) +
    pair(
      select('GitHub 显示方式', 'gitMode', w.gitMode || 'label', display),
      select('邮箱显示方式', 'emailMode', w.emailMode || 'label', display),
    ) +
    pair(
      field(
        'GitHub 文字',
        'gitText',
        w.gitText || '',
        'text',
        'maxlength=32 placeholder="GitHub"',
      ),
      field(
        '邮箱文字',
        'emailText',
        w.emailText || '',
        'text',
        'maxlength=32 placeholder="邮箱"',
      ),
    ) +
    '<small>状态与联系方式和主页共用。显示选项仅影响首屏，隐藏按钮不会将公开地址设为私密。仅图标时文字用于提示。</small><strong>首屏预览</strong><div id="wSample"></div>'
  )
}
export function previewWelcome(form) {
  const sample = $('#wSample', form)
  let file, url
  function draw() {
    const d = Object.fromEntries(new FormData(form)),
      w = welcomeSettings(d)
    const custom = w.ink === 'image'
    $('#wImage', form).hidden = !custom
    form.elements.frontMotion.closest('label').hidden = custom
    if (file !== d.logoFile) {
      if (url) URL.revokeObjectURL(url)
      file = d.logoFile
      url = file?.size ? URL.createObjectURL(file) : ''
    }
    if (custom && url) w.image = url
    sample.innerHTML = w.enabled
      ? welcomeHTML({ ...d, welcome: w }, true)
      : '<p class="soft">首屏已关闭，访客将直接进入主页。</p>'
    fallback(sample)
  }
  draw()
  form.addEventListener('input', draw)
  const observer = new MutationObserver(() => {
    if (form.isConnected) return
    if (url) URL.revokeObjectURL(url)
    observer.disconnect()
  })
  observer.observe(app, { childList: true, subtree: true })
}
