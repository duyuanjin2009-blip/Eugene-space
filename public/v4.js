import { $, $$, S, esc, icon, on } from './ui.js'

// The three-line control is intentionally a short quick-jump list. It does
// not replace any page navigation and it does not expose the full site tree.
const quickItems = [
  ['home', '首页', '返回首屏'],
  ['about', 'About · 关于我', '个人简介与联系'],
  ['blog', '博客', '文章与阅读'],
  ['works', '作品集', '作品与项目'],
  ['games', '游戏厅', '小游戏入口'],
  ['assistant', 'AI 助手', 'AI 功能入口'],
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
let selected = 0

const menuGlyph = () => '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="2"><path d="M4 6h16M4 12h16M4 18h16"/></svg>'

function visibleItems() {
  const items = quickItems.filter(([key]) => key === 'home' || on(key))
  if (S.admin) items.push(adminItem)
  return items
}

function currentRoute() {
  return (location.hash.slice(1) || 'home').split('/')[0] || 'home'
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

function drawerMarkup() {
  return `<aside class="v4-drawer" aria-label="快捷跳转" aria-hidden="true">
    <div class="v4-quick-head"><strong>快捷跳转</strong><button type="button" class="v4-close" data-v4-close aria-label="关闭快捷跳转">${icon('close')}</button></div>
    <nav class="v4-quick-list">${visibleItems().map(([key, title, desc]) => `<button class="v4-quick-item" type="button" data-v4-route="${esc(key)}" data-current="${key === currentRoute()}" title="${esc(desc)}">${icon(key)}<span>${esc(title)}</span></button>`).join('')}</nav>
  </aside>`
}

function headerHost() {
  if ($('#welcome')) return root
  return $('#app .top') || $('#app .bar2') || $('#app .mag-top')
}

function mountHeaderButton() {
  const welcome = $('#welcome')
  if (welcome) {
    // The cover is the first screen, so its menu must be visible there instead
    // of being hidden behind the app header below the cover.
    $$('.v4-header-menu', root).forEach((button) => button.remove())
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'v4-header-menu v4-welcome-menu'
    button.setAttribute('aria-label', '打开快捷跳转')
    button.setAttribute('aria-expanded', 'false')
    button.innerHTML = menuGlyph()
    button.addEventListener('click', () => (drawer.dataset.open === 'true' ? closeDrawer() : openDrawer()))
    root.prepend(button)
    toggle = button
    return
  }
  $('.v4-welcome-menu', root)?.remove()
  const host = headerHost()
  if (!host) {
    toggle = null
    return
  }
  host.classList.add('v4-header-host')
  let button = $('.v4-header-menu', host)
  if (!button) {
    button = document.createElement('button')
    button.type = 'button'
    button.className = 'v4-header-menu'
    button.setAttribute('aria-label', '打开快捷跳转')
    button.setAttribute('aria-expanded', 'false')
    button.innerHTML = menuGlyph()
    button.addEventListener('click', () => (drawer.dataset.open === 'true' ? closeDrawer() : openDrawer()))
    host.prepend(button)
  }
  toggle = button
}

function positionDrawer() {
  if (!drawer || drawer.dataset.open !== 'true' || !toggle) return
  const rect = toggle.getBoundingClientRect()
  const width = drawer.offsetWidth || 240
  const height = drawer.offsetHeight || 360
  const left = Math.max(10, Math.min(rect.left, innerWidth - width - 10))
  const top = Math.max(10, Math.min(rect.bottom + 8, innerHeight - height - 10))
  drawer.style.left = `${left}px`
  drawer.style.top = `${top}px`
}

function createShell() {
  if (root) return
  root = document.createElement('div')
  root.id = 'v4-shell'
  root.innerHTML = `<div class="v4-scrim" data-open="false"></div>${drawerMarkup()}<div class="v4-command" hidden><div class="v4-command-box" role="dialog" aria-modal="true" aria-label="快捷入口搜索"><div class="v4-command-search">${icon('search')}<input type="search" autocomplete="off" placeholder="搜索快捷入口" aria-label="搜索快捷入口"><kbd>Esc</kbd></div><div class="v4-command-list" role="listbox"></div></div></div>`
  document.body.append(root)
  toggle = null
  scrim = $('.v4-scrim', root)
  drawer = $('.v4-drawer', root)
  command = $('.v4-command', root)
  commandInput = $('.v4-command-search input', root)
  commandList = $('.v4-command-list', root)
  bindEvents()
  const appRoot = $('#app')
  if (appRoot) {
    // Some home skins replace their header in place. Reattach only the small
    // quick-jump button after such a replacement.
    new MutationObserver(() => mountHeaderButton()).observe(appRoot, { childList: true })
  }
  mountHeaderButton()
}

function refresh() {
  if (!root || !drawer) return
  const wasOpen = drawer.dataset.open === 'true'
  drawer.outerHTML = drawerMarkup()
  drawer = $('.v4-drawer', root)
  drawer.dataset.open = wasOpen ? 'true' : 'false'
  drawer.setAttribute('aria-hidden', wasOpen ? 'false' : 'true')
  mountHeaderButton()
  if (wasOpen) positionDrawer()
  updateCurrent()
}

function updateCurrent() {
  const current = currentRoute()
  $$('.v4-quick-item', root).forEach((item) => {
    item.dataset.current = item.dataset.v4Route.split('/')[0] === current ? 'true' : 'false'
  })
}

function openDrawer() {
  if (!toggle) mountHeaderButton()
  if (!drawer) return
  lastFocus = document.activeElement
  drawer.dataset.open = 'true'
  scrim.dataset.open = 'true'
  drawer.setAttribute('aria-hidden', 'false')
  toggle?.setAttribute('aria-expanded', 'true')
  toggle?.setAttribute('aria-label', '关闭快捷跳转')
  positionDrawer()
  requestAnimationFrame(() => $('.v4-close', drawer)?.focus())
}

function closeDrawer() {
  if (!drawer) return
  drawer.dataset.open = 'false'
  scrim.dataset.open = 'false'
  drawer.setAttribute('aria-hidden', 'true')
  toggle?.setAttribute('aria-expanded', 'false')
  toggle?.setAttribute('aria-label', '打开快捷跳转')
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
  document.body.classList.remove('v4-shell-open')
}

function renderCommand() {
  const query = commandInput.value.trim().toLocaleLowerCase()
  const items = visibleItems().filter(([key, title, desc]) => !query || `${key} ${title} ${desc}`.toLocaleLowerCase().includes(query))
  if (!items.length) {
    commandList.innerHTML = '<p class="v4-command-empty">没有匹配的快捷入口</p>'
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
    // Keep the existing Ctrl/Cmd+Shift+K shortcut separate from the small
    // three-line quick-jump control.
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
  window.addEventListener('resize', positionDrawer)
  window.addEventListener('scroll', positionDrawer, true)
  window.addEventListener('storage', (event) => {
    if (event.key?.startsWith('es4:') || event.key === 'esMemberChanged') refresh()
  })
}

export function initV4Shell() {
  if (!S.c) return
  createShell()
  mountHeaderButton()
  refresh()
}
