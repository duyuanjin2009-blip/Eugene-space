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
export function art(a, cls = '') {
  if (typeof a === 'string') a = { art: a }
  if (safe(a?.cover))
    return `<img class="art ${cls}" src="${esc(safe(a.cover))}" alt="">`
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
      ['B1', 'B2', 'B3'].includes(localStorage.esHome) &&
      localStorage.esHome) ||
    (phone.matches ? S.c.mobile : S.c.desktop)
  )
}
export const brand = () =>
  link('home', `<img src="/symbol.svg" alt="">${esc(S.c.brand)}`, 'brand')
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
 <div class="right">${btn('ask', icon('star'), 'aiStar')}${btn('search', icon('search'))}${themeButton()}${on('desk') ? link('desk', icon('desk') + '桌面模式', 'deskbtn') : ''}</div></header>`
}
export const themeButton = () =>
  btn(
    'theme',
    icon(document.body.classList.contains('day') ? 'sun' : 'moon'),
    '',
    '切换明暗主题',
  )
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
  return `<nav class="bottom">${['home', 'works', 'tools', 'more']
    .filter(on)
    .map((k, i) => {
      const html =
        icon(k) +
        { home: '首页', works: '作品', tools: '工具', more: '更多' }[k]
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
 <div class="social">${link('about', '关于我 ' + icon('arrow'), 'aboutbtn')}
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
  return link(
    a.id === 'slick' ? 'play/slick' : 'item/' + a.id,
    art(a) +
      `<div class="pcaption">${id === 'board' ? '<small>精选作品</small>' : ''}<strong>${esc(a.title)}</strong>${id === 'slick' ? `<span class="playmini">${icon('play')}</span>` : icon('arrow')}</div>`,
    'card project ' + id,
  )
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
  $$('.musicplay').forEach((b) => {
    b.innerHTML = icon(audio.paused ? 'play' : 'pause')
    b.ariaLabel = audio.paused ? '播放' : '暂停'
  })
  document.body.classList.toggle('playing', !audio.paused)
  progress()
}
if (window === parent) audio.onended = () => play(1)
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
    if (Date.now() - cached.when < 1800000) S.temp = cached.temp
    else {
      const r = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${Number(c.lat)}&longitude=${Number(c.lon)}&current=temperature_2m&timezone=auto`,
        { signal: AbortSignal.timeout(12000) },
      )
      const t = (await r.json()).current.temperature_2m
      S.temp = Math.round(t) + '°'
      localStorage[k] = JSON.stringify({ temp: S.temp, when: Date.now() })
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
 <div class="workspace"><div class="bar2">${brand()}${btn('search', icon('search') + '搜索工具、作品和文章<kbd>⌘ K</kbd>', 'searchbox')}${btn('ask', icon('star'), 'aiStar')}${themeButton()}${link('activity', icon('activity'))}</div>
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
export function home(mode) {
  app.className = 'home ' + mode
  app.innerHTML = { B1: b1, B2: b2, B3: b3 }[mode]() + foot()
  const row = $('.rowcards')
  if (row) row.style.setProperty('--cards', row.children.length)
  if (mode === 'B2') weather()
  audioSync()
}
