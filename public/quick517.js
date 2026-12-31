import { localize, lang } from './languages.js?v=517'

const labels = {
  'zh-CN': [
    '快捷操作',
    '回到顶部',
    '切换语言',
    '跟随浏览器',
    '关闭',
    '无法保存语言偏好',
  ],
  'zh-TW': [
    '快捷操作',
    '回到頂部',
    '切換語言',
    '跟隨瀏覽器',
    '關閉',
    '無法儲存語言偏好',
  ],
  en: [
    'Quick actions',
    'Back to top',
    'Language',
    'Use browser language',
    'Close',
    'Could not save language',
  ],
}
import { locales, words } from './locale6.js'
import { api, S, toast } from './ui.js'
const choices = Object.keys(locales)
export function quickActions() {
  if (window !== parent || document.getElementById('quick517')) return
  const bar = document.createElement('aside')
  bar.id = 'quick517'
  bar.translate = false
  bar.innerHTML = `
    <button type="button" class="orb517" aria-controls="actions517" aria-expanded="false">
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
        <g><circle cx="12" cy="12" r="9.15"/><ellipse cx="12" cy="12" rx="4.1" ry="9.15"/><path d="M3 12h18M5 6.3Q12 9 19 6.3M5 17.7Q12 15 19 17.7"/></g>
        <path d="m6 6 12 12M18 6 6 18"/>
      </svg>
    </button>
    <section id="actions517" hidden>
      <button type="button" class="up517"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h14M6 13l6-6 6 6M12 7v13"/></svg><span></span></button>
      <small></small>
      <div role="group">
        <button type="button" lang="zh-CN">简体中文</button>
        <button type="button" lang="zh-TW">繁體中文</button>
        <button type="button" lang="en">English</button>
        <button type="button"></button>
      </div>
      <output role="status"></output>
    </section>`
  const orb = bar.firstElementChild,
    panel = bar.lastElementChild
  const up = panel.querySelector('.up517')
  up.classList.add('orb517')
  bar.prepend(up)
  panel.querySelector('div').innerHTML = choices
    .map(
      (l) =>
        '<button type="button" lang="' + l + '">' + locales[l] + '</button>',
    )
    .join('')
  const options = [...panel.querySelectorAll('div button')]
  const ai = document.createElement('button')
  ai.type = 'button'
  ai.className = 'autoAI6'
  panel.querySelector('small').after(ai)
  function updateAI() {
    ai.hidden = !S.allowAI6 || lang() === 'zh-CN'
    const enabled = localStorage.autoAI6 !== 'off'
    ai.setAttribute('aria-pressed', String(enabled))
    const state = S.aiTranslation6
    ai.textContent =
      'AI · ' +
      (enabled
        ? state === 'working'
          ? '…'
          : state === 'unavailable'
            ? '↻ Retry'
            : '✓ ON'
        : 'OFF')
  }
  ai.onclick = async () => {
    if (S.aiTranslation6 !== 'unavailable')
      localStorage.autoAI6 = localStorage.autoAI6 === 'off' ? 'on' : 'off'
    await localize()
    updateAI()
  }
  window.addEventListener('translateStatus6', updateAI)
  updateAI()
  function paint() {
    const [title, top, language, auto, close] = labels[lang()] || labels.en
    bar.setAttribute('aria-label', title)
    orb.title = panel.hidden ? words(lang()).语言 || language : close
    orb.setAttribute('aria-label', orb.title)
    orb.setAttribute('aria-expanded', String(!panel.hidden))
    up.title = words(lang()).回到顶部 || top
    up.setAttribute('aria-label', up.title)
    up.querySelector('span').hidden = true
    panel.querySelector('small').textContent = language
    ai.setAttribute('aria-label', 'AI · ' + language)
    updateAI()
    panel.querySelector('div').setAttribute('aria-label', language)
    options.at(-1).textContent = auto
    options.forEach((el, i) =>
      el.setAttribute(
        'aria-pressed',
        String(choices[i] === (localStorage.esLang || 'zh-CN')),
      ),
    )
  }
  function show(open, focus = false) {
    panel.hidden = !open
    panel.querySelector('output').textContent = ''
    paint()
    if (open) {
      if (focus) panel.querySelector('button').focus({ preventScroll: true })
    } else if (focus) orb.focus({ preventScroll: true })
  }
  let scrollBox
  document.addEventListener(
    'scroll',
    (e) => {
      if (e.target === document) scrollBox = null
      else if (
        e.target instanceof HTMLElement &&
        e.target.closest('#app') &&
        e.target.scrollHeight > e.target.clientHeight
      )
        scrollBox = e.target
    },
    true,
  )
  function toTop() {
    show(false, true)
    const opts = {
      top: 0,
      behavior: matchMedia('(prefers-reduced-motion:reduce)').matches
        ? 'instant'
        : 'smooth',
    }
    if (scrollBox?.isConnected && scrollBox.scrollTop > 0)
      scrollBox.scrollTo(opts)
    else window.scrollTo(opts)
  }
  up.onclick = toTop
  orb.onclick = (e) => show(panel.hidden, e.detail === 0)
  // A single upward flick on the circle also jumps to the top.
  let start
  orb.onpointerdown = (e) => {
    if (e.isPrimary) {
      start = e.clientY
      orb.setPointerCapture(e.pointerId)
    }
  }
  orb.onpointercancel = () => {
    start = undefined
  }
  orb.onpointerup = (e) => {
    if (e.isPrimary && start - e.clientY > 32) {
      toTop()
      const skip = (ev) => ev.stopImmediatePropagation()
      orb.addEventListener('click', skip, { once: true, capture: true })
      setTimeout(() => orb.removeEventListener('click', skip, true), 300)
    }
    start = undefined
  }
  options.forEach(
    (el, i) =>
      (el.onclick = async () => {
        if (panel.hasAttribute('aria-busy')) return
        panel.setAttribute('aria-busy', 'true')
        try {
          localStorage.esLang = choices[i]
          show(false, true)
          await localize()
          if (S.member) await api('v6/language', { lang: choices[i] })
          const pref = document.querySelector(
            '#app select[name=language] option[value=auto]',
          )?.parentElement
          if (pref) pref.value = choices[i]
        } catch {
          toast((labels[lang()] || labels.en)[5])
        } finally {
          panel.removeAttribute('aria-busy')
        }
      }),
  )
  const dismiss = (e) => {
    if (!panel.hidden && !bar.contains(e.target)) show(false)
  }
  document.addEventListener('pointerdown', dismiss, true)
  document.addEventListener('focusin', dismiss)
  document.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Escape' && !panel.hidden) {
        e.stopPropagation()
        show(false, true)
      }
    },
    true,
  )
  window.addEventListener('hashchange', () => {
    scrollBox = null
    show(false)
  })
  window.addEventListener('resize', () => {
    if (!panel.hidden) show(false)
  })
  window.addEventListener('locale6', paint)
  paint()
  document.body.append(bar)
}
