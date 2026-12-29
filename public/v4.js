import { $, $$, S, esc, icon, names, on, safe, toast } from './ui.js'

const groups = [
  {
    title: '主要入口',
    items: [
      ['home', '首页', '个人简介、精选内容与快捷入口'],
      ['about', '关于我', '个人简介与联系方式'],
      ['works', '博客与作品', '作品、文章和项目内容'],
      ['games', '游戏厅', '小游戏与最近游玩'],
      ['assistant', 'AI 工作台', '对话、联网搜索与创作工具'],
    ],
  },
  {
    title: '内容与资源',
    items: [
      ['files', '资源中心', '网盘、下载与公开资源'],
      ['tools', '在线工具', '常用工具与本地处理'],
      ['event', '活动中心', '当前活动与活动记录'],
      ['gallery', '图床相册', '图片资源与相册'],
      ['links', '全站链接', '公开页面与站内导航'],
    ],
  },
  {
    title: '社区与个人',
    items: [
      ['guest', '留言板', '访客留言与回复'],
      ['rooms', '聊天室', '公共聊天室'],
      ['updates', '网站动态', '公开更新记录'],
      ['mine', '我的收藏', '收藏与最近使用'],
      ['preferences', '设置', '主题、布局与个人偏好'],
    ],
  },
]

const adminItem = ['admin', '管理后台', '仅管理员可见']
let root
let toggle
let drawer
let scrim
let command
let commandInput
let commandList
let lastFocus
let clockTimer
let selected = 0

const menuGlyph = () => '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="2"><path d="M4 6h16M4 12h16M4 18h16"/></svg>'

function routeItems() {
  const all = groups.flatMap((g) => g.items)
  if (S.admin) all.push(adminItem)
  return all.filter(([key]) => key === 'home' || on(key))
}

function currentRoute() {
  return (location.hash.slice(1) || 'home').split('/')[0] || 'home'
}

function recentItems(kind = 'recent') {
  try {
    const key = `es4:${S.member ? S.member.uid + ':' : ''}${kind}`
    return JSON.parse(localStorage.getItem(key) || '[]').filter((item) => item?.path)
  } catch {
    return []
  }
}

function labelFor(path, fallback = path) {
  const key = String(path).replace(/^#/, '').split('/')[0]
  return names[key] || fallback
}

function navigate(path) {
  const value = String(path).replace(/^#/, '')
  closeDrawer()
  closeCommand()
  if (location.hash === `#${value}`) {
    dispatchEvent(new HashChangeEvent('hashchange'))
  } else {
    location.hash = value
  }
}

function accountMarkup() {
  const member = S.member
  const name = member?.nick || '访客'
  const detail = member ? '已登录，可跨设备同步' : '登录后同步收藏与历史'
  const avatar = member?.avatar || [...name][0] || '?'
  return `<div class="v4-drawer-account"><span class="v4-avatar">${esc(avatar)}</span><div><strong>${esc(name)}</strong><small>${esc(detail)}</small></div><span style="margin-left:auto;color:var(--sub)">${icon(member ? 'account' : 'right')}</span></div>`
}

function navMarkup() {
  const current = currentRoute()
  return groups
    .map((group) => {
      const items = group.items
        .filter(([key]) => key === 'home' || on(key))
        .map(
          ([key, title, desc]) =>
            `<button class="v4-nav-item" type="button" data-v4-route="${esc(key)}" data-current="${key === current}" title="${esc(desc)}">${icon(key)}<span>${esc(title)}</span></button>`,
        )
        .join('')
      return items ? `<section class="v4-group"><h2 class="v4-group-title">${esc(group.title)}</h2>${items}</section>` : ''
    })
    .join('')
}

function historyMarkup(kind, title, glyph) {
  const records = recentItems(kind).slice(0, 4)
  return `<section class="v4-group"><h2 class="v4-group-title">${esc(title)}</h2>${records.length ? records.map((item) => `<button type="button" class="v4-history-item" data-v4-route="${esc(item.path)}">${icon(glyph)}<span>${esc(item.title || labelFor(item.path))}</span></button>`).join('') : '<p class="v4-history-empty">暂无记录</p>'}</section>`
}

function drawerMarkup() {
  const brand = S.c?.brand || 'Eugene Space'
  const symbol = safe(S.c?.symbol) || '/symbol.svg'
  return `<aside class="v4-drawer" aria-label="全站导航" aria-hidden="true"><div class="v4-drawer-head"><div class="v4-shell-row"><a class="v4-drawer-brand" href="#home" data-v4-route="home"><img src="${esc(symbol)}" alt=""><span><strong>${esc(brand)}</strong><small>v4.0.0 alpha</small></span></a><button type="button" class="v4-close" data-v4-close aria-label="关闭导航">${icon('close')}</button></div>${accountMarkup()}</div><div class="v4-drawer-body">${navMarkup()}${historyMarkup('stars', '收藏', 'star')}${historyMarkup('recent', '最近使用', 'activity')}</div><div class="v4-drawer-foot"><div class="v4-clock"><time data-v4-clock>--:--</time><small data-v4-date>正在读取时间</small></div><button type="button" class="v4-drawer-action" data-v4-search>${icon('search')}<span>全站搜索</span></button><button type="button" class="v4-drawer-action" data-v4-theme>${icon(document.body.classList.contains('day') ? 'sun' : 'moon')}<span>${document.body.classList.contains('day') ? '日间模式' : '夜间模式'}</span></button></div></aside>`
}

function headerHost() {
  return $('#app .top') || $('#app .bar2') || $('#app .mag-top')
}

function mountHeaderButton() {
  const host = headerHost()
  if (!host) {
    toggle = null
    return
  }
  let button = $('.v4-header-menu', host)
  if (!button) {
    button = document.createElement('button')
    button.type = 'button'
    button.className = 'v4-header-menu'
    button.setAttribute('aria-label', '打开全站导航')
    button.setAttribute('aria-expanded', 'false')
    button.innerHTML = menuGlyph()
    button.addEventListener('click', () => (drawer.dataset.open === 'true' ? closeDrawer() : openDrawer()))
    host.prepend(button)
  }
  toggle = button
}

function mountHomeClock() {
  const home = $('#app.home')
  if (!home) return
  const existing = $('.timebox', home)
  if (existing) {
    existing.dataset.v4HomeClock = 'true'
    return
  }
  if ($('.v4-home-clock', home)) return
  const host = $('.mag-top-wrap', home) || $('.top', home) || $('.bar2', home)
  if (!host) return
  const clock = document.createElement('div')
  clock.className = 'v4-home-clock'
  clock.setAttribute('aria-label', '当前时间')
  clock.innerHTML = '<time data-v4-home-time>--:--:--</time><span data-v4-home-date>正在读取时间</span>'
  host.after(clock)
}

function createShell() {
  if (root) return
  root = document.createElement('div')
  root.id = 'v4-shell'
  root.innerHTML = `<div class="v4-scrim" data-open="false"></div>${drawerMarkup()}<a class="v4-activity" href="#updates" data-v4-route="updates" aria-label="查看网站动态">${icon('activity')}<span>网站动态</span></a><div class="v4-command" hidden><div class="v4-command-box" role="dialog" aria-modal="true" aria-label="全站命令面板"><div class="v4-command-search">${icon('search')}<input type="search" autocomplete="off" placeholder="搜索功能、页面或快捷操作" aria-label="搜索功能、页面或快捷操作"><kbd>Esc</kbd></div><div class="v4-command-list" role="listbox"></div></div></div>`
  document.body.append(root)
  toggle = null
  scrim = $('.v4-scrim', root)
  drawer = $('.v4-drawer', root)
  command = $('.v4-command', root)
  commandInput = $('.v4-command-search input', root)
  commandList = $('.v4-command-list', root)
  bindEvents()
  mountHeaderButton()
  clockTimer = setInterval(updateClock, 1000)
  updateClock()
}

function updateClock() {
  if (!root) return
  const now = new Date(Date.now() + (Number(S.clockOffset) || 0))
  const use12 = localStorage.getItem('esClock12') === '1'
  const time = now.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: use12 })
  const date = now.toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'short' })
  $$('[data-v4-clock]', root).forEach((node) => (node.textContent = time))
  $$('[data-v4-date]', root).forEach((node) => (node.textContent = date))
  $$('[data-v4-home-time]').forEach((node) => (node.textContent = time))
  $$('[data-v4-home-date]').forEach((node) => (node.textContent = date))
  $$('.timebox[data-v4-home-clock] time').forEach((node) => (node.textContent = time))
  $$('.timebox[data-v4-home-clock] span').forEach((node) => (node.textContent = date))
}

function refresh() {
  if (!root) return
  const wasOpen = drawer?.dataset.open === 'true'
  drawer.outerHTML = drawerMarkup()
  drawer = $('.v4-drawer', root)
  drawer.dataset.open = wasOpen ? 'true' : 'false'
  drawer.setAttribute('aria-hidden', wasOpen ? 'false' : 'true')
  mountHeaderButton()
  mountHomeClock()
  updateClock()
  const activity = $('.v4-activity', root)
  activity.hidden = !(on('event') && on('updates') && S.c?.event?.id)
  updateCurrent()
}

function updateCurrent() {
  const current = currentRoute()
  $$('.v4-nav-item', root).forEach((item) => (item.dataset.current = item.dataset.v4Route.split('/')[0] === current ? 'true' : 'false'))
}

function openDrawer() {
  if (!toggle) mountHeaderButton()
  lastFocus = document.activeElement
  drawer.dataset.open = 'true'
  scrim.dataset.open = 'true'
  drawer.setAttribute('aria-hidden', 'false')
  toggle?.setAttribute('aria-expanded', 'true')
  toggle?.setAttribute('aria-label', '关闭全站导航')
  document.body.classList.add('v4-shell-open')
  requestAnimationFrame(() => $('.v4-close', drawer)?.focus())
}

function closeDrawer() {
  if (!drawer) return
  drawer.dataset.open = 'false'
  scrim.dataset.open = 'false'
  drawer.setAttribute('aria-hidden', 'true')
  toggle?.setAttribute('aria-expanded', 'false')
  toggle?.setAttribute('aria-label', '打开全站导航')
  if (!command || command.hidden) document.body.classList.remove('v4-shell-open')
  if (lastFocus?.focus) lastFocus.focus({ preventScroll: true })
}

function openCommand() {
  closeDrawer()
  command.hidden = false
  document.body.classList.add('v4-shell-open')
  selected = 0
  commandInput.value = ''
  renderCommand()
  requestAnimationFrame(() => commandInput.focus())
}

function closeCommand() {
  if (!command || command.hidden) return
  command.hidden = true
  if (drawer?.dataset.open !== 'true') document.body.classList.remove('v4-shell-open')
}

function renderCommand() {
  const query = commandInput.value.trim().toLocaleLowerCase()
  const items = routeItems().filter(([key, title, desc]) => !query || `${key} ${title} ${desc}`.toLocaleLowerCase().includes(query))
  if (!items.length) {
    commandList.innerHTML = '<p class="v4-command-empty">没有匹配的公开功能</p>'
    return
  }
  selected = Math.min(selected, items.length - 1)
  commandList.innerHTML = items.map(([key, title, desc], index) => `<button type="button" class="v4-command-item" role="option" aria-selected="${index === selected}" data-v4-command-route="${esc(key)}">${icon(key)}<span><b>${esc(title)}</b><small>${esc(desc)}</small></span>${index === selected ? '<span class="v4-command-meta">↵ 打开</span>' : ''}</button>`).join('')
}

function bindEvents() {
  scrim.addEventListener('click', closeDrawer)
  root.addEventListener('click', (event) => {
    const route = event.target.closest('[data-v4-route]')
    if (route) {
      event.preventDefault()
      navigate(route.dataset.v4Route)
      return
    }
    if (event.target.closest('[data-v4-close]')) return closeDrawer()
    if (event.target.closest('[data-v4-search]')) return openCommand()
    if (event.target.closest('[data-v4-theme]')) {
      document.querySelector('[data-act="theme"]')?.click()
      setTimeout(refresh, 0)
      return
    }
    const commandRoute = event.target.closest('[data-v4-command-route]')
    if (commandRoute) navigate(commandRoute.dataset.v4CommandRoute)
  })
  commandInput.addEventListener('input', () => {
    selected = 0
    renderCommand()
  })
  commandInput.addEventListener('keydown', (event) => {
    const count = $$('.v4-command-item', commandList).length
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      selected = count ? (selected + 1) % count : 0
      renderCommand()
      $('.v4-command-item[aria-selected="true"]', commandList)?.scrollIntoView({ block: 'nearest' })
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      selected = count ? (selected - 1 + count) % count : 0
      renderCommand()
      $('.v4-command-item[aria-selected="true"]', commandList)?.scrollIntoView({ block: 'nearest' })
    } else if (event.key === 'Enter') {
      event.preventDefault()
      $('.v4-command-item[aria-selected="true"]', commandList)?.click()
    } else if (event.key === 'Escape') {
      event.preventDefault()
      closeCommand()
    }
  })
  command.addEventListener('click', (event) => {
    if (event.target === command) closeCommand()
  })
  document.addEventListener('keydown', (event) => {
    // Ctrl/Cmd+K already opens the established full-site search. Keep that
    // shortcut compatible with existing pages and tests. The v4 command
    // palette uses the unambiguous Ctrl/Cmd+Shift+K shortcut instead.
    if ((event.metaKey || event.ctrlKey) && event.shiftKey && event.key.toLowerCase() === 'k') {
      event.preventDefault()
      event.stopImmediatePropagation()
      command.hidden ? openCommand() : closeCommand()
    } else if (event.key === 'Escape') {
      if (!command.hidden) closeCommand()
      else if (drawer.dataset.open === 'true') closeDrawer()
    }
  }, true)
  window.addEventListener('hashchange', () => {
    updateCurrent()
    setTimeout(refresh, 0)
  })
  window.addEventListener('storage', (event) => {
    if (event.key?.startsWith('es4:') || event.key === 'esMemberChanged') refresh()
  })
}

export function initV4Shell() {
  if (!S.c) return
  createShell()
  mountHeaderButton()
  mountHomeClock()
  refresh()
}

