import {friendFoot} from './friend-cards.js'
import {
  $,
  $$,
  S,
  esc,
  app,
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
} from './ui.js'
const glyph = {
  works: [176, 665],
  games: [445, 665],
  tools: [715, 665],
  blog: [176, 830],
  photos: [445, 830],
  files: [715, 830],
  compress: [164, 832],
  qr: [440, 831],
  convert: [713, 830],
  drop: [164, 1035],
  clip: [450, 1033],
  memo: [714, 1034],
}
export const cut = (
  image,
  w,
  h,
  x,
  y,
  sw,
  sh,
  cls = '',
  ratio = 'xMidYMid slice',
) =>
  `<svg class="cut ${cls}" aria-hidden="true" viewBox="${x} ${y} ${sw} ${sh}" preserveAspectRatio="${ratio}"><image width="${w}" height="${h}" href="/media/${image}.webp"/></svg>`
export function tile(k) {
  if (!glyph[k]) return icon(k)
  const [x, y] = glyph[k],
    tools = y > 831 || ['qr', 'convert'].includes(k),
    s = tools ? 123 : 88
  return cut(
    tools ? 'utilities' : 'studio',
    887,
    1774,
    x - s / 2,
    y - s / 2 - (tools ? 0 : 3),
    s,
    s,
    'tileicon',
  )
}
document.addEventListener('error', ({ target }) => {
  if (target instanceof HTMLImageElement && target.dataset.full63) {
    const full = target.dataset.full63
    delete target.dataset.full63
    if (safe(full)) target.src = safe(full)
  }
}, true)
export function art(a, cls = '') {
  if (typeof a === 'string') a = { art: a }
  if(document.documentElement.classList.contains('light63')&&S.page==='home')
    return '<span class="art lightArt63">'+icon(a?.type||'grid')+'</span>'
  if (safe(a?.cover)) {
    const mobile = phone.matches && /^\/api\/file\/[a-f0-9-]{36}$/.test(a.coverSmall63)
    const full = safe(a.cover)
    const backup = mobile ? ' data-full63="' + esc(full) + '"' : ''
    return `<img class="art ${cls}" loading="lazy" decoding="async" src="${esc(mobile ? a.coverSmall63 : full)}"${backup} alt="${esc(a.title||'')}">`
  }
  switch (a?.art) {
    case 'album':
      return cut('studio', 887, 1774, 58, 1367, 177, 176, 'art ' + cls)
    case 'pen':
      return cut('portfolio', 1586, 992, 1021, 665, 519, 275, 'art ' + cls)
    case 'slick':
      return cut('portfolio', 1586, 992, 502, 610, 492, 261, 'art ' + cls)
    case 'board':
      return `<img class="art product ${cls}" src="/media/board.webp" alt="">`
    default:
      return `<img class="art mountain ${cls}" src="${esc(safe(S.c.background) || '/media/alpine.webp')}" alt="">`
  }
}
export function chosen() {
  return (
    S.preview ||
    (S.c.visitor &&
      ['B1', 'B2', 'B3', 'M'].includes(localStorage.esHome) &&
      localStorage.esHome) ||
    ((localStorage.esHomeVersion || S.c.homeVersion)!=='original' && S.c.homeDesign?.[phone.matches?'mobile':'desktop']?.template) ||
    (phone.matches ? S.c.mobile : S.c.desktop)
  )
}
export const brand = () =>
  link('home', `<img src="${esc(safe(S.c.symbol)||"/symbol.svg")}" alt="">${esc(S.c.brand)}`, 'brand')
import {face} from './avatar6.js'
export function accountEntry(){
  const m=S.member
  if(S.admin)return btn('adminMenu','<span class="accountAvatar" aria-hidden="true">管</span><span class="accountName">管理员</span>','accountEntry signed admin516','管理员 · 账号菜单')
  if(!m)return '<a href="#account" class="accountEntry" aria-label="登录 / 注册">'+icon('account')+'<span>登录<span class="joinLabel"> / 注册</span></span></a>'
  return btn('memberMenu','<span class="accountAvatar">'+face(m)+'</span><span class="accountName">'+esc(m.nick)+'</span>','accountEntry signed','账号菜单 · '+m.nick)
}
export function header(inner = false) {
  return `<header class="top">${brand()}<nav>${[
    'home',
    'works',
    'games',
    'tools',
    'blog',
  ]
    .filter(on)
    .map((k, i) =>
      link(
        k,
        ['首页', '作品', '游戏', '工具', '博客'][
          ['home', 'works', 'games', 'tools', 'blog'].indexOf(k)
        ],
        S.page === k || (!inner && !i) ? 'current' : '',
      ),
    )
    .join('')}${btn('more', '更多' + icon('down'))}</nav>
 <div class="right">${on('assistant') ? btn('ask', icon('star'), 'aiStar') : ''}${btn('search', icon('search'))}${themeButton()}${on('desk') ? link('desk', icon('desk') + '桌面模式', 'deskbtn') : ''}${inner?'':accountEntry()}</div></header>`
}
export const themeButton = () =>
  btn(
    'theme',
    icon(document.body.classList.contains('day') ? 'sun' : 'moon'),
    '',
    '切换明暗主题',
  )
import {bottom63} from './pref63.js'
export function foot() {
  if (['admin', 'vault'].includes(S.page) && S.admin && !S.preview)
    return (
      '<nav class="bottom adminBottom">' +
      [
        ['overview', 'grid', '概览'],
        ['content', 'blog', '发布'],
        ['files', 'files', '文件'],
        ['security', 'tools', '系统'],
      ]
        .map(([k, g, t]) =>
          link(
            'admin/' + k,
            icon(g) + t,
            location.hash.endsWith('/' + k) ? 'current' : '',
          ),
        )
        .join('') +
      '</nav>'
    )
  const links=friendFoot(S.c,S.page)
  return links+'<footer class="cf6"><span id="stats6"></span><a href="https://www.cloudflare.com/" target="_blank" rel="noopener noreferrer" translate="no"><img width="26" height="26" src="/cf6.svg" alt="">Powered by Cloudflare</a></footer>'+`${S.c.footerNote?'<footer class="footnote">'+esc(S.c.footerNote)+'</footer>':""}<nav class="bottom">${['home', ...bottom63(), 'more']
    .filter(on)
    .map((k, i) => {
      const html =
        icon(k) +
        ({ home: '首页', works: '作品', tools: '工具', more: '更多',games:'游戏',blog:'博客',account:'账号',projects:'项目',photos:'摄影',atlas:'全部'}[k]||'')
      return k === 'more'
        ? btn('more', html)
        : link(k, html, S.page === k ? 'current' : '')
    })
    .join('')}</nav>`
}
function identity(layout) {
  const c = S.c
  return `<div class="identity">
 <div class="status"><i></i>${esc(c.status)}</div>
 <h1 class="${c.name.length > 11 ? 'long' : ''}">${esc(c.name)}${icon('star')}</h1><div class="intro">${esc(c.tagline)}</div>
 <div class="social">${on('about') ? link('about', '关于我 ' + icon('arrow'), 'aboutbtn') : ''}
 ${layout === 'B2' ? '' : `<a class="circle" aria-label="GitHub" href="${esc(safe(c.github) || 'https://github.com')}" target="_blank" rel="noopener">${icon('github')}</a>${btn('contact', icon('contact'), 'circle')}`}</div></div>`
}
export function shortcuts(keys, cls = '') {
  const shown = keys.filter(on)
  if (!shown.length) return ''
  return `<div class="shortcuts ${cls}" style="--count:${shown.length}">${shown.map((k) => link(k, tile(k) + `<span>${esc(names[k])}</span>`)).join('')}</div>`
}
export function smallCard(id) {
  const a = find(id)
  if (!a || !on(a.type)) return ''
  const inner =
    art(a) +
    `<div class="pcaption">${id === 'board' ? '<small>精选作品</small>' : ''}<strong>${esc(a.title)}</strong>${id === 'slick' ? `<span class="playmini">${icon('play')}</span>` : icon('arrow')}</div>`
  if (a.id === 'slick')
    return `<a class="card project ${id}" href="/play.html?id=slick" target="_blank" rel="noopener">${inner}</a>`
  return link('item/' + a.id, inner, 'card project ' + id)
}
const audio = (() => {
  try {
    return parent.document.querySelector('#music') || $('#music')
  } catch {
    return $('#music')
  }
})()
export const tracks = () => list('music').filter((x) => safe(x.url))
export function player() {
  const v = tracks()[S.track] || tracks()[0]
  if (!v || !on('music')) return ''
  return `<section class="card player">${link('music', art(v), 'cover')}<div class="tune">${link('music', esc(v.title), 'track')}<div class="transport">${btn('prev', icon('prev'), '', '上一首')}${btn('play', icon(audio.paused ? 'play' : 'pause'), 'musicplay', audio.paused ? '播放' : '暂停')}${btn('next', icon('next'), '', '下一首')}</div></div>
 <div class="seek"><div class="wave">${Array.from({ length: 47 }, (_, i) => `<i style="height:${12 + Math.round(77 * (0.5 + 0.45 * Math.sin(i * 44)) * (0.6 + 0.4 * Math.cos(i * 17)))}%;animation-delay:-${i * 0.117}s"></i>`).join('')}</div>
 <input type="range" min="0" max="1000" value="0" aria-label="播放进度"></div></section>`
}
export function play(delta = 0, exact = false) {
  S.track = Number(audio.dataset.track || S.track)
  const all = tracks()
  if (!all.length) return
  const next = exact ? delta : (S.track + delta + all.length) % all.length
  const nextURL = safe(all[next]?.url)
  if (!nextURL) return
  if (audio.src !== nextURL) {
    audio.dataset.track = next
    audio.src = nextURL
    S.track = next
  } else if (!delta && !exact && !audio.paused) {
    audio.pause()
    return
  }
  audio.play().catch(() => toast('音频暂时无法播放'))
  $$('.player').forEach((e) => (e.outerHTML = player()))
  mini()
}
function progress() {
  $$('.seek input').forEach((e) => {
    const frac = audio.currentTime / (audio.duration || 1)
    e.value = frac * 1000
    e.style.setProperty('--fill', frac * 100 + '%')
  })
  $$('.lyric').forEach((e) => {
    const lines = tracks()[S.track]?.body?.split('\n') || []
    const active = lines.filter((l) => {
      const m = l.match(/^\[(\d+):([\d.]+)\]/)
      return m && 60 * Number(m[1]) + Number(m[2]) <= audio.currentTime
    })
    e.textContent = active.length ? active.at(-1).replace(/^\[.*?\]/, '') : ''
  })
}
function mini() {
  const a = tracks()[S.track]
  let bar = $('#miniplayer')
  if (!a || audio.paused || !on('music')) {
    bar?.remove()
    return
  }
  if (!bar) {
    bar = document.createElement('div')
    bar.id = 'miniplayer'
    document.body.append(bar)
  }
  bar.innerHTML =
    link('music', art(a) + esc(a.title)) +
    btn('prev', icon('prev'), '', '上一首') +
    btn('play', icon('pause'), '', '暂停') +
    btn('next', icon('next'), '', '下一首')
}
export function audioSync() {
  mini()
  const current = tracks()[S.track] || tracks()[0]
  if (current && $('.mag-audio')) {
    $('.mag-audio .mag-card-title').textContent = current.title
    $('.mag-audio-cover').innerHTML = art(current)
    $('.mag-card-desc[data-now]').textContent = audio.paused
      ? '点击播放'
      : '正在播放'
  }
  $$('.musicplay').forEach((b) => {
    b.innerHTML = icon(audio.paused ? 'play' : 'pause')
    b.ariaLabel = audio.paused ? '播放' : '暂停'
  })
  document.body.classList.toggle('playing', !audio.paused)
  progress()
}
if (window === parent) audio.onended = () => {const mode=localStorage.esRepeat; if(mode==='single')play(S.track,true);else if(mode==='random')play(Math.floor(Math.random()*tracks().length),true);else if(mode!=='stop')play(1)}
const sync = () => {
  S.track = Number(audio.dataset.track || 0)
  audioSync()
}
for (const key of ['play', 'pause', 'loadedmetadata'])
  audio.addEventListener(key, sync)
audio.addEventListener('timeupdate', progress)
if (window !== parent)
  window.addEventListener('pagehide', () => {
    for (const key of ['play', 'pause', 'loadedmetadata'])
      audio.removeEventListener(key, sync)
    audio.removeEventListener('timeupdate', progress)
  })
document.addEventListener('input', (e) => {
  if (e.target.matches('.seek input') && audio.duration)
    audio.currentTime = (audio.duration * e.target.value) / 1000
})
function rowItems(compact = false) {
  const used = new Set(S.c.cards)
  const available = S.c.items
    .filter(
      (a) =>
        on(a.type) &&
        !used.has(a.id) &&
        ['works', 'cinema', 'games'].includes(a.type),
    )
    .sort((a, b) => Number(!!a.unfeatured) - Number(!!b.unfeatured))
  return S.c.cards
    .map((k, i) => slots()[i] || k)
    .filter((k) => k !== 'off')
    .map((k) =>
      k === 'player'
        ? compact
          ? ''
          : player()
        : smallCard(k) || smallCard(available.shift()?.id),
    )
    .join('')
}
const pref = (k) => S.c[(phone.matches ? 'mobile' : 'desktop') + k]
const slots = () => pref('Slots') || []
const pins = () => pref('Pins') || S.c.shortcuts
function b1() {
  return (
    header() +
    `<section class="hero">${art('alpine')}${identity('B1')}</section>${shortcuts(pins())}
 <div class="rowcards">${rowItems()}</div>`
  )
}
export function clock() {
  const t = new Date()
  return `<time>${t.toTimeString().slice(0, 5)}</time><span>${t.getMonth() + 1}月${t.getDate()}日&nbsp; 周${'日一二三四五六'[t.getDay()]}</span><b>${cut('utilities', 887, 1774, 599, 533, 131, 100, 'weatherico')}<em data-temp>${esc(S.temp || '—°')}</em></b>`
}
export async function weather() {
  const c = S.c,
    k = 'weather-' + c.lat + '-' + c.lon
  try {
    const cached = JSON.parse(localStorage[k] || '{}')
    if (Date.now() - cached.when < 1800000&&cached.code!=null){S.temp=cached.temp;S.weatherCode=cached.code}
    else {
      const r = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${Number(c.lat)}&longitude=${Number(c.lon)}&current=temperature_2m,weather_code&timezone=auto`,
        { signal: AbortSignal.timeout(12000) },
      )
      const current=(await r.json()).current,t=current.temperature_2m
      S.weatherCode=current.weather_code
      S.temp = Math.round(t) + '°'
      localStorage[k] = JSON.stringify({ temp: S.temp, code:S.weatherCode, when: Date.now() })
    }
  } catch {
    S.temp = '—°'
  }
  $$('[data-temp]').forEach((el) => (el.textContent = S.temp))
}
setInterval(() => {
  $$('.timebox').forEach((e) => (e.innerHTML = clock()))
}, 15000)
function b2() {
  return `<aside>${brand()}<div>${[
    'home',
    'works',
    'games',
    'cinema',
    'web',
    'tools',
    'blog',
    'photos',
    'files',
  ]
    .filter(on)
    .map((k) => link(k, icon(k) + names[k], k === 'home' ? 'active' : ''))
    .join(
      '',
    )}</div><div>${on('desk') ? link('desk', icon('desk') + '桌面模式') : ''}${btn('more', icon('more') + '更多')}</div></aside>
 <div class="workspace"><div class="bar2">${brand()}${btn('search', icon('search') + '搜索工具、作品和文章<kbd>⌘ K</kbd>', 'searchbox')}${on('assistant') ? btn('ask', icon('star'), 'aiStar') : ''}${themeButton()}${link('activity', icon('activity'))}${accountEntry()}</div>
 <div class="row2"><section class="card hero">${art('alpine')}${identity('B2')}</section>${link('clock', clock(), 'card timebox')}</div>
 <section class="card frequent"><div><b>常用工具</b>${link('tools', '全部工具 ' + icon('arrow'))}</div>${shortcuts(S.c.tools.slice(0, 6))}</section>
 <div class="rowcards">${rowItems(phone.matches)}</div></div>`
}
export function slideshow() {
  const slides = S.c.items.filter(
    (i) =>
      ['works', 'games', 'cinema'].includes(i.type) &&
      on(i.type) &&
      !i.unfeatured,
  )
  if (!slides.length && !on('about')) return ''
  if (!slides.length)
    return link(
      'about',
      art('alpine') + '<div class="description"><h2>关于我</h2></div>',
      'card feature',
    )
  const a = slides[S.slide % slides.length],
    num = (n) => String(n).padStart(2, '0')
  return `<section class="card feature ${a.art === 'board' ? 'hasboard' : ''}">${art(a)}
 <div class="description"><div>精选作品 <span>${num((S.slide % slides.length) + 1)} / ${num(slides.length)}</span></div>
 <h2>${esc(a.title)}</h2><p>${esc(a.subtitle)}${a.version ? ' ・ ' + esc(a.version) : ''}</p>
 ${link('item/' + a.id, '查看项目 ' + icon('arrow'), 'see')}</div>
 <div class="dots">${slides.map((x, i) => btn('slide:' + i, '', i === S.slide % slides.length ? 'lit' : '', x.title)).join('')}</div>
 <div class="slider">${btn('slide:' + ((S.slide - 1 + slides.length) % slides.length), icon('left'), 'circle', '前一项')}${btn('slide:' + ((S.slide + 1) % slides.length), icon('right'), 'circle', '下一项')}</div></section>`
}
function b3() {
  return (
    header() +
    `<div class="gallery"><section class="card hero">${art('alpine')}${identity('B3')}</section>${slideshow()}
 ${shortcuts(pins().filter((k) => !phone.matches || !['works', 'tools'].includes(k)))}
 ${slots()[0] ? smallCard(slots()[0]) : smallCard('slick') || smallCard(list('games')[0]?.id)}${slots()[1] ? smallCard(slots()[1]) : smallCard('inkeys') || smallCard(list('works')[0]?.id)}</div>`
  )
}
function magazine() {
  const c = S.c
  const isDay = document.body.classList.contains('day')
  const navKeys = pins().filter(on).slice(0, 4)
  const navLabels = {
    works: '作品',
    games: '游戏',
    tools: '工具',
    blog: '博客',
  }
  const selected = c.cards.map((key, i) => slots()[i] || key)
  const fallback = c.items
    .filter(
      (a) =>
        on(a.type) &&
        ['works', 'games', 'cinema'].includes(a.type) &&
        !selected.includes(a.id),
    )
    .sort((a, b) => Number(!!a.unfeatured) - Number(!!b.unfeatured))
  const topCards = selected
    .map((k) => {
      if (k === 'player') return 'player'
      if (k === 'off') return null
      const item = find(k)
      return item && on(item.type) ? item : fallback.shift()
    })
    .filter(Boolean)
  const track = tracks()[S.track] || tracks()[0]
  const catLabel = {
    works: '精选作品',
    games: '独立游戏',
    cinema: '3D / 实验',
  }
  const waveBars = Array.from(
    { length: 28 },
    (_, i) =>
      `<i style="height:${22 + Math.round(70 * Math.abs(Math.sin(i * 1.15 + 0.4)) * (0.65 + 0.35 * Math.cos(i * 0.5)))}%"></i>`,
  ).join('')
  const audioCard =
    track && on('music')
      ? `<article class="mag-card mag-audio">
          <div class="mag-audio-box">
            <div class="mag-audio-top">
              <div class="mag-audio-cover">${art(track)}</div>
              <div class="mag-wave">${waveBars}</div>
            </div>
            <div class="mag-audio-controls">
              <span class="mag-audio-label">SIDE A / NOW PLAYING</span>
              <div class="transport">
                ${btn('prev', icon('prev'), '', '上一首')}
                ${btn('play', icon(audio.paused ? 'play' : 'pause'), 'musicplay', audio.paused ? '播放' : '暂停')}
                ${btn('next', icon('next'), '', '下一首')}
              </div>
            </div>
          </div>
          <div class="mag-card-body">
            ${link('music', `<div class="mag-card-title">${esc(track.title)}</div>`)}
            <div class="mag-card-desc" data-now>点击播放</div>
            <div class="mag-card-foot">
              <span class="mag-tag">Audio / 音乐</span>
              ${link('music', '打开播放器 →', 'mag-more-link')}
            </div>
          </div>
        </article>`
      : ''

  return `<div class="mag-top-wrap">
    <header class="mag-top">
      <div style="display:flex;align-items:center;min-width:0;">
        ${link('home', esc(c.brand.toLowerCase()), 'mag-brand')}
        ${!isDay ? `<span class="mag-status-pill"><i></i>${esc(c.status)}</span>` : ''}
      </div>
      <nav class="mag-nav">
        ${navKeys.map((k) => link(k, navLabels[k] || esc(names[k]), S.page === k ? 'current' : '')).join('')}
        ${btn('more', '更多' + icon('down'))}
      </nav>
      <div class="mag-actions">
        ${on('assistant') ? btn('ask', icon('star')+'<span>AI</span>', 'mag-icon-btn mag-ai', 'AI 助手') : ''}
        ${btn('search', icon('search'), 'mag-icon-btn', '搜索')}
        ${btn('theme', icon(isDay ? 'sun' : 'moon'), 'mag-icon-btn', '切换明暗主题')}
        ${on('desk') ? link('desk', icon('desk') + '桌面模式', 'mag-desk-btn') : `<span class="mag-year">${new Date().getFullYear()}</span>`}
        ${accountEntry()}
      </div>
    </header>
  </div>

  <section class="mag-hero">
    <div class="mag-headline-row">
      <h1 class="mag-headline">${esc(c.name)}：<em>${esc(c.tagline.replace(/[。！]$/, ''))}</em><span class="mag-sticker">★ ${esc(c.status || 'OPEN FOR IDEAS')}</span></h1>
    </div>
    <div class="mag-pills">
      <a class="mag-pill" href="${esc(safe(c.github) || 'https://github.com')}" target="_blank" rel="noopener">${icon('github')}GitHub →</a>
      ${btn('contact', icon('contact') + '联系我 →', 'mag-pill')}
      ${on('about') ? link('about', '关于我', 'mag-pill ghost') : ''}
    </div>
    <div class="mag-subline"><span class="mag-spark">✦</span><span>${esc((c.bio || '').split('。')[0] || '用代码做些有趣又实用的网页、硬件和小游戏')}。</span></div>
  </section>

  <section class="mag-section">
    <div class="mag-section-head">
      <span class="mag-kicker">Selected Projects / Experiments ↓</span>
      ${on('works') ? link(topCards.filter(x=>x!=='player').every(x=>x.type==='games')&&on('games')?'games':'works', '查看全部 →', 'mag-more-link') : ''}
    </div>
    <div class="mag-grid">
      ${topCards
        .map((a) => {
          if (a === 'player') return audioCard
          const gameUrl =
            a.id === 'slick' || (a.type === 'games' && a.package)
              ? '/play.html?id=' + encodeURIComponent(a.id)
              : ''
          const wrapHref = (inner, cls = '') =>
            gameUrl
              ? `<a class="${cls}" href="${esc(gameUrl)}" target="_blank" rel="noopener">${inner}</a>`
              : link('item/' + a.id, inner, cls)
          return `<article class="mag-card">
              ${wrapHref(`<div class="mag-thumb">${art(a)}</div>`)}
              <div class="mag-card-body">
                ${link('item/'+a.id,`<div class="mag-card-title">${esc(a.title)}</div>`)}
                <div class="mag-card-desc">${esc((a.subtitle || '').split('海拥游戏大全')[0].slice(0,88))}${a.version ? ' · ' + esc(a.version) : ''}</div>
                <div class="mag-card-foot">
                  <span class="mag-tag">${esc(catLabel[a.type] || '作品')}</span>
                  ${wrapHref(a.id === 'slick' ? '新窗口试玩 →' : gameUrl ? '新窗口开玩 →' : '查看 →', 'mag-more-link')}
                </div>
              </div>
            </article>`
        })
        .join('')}
    </div>
  </section>

  <footer class="mag-foot">
    <span>© ${new Date().getFullYear()} ${esc(c.brand)} · Built with code &amp; curiosity</span>
    <div class="mag-foot-links">
      ${on('blog') ? link('blog', '博客文章') : ''}
      ${on('desk') ? link('desk', '桌面模式') : ''}
      ${btn('more', '更多导航')}
      <a href="https://status.duyuanjin2009.site" target="_blank" rel="noopener">服务状态 ↗</a>
    </div>
  </footer>`
}
import {clearRail} from './floors.js'
import {arrange} from './layout.js'
export function home(mode) {
  clearRail()
  S.setSkin(mode)
  if (mode === 'M') {
    app.className = 'home magazine M'
    app.innerHTML = magazine() + foot()
    if (!$('.mag-grid').children.length) $('.mag-section').remove()
    arrange(mode)
    audioSync()
    return
  }
  app.className = 'home ' + mode
  app.innerHTML = { B1: b1, B2: b2, B3: b3 }[mode]() + foot()
  const row = $('.rowcards')
  if (row) row.style.setProperty('--cards', row.children.length)
  if (mode === 'B2') weather()
  arrange(mode)
  audioSync()
}
