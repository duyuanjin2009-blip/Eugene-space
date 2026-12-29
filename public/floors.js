import { S, app, phone, esc, icon, names, safe, on, link, btn } from './ui.js'
import { sections } from './paths.js'
import { kitTools } from './tool-list.js'
import { visible, card } from './friend-cards.js'

export const groups = {
  journal: ['博客', 'Journal', 'blog', 'mag', 'blog'],
  arcade: ['游戏', 'Arcade', 'games', '3', 'games'],
  portfolio: [
    '个人作品',
    'Selected work',
    'works',
    '3',
    'works',
    'projects',
    'web',
    'experiments',
  ],
  devices: [
    '硬件与模型',
    'Hardware & models',
    'hardware',
    '3',
    'hardware',
    'models',
    'firmware',
  ],
  toolbox: ['实用工具', 'Tools', 'tools', '4', 'tools'],
  mediaHub: [
    '摄影与影音',
    'Gallery',
    'photos',
    'waterfall',
    'photos',
    'music',
    'cinema',
  ],
  recentLife: [
    '最近动态',
    'Updates',
    'clock',
    '1',
    'moments',
    'updates',
    'notice',
    'roadmap',
  ],
  connections: ['友情链接', 'Friends', 'links', '3', 'friends'],
}
const keys = Object.keys(groups)
export const bound = (v, min, max, fallback) =>
  v === '' || !Number.isFinite(+v)
    ? fallback
    : Math.min(max, Math.max(min, Math.round(+v)))
const color = (v, fallback) => (/^#[0-9a-f]{6}$/i.test(v) ? v : fallback)
export function upgrade(d) {
  if (d.floorsVersion) return d
  const blocks = [...d.blocks]
  const i = blocks.findIndex((k) => ['cards', 'directory'].includes(k))
  blocks.splice(
    i < 0 ? blocks.length : i,
    0,
    ...keys.filter((k) => !blocks.includes(k)),
  )
  return { ...d, blocks, floorsVersion: 1 }
}
export const railDefaults = (mobile) => ({
  enabled: true,
  cover: true,
  intro: true,
  footer: true,
  labels: true,
  glass: true,
  length: mobile ? 10 : 15,
  thickness: 2,
  gap: mobile ? 8 : 11,
  edge: mobile ? 16 : 10,
  opacity: 75,
  delay: 2200,
  highlight: '#38c994',
  blur: mobile ? 14 : 20,
  tint: 78,
  background: 'aurora',
})
export function settings(key, d, mobile) {
  const [title, sub, glyph, layout] = groups[key]
  return {
    title,
    sub,
    glyph,
    layout: mobile
      ? key === 'journal' || key === 'recentLife'
        ? '1'
        : '2'
      : layout,
    count: key === 'journal' ? 5 : key === 'toolbox' ? 8 : 6,
    sort: 'latest',
    style:
      key === 'toolbox'
        ? 'small'
        : key === 'recentLife'
          ? 'text'
          : key === 'journal' && mobile
            ? 'split'
            : 'cover',
    radius: 22,
    auto: true,
    manual: [],
    ...d.floor?.[key],
  }
}
export function entries(key, c) {
  const types = groups[key].slice(4).filter((t) => !c.hidden?.includes(t))
  if (key === 'toolbox')
    return types.length && !c.hidden?.includes('kits')
      ? kitTools.map(([id, title, subtitle, path]) => ({
          id,
          title,
          subtitle,
          path,
          type: 'tools',
          hits37: c.toolHits37?.[id] || 0,
        }))
      : []
  if (key === 'connections')
    return types.length
      ? visible(c).map((v) => ({
          ...v,
          id: v.url,
          title: v.name,
          type: 'friends',
        }))
      : []
  return (c.items || []).filter(
    (v) =>
      types.includes(v.type) &&
      !v.draft &&
      !v.deleted &&
      !(v.publishAt > Date.now()) &&
      !(v.endAt && v.endAt <= Date.now()),
  )
}
const when = (v) =>
  Number(v.publishAt || v.updated || v.created) || Date.parse(v.date) || 0
function sorted(data, o) {
  if (o.sort === 'manual')
    return o.manual.map((id) => data.find((x) => x.id === id)).filter(Boolean)
  if (o.sort === 'random') {
    for (let i = data.length - 1; i > 0; i--) {
      let n = Math.floor(Math.random() * (i + 1))
      ;[data[n], data[i]] = [data[i], data[n]]
    }
    return data
  }
  return data.sort(
    (a, b) =>
      (o.sort === 'hot'
        ? (b.hits37 || 0) - (a.hits37 || 0)
        : Number(!!(b.featured || b.pinned)) -
          Number(!!(a.featured || a.pinned))) || when(b) - when(a),
  )
}
function tile(v, o, i) {
  const type = v.type
  if (type === 'friends')
    return card(
      v,
      o.style === 'cover' && v.cover
        ? 'cover'
        : o.style === 'text'
          ? 'mini'
          : 'card',
    )
  const game = type === 'games',
    tool = type === 'tools',
    blog = type === 'blog'
  const title = esc(v.title),
    url =
      safe(v.cover || (type === 'photos' && !v.video ? v.url : '')) ||
      (['board', 'alpine'].includes(v.art) ? '/media/' + v.art + '.webp' : '')
  const date = when(v)
    ? new Date(when(v))
        .toLocaleDateString('zh-CN', {
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
        })
        .replaceAll('/', '.')
    : ''
  const meta = [
    blog ? (v.sourceUrl ? '转载' : '原创') : v.category || sections[type],
    !tool && !game && date,
    (game || blog) && v.hits37 > 0
      ? v.hits37 + (game ? ' 次游玩 · 30 天' : ' 次阅读 · 30 天')
      : '',
  ]
    .filter(Boolean)
    .map(esc)
    .join(' · ')
  const glyph = tool
    ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round"><path d="' +
      esc(v.path) +
      '"/></svg>'
    : icon(type)
  const pic =
    o.style === 'text'
      ? ''
      : '<div class="cover37">' +
        glyph +
        (url
          ? '<img alt="" decoding="async" loading="lazy" src="' +
            esc(url) +
            '">'
          : '') +
        (game ? '<span>立即游玩 ↗</span>' : '') +
        '</div>'
  const body =
    pic +
    '<div class="info37">' +
    (!tool ? '<small>' + meta + '</small>' : '') +
    '<strong>' +
    title +
    '</strong>' +
    (v.subtitle || v.description
      ? '<p>' + esc(v.subtitle || v.description) + '</p>'
      : '') +
    '</div>'
  const cls = 'tile37 tone' + (i % 4)
  return game && (v.package || v.id === 'slick')
    ? '<a target="_blank" rel="noopener" class="' +
        cls +
        '" href="/play.html?id=' +
        encodeURIComponent(v.id) +
        '" aria-label="立即游玩 ' +
        title +
        '">' +
        body +
        '</a>'
    : link((tool ? 'kits/' : 'item/') + v.id, body, cls).replace(
        /aria-label="[^"]*"/,
        'aria-label="' + title + '"',
      )
}
export function floor(key, d) {
  const o = settings(key, d, phone.matches)
  const data = sorted(entries(key, S.c), o)
  const types = groups[key].slice(4).filter(on)
  if (
    !types.length ||
    (!data.length &&
      o.auto &&
      !(key === 'connections' && S.c.friendOptions?.applications))
  )
    return null
  const el = document.createElement('section')
  el.className = 'homeExtra floor37'
  el.style.setProperty('--radius37', bound(o.radius, 0, 42, 22) + 'px')
  if (color(o.bg, '')) el.style.setProperty('--fill37', o.bg)
  const available = types.filter((t) => data.some((v) => v.type === t))
  const heading = o.title || groups[key][0]
  const tabs =
    available.length > 1
      ? '<div class="tabs37">' +
        ['', ...available]
          .map(
            (t) =>
              '<button type="button" data-tab37="' +
              t +
              '" aria-pressed="' +
              !t +
              '">' +
              (sections[t] || '全部') +
              '</button>',
          )
          .join('') +
        '</div>'
      : ''
  el.setAttribute('aria-label', heading)
  el.innerHTML =
    '<div class="head37">' +
    (o.glyph !== 'none'
      ? icon(
          [
            'blog',
            'games',
            'works',
            'tools',
            'hardware',
            'photos',
            'clock',
            'links',
            'github',
            'music',
            'star',
          ].includes(o.glyph)
            ? o.glyph
            : groups[key][2],
        )
      : '') +
    '<h2>' +
    esc(heading) +
    '</h2><small>' +
    esc(o.sub) +
    '</small><div class="more37"></div></div>' +
    tabs +
    '<div class="grid37"></div>'
  const grid = el.querySelector('.grid37')
  function draw(t = '') {
    const rows = (t ? data.filter((v) => v.type === t) : data).slice(
      0,
      bound(o.count, 1, 24, 6),
    )
    const layout = ['1', '2', '3', '4', 'mag', 'strip', 'waterfall'].includes(
      o.layout,
    )
      ? o.layout
      : '3'
    const style = ['text', 'cover', 'small', 'split', 'large'].includes(o.style)
      ? o.style
      : 'cover'
    el.querySelector('.more37').innerHTML = link(
      t || available[0] || types[0],
      (t || available.length > 1
        ? '查看' + sections[t || available[0]]
        : '查看全部') + ' ↗',
    )
    grid.className = 'grid37 layout-' + layout + ' style-' + style
    grid.style.setProperty(
      '--cols37',
      Math.min(rows.length || 1, Number(layout) || 3),
    )
    grid.innerHTML =
      rows.map((v, i) => tile(v, o, i)).join('') ||
      '<p class="empty37">' +
        (key === 'connections' && S.c.friendOptions?.applications
          ? '欢迎申请交换链接'
          : '暂无公开内容') +
        '</p>'
    grid.scrollLeft = 0
  }
  el.addEventListener(
    'error',
    (e) => {
      if (e.target.matches?.('.cover37 img')) e.target.remove()
    },
    true,
  )
  el.querySelectorAll('[data-tab37]').forEach(
    (b) =>
      (b.onclick = () => {
        el.querySelectorAll('[data-tab37]').forEach((a) =>
          a.setAttribute('aria-pressed', String(a === b)),
        )
        draw(b.dataset.tab37)
      }),
  )
  draw()
  return el
}
let cancel
export function clearRail() {
  cancel?.()
  cancel = null
}
export function mountRail(d, edges) {
  clearRail()
  const mobile = phone.matches
  const o = { ...railDefaults(mobile), ...d.rail }
  const controller = new AbortController(),
    { signal } = controller
  let timer, frame, rail
  const css = (k, v) => app.style.setProperty('--' + k + '37', v)
  app.classList.toggle('glass37', !!o.glass)
  css('blur', bound(o.blur, 0, 40, 16) + 'px')
  css('tint', bound(o.tint, 48, 100, 78) + '%')
  css(
    'sky',
    o.background === 'image'
      ? 'url("/media/alpine.webp")'
      : o.background === 'plain'
        ? 'none'
        : 'radial-gradient(ellipse at 5% 30%,#29ba9838,transparent 62%),radial-gradient(ellipse at 90% 70%,#6486eb38,transparent 60%)',
  )
  cancel = () => {
    clearTimeout(timer)
    cancelAnimationFrame(frame)
    controller.abort()
    rail?.remove()
    app.classList.remove('glass37')
  }
  if (!o.enabled) return
  css(
    'start',
    Math.max(30, bound(o.edge, 14, 60, 16) + bound(o.length, 6, 30, 10) + 4) +
      'px',
  )
  frame = requestAnimationFrame(() => {
    const targets = []
    function add(el, label) {
      if (el && el.getClientRects().length && el.offsetHeight)
        targets.push({ el, label })
    }
    if (o.cover) add(document.getElementById('welcome'), '封面')
    edges.forEach((el) => {
      if (el.dataset.block37 === 'intro' && o.intro) add(el, '个人简介')
      else if (el.classList.contains('floor37'))
        add(el, el.getAttribute('aria-label'))
      else if (el.dataset.block37 === 'directory' && o.footer)
        add(el, '功能导航')
      else if (['newest', 'feed', 'note', 'cards'].includes(el.dataset.block37))
        add(
          el,
          { newest: '最新文章', feed: '近期更新', note: '寄语', cards: '精选' }[
            el.dataset.block37
          ],
        )
    })
    if (o.footer) add(app.querySelector('.mag-foot,footer.footnote'), '页脚')
    if (!targets.length) return
    rail = document.createElement('nav')
    rail.className = 'rail37'
    rail.setAttribute('aria-label', '首页快速定位')
    rail.style.cssText =
      '--len:' +
      bound(o.length, 6, 30, 14) +
      'px;--thick:' +
      bound(o.thickness, 1, 5, 2) +
      'px;--edge:' +
      bound(o.edge, mobile ? 14 : 0, 60, 14) +
      'px;--opacity:' +
      bound(o.opacity, 25, 100, 75) / 100 +
      ';--hi:' +
      color(o.highlight, '#38c994')
    rail.innerHTML =
      targets
        .map(
          ({ label }, i) =>
            '<button type="button" data-jump="' +
            i +
            '" aria-label="' +
            esc(label) +
            '"><i></i>' +
            (o.labels ? '<span>' + esc(label) + '</span>' : '') +
            '</button>',
        )
        .join('') +
      '<button type="button" aria-label="返回顶部" data-jump="-1">↑' +
      (o.labels ? '<span>回到顶部</span>' : '') +
      '</button>'
    document.body.append(rail)
    const buttons = [...rail.children]
    let current = -1,
      raf = 0,
      start = null,
      dragged = false,
      chosen
    function size() {
      rail.style.setProperty(
        '--step',
        Math.min(
          24 + bound(o.gap, 0, 22, 10),
          Math.max(12, Math.floor((innerHeight - 118) / buttons.length)),
        ) + 'px',
      )
    }
    function track() {
      raf = 0
      let next = 0
      for (const [i, t] of targets.entries())
        if (t.el.getBoundingClientRect().top <= innerHeight * 0.32) next = i
      if (scrollY + innerHeight >= document.documentElement.scrollHeight - 3)
        next = targets.length - 1
      if (next !== current) {
        buttons[current]?.removeAttribute('aria-current')
        buttons[next].setAttribute('aria-current', 'location')
        current = next
      }
    }
    const collapse = () => {
      rail.classList.remove('open37')
      clearTimeout(timer)
    }
    function expand() {
      rail.classList.add('open37')
      clearTimeout(timer)
      const delay = bound(o.delay, 0, 15000, 2200)
      if (delay) timer = setTimeout(collapse, delay)
    }
    function jump(b) {
      const el = targets[+b.dataset.jump]?.el
      const behavior = matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'instant'
        : 'smooth'
      scrollTo({
        top: el
          ? Math.max(0, scrollY + el.getBoundingClientRect().top - 18)
          : 0,
        behavior,
      })
      if (el && behavior === 'smooth')
        el.animate(
          [
            { outline: '2px solid transparent' },
            { outline: '2px solid var(--accent)' },
            { outline: '2px solid transparent' },
          ],
          { duration: 1100 },
        )
      collapse()
    }
    rail.onpointerenter = (e) => {
      if (e.pointerType === 'mouse') expand()
    }
    rail.onpointerleave = (e) => {
      if (e.pointerType === 'mouse') collapse()
    }
    rail.onpointerdown = (e) => {
      if (e.pointerType === 'mouse') return
      const b = e.target.closest('button')
      if (!b) return
      start = { y: e.clientY, open: rail.classList.contains('open37') }
      dragged = false
      chosen = b
      b.setPointerCapture(e.pointerId)
      expand()
    }
    rail.onpointermove = (e) => {
      if (!start || (Math.abs(e.clientY - start.y) < 6 && !dragged)) return
      dragged = true
      chosen.classList.remove('pick37')
      chosen = buttons.reduce((best, b) =>
        Math.abs(
          b.getBoundingClientRect().top + b.offsetHeight / 2 - e.clientY,
        ) <
        Math.abs(
          best.getBoundingClientRect().top + best.offsetHeight / 2 - e.clientY,
        )
          ? b
          : best,
      )
      chosen.classList.add('pick37')
      clearTimeout(timer)
    }
    rail.onpointerup = () => {
      if (start) {
        chosen.classList.remove('pick37')
        if (dragged || start.open || !o.labels) jump(chosen)
        else expand()
        start = null
      }
    }
    rail.onpointercancel = () => {
      start = null
      chosen?.classList.remove('pick37')
      collapse()
    }
    rail.onclick = (e) => {
      const b = e.target.closest('button')
      if (
        b &&
        (!e.detail || e.pointerType === 'mouse' || (!mobile && !e.pointerType))
      )
        jump(b)
    }
    rail.onkeydown = (e) => {
      if (e.key === 'Escape') {
        collapse()
        e.target.blur()
      }
    }
    document.addEventListener(
      'pointerdown',
      (e) => {
        if (!rail.contains(e.target)) collapse()
      },
      { signal },
    )
    addEventListener(
      'scroll',
      () => {
        if (!raf) raf = requestAnimationFrame(track)
      },
      { passive: true, signal },
    )
    addEventListener(
      'resize',
      () => {
        size()
        track()
      },
      { signal },
    )
    signal.addEventListener('abort', () => cancelAnimationFrame(raf))
    size()
    track()
  })
}
