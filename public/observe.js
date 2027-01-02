import { sections } from './paths.js'
let current,
  policy,
  shown = false
const can = () =>
  ((localStorage.es354Consent === 'yes' &&
    localStorage.es354Terms === signature()) ||
    (!localStorage.es354Consent && policy?.askConsent === false)) &&
  localStorage.esPrivate !== '1' &&
  !navigator.globalPrivacyControl &&
  navigator.doNotTrack !== '1'
function post(data) {
  return fetch('/api/observe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Space': '1' },
    body: JSON.stringify({
      ...data,
      consent: localStorage.es354Consent === 'yes' ? true : 'default',
    }),
    keepalive: true,
  })
    .then((r) => r.json())
    .catch(() => ({ skip: true }))
}
function preference() {
  if (!policy?.track) return
  const dialog = document.createElement('dialog')
  dialog.style.cssText =
    'position:fixed;inset:auto 12px max(16px,env(safe-area-inset-bottom));margin:0 auto;max-width:460px;width:calc(100% - 24px);border:1px solid #90999955;border-radius:20px;padding:20px;color:var(--text,inherit);background:var(--bg,Canvas);box-shadow:0 12px 55px #0003;z-index:9999'
  dialog.innerHTML =
    '<strong>允许访问统计吗？</strong><p style="font:14px/1.7 system-ui;margin:10px 0">用于分析访问来源和改进站点。开启统计时记录' +
    (policy.raw ? '完整公网 IP（加密，最多 30 天）' : '脱敏 IP') +
    '、大致地区、浏览器、屏幕、来源域名、登录昵称、公开页面和停留时长' +
    (policy.trail ? '、浏览路径和功能点击' : '') +
    '，保存 ' +
    policy.days +
    ' 天。仅限管理员查看，可能通过邮件通知管理员' +
    (policy.fullMail ? '（含完整 IP）' : '（IP 脱敏）') +
    '。不记录对话正文。可在「偏好设置」更改选择。</p><div style="display:flex;gap:10px"><button class="soft" style="flex:1">拒绝统计</button><button class="primary" style="flex:1">允许统计</button></div>'
  document.querySelector('#consent354')?.remove()
  dialog.id = 'consent354'
  document.body.append(dialog)
  dialog.querySelectorAll('button').forEach(
    (b, i) =>
      (b.onclick = () => {
        localStorage.es354Consent = i ? 'yes' : 'no'
        localStorage.es354Terms = signature()
        if (!i) {
          localStorage.removeItem('es354Visitor')
          sessionStorage.removeItem('es354Session')
          current = null
        }
        dialog.remove()
        for (const b of document.querySelectorAll('[data-privacy354]'))
          b.textContent = caption()
        if (i) start()
      }),
  )
  dialog.show()
}
const signature = () =>
  [policy.raw, policy.days, policy.trail, policy.fullMail].join(':')
const caption = () =>
  '访问统计 · ' +
  (localStorage.es354Consent === 'no'
    ? '已拒绝'
    : localStorage.es354Consent === 'yes' && can()
      ? '已同意'
      : policy.askConsent
        ? '待选择'
        : '默认允许') +
  ' · 更改'
window.addEventListener('introResult63',({detail})=>{
 const v=current
 if(!v?.ready||!can())return
 v.ready.then(ok=>{if(ok&&can())post({id:v.id,sid:v.sid,visitor:v.visitor,op:'intro63',result:detail.result})})
})
let route = '', firstReady63
function start() {
  if (!policy?.track || !can() || !route || current) return
  const visitor = policy.trail
    ? (localStorage.es354Visitor ||= crypto.randomUUID())
    : crypto.randomUUID()
  if (Date.now() - Number(sessionStorage.es354Time || 0) > 1800000)
    sessionStorage.removeItem('es354Session')
  const sid = policy.trail
    ? (sessionStorage.es354Session ||= crypto.randomUUID())
    : crypto.randomUUID()
  sessionStorage.es354Time = Date.now()
  const v = (current = {
    id: crypto.randomUUID(),
    visitor,
    sid,
    path: route,
    play: route.startsWith('play/'),
    seconds: 0,
    since: document.hidden ? 0 : Date.now(),
  })
  const source = document.referrer ? new URL(document.referrer).hostname : ''
  v.ready = post({
    ...v,
    op: 'page',
    load:route==='home'&&!location.hash?Math.round(performance.getEntriesByType('navigation')[0]?.domContentLoadedEventEnd||0):0,
    ready63:!window.logged63?firstReady63:0,intro63:window.logged63?undefined:window.esIntro?.result||document.querySelector('#launch:not(.short)')&&'playing'||'direct',
    lang: navigator.language,
    screen: screen.width + ' × ' + screen.height,
    viewport: innerWidth + ' × ' + innerHeight + ' @' + (window.visualViewport?.scale||1).toFixed(1),
    dark: matchMedia('(prefers-color-scheme:dark)').matches,
    source,
    title: document.title,
  }).then((r) => !r.skip && r.ok)
  window.logged63=true
  if (v.play) action('play', document.title)
  if (route.startsWith('kits/')) action('tool', route.slice(5))
}
function ping(close = false) {
  const v = current
  if (!v || !can()) return
  const now = Date.now()
  if (v.since) v.seconds += Math.min(75, (now - v.since) / 1000)
  v.since = close || document.hidden ? 0 : now
  if (!v.since && !close && document.hidden) return
  sessionStorage.es354Time = now
  v.ready.then(
    (ok) =>
      ok &&
      post({
        ...v,
        op: close ? 'close' : 'pulse',
        seconds: Math.round(v.seconds),
      }),
  )
  if (close) current = null
}
function action(type, label) {
  const v = current
  if (!v || !policy.trail || !can()) return
  v.ready.then(
    (ok) =>
      ok &&
      post({
        id: v.id,
        visitor: v.visitor,
        sid: v.sid,
        op: 'action',
        action: type,
        label,
      }),
  )
}
export function observe(options, k, id) {
  firstReady63 ??= Math.round(performance.now())
  try {
    if (
      window !== parent ||
      localStorage.esPrivate === '1' ||
      !options?.track ||
      navigator.globalPrivacyControl ||
      navigator.doNotTrack === '1'
    )
      return
    if (current) ping(true)
    policy = options
    if (!shown) {
      shown = true
      setInterval(() => {
        if (!document.hidden) ping()
      }, 45000)
      addEventListener('pagehide', () => ping(true))
      addEventListener('pageshow', (e) => {
        if (e.persisted) start()
      })
      document.addEventListener('visibilitychange', () => {
        ping()
        if (!document.hidden) start()
      })
      addEventListener('error', () => action('pageError', '页面异常'))
      document.addEventListener('click', (ev) => {
        const a = ev.target.closest('a')
        if (!a) return
        if(a.hasAttribute('data-friend')&&policy?.track&&can())fetch('/api/friend',{method:'POST',headers:{'Content-Type':'application/json','X-Space':'1'},body:JSON.stringify({op:'click',url:a.href,consent:localStorage.es354Consent==='yes'?true:'default'}),keepalive:true}).catch(()=>{})
        if (/^(tel:|mailto:)/.test(a.protocol) || a.hostname === 'github.com')
          action(
            'contact',
            a.protocol === 'tel:'
              ? '电话'
              : a.protocol === 'mailto:'
                ? '邮箱'
                : 'GitHub',
          )
        else if (a.hostname && a.hostname !== location.hostname)
          action('out', a.hostname)
      })
    }
    route =
      Object.hasOwn(sections, k) ||
      ['item', 'play', 'guest', 'kits', 'gallery', 'activity'].includes(k)
        ? k + (id && /^[\w-]{1,80}$/.test(id) ? '/' + id : '')
        : ''
    if (['mine', 'preferences', 'home'].includes(k)) {
      document.querySelector('[data-privacy354]')?.remove()
      const b = document.createElement('button')
      b.dataset.privacy354 = ''
      b.type = 'button'
      b.className = 'soft'
      b.textContent = caption()
      b.onclick = preference
      if (k === 'home') {
        const note = document.createElement('div')
        note.style.cssText =
          'display:flex;flex-wrap:wrap;gap:10px;justify-content:center;align-items:center;padding:18px 16px 95px;font:13px/1.6 system-ui'
        const label = document.createElement('span')
        label.textContent =
          '统计开启时记录' +
          (policy.raw ? '完整 IP（加密，最多 30 天）' : '脱敏 IP') +
          '、设备及页面访问情况，可随时退出。'
        note.append(label, b)
        document.querySelector('#app')?.append(note)
      } else document.querySelector('.container')?.prepend(b)
    }
    if (!route) return
    if (can()) start()
    else if (
      options.askConsent &&
      localStorage.es354Consent !== 'no' &&
      !document.getElementById('consent354')
    )
      preference()
  } catch {}
}
