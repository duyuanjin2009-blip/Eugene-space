import { S, icon } from './ui.js'
const modes = new Map([
  [0, '标准'],
  [30, '流畅'],
  [20, '省电'],
])
const bolt =
  '<svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M14 1 3 14h7l-1 9 12-14h-8z"/></svg>'
export function pacePanel(frame, item) {
  const key = 'esPace:' + item.id
  let limit = 0,
    ready = false,
    saved = true,
    stale
  try {
    const n = Number(localStorage.getItem(key))
    if (modes.has(n)) limit = n
  } catch {
    saved = false
  }
  const dock = document.createElement('aside')
  const standalone = frame.id === 'game-frame'
  dock.className = 'paceDock' + (standalone ? ' standalone' : '')
  dock.setAttribute('aria-label', '游戏性能')
  dock.innerHTML = `<section class="paceSheet" id="paceOptions" hidden>
 <div class="paceHead"><strong>${bolt}游戏帧率</strong><output>连接中</output><button type="button" class="paceClose" aria-label="收起帧率面板">×</button></div>
 <div class="paceModes" role="group" aria-label="帧率上限">${Array.from(modes, ([rate, name]) => `<button type="button" data-pace="${rate}"><b>${name}</b><span>${rate ? rate + ' FPS' : '原帧率'}</span></button>`).join('')}</div>
 <p class="paceHint" role="status"></p>
 <p class="paceNote">仅限制动画帧回调。若游戏变慢，请切回标准。</p>
 <div class="save516" hidden><strong>游戏存档</strong><small role="status"></small><button type="button" hidden>同步存档</button><button type="button" data-restore hidden>恢复上一份</button></div>
 <div class="paceFoot"><a href="/#games">${icon('games')} 游戏厅</a><button type="button" class="paceMin">缩成图标</button></div>
 </section>
 <button type="button" class="paceToggle" aria-expanded="false" aria-controls="paceOptions">${bolt}<b></b>${icon('down')}</button>`
  const q = (sel) => dock.querySelector(sel)
  const toggle = q('.paceToggle'),
    sheet = q('.paceSheet'),
    out = q('output')
  const buttons = [...dock.querySelectorAll('[data-pace]')]
  function render() {
    toggle.setAttribute('aria-label', '游戏帧率 · ' + modes.get(limit))
    q('.paceToggle b').textContent = modes.get(limit)
    for (const b of buttons) {
      b.disabled = !ready
      b.setAttribute('aria-pressed', String(Number(b.dataset.pace) === limit))
    }
    q('.paceHint').textContent = ready
      ? (limit ? '上限 ' + limit + ' FPS' : '跟随游戏') +
        (saved ? ' · 此设备仅对本游戏生效' : ' · 本次有效')
      : '正在连接游戏，暂时无法调整'
  }
  function expand(open, focus = false) {
    sheet.hidden = !open
    toggle.setAttribute('aria-expanded', String(open))
    if (!open && focus) toggle.focus({ preventScroll: true })
  }
  function compact(value) {
    dock.classList.toggle('compact', value)
    q('.paceMin').textContent = value ? '展开按钮' : '缩成图标'
  }
  function send() {
    frame.contentWindow?.postMessage({ spacePace: 'set', limit }, '*')
  }
  function receive(e) {
    if (
      e.source !== frame.contentWindow ||
      e.origin !== 'null' ||
      !frame.isConnected
    )
      return
    const d = e.data
    if (d?.spacePace === 'ready') {
      send()
      return
    }
    if (d?.spacePace !== 'status' || d.limit !== limit) return
    if (
      d.fps !== null &&
      (!Number.isInteger(d.fps) || d.fps < 0 || d.fps > 1000)
    )
      return
    if (!ready) {
      ready = true
      render()
    }
    clearTimeout(stale)
    out.textContent = d.fps === null ? '采样中' : d.fps + ' FPS'
    stale = setTimeout(() => {
      out.textContent = '未检测到帧'
    }, 2800)
  }
  function choose(n) {
    if (!ready || !modes.has(n)) return
    limit = n
    try {
      localStorage.setItem(key, String(n))
    } catch {
      saved = false
    }
    render()
    send()
  }
  buttons.forEach((b) => (b.onclick = () => choose(Number(b.dataset.pace))))
  toggle.onclick = () => expand(sheet.hidden)
  q('.paceMin').onclick = () => {
    compact(!dock.classList.contains('compact'))
    expand(false, true)
  }
  q('.paceClose').onclick = () => expand(false, true)
  const outside = (e) => {
    if (!sheet.hidden && !dock.contains(e.target)) expand(false)
  }
  const escape = (e) => {
    if (e.key === 'Escape' && !sheet.hidden) expand(false, true)
  }
  const blur = () => expand(false)
  const systemLight = matchMedia('(prefers-color-scheme: light)')
  const sync = () => {
    let theme = S.c.theme
    try {
      theme = localStorage.esTheme || theme
    } catch {}
    dock.classList.toggle('black', theme === 'black')
    if (!standalone) return
    dock.classList.toggle(
      'day',
      theme === 'day' || (theme==='cycle'&&document.body.classList.contains('day')) || (theme === 'auto' && systemLight.matches),
    )
  }
  sync()
  render()
  frame.after(dock)
  window.addEventListener('message', receive)
  systemLight.addEventListener('change', sync)
  window.addEventListener('storage', sync)
  window.addEventListener('blur', blur)
  document.addEventListener('pointerdown', outside, true)
  document.addEventListener('keydown', escape)
  frame.addEventListener('load', send)
  const observer = new MutationObserver(() => {
    if (frame.isConnected && dock.isConnected) return
    observer.disconnect()
    clearTimeout(stale)
    window.removeEventListener('message', receive)
    systemLight.removeEventListener('change', sync)
    window.removeEventListener('storage', sync)
    window.removeEventListener('blur', blur)
    document.removeEventListener('pointerdown', outside, true)
    document.removeEventListener('keydown', escape)
    frame.removeEventListener('load', send)
    dock.remove()
  })
  observer.observe(document.body, { subtree: true, childList: true })
}
