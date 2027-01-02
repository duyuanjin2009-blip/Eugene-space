import {
  S,
  api,
  esc,
  link,
  toast,
  phone,
  app,
  modal,
  sheet,
  blobDownload,
} from './ui.js'
import { prefKey, prefs63, bottom63, choices63 } from './pref63.js'
import { readList, saveList } from './navigation.js'
const anchor = (k, t) => link(k, esc(t), 'soft')
const call = (op, d) => api('space61?op=' + op, d ? { op, ...d } : undefined)
const btn = (k, t) =>
  '<button type="button" class="soft" data-op="' +
  k +
  '">' +
  esc(t) +
  '</button>'
const box = (t, html) =>
  '<section class="box stack"><h2>' + esc(t) + '</h2>' + html + '</section>'
const flow = (html) => '<div class="flow">' + html + '</div>'
const validRecords = (v) =>
  (Array.isArray(v) ? v : [])
    .filter(
      (x) =>
        x &&
        /^[a-zA-Z0-9_/-]{1,170}$/.test(x.path) &&
        typeof x.title === 'string',
    )
    .slice(0, 100)
function prefData() {
  const prefs = prefs63()
  return {
    prefs,
    stars: validRecords(readList('stars')),
    recent: validRecords(readList('recent')),
    theme: localStorage.esTheme,
    home: localStorage.esHome,
  }
}
const arr = (v) =>
  Array.isArray(v)
    ? v
        .filter((x) => typeof x === 'string' && /^[a-zA-Z0-9]+$/.test(x))
        .slice(0, 60)
    : []
function recover(v) {
  const p = v.prefs || {}
  localStorage.setItem(
    prefKey(),
    JSON.stringify({
      blocks: arr(p.blocks),
      hidden: arr(p.hidden),
      bottom: arr(p.bottom),
    }),
  )
  for (const k of ['stars', 'recent']) saveList(k, validRecords(v[k]))
  if (['', 'day', 'night', 'black', 'auto', 'cycle'].includes(v.theme))
    localStorage.esTheme = v.theme
  if (['', 'B1', 'B2', 'B3', 'M'].includes(v.home)) localStorage.esHome = v.home
}
export async function personal(root) {
  const { titles, baseDesign } = await import('./layout.js')
  const { upgrade } = await import('./floors.js')
  const side = phone.matches ? 'mobile' : 'desktop'
  const available = upgrade(S.c.homeDesign?.[side] || baseDesign()).blocks
  const uid = S.member?.uid
  const state = prefs63(),
    bottom = bottom63()
  const blocks = [
    ...new Set([
      ...(state.blocks || []).filter((k) => available.includes(k)),
      ...available,
    ]),
  ]
  const hidden = new Set(state.hidden || [])
  let stars = validRecords(readList('stars'))
  let dragging
  const order = (key, items, label) =>
    '<div class="stack order63">' +
    items
      .map(
        (v, i) =>
          '<div class="spread" draggable="true" data-group="' +
          key +
          '" data-i="' +
          i +
          '"><span>⠿　' +
          esc(label(v)) +
          '</span><div class="flow">' +
          (key === 'block'
            ? btn('hide:' + i, hidden.has(v) ? '恢复' : '隐藏')
            : '') +
          (i ? btn(key + ':' + i + ':-1', '上移') : '') +
          (i < items.length - 1 ? btn(key + ':' + i + ':1', '下移') : '') +
          '</div></div>',
      )
      .join('') +
    '</div>'
  function render() {
    root.innerHTML =
      flow(
        anchor('preferences', '显示与动画') +
          anchor('mine', '最近使用') +
          anchor('garden', '个人名片') +
          anchor('puppy', '小狗之家'),
      ) +
      box(
        '首页模块 · ' + (phone.matches ? '手机' : '电脑'),
        '<p>可拖动排序，也可用上移、下移。新版首页生效，原版布局保持不变。</p>' +
          order(
            'block',
            blocks,
            (k) => (hidden.has(k) ? '已隐藏 · ' : '') + (titles[k] || k),
          ),
      ) +
      box(
        '底部导航',
        '<p>首页和更多固定，选择中间两个入口。</p>' +
          flow(
            bottom
              .map(
                (x, i) =>
                  '<select aria-label="快捷入口 ' +
                  (i + 1) +
                  '" class="entry" data-pos="' +
                  i +
                  '">' +
                  Object.entries(choices63)
                    .filter(([k]) => !S.c.hidden?.includes(k))
                    .map(
                      ([k, v]) =>
                        '<option value="' +
                        k +
                        '" ' +
                        (x === k ? 'selected' : '') +
                        '>' +
                        v +
                        '</option>',
                    )
                    .join('') +
                  '</select>',
              )
              .join(''),
          ),
      ) +
      box(
        '我的收藏',
        stars.length
          ? order('star', stars, (v) => v.title)
          : '在栏目标题旁点击收藏后可在此排序。',
      ) +
      flow(
        '<button type="button" class="primary" data-op="save">保存布局</button>' +
          btn('reset', '恢复默认布局') +
          anchor('home', '查看首页'),
      ) +
      box(
        '跨设备同步',
        uid && localStorage.esPrivate !== '1'
          ? '<p>先保存布局，再同步收藏、浏览记录、主题和布局。不会同步聊天或密码。</p>' +
              flow(
                btn('push', '上传本机') +
                  btn('pull', '恢复云端') +
                  btn('export', '导出个人资料'),
              )
          : '请登录并退出隐私模式后同步。' + anchor('account', '账号与设备'),
      ) +
      (uid
        ? box(
            '头像与消息',
            flow(
              btn('faces', '头像历史') +
                anchor('six/notices', '通知与申诉') +
                anchor('six/dm', '好友消息') +
                anchor('inbox40', '网站通知') +
                anchor('account', '远程下线'),
            ),
          )
        : '')
    root
      .querySelectorAll('select')
      .forEach(
        (el) => (el.onchange = () => (bottom[+el.dataset.pos] = el.value)),
      )
  }
  function move(k, i, to) {
    const a = k === 'block' ? blocks : stars
    a.splice(to, 0, ...a.splice(i, 1))
    render()
  }
  root.ondragstart = (e) => {
    const item = e.target.closest('[data-group]')
    if (item) {
      dragging = item.dataset
      e.dataTransfer.setData('text/plain', dragging.i)
    }
  }
  root.ondragover = (e) => e.preventDefault()
  root.ondrop = (e) => {
    e.preventDefault()
    const t = e.target.closest('[data-group]')?.dataset
    if (t && dragging?.group === t.group) move(t.group, +dragging.i, +t.i)
    dragging = null
  }
  root.ondragend = () => (dragging = null)
  root.onclick = async (e) => {
    const b = e.target.closest('[data-op]')
    if (!b) return
    b.disabled = true
    try {
      const [op, i, delta] = b.dataset.op.split(':')
      if (['star', 'block'].includes(op)) return move(op, +i, +i + +delta)
      if (op === 'hide') {
        const k = blocks[i]
        if (hidden.has(k)) hidden.delete(k)
        else hidden.add(k)
        return render()
      }
      if (op === 'save' || op === 'reset') {
        const prev = prefData()
        if (op === 'save') {
          if (new Set(bottom).size !== 2) throw Error('请选择两个不同的入口')
          if (!blocks.some((k) => !hidden.has(k)))
            throw Error('请保留至少一个模块')
          localStorage.setItem(
            prefKey(),
            JSON.stringify({ blocks, hidden: [...hidden], bottom }),
          )
          saveList('stars', stars)
        } else localStorage.removeItem(prefKey())
        await personal(root)
        return toast('已更新，下次进入首页生效', () => {
          recover(prev)
          personal(root)
        })
      }
      if (op === 'faces') return await faces()
      const cloud = await call('prefs63')
      if (op === 'export') {
        const [member, pet, profile] = await Promise.all([
          api('v6/export'),
          call('puppy63').catch(() => null),
          call('garden').catch(() => null),
        ])
        return blobDownload(
          new Blob(
            [
              JSON.stringify(
                { member, pet, profile, cloud, device: prefData() },
                null,
                2,
              ),
            ],
            { type: 'application/json' },
          ),
          'Eugene-Space.json',
        )
      }
      if (op === 'push') {
        if (cloud.rev && !confirm('替换此账号的云端偏好与历史副本？')) return
        await call('prefs63', { value: prefData(), rev: cloud.rev })
        toast('已同步到云端')
      }
      if (op === 'pull') {
        if (!cloud.data?.value) throw Error('暂无云端记录')
        const prev = prefData()
        if (
          !confirm(
            '用 ' +
              new Date(cloud.data.at).toLocaleString() +
              ' 的副本替换本机偏好、收藏和历史？',
          )
        )
          return
        recover(cloud.data.value)
        await personal(root)
        toast('已恢复云端记录', () => {
          recover(prev)
          personal(root)
        })
      }
    } catch (err) {
      toast(err.message)
    } finally {
      b.disabled = false
    }
  }
  render()
}
async function faces() {
  const { face } = await import('./avatar6.js')
  const items = await call('faces')
  modal(
    '最近使用的头像',
    '<p>保留最近 5 个旧头像，点击即可恢复。</p>' +
      flow(
        items
          .map(
            (item, i) =>
              '<button type="button" class="soft" data-face63="' +
              i +
              '">' +
              face({ ...item, nick: S.member.nick }) +
              ' ' +
              new Date(item.at).toLocaleDateString() +
              '</button>',
          )
          .join('') || '暂无历史',
      ) +
      flow(
        anchor('six/profile', '编辑头像') +
          (items.length ? btn('clear', '清空历史') : ''),
      ),
  )
  const body = sheet.querySelector('.sheetbody')
  body.onclick = async (e) => {
    const b = e.target.closest('button')
    if (!b) return
    try {
      if (b.dataset.op === 'clear') {
        if (!confirm('清空历史记录？当前头像不变。')) return
        await call('faces', { clear: true })
        sheet.close()
        return toast('已清空')
      }
      const item = items[b.dataset.face63]
      if (!item) return
      const { profile: p } = await api('v6/me')
      await api('v6/profile', {
        picture: item.picture,
        avatar: item.avatar,
        google: item.useGoogle,
        bio: p.bio,
        activity: p.activity,
        private: p.private,
        hideScore: p.hideScore,
      })
      location.reload()
    } catch (err) {
      toast(err.message)
    }
  }
}
let start
document.addEventListener(
  'touchstart',
  (e) => {
    start = null
    if (
      e.touches.length !== 1 ||
      sheet.open ||
      !phone.matches ||
      e.target.closest(
        'input,textarea,button,canvas,video,iframe,[contenteditable],.room61,.order63',
      )
    )
      return
    const { clientX: x, clientY: y } = e.touches[0]
    if (x < 22 || innerWidth - x < 22) start = { x, y }
  },
  { passive: true },
)
document.addEventListener(
  'touchend',
  (e) => {
    const s = start
    start = null
    if (
      !s ||
      sheet.open ||
      !e.changedTouches.length ||
      S.page === 'home' ||
      window.visualViewport?.scale > 1.05
    )
      return
    const { clientX: x, clientY: y } = e.changedTouches[0]
    if (Math.abs(s.y - y) < 50 && (s.x < 22 ? x - s.x : s.x - x) > 96) {
      const back = app.querySelector('.section-title .backbtn')
      if (back) back.click()
    }
  },
  { passive: true },
)
export function enhance63(k) {
  if (k !== S.page) return
  const bar = document.querySelector('#quick517')
  if (bar)
    bar.hidden = [
      'desk',
      'play',
      'puppy',
      'summary63',
      'personal63',
      'seo',
    ].includes(k)
  const main = app.querySelector('main.container')
  if (
    main &&
    ['account', 'six', 'mine'].includes(k) &&
    !main.querySelector('.shortcut63')
  ) {
    const row = document.createElement('div')
    row.className = 'flow shortcut63'
    row.innerHTML =
      anchor('personal63', '个性化与同步') +
      (S.member
        ? btn('faces', '头像历史') + anchor('six/notices', '消息中心')
        : '')
    row
      .querySelector('button')
      ?.addEventListener('click', () =>
        faces().catch((err) => toast(err.message)),
      )
    main.querySelector('.section-title')?.after(row)
  }
}

export async function overview(root) {
  if (!S.admin) {
    root.innerHTML = anchor('admin', '登录管理后台')
    return
  }
  const [a, b, sys, health] = await Promise.all([
    api('admin/summary37'),
    call('summary63'),
    api('admin/system'),
    api('admin/health').catch(() => null),
  ])
  const n = (status) => b.mail.find((row) => row.status === status)?.n || 0
  const mail = n('accepted') + n('failed')
  const tiles = (data) =>
    '<div class="tiles63">' +
    Object.entries(data)
      .map(
        ([k, v]) =>
          '<div><small>' +
          esc(k) +
          '</small><strong>' +
          esc(v ?? '—') +
          '</strong></div>',
      )
      .join('') +
    '</div>'
  const lines = (rows) =>
    rows
      .map(
        ([name, val]) =>
          '<div class="spread"><span>' +
          esc(name) +
          '</span><b>' +
          esc(val) +
          '</b></div>',
      )
      .join('') || '<small>暂无记录</small>'
  root.innerHTML =
    '<div class="head63"><small>EUGENE SPACE　/　' +
    esc(sys.version) +
    '</small><h2>今日概览</h2><p>北京时间 · ' +
    new Date().toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' }) +
    '</p>' +
    tiles({
      当前在线: a.online,
      今日访客: a.uv,
      今日浏览: a.pv,
      新会员: b.joins,
    }) +
    '</div>' +
    flow(
      btn('reload', '刷新') +
        anchor('seo', '搜索管理') +
        anchor('pulse', '邮件策略') +
        anchor('ops61', '运营与内测') +
        anchor('diagnose', '诊断'),
    ) +
    '<div class="grid63">' +
    box(
      '搜索收录与抓取',
      tiles({
        'Google 已确认': b.trend?.indexed,
        'Google 已查': b.trend?.checked,
        'Bing 有抓取': b.crawled,
        'IndexNow 待处理': b.queue?.indexNow,
      }) +
        '<small>Bing 抓取记录不代表收录。以下为最近同步的搜索词与点击量。</small>' +
        lines(b.terms.map((t) => [t.provider + ' · ' + t.term, t.clicks])),
    ) +
    box(
      '访问来源 · 近 7 天',
      lines(b.sources.map((x) => [x.name, x.n])) +
        anchor('events40', '事件详情'),
    ) +
    box(
      '通知投递 · 近 7 天',
      tiles({
        邮件服务受理率: mail
          ? Math.round((100 * n('accepted')) / mail) + '%'
          : '—',
        已受理: n('accepted'),
        失败: n('failed'),
        排队: n('pending'),
      }) +
        '<small>按邮件队列处理时间统计，受理后仍可能退信。</small>' +
        anchor('pulse', '检查收件人和投递日志'),
    ) +
    box(
      '访问体验',
      tiles({
        '加载 P75': b.p75 ? b.p75 + ' ms' : '—',
        页面样本: b.samples,
        '近 7 天错误': a.errors,
        数据查询: a.ms + ' ms',
      }) +
        '<small>近 7 天最新 500 次允许统计的页面进入，按导航至首屏就绪计时。下方为浏览器、视口和启动模式。</small>' +
        lines(
          b.regions
            .slice(0, 6)
            .map((x) => [
              x.browser +
                ' · ' +
                x.viewport +
                ' · ' +
                ({
                  playing: '播放中',
                  direct: '直接打开',
                  complete: '正常',
                  timeout: '超时',
                  skipped: '跳过',
                  static: '静态',
                  interrupted: '中断',
                }[x.intro] || x.intro),
              x.n,
            ]),
        ) +
        lines(
          (health?.metrics || [])
            .filter((x) => x.item.startsWith('intro:'))
            .map((x) => [x.item, x.n]),
        ),
    ) +
    box(
      'Cloudflare · 服务与文件',
      tiles({
        文件占用: (sys.used / 1048576).toFixed(1) + ' MB',
        'R2 检查': health?.r2,
        'R2 耗时': health?.r2Ms == null ? '—' : health.r2Ms + ' ms',
        'D1 查询': health?.queryMs == null ? '—' : health.queryMs + ' ms',
      }) +
        '<small>本月站内 R2 操作计数</small>' +
        lines(sys.local.map((x) => [x.item, x.n])) +
        '<a href="https://status.duyuanjin2009.site/" rel="noopener" target="_blank">服务状态 ↗</a>',
    ) +
    box(
      '版本与部署',
      '<p>' +
        esc(sys.released || '本地环境') +
        '</p>' +
        sys.history
          .slice(0, 5)
          .map((x) => '<p>' + esc(x) + '</p>')
          .join('') +
        anchor('updates', '更新记录'),
    ) +
    '</div>'
  root.querySelector('[data-op=reload]').onclick = () =>
    overview(root).catch((err) => toast(err.message))
}
