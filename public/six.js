import { S, api, esc as e, toast, list, blobDownload } from './ui.js'
import {palette,expressed} from './emotes61.js'
import { face } from './avatar6.js'
import {avatarPresets,isAvatarImage} from './avatar-data.js'
import { markdown } from './rich.js'
import { challenges } from './pages.js'
import { lang, localize, en } from './languages.js?v=517'
import { locales, words } from './locale6.js'
export const titles = {
  panel: '内测与服务配置',
  review: '社区审核与订单',
  me: '会员中心',
  shop: '积分商城',
  address: '收件地址',
  friends: '好友中心',
  photos: '私人图库',
  profile: '头像与隐私',
  notices: '通知与申诉',
  connect: '快捷登录',
  finish: '授权确认',
  community: '社区文章',
  editor: '撰写文章',
  article: '社区文章',
  draws: '幸运抽奖',
  person: '个人主页',
  rank: '游玩成绩榜',
  translations: '翻译中心',
  dm: '消息',
  cancel: '授权未完成',
}
const $ = (s, r = document) => r.querySelector(s),
  request = (p, d) => api('v6/' + p, d)
const link = (k, l = titles[k]) =>
  '<a class="soft" href="#six/' + e(k) + '">' + e(l) + '</a>'
const btn = (a, t, p = false) =>
  '<button type="button" data-six="' +
  e(a) +
  '" class="' +
  (p ? 'primary' : 'soft') +
  '">' +
  e(t) +
  '</button>'
const row = (s) => '<div class="flow">' + s + '</div>',
  card = (t, s) =>
    '<section class="box stack unit6">' +
    (t ? '<h2>' + e(t) + '</h2>' : '') +
    s +
    '</section>'
const field = (name, label, val = '', type = 'text', extra = '') =>
  '<label>' +
  e(label) +
  (type === 'area'
    ? '<textarea rows="4" name="' +
      name +
      '" ' +
      extra +
      '>' +
      e(val) +
      '</textarea>'
    : '<input type="' +
      type +
      '" name="' +
      name +
      '" value="' +
      e(val) +
      '" ' +
      extra +
      '>') +
  '</label>'
const tick = (name, label, v) =>
  '<label class="tick6"><input type="checkbox" name="' +
  name +
  '" ' +
  (v ? 'checked' : '') +
  '>' +
  e(label) +
  '</label>'
const select = (name, label, choices, v) =>
  '<label>' +
  e(label) +
  '<select name="' +
  name +
  '">' +
  Object.entries(choices)
    .map(
      ([k, l]) =>
        '<option value="' +
        e(k) +
        '" ' +
        (k === v ? 'selected' : '') +
        '>' +
        e(l) +
        '</option>',
    )
    .join('') +
  '</select></label>'
const form = (k, s, t = '保存') =>
  '<form class="stack" data-sixform="' +
  k +
  '">' +
  s +
  '<button type="submit" class="primary">' +
  e(t) +
  '</button><output role="status"></output></form>'
const date = (t) => (t ? new Date(t).toLocaleString() : '—'),
  num = (n) => Number(n || 0).toLocaleString()
const small = (t) => '<small>' + e(t) + '</small>',
  grid = (s) => '<div class="grid6">' + s + '</div>'
const items = (a, fn, t = '暂无记录') =>
  a.length ? a.map(fn).join('') : small(t)
const adminNav = row(
  link('panel') +
    link('review') +
    link('translations') +
    '<a href="#admin" class="soft">后台</a>',
)
const nav = row(
  [
    'me',
    'profile',
    'notices',
    'address',
    'shop',
    'photos',
    'community',
    'friends',
    'connect',
  ]
    .map((k) => link(k))
    .join(''),
)
const names = { github: 'GitHub', wechat: '微信', qq: 'QQ', sms: '手机短信' }
const modes = { off: '关闭', list: '指定 UID', all: '开放' }
const file = (k, t) => field(k, t, '', 'file', 'accept="image/*"')
const state = {
  draft: '草稿',
  pending: '审核中',
  returned: '已退回',
  published: '已发布',
}
const cards = (a, edit = false) =>
  grid(
    items(a, (p) =>
      card(
        p.title,
        small(
          p.nick +
            ' · ' +
            date(p.at) +
            ' · ' +
            state[p.status] +
            (p.featured ? ' · 精选' : ''),
        ) +
          (p.feedback ? small(p.feedback) : '') +
          row(
            (p.status==='published'?'<a class="soft" href="/community/'+encodeURIComponent(p.id)+'">阅读</a>':link('article/' + p.id, '阅读')) +
              (edit
                ? link('editor/' + p.id, '编辑')
                : link('person/' + p.uid, '作者主页')),
          ),
      ),
    ),
  )
const via = (p) => '<a class="soft" href="#' + e(p[0]) + '">' + e(p[1]) + '</a>'
let infoPromise,
  cachedMember,
  cachedAdmin,
  expiresAt = 0
const info = () => {
  if (
    !infoPromise ||
    cachedMember !== S.member ||
    cachedAdmin !== S.admin ||
    Date.now() >= expiresAt
  ) {
    cachedMember = S.member
    cachedAdmin = S.admin
    expiresAt = Date.now() + 60000
    const pending = request('info').catch((err) => {
      if (infoPromise === pending) infoPromise = null
      throw err
    })
    infoPromise = pending
  }
  return infoPromise
}
const translate = (root, id) => {
  const b = document.createElement('button')
  b.type = 'button'
  b.className = 'soft'
  b.textContent = 'AI · ' + locales[lang()]
  b.onclick = async () => {
    b.disabled = true
    try {
      const { text } = await request('translate', { id, lang: lang() })
      const t = document.createElement('p')
      t.className = 'copy'
      t.textContent = text
      b.replaceWith(t)
    } catch (err) {
      toast(err.message)
      b.disabled = false
    }
  }
  root.prepend(b)
}
export async function hooks(k, id) {
  if (k === 'six' || S.page !== k) return
  const main = $('#app .container') || $('#app main') || $('#app'),
    head = $('#app .section-title') || $('#app #short40')
  const block = (s) => {
    if (!main || $('.path6', main)) return
    const node = document.createElement('div')
    node.className = 'flow path6'
    node.innerHTML = s
    if (head && main.contains(head)) head.after(node)
    else main.prepend(node)
  }
  if (k === 'gallery') block(link('photos', '我的私人图库'))
  if (k === 'blog') block(link('community') + link('editor'))
  if (k === 'rooms' && $('.messenger', main)) {
    const el = $('.messenger nav', main)
    if (el && !el.querySelector('[href="#six/friends"]'))
      el.insertAdjacentHTML('afterbegin', link('friends'))
  } else if (k === 'rooms') block(link('friends'))
  if (k === 'games') block(link('rank'))
  if (k === 'account' || k === 'mine')
    block(
      (S.member
        ? link('me') +
          link('notices') +
          link('friends') +
          link('connect', '绑定与解绑')
        : '') + (S.admin ? link('panel') : ''),
    )
  const a = await info()
  if (S.page !== k) return
  if (a.language && a.uid && sessionStorage.sixLangUser !== a.uid) {
    sessionStorage.sixLangUser = a.uid
    localStorage.esLang = a.language
    await localize()
    dispatchEvent(new Event('locale6'))
  }
  if (k === 'mine' && !a.uid && a.providers.length)
    block(
      link('connect', a.providers.map((v) => names[v]).join(' / ') + ' 登录'),
    )
  if (k === 'event' && a.flags.lottery) block(link('draws'))
  if (
    k === 'item' &&
    a.flags.translate &&
    lang() !== 'zh-CN' &&
    main &&
    list('blog').some((p) => p.id === id)
  )
    translate(main, id)
  const v = a.visits
  renderVisitSummary(v)
  if (k !== 'home') return
  const top = $('#welcome .w-logo')
  if (top && !$('.counts6')) {
    const p = document.createElement('div')
    p.className = 'counts6'
    p.textContent = '累计访问 ' + num(v.pv) + '　·　今日 ' + num(v.today)
    top.before(p)
  }
  if ($('#welcome') && !$('.bridge6') && $('#app main')) {
    const p = document.createElement('div')
    p.className = 'bridge6'
    p.innerHTML =
      '<span>探索空间</span>' +
      [
        ['blog', '博客'],
        ['games', '游戏厅'],
        ['works', '作品集'],
        ['event', '活动中心'],
      ]
        .map(via)
        .join('')
    $('#app main').prepend(p)
  }
}
// Personal widgets are rebuilt when a device crosses a responsive breakpoint.
const dismissedTips = new WeakMap()
export async function promoTip(root, promo, event, action) {
  const { bubble, frequency } = await info()
  if (!bubble || !promo.isConnected || promo.querySelector('.bubble6')) return
  const key =
    'tip6:' +
    JSON.stringify([event.title, event.href, event.start, bubble, frequency])
  const day = () => String(Math.floor((Date.now() + 28800000) / 86400000))
  if (dismissedTips.get(root) === key) return
  if (frequency !== 'always') {
    try {
      const seen = localStorage.getItem(key)
      if (seen === (frequency === 'day' ? day() : 'once')) return
    } catch {}
  }
  const tip = document.createElement('div')
  tip.className = 'bubble6'
  const go = document.createElement('a')
  go.href = action.href
  go.textContent = bubble
  const close = document.createElement('button')
  close.type = 'button'
  close.className = 'closeTip6'
  close.setAttribute('aria-label', '关闭活动提示')
  close.innerHTML =
    '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="m4 4 8 8m0-8-8 8"/></svg>'
  close.onclick = () => {
    dismissedTips.set(root, key)
    if (frequency !== 'always') {
      try {
        localStorage.setItem(key, frequency === 'day' ? day() : 'once')
      } catch {}
    }
    tip.remove()
    action.focus({ preventScroll: true })
  }
  tip.append(go, close)
  promo.prepend(tip)
}
async function bitmap(f, max, mark = '') {
  if (!f?.size || f.size > 24000000) throw Error('请选择 24 MB 以内的图片')
  const pic = await createImageBitmap(f),
    ratio = Math.min(1, max / Math.max(pic.width, pic.height)),
    c = document.createElement('canvas')
  c.width = pic.width * ratio
  c.height = pic.height * ratio
  const g = c.getContext('2d')
  g.drawImage(pic, 0, 0, c.width, c.height)
  pic.close()
  if (mark) {
    const size = Math.max(12, c.width / 30)
    g.font = 'bold ' + size + 'px system-ui'
    g.fillStyle = 'white'
    g.textAlign = 'right'
    g.shadowColor = 'black'
    g.shadowBlur = 5
    g.fillText(mark, c.width - size, c.height - size, c.width * 0.8)
  }
  const data = c.toDataURL('image/webp', 0.84)
  if (!data.startsWith('data:image/webp'))
    throw Error('当前浏览器无法生成 WebP')
  return data
}
export async function show(k = 'me') {
  const r = $('#six'),
    id = (location.hash || document.querySelector('meta[name=space-route]')?.content || '').split('/')[2] || ''
  if (!r) return
  r.innerHTML = small('正在加载…')
  try {
    const a = await info()
    if (!r.isConnected) return
    renderVisitSummary(a.visits)
    const jump = (k) => {
      if (location.hash === '#six/' + k) return show(k)
      location.hash = 'six/' + k
    }
    const refresh = async () => {
      infoPromise = null
      await show(k)
    }
    const run = async (el, fn) => {
      if (el.disabled) return
      el.disabled = true
      try {
        await fn()
      } catch (err) {
        const out = $('output', el.closest('form') || r)
        if (out) out.textContent = err.message
        toast(err.message)
      } finally {
        el.disabled = false
      }
    }
    const act = {},
      forms = {}
    r.onclick = (ev) => {
      const b = ev.target.closest('[data-six]')
      if (!b) return
      const [op, ...args] = b.dataset.six.split(':')
      if (act[op]) run(b, () => act[op](...args))
    }
    r.onsubmit = (ev) => {
      ev.preventDefault()
      const f = ev.target,
        fn = forms[f.dataset.sixform]
      if (fn)
        run(f.querySelector('[type=submit]'), () =>
          fn(Object.fromEntries(new FormData(f)), f),
        )
    }
    const save = (op, p = op) =>
      (forms[op] = async (d) => {
        await request(p, d)
        toast('已保存')
        await refresh()
      })
    if (['panel', 'review', 'translations'].includes(k)) {
      if (!a.admin) {
        r.innerHTML = via(['admin', '管理员登录'])
        return
      }
      return await management({ k, r, act, forms, refresh })
    }
    if (['connect', 'finish', 'cancel'].includes(k))
      return await connect({ k, r, act, forms, refresh, a, jump })
    if (k === 'community') {
      r.innerHTML =
        row(link('editor') + link('me', '我的文章')) +
        cards(await request('community'))
      return
    }
    if (k === 'person') {
      const p = await request('person?id=' + encodeURIComponent(id))
      r.innerHTML =
        card(
          '',
          intro(p) +
            small('加入于 ' + date(p.created)) +
            items(p.activity, (v) => small(date(v.at) + ' · ' + v.label), '') +
            link('friends'),
        ) + cards(p.posts)
      return
    }
    if (k === 'article') {
      const p = await request('article?id=' + encodeURIComponent(id))
      r.innerHTML =
        row(
          link('community') +
            (p.author ? link('person/' + p.uid, p.nick) : small(p.nick)),
        ) +
        card(
          p.title,
          small(date(p.at)) +
            (p.cover
              ? '<img class="cover6" alt="" src="' + e(p.cover) + '">'
              : '') +
            '<article></article>',
        )
      if (p.status === 'published') r.dataset.publicArticle = p.id
      await markdown($('article', r), p.body)
      if (a.flags.translate && lang() !== 'zh-CN') translate(r, id)
      return
    }
    if (k === 'rank') {
      r.innerHTML = card(
        '个人最佳成绩',
        form(
          'rank',
          select(
            'id',
            '游戏',
            Object.fromEntries(list('games').map((x) => [x.id, x.title])),
            id,
          ) +
            select('span', '范围', { 1: '今日', 7: '近七天', 0: '全部' }, '7'),
          '查看',
        ) +
          '<ol></ol>' +
          small(
            '按游戏上报的最高分排序，仅展示公开成绩。未接入成绩上报的游戏仅统计游玩次数。',
          ),
      )
      forms.rank = async (d) => {
        $('ol', r).innerHTML = items(
          await request('rank?' + new URLSearchParams(d)),
          (v) => '<li>' + e(v.nick) + ' · ' + num(v.score) + '</li>',
          '暂无公开成绩',
        )
      }
      if ($('select', r).value) $('form', r).requestSubmit()
      return
    }
    if (!a.uid) {
      r.innerHTML = card(
        '登录后使用',
        row(via(['account', '登录 / 注册']) + link('connect')),
      )
      return
    }
    if (k === 'friends' || k === 'dm')
      return await friends({ k, r, act, forms, id, a, refresh })
    if (k === 'editor') {
      const v = id ? await request('article?id=' + encodeURIComponent(id)) : {}
      r.innerHTML =
        row(link('me', '我的文章') + link('community')) +
        card(
          '社区投稿',
          form(
            'post',
            field(
              'title',
              '标题',
              v.title,
              'text',
              'required maxlength="120"',
            ) +
              file('cover', '封面 · 留空沿用上次图片') +
              row(
                ['标题', '图片', '公式', '代码', '链接', '引用']
                  .map((t, i) => btn('insert:' + i, t))
                  .join(''),
              ) +
              field(
                'body',
                'Markdown 正文',
                v.body,
                'area',
                'maxlength="60000"',
              ) +
              row(btn('preview', '预览') + btn('draft', '仅存草稿')) +
              small('编辑已发布内容后需重新审核。') +
              '<div class="preview6"></div>',
            '提交审核',
          ),
        )
      const f = $('form', r),
        t = f.elements.body
      act.insert = (i) => {
        const value = [
          '## 标题',
          '![说明](https://)',
          '$x^2$',
          '~~~js\n\n~~~',
          '[链接](https://)',
          '> 引用',
        ][i]
        t.setRangeText(
          '\n' + value + '\n',
          t.selectionStart,
          t.selectionEnd,
          'end',
        )
        t.focus()
      }
      act.preview = () => markdown($('.preview6', r), t.value)
      const savePost = async (submit) => {
        const cover = f.elements.cover.files[0]
        const pic = cover ? await bitmap(cover, 520) : v.cover
        if (pic?.length >= 132000) throw Error('封面体积过大，请更换图片')
        await request('post', {
          id,
          title: f.elements.title.value,
          body: t.value,
          cover: pic,
          submit,
        })
        toast(submit ? '已提交审核' : '已保存草稿')
        jump('me')
      }
      act.draft = () => savePost(false)
      forms.post = () => savePost(true)
      return
    }
    const m = await request('me'),
      p = m.profile
    const addressOptions = Object.fromEntries(
      m.address.map((v) => [v.id, v.name + ' · ' + v.address]),
    )
    if (k === 'draws') {
      const draws = await request('draws')
      r.innerHTML =
        nav +
        grid(
          items(
            draws,
            (v) => {
              const sum = v.prizes.reduce((n, i) => n + i.weight, 0)
              return card(
                v.title,
                small(
                  date(v.start) +
                    ' 至 ' +
                    date(v.end) +
                    ' · 每日 ' +
                    v.limit +
                    ' 次 · 每次 ' +
                    v.cost +
                    ' 积分' +
                    (v.checkin ? ' · 需签到' : ''),
                ) +
                  '<div id="spin' +
                  v.id +
                  '" class="lot6 ' +
                  (v.mode === 'wheel' ? 'wheel6' : '') +
                  '">' +
                  v.prizes
                    .map(
                      (i, n) =>
                        '<span style="--i:' +
                        n +
                        ';--n:' +
                        v.prizes.length +
                        '">' +
                        e(i.name) +
                        '<small>' +
                        ((100 * i.weight) / sum).toFixed(1) +
                        '%</small></span>',
                    )
                    .join('') +
                  '</div>' +
                  small('库存耗尽的奖项计为未中奖，结果以服务端记录为准。') +
                  btn('spin:' + v.id, '立即抽奖', true) +
                  '<output role="status"></output>',
              )
            },
            '暂无活动',
          ),
        )
      act.spin = async (id) => {
        const v = draws.find((i) => i.id === id),
          el = $('#spin' + id, r)
        const res = await request('spin', {
          id,
          at: v.at,
          nonce: crypto.randomUUID(),
        })
        if (!matchMedia('(prefers-reduced-motion:reduce)').matches)
          for (let i = 0; i < 2 * v.prizes.length + res.pick + 1; i++) {
            ;[...el.children].forEach((s, j) =>
              s.classList.toggle('pick6', i % v.prizes.length === j),
            )
            await new Promise((ok) => setTimeout(ok, 66 + i * 4))
          }
        ;[...el.children].forEach((s, j) =>
          s.classList.toggle('pick6', res.pick === j),
        )
        $('output', el.parentElement).textContent = res.label
      }
      return
    }
    if (k === 'shop') {
      r.innerHTML =
        nav +
        card(
          '可用积分 ' + m.totals.balance,
          small('内测商品由站长核销，红包与实物由站长人工发放。'),
        ) +
        grid(
          items(
            m.goods,
            (v) =>
              card(
                v.title,
                form(
                  'buy' + v.id,
                  small(v.cost + ' 积分 · ' + v.type) +
                    (v.type === 'physical'
                      ? select('address', '收件地址', addressOptions)
                      : ''),
                  '确认兑换',
                ),
              ),
            '暂无可兑换商品',
          ),
        ) +
        ledgerView(m.logs.filter((v) => v.order))
      for (const v of m.goods)
        forms['buy' + v.id] = async (d) => {
          await request('buy', {
            ...d,
            id: v.id,
            at: v.at,
            nonce: crypto.randomUUID(),
          })
          toast('兑换已登记')
          await refresh()
        }
      act.equip = async (...parts) => {
        await request('equip', { id: parts.join(':') })
        await refresh()
      }
      return
    }
    if (k === 'address') {
      r.innerHTML =
        nav +
        grid(
          m.address
            .map((v) =>
              card(
                v.name,
                small(v.phone) +
                  '<p>' +
                  e(v.address) +
                  '</p>' +
                  row(
                    btn('edit:' + v.id, '编辑') + btn('remove:' + v.id, '删除'),
                  ),
              ),
            )
            .join(''),
        ) +
        card(
          '新增或编辑地址',
          form(
            'address',
            '<input type="hidden" name="id">' +
              field('name', '收件人', '', 'text', 'required') +
              field('phone', '联系方式', '', 'tel', 'required') +
              field('address', '详细地址', '', 'area', 'required'),
          ),
        )
      act.edit = (id) => {
        const v = m.address.find((i) => i.id === id),
          f = $('form', r)
        for (const key of Object.keys(v)) f.elements[key].value = v[key]
        f.elements.name.focus()
      }
      act.remove = async (id) => {
        if (confirm('删除这个收件地址？')) {
          await request('address', { id, remove: true })
          await refresh()
        }
      }
      save('address')
      return
    }
    if (k === 'profile') {
      r.innerHTML =
        nav +
        card(
          '头像与个人主页',
          form(
            'profile',
            '<div class="face6">' +
              face(p) +
              '</div>' +
              row(btn('initial','使用昵称首字') + via(['account','选择图案头像'])) +
              '<div class="presets6">' +
              Array.from(
                { length: avatarPresets.length },
                (_, i) =>
                  '<button type="button" data-six="preset:' +
                  i +
                  '" aria-label="小狗头像 ' +
                  (i + 1) +
                  '">' +
                  face({ picture: 'preset' + i }) +
                  '</button>',
              ).join('') +
              '</div>' +
              (p.google ? btn('google', '使用 Google 头像') : '') +
              file('photo', '上传并裁剪头像') +
              '<canvas width="192" height="192" hidden></canvas><div class="sliders6" hidden>' +
              ['缩放', '左右', '上下']
                .map((l, i) =>
                  field(
                    'r' + i,
                    l,
                    i ? 50 : 100,
                    'range',
                    i ? 'max=100' : 'min=100 max=300',
                  ),
                )
                .join('') +
              '</div>' +
              field('bio', '个人简介', p.bio, 'area', 'maxlength=200') +
              tick('private', '隐藏个人主页', p.private) +
              tick('activity', '公开近期成长记录', p.activity) +
              tick('hideScore', '不公开游玩成绩', p.hideScore),
          ),
        )
      const f = $('form', r),
        canvas = $('canvas', r),
        display = $('.face6', r),
        sliders = $('.sliders6', r)
      let picture = p.picture || '', avatar = p.avatar || '', google = !!p.useGoogle
      let pending = false, selection = 0, image
      const mark = () => {
        for(const b of r.querySelectorAll('.presets6 button')){
          b.setAttribute('aria-pressed',String(picture === 'preset'+b.dataset.six.split(':')[1]))
        }
      }
      const resetCrop = () => {
        image?.close()
        image = null
        sliders.oninput = null
        canvas.hidden = sliders.hidden = true
        display.hidden = false
        pending = false
        f.elements.photo.value = ''
        $('output', f).textContent = ''
      }
      const set = (v, g) => {
        selection++
        resetCrop()
        picture = v
        google = g
        avatar = ''
        display.innerHTML = face({nick:p.nick, picture, photo:p.google, useGoogle:google})
        mark()
      }
      mark()
      act.initial = () => set('',false)
      act.preset = (i) => set('preset' + i, false)
      act.google = () => set('', true)
      f.elements.photo.onchange = async () => {
        const file = f.elements.photo.files[0]
        if(!file)return
        const current = ++selection
        pending = true
        $('output', f).textContent = '正在读取头像…'
        try{
          if(file.size>15*1024*1024)throw Error('请选择 15 MB 以内的图片')
          const bitmap = await createImageBitmap(file)
          if(current!==selection||!f.isConnected){bitmap.close();return}
          image?.close()
          image=bitmap
          display.hidden = true
          canvas.hidden = sliders.hidden = false
          const v=f.elements
          v.r0.value=100;v.r1.value=v.r2.value=50
          const draw = () => {
            const size = Math.min(image.width, image.height) * 100 / v.r0.value
            const ctx=canvas.getContext('2d')
            ctx.fillStyle='#fff'
            ctx.fillRect(0,0,192,192)
            ctx.drawImage(image, (image.width-size)*v.r1.value/100, (image.height-size)*v.r2.value/100, size,size,0,0,192,192)
          }
          sliders.oninput=draw
          draw()
          picture = avatar = ''
          google = false
          mark()
          $('output',f).textContent = '调整裁剪后，请点击保存。'
        }catch(err){
          if(current===selection)$('output',f).textContent = err.message || '无法读取图片，请换一张'
        }finally{
          if(current===selection){pending=false;f.elements.photo.value=''}
        }
      }
      forms.profile = async (d) => {
        if(pending)throw Error('请等图片读取完成后再保存')
        if(image){
          // Safari may return PNG when asked for WebP. Try JPEG as a fallback.
          for(const type of ['image/webp','image/jpeg']){
            for(const quality of [.85,.72,.55,.38]){
              picture=canvas.toDataURL(type,quality)
              if(isAvatarImage(picture))break
            }
            if(isAvatarImage(picture))break
          }
          if(!isAvatarImage(picture))throw Error('头像编码失败，请更换图片后重试')
        }
        await request('profile', { ...d, photo: undefined, picture, google, avatar })
        image?.close()
        try{localStorage.esMemberChanged = Date.now()}catch{}
        history.replaceState(null,'','#six/me')
        location.reload()
      }
      return
    }
    if (k === 'photos') {
      const photos = await request('photos')
      r.innerHTML =
        nav +
        card(
          '仅自己可见',
          form(
            'photo',
            file('pic', '上传照片') +
              (m.watermark
                ? tick('mark', '预览加水印，保留无水印版本', true)
                : '') +
              '<img class="cover6" hidden alt="水印预览">' +
              small('上传会生成 WebP 图片。请另行保留原文件。'),
            '上传',
          ),
        ) +
        grid(
          items(photos, (v) =>
            card(
              v.name,
              '<img loading="lazy" class="cover6" src="/api/v6/file?id=' +
                v.id +
                '" alt="">' +
                row(
                  '<a class="soft" download="' +
                    v.id +
                    '.webp" href="/api/v6/file?id=' +
                    v.id +
                    '&original">下载无水印版</a>' +
                    btn('delete:' + v.id, '删除'),
                ),
            ),
          ),
        )
      const f = $('form', r),
        img = $('img', f)
      f.onchange = async () => {
        const pic = f.elements.pic.files[0]
        if (pic) {
          img.hidden = false
          img.src = await bitmap(
            pic,
            800,
            f.elements.mark?.checked ? p.nick : '',
          )
        }
      }
      forms.photo = async (d) => {
        await request('photo', {
          name: d.pic.name,
          original: await bitmap(d.pic, 2000),
          marked: d.mark ? await bitmap(d.pic, 1400, p.nick) : '',
        })
        await refresh()
      }
      act.delete = async (id) => {
        if (confirm('删除这张私人照片及其预览？')) {
          await request('deletePhoto', { id })
          await refresh()
        }
      }
      return
    }
    if (k === 'notices') {
      r.innerHTML =
        nav +
        card(
          '站内消息',
          row(btn('read', '全部已读') + via(['inbox40', '网站通知'])) +
            items(
              m.alerts,
              (v) =>
                '<p>' +
                e((v.seen ? '' : '● ') + v.text) +
                '</p>' +
                small(date(v.at) + ' ' + v.ref),
            ),
        ) +
        card(
          '申诉与反馈',
          form(
            'appeal',
            field('ref', '关联编号') +
              field('text', '情况说明', '', 'area', 'required'),
            '提交',
          ) +
            items(m.appeals, (v) =>
              small(v.state + ' · ' + v.text + ' · ' + (v.reply || '')),
            ),
        )
      act.read = async () => {
        await request('read', {})
        await refresh()
      }
      save('appeal')
      return
    }
    const xp = m.totals.xp,
      level = Math.floor(Math.sqrt(xp / 50)) + 1
    r.innerHTML =
      nav +
      card(
        '',
        intro(p) +
          row(
            link('person/' + p.uid, '查看主页') +
              via(['account', '账号安全']) +
              btn('export', '导出资料'),
          ),
      ) +
      grid(
        card(
          'Lv. ' + level + ' · ' + num(m.totals.balance) + ' 积分',
          '<progress max="' +
            50 * level ** 2 +
            '" value="' +
            xp +
            '"></progress>' +
            small('成长值 ' + xp + ' / ' + 50 * level ** 2) +
            row(
              [
                '初来乍到',
                ...(m.daily.streak >= 3 ? ['连续三日'] : []),
                ...(m.posts.some((v) => v.status === 'published')
                  ? ['社区作者']
                  : []),
                ...(level >= 3 ? ['常驻会员'] : []),
              ]
                .map((v) => '<strong class="badge6">' + v + '</strong>')
                .join(''),
            ),
        ) +
          card(
            '每日任务',
            small(
              '登录 · ' +
                (m.logs.some(
                  (v) =>
                    v.kind === 'login' &&
                    Math.floor((v.at + 28800000) / 86400000) === m.day,
                )
                  ? '已奖励'
                  : '未获得积分'),
            ) +
              small('累计签到 ' + (m.daily.total || 0) + ' 天') +
              (m.daily.day === m.day
                ? small('今日已签到')
                : btn('check', '签到', true)) +
              link(
                'notices',
                '通知 · ' + m.alerts.filter((v) => !v.seen).length + ' 条未读',
              ),
          ),
      ) +
      card(
        '我的文章',
        row(link('editor') + link('community')) + cards(m.posts, true),
      ) +
      ledgerView(m.logs)
    act.export = () =>
      blobDownload(
        new Blob([JSON.stringify(m, null, 2)], { type: 'application/json' }),
        'member.json',
      )
    act.check = async () => {
      await api('next/checkin', {})
      await refresh()
    }
  } catch (err) {
    r.innerHTML = card(
      '操作未完成',
      small(err.message) + row(link('me') + via(['account', '账号与登录'])),
    )
  }
}
function intro(p) {
  return (
    '<div class="intro6 ' +
    (p.theme ? 'theme6' : '') +
    '"><div class="face6 ' +
    (p.frame ? 'ring6' : '') +
    '">' +
    face(p) +
    '</div><div><h2>' +
    e(p.nick) +
    '</h2>' +
    small(p.title || '') +
    '<p>' +
    e(p.bio) +
    '</p></div></div>'
  )
}
function ledgerView(logs) {
  return card(
    '积分与订单记录',
    items(
      logs,
      (v) =>
        '<div>' +
        e(v.label) +
        ' · ' +
        e(v.amount) +
        ' ' +
        e(v.state || '') +
        ' ' +
        e(v.reply || '') +
        '<br>' +
        small(date(v.at) + ' ' + (v.order || '')) +
        (['frame', 'title', 'theme'].includes(v.kind)
          ? btn('equip:' + v.index, '佩戴')
          : '') +
        '</div>',
    ),
  )
}
async function phoneSelector(root) {
  const { getCountries, getCountryCallingCode, parsePhoneNumberFromString } =
    await import('./vendor/phone6.js')
  const f = $('form[data-sixform=send]', root)
  if (!f) return
  const { country, phone, filterRegion } = f.elements
  const langId = lang()
  const namesFor = (locale) => {
    try {
      const names = new Intl.DisplayNames([locale], { type: 'region' })
      return (k) => names.of(k) || k
    } catch {
      return (k) => k
    }
  }
  const regionNames = namesFor(langId)
  const english = namesFor('en')
  const chinese = namesFor('zh-CN')
  const regions = getCountries()
    .map((k) => ({
      k,
      code: '+' + getCountryCallingCode(k),
      label: regionNames(k),
      en: english(k),
      zh: chinese(k),
    }))
    .sort((a, b) => a.label.localeCompare(b.label, langId))
  const deviceRegion = navigator.language
    ?.split(/[-_]/)
    .slice(1)
    .find((part) => /^[a-z]{2}$/i.test(part))
    ?.toUpperCase()
  let chosen = localStorage.region6 || deviceRegion || 'CN'
  if (!regions.some((v) => v.k === chosen)) chosen = 'CN'
  const hint = $('.phoneHint6', f)
  function preview() {
    const n = parsePhoneNumberFromString(
      phone.value.normalize('NFKC').trim().replace(/^00/, '+'),
      { defaultCountry: country.value, extract: false },
    )
    hint.textContent = n?.isPossible() ? n.formatInternational() : ''
  }
  function paint() {
    const q = filterRegion.value.normalize('NFKC').trim().toLowerCase()
    const list = regions.filter((x) =>
      [x.label, x.en, x.zh, x.k, x.code].some((s) => s.toLowerCase().includes(q)),
    )
    country.replaceChildren(
      ...list.map((x) => new Option(x.label + '  ' + x.code, x.k)),
    )
    if (list.some((x) => x.k === chosen)) country.value = chosen
    country.disabled = !list.length
    f.querySelector('button[type=submit]').disabled = !list.length
    if (!list.length) country.add(new Option('未找到匹配地区', ''))
    preview()
  }
  country.onchange = () => {
    chosen = country.value
    preview()
  }
  filterRegion.oninput = paint
  phone.oninput = preview
  paint()
}
async function connect({ k, r, act, forms, a, jump, refresh }) {
  if (k === 'cancel') {
    r.innerHTML = card('未获得授权', link('connect', '重新选择'))
    return
  }
  const next = async (v) => {
    if (v.join) {
      infoPromise = null
      jump('connect')
      return
    }
    if (v.recovery) {
      infoPromise = null
      r.innerHTML = card(
        '请离线保存恢复码',
        '<code>' +
          e(v.recovery) +
          '</code>' +
          small(v.pending ? '账号等待审核' : '注册成功') +
          via(['account', '返回账号']),
      )
      return
    }
    location.replace('/#account')
    location.reload()
  }
  if (k === 'finish') {
    try {
      await next(await request('auth/finish', {}))
    } catch (err) {
      r.innerHTML = card(
        '授权未完成',
        small(err.message) + link('connect', '返回'),
      )
    }
    return
  }
  const { options: o, bound, ready } = await request('auth/links'),
    sms = a.providers.includes('sms')
  const guard = (action) =>
    o.guard[action]
      ? '<div class="turn" data-key="' +
        e(o.key) +
        '" data-scene="' +
        action +
        '"></div>'
      : ''
  const token = () => $('[name="cf-turnstile-response"]', r)?.value
  if (ready) {
    r.innerHTML = card(
      '首次注册',
      form(
        'join',
        field('name', '用户名 · 与邮箱任选其一') +
          (o.mail && o.byMail
            ? field('email', '邮箱', '', 'email') +
              btn('mail', '发送邮箱验证码') +
              field('otp', '邮箱验证码')
            : '') +
          field(
            'pass',
            '设置密码',
            '',
            'password',
            'required autocomplete="new-password"',
          ) +
          (o.invite ? field('invite', '邀请码') : '') +
          guard('register'),
        '完成注册',
      ),
    )
    forms.join = async (d) => {
      if (!d.name && !d.email) throw Error('请设置用户名或邮箱')
      await next(await request('auth/join', d))
    }
    act.mail = async () => {
      const f = $('form', r)
      const el = $('.turn', f)
      if (o.guard.send && el?.dataset.scene !== 'send') {
        el?.remove()
        f.insertAdjacentHTML('beforeend', guard('send'))
        challenges()
        toast('完成验证后再次点击发送')
        return
      }
      const v = await api('account/send', {
        email: f.elements.email.value,
        purpose: 'signup',
        token: token(),
      })
      $('.turn', f)?.remove()
      if (v.flow)
        f.insertAdjacentHTML(
          'beforeend',
          '<input name="flow" type="hidden" value="' + e(v.flow) + '">',
        )
      else {
        f.insertAdjacentHTML('beforeend', guard('register'))
        challenges()
      }
      toast('请检查收件箱')
    }
  } else {
    r.innerHTML = card(
      location.hash==='#six/connect/sms'?(a.uid?'手机绑定 · 短信验证码':'手机验证码登录'):a.uid ? '绑定与解绑' : '选择登录方式',
      small('Beta · 已有账号请先登录再绑定，避免创建第二个账号。') +
        row(
          via(['account', '账号与 Google 登录']) +
            a.providers
              .map((v) =>
                btn(
                  'start:' + v,
                  names[v] +
                    (bound.includes(v) ? ' · 已绑定' : a.uid ? '绑定' : '登录'),
                ),
              )
              .join(''),
        ) +
        row(bound.map((v) => btn('unlink:' + v, '解绑 ' + names[v])).join('')) +
        '<div class="stack entry6">' +
        (a.uid || !a.providers.some((v) => v !== 'sms') ? '' : guard('login')) +
        '</div>',
    )
    act.start = async (provider) => {
      if (provider === 'sms' && sms) {
        $('.entry6', r).innerHTML = form(
          'send',
          field(
            'filterRegion',
            '搜索国家、地区或区号',
            '',
            'search',
            'autocomplete=off placeholder="中国 / United Kingdom / +86"',
          ) +
            '<label>国家或地区<select name="country" required translate="no"><option value="">…</option></select></label>' +
            field(
              'phone',
              '手机号码',
              '',
              'tel',
              'autocomplete=tel inputmode=tel dir=ltr required',
            ) +
            '<small class="phoneHint6" dir="ltr" translate="no"></small>' +
            small('可输入本地号码，也可以粘贴带 + 区号的完整号码。') +
            guard('send'),
          '发送验证码',
        )
        challenges()
        await phoneSelector(r)
        return
      }
      const v = await request('auth/start', { provider, token: token() })
      location.assign(v.url)
    }
    forms.send = async (d) => {
      const res = await request('auth/send', {
        phone: d.phone,
        country: d.country,
        token: d.token || token(),
        provider: 'sms',
      })
      localStorage.region6 = d.country
      $('.entry6', r).innerHTML =
        form(
          'verify',
          field('phone', '手机号', res.phone, 'tel', 'readonly dir=ltr') +
            field(
              'otp',
              res.digits ? res.digits + ' 位短信验证码' : '短信验证码',
              '',
              'text',
              'autocomplete="one-time-code" dir=ltr required ' +
                (res.digits ? 'inputmode=numeric maxlength=' + res.digits : ''),
            ),
          '验证',
        ) + btn('start:sms', '更换号码或重新发送')
    }
    forms.verify = async (d) => {
      const v = await request('auth/verify', { ...d, provider: 'sms' })
      if (v.join) return refresh()
      await next(v)
    }
    act.unlink = async (provider) => {
      if (
        confirm('确认解绑 ' + names[provider] + '？请确保仍有其他登录方式。')
      ) {
        await request('auth/unlink', { provider })
        await refresh()
      }
    }
  }
  if (location.hash === '#six/connect/sms' && !ready) {
    if (sms) return act.start('sms')
    $('.entry6',r).insertAdjacentHTML('afterbegin', '<p role="status">当前未开放手机短信验证。可返回账号页，使用密码或其他已启用的方式。</p>'+via(['account','返回账号登录'])+(a.admin?link('panel/sms','配置短信服务'):''))
  }
  challenges()
}
async function management({ k, r, act, forms, refresh }) {
  if (k === 'translations') {
    r.innerHTML =
      adminNav +
      '<section id="aiTranslation6" class="box stack unit6"></section>' +
      card(
        '界面词典',
        form(
          'dict',
          select(
            'lang',
            '语言',
            Object.fromEntries(
              Object.entries(locales).filter(
                ([k]) => !['auto', 'zh-CN'].includes(k),
              ),
            ),
            'en',
          ) +
            '<div id="coverage6"></div>' +
            field(
              'words',
              '自定义译文 · JSON 键为原文，值为译文',
              '{}',
              'area',
              'rows=12',
            ),
          '保存词典',
        ) + via(['languages', '编辑站点与文章译文']),
      )
    const { settings, rev } = await request('settings')
    $('#aiTranslation6', r).innerHTML =
      '<h2>全站 AI 自动翻译</h2>' +
      small(
        '访客选择其他语言后，优先使用人工译文和内置词典，缺少的界面文字和公开内容由站点 AI 接口补译。仅发送公开文本，不翻译私聊、表单输入和代码。',
      ) +
      form(
        'globalTranslate',
        select('siteTranslate', '使用范围', modes, settings.siteTranslate) +
          field(
            'translationQuota',
            '每日模型调用上限 · 全站共享，0 暂停',
            settings.translationQuota,
            'number',
            'required min=0 max=10000',
          ) +
          tick('clearTranslations', '保存后重新生成缓存译文') +
          small(
            '每批最多 36 段，缓存 30 天。指定 UID 名单沿用内测与服务设置。',
          ),
      ) +
      row(via(['bots40', '配置 AI 接口']) + link('panel'))
    forms.globalTranslate = async (d) => {
      await request('settings', { ...d, rev })
      await localize()
      toast('已保存全站翻译设置')
      await refresh()
    }
    const f = $('form[data-sixform=dict]', r)
    const load = async () => {
      const lang = f.elements.lang.value,
        d = await request('translate?lang=' + lang)
      f.elements.words.value = JSON.stringify(d, null, 2)
      const n = Object.keys(en).filter(
        (s) => d[s] || words(lang)[s] || lang === 'en',
      ).length
      $('#coverage6').textContent =
        '核心词条覆盖 ' +
        n +
        ' / ' +
        Object.keys(en).length +
        ' · 自定义 ' +
        Object.keys(d).length
    }
    f.elements.lang.onchange = load
    await load()
    forms.dict = async (d) => {
      JSON.parse(d.words)
      await request('translate', d)
      await localize()
      await load()
      toast('已保存')
    }
    return
  }
  if (k === 'review') {
    const { posts, orders, appeals } = await request('admin/review')
    r.innerHTML =
      adminNav +
      card(
        '用户文章',
        items(posts, (p) =>
          form(
            'article' + p.id,
            row(
              link('article/' + p.id, p.title) +
                small(state[p.status] + ' · ' + p.nick),
            ) +
              small((p.verdict || '人工复核') + ' ' + (p.reason || '')) +
              field('reason', '反馈') +
              tick('accept', '审核通过并公开', p.status === 'published') +
              tick('featured', '精选', p.featured),
            '提交处理结果',
          ),
        ),
      ) +
      card(
        '兑换与中奖记录',
        items(orders, (v) =>
          v.state === '待处理'
            ? form(
                'order' + v.order,
                small(v.order + ' · ' + v.label + ' / ' + v.uid) +
                  (v.destination
                    ? btn('detail:' + v.order, '查看配送信息')
                    : '') +
                  field('reply', '发放说明或兑换码', '', 'text', 'required'),
                '确认已发放',
              )
            : small(v.label + ' · ' + v.state + ' ' + (v.reply || '')),
        ),
      ) +
      card(
        '违规与申诉',
        form(
          'warn',
          field('id', '用户 UID') + field('reason', '违规说明'),
          '发送站内提醒',
        ) +
          items(appeals, (v) =>
            v.reply
              ? small(v.text + ' → ' + v.reply)
              : form(
                  'appeal' + v.id,
                  small(v.uid + ' · ' + v.text + ' ' + v.ref) +
                    field('reason', '处理结果'),
                  '答复',
                ),
          ),
      )
    const send = async (p, d) => {
      await request('admin/' + p, d)
      await refresh()
    }
    for (const p of posts)
      forms['article' + p.id] = (d) =>
        send('decide', { ...d, id: p.id, at: p.at })
    for (const v of orders)
      forms['order' + v.order] = (d) =>
        send('order', { ...d, id: v.index, uid: v.uid })
    act.detail = async (id) => {
      const v = orders.find((i) => i.order === id)
      const { address } = await request('admin/order', {
        id: v.index,
        uid: v.uid,
        details: true,
      })
      alert(Object.values(address).slice(1).join('\n'))
    }
    for (const v of appeals)
      forms['appeal' + v.id] = (d) =>
        send('appeal', { ...d, id: v.id, uid: v.uid })
    forms.warn = (d) => send('warn', d)
    return
  }
  const { settings: c, rev, goods, draws } = await request('settings')
  const sections = {
    members: '成长积分',
    shop: '积分商城',
    lottery: '抽奖活动',
    social: '快捷登录',
    chat: '好友与私聊',
    translate: '文章 AI 翻译 · 手动',
  }
  const sms = c.sms,
    uni = sms.unimatrix || {},
    von = sms.vonage || {},
    relay = sms.relay || {}
  const credential = (name, label, saved) =>
    field(
      name,
      label + (saved ? ' · 已保存，留空保留' : ''),
      '',
      'password',
      'autocomplete=new-password',
    )
  const smsPanel =
    select(
      'gateway',
      '短信服务商',
      {
        unimatrix: 'Unimatrix 合一矩阵',
        twilio: 'Twilio Verify',
        vonage: 'Vonage Verify v2',
        relay: '自有 HTTPS 网关',
      },
      sms.gateway || 'twilio',
    ) +
    small(
      '使用已选服务商。切换后需重新获取验证码，原平台凭证保留。请同时开放快捷登录。',
    ) +
    '<fieldset class="stack" data-gateway="unimatrix">' +
    select(
      'region',
      '接入点',
      { cn: '中国大陆 · api-cn.unimtx.com', global: '全球 · api.unimtx.com' },
      uni.region || 'cn',
    ) +
    select(
      'auth',
      '鉴权方式',
      { simple: '简易模式', hmac: 'HMAC-SHA256' },
      uni.signed ? 'hmac' : 'simple',
    ) +
    credential('accessId', 'AccessKey ID', uni.hasId) +
    credential('accessSecret', 'AccessKey Secret · HMAC 必填', uni.hasKey) +
    small('更换 ID 时请一并更新 Secret。向 +86 发送时需要已获批签名。') +
    field('signature', '短信签名', uni.signature) +
    field(
      'digits',
      '验证码位数',
      uni.digits || 6,
      'number',
      'min=4 max=8 step=1',
    ) +
    '</fieldset>' +
    '<fieldset class="stack" data-gateway="twilio">' +
    field('app', 'Account SID', sms.app) +
    credential('secret', 'Auth Token', sms.secret) +
    field('service', 'Verify Service SID', sms.service) +
    '</fieldset>' +
    '<fieldset class="stack" data-gateway="vonage">' +
    field('vonageApp', 'API Key', von.app) +
    credential('vonageKey', 'API Secret', von.hasKey) +
    field('brand', '品牌名', von.brand, 'text', 'maxlength=18') +
    '</fieldset>' +
    '<fieldset class="stack" data-gateway="relay">' +
    field('endpoint', '网关 HTTPS 地址', relay.endpoint, 'url') +
    credential('relayKey', 'Bearer Token', relay.hasKey) +
    small(
      '使用自有 workers.dev 网关或 SMS_GATEWAY_HOSTS 指定的域名。更换地址后需重新填写令牌。接口格式见仓库 README。',
    ) +
    '</fieldset>'
  const vendors = Object.entries(names)
    .map(
      ([v, label]) =>
        '<details><summary>' +
        label +
        ' · ' +
        (c[v].enabled ? '已启用' : '未启用') +
        '</summary>' +
        form(
          v,
          (v === 'sms'
            ? smsPanel
            : field('app', 'App ID / Client ID', c[v].app) +
              field(
                'secret',
                c[v].secret ? '密钥已保存 · 留空不修改' : 'Secret / Auth Token',
                '',
                'password',
                'autocomplete=new-password',
              ) +
              small('授权回调 ' + location.origin + '/api/v6/auth/return')) +
            tick('enabled', '启用', c[v].enabled),
        ) +
        '</details>',
    )
    .join('')
  const local = (t) =>
    t
      ? new Date(t - new Date(t).getTimezoneOffset() * 60000)
          .toISOString()
          .slice(0, 16)
      : ''
  const catalog = (v, draw) =>
    '<details><summary>' +
    e(v.title || (draw ? '新建抽奖' : '新增商品')) +
    ' · ' +
    (v.live ? '开放' : '未上架') +
    '</summary>' +
    form(
      'cat' + v.id,
      field('title', '名称', v.title, 'text', 'required') +
        (draw
          ? select(
              'mode',
              '展示',
              { grid: '九宫格', wheel: '幸运转盘' },
              v.mode,
            ) +
            field('start', '开始时间', local(v.start), 'datetime-local') +
            field('end', '结束时间', local(v.end), 'datetime-local') +
            field('limit', '每日次数', v.limit || 1, 'number') +
            tick('checkin', '需要今日签到', v.checkin) +
            field(
              'prizes',
              '每行填写 奖品名|权重|库存，空奖库存设 0',
              v.prizes
                ?.map((p) => [p.name, p.weight, p.stock].join('|'))
                .join('\n') || '纪念徽章|5|10\n谢谢参与|95|0',
              'area',
            )
          : select(
              'type',
              '商品类型',
              {
                physical: '实物',
                code: '兑换码',
                cash: '红包 · 人工发放',
                frame: '头像框',
                title: '称号',
                theme: '主页主题',
              },
              v.type,
            )) +
        field(
          'stock',
          draw ? '总抽奖次数' : '总库存',
          v.stock ?? 100,
          'number',
        ) +
        field('cost', '消耗积分', v.cost ?? (draw ? 0 : 50), 'number') +
        tick('live', '上线', v.live),
    ) +
    '</details>'
  const allGoods = [{ id: 'new' }, ...goods],
    allDraws = [{ id: 'lottery' }, ...draws]
  r.innerHTML =
    adminNav +
    card(
      '功能开放与奖励',
      row(link('translations', '全站 AI 翻译设置')) +
        form(
          'flags',
          grid(
            Object.entries(sections)
              .map(([k, label]) => select(k, label, modes, c[k]))
              .join(''),
          ) +
            field('invitees', '内测用户 UID · 逗号分隔', c.invitees, 'area') +
            grid(
              Object.entries({
                login: '登录',
                checkin: '签到',
                article: '投稿通过',
                profile: '完善资料',
                smsQuota: '每日短信总上限',
              })
                .map(([k, l]) => field(k, l, c[k], 'number', 'min=0 max=10000'))
                .join(''),
            ) +
            field('bubble', '活动提示 · 留空关闭', c.bubble) +
            select(
              'frequency',
              '提示频率',
              { day: '每天提醒', once: '关闭后不再显示', always: '每次访问' },
              c.frequency,
            ) +
            tick('watermark', '私人图库允许添加水印', c.watermark),
        ),
    ) +
    grid(
      card('积分商品', allGoods.map((v) => catalog(v, false)).join('')) +
        card('抽奖活动', allDraws.map((v) => catalog(v, true)).join('')),
    ) +
    card(
      '第三方服务',
      row(
        [
          ['auth40', 'Google'],
          ['mailadmin', '邮件'],
          ['bots40', 'AI 接口'],
          ['seo', '搜索服务'],
          ['admin/security', '安全中心'],
        ]
          .map(via)
          .join(''),
      ) + vendors,
    )
  const gateway = $('select[name=gateway]', r)
  gateway.onchange = () => {
    for (const box of r.querySelectorAll('[data-gateway]'))
      box.disabled = box.hidden = box.dataset.gateway !== gateway.value
  }
  gateway.onchange()
  if(location.hash==='#six/panel/sms'){
    const section=gateway.closest('details')
    for(let d=section;d;d=d.parentElement.closest('details'))d.open=true
    section.querySelector('summary').insertAdjacentHTML('afterend','<p>先在开放范围中启用快捷登录，再选择服务商并保存。访客登录需对所有人开放。</p>')
    requestAnimationFrame(()=>section.scrollIntoView({block:'start'}))
  }
  forms.flags = async (d) => {
    await request('settings', { ...d, rev })
    toast('设置已保存')
    await refresh()
  }
  for (const v of Object.keys(names))
    forms[v] = (d) => forms.flags({ ...d, vendor: v })
  for (const v of [...allGoods, ...allDraws])
    forms['cat' + v.id] = async (d) => {
      await request('admin/catalog', {
        ...d,
        type: d.type || 'draw',
        id: ['new', 'lottery'].includes(v.id) ? '' : v.id,
        start: Date.parse(d.start) || 0,
        end: Date.parse(d.end) || 0,
      })
      await refresh()
    }
}
async function friends({ k, id, a, r, act, forms, refresh }) {
  const nav =
    '<nav class="tabs6">' +
    via(['rooms', '群聊']) +
    link('friends', '通讯录') +
    link('notices', '发现') +
    link('me', '我') +
    '</nav>'
  if (k === 'friends') {
    const { peers } = await request('friends', {})
    r.innerHTML =
      nav +
      card(
        '通讯录',
        form(
          'search',
          field('search', '按昵称查找朋友', '', 'search', 'required'),
          '查找',
        ) +
          '<div class="stack found6"></div>' +
          items(
            peers.sort(
              (a, b) => Number(!!b.pin) - Number(!!a.pin) || b.at - a.at,
            ),
            (v) =>
              '<div class="peer6">' +
              link('person/' + v.uid, v.nick) +
              (v.state === 'in'
                ? btn('accept:' + v.uid, '通过')
                : v.state === 'out'
                  ? small('已发送')
                  : row(
                      link(
                        'dm/' + v.uid,
                        v.unread && !v.mute ? '● 新消息' : '发消息',
                      ) +
                        btn(
                          'set:' + v.uid + ':pin',
                          v.pin ? '取消置顶' : '置顶',
                        ) +
                        btn(
                          'set:' + v.uid + ':mute',
                          v.mute ? '开启提醒' : '免打扰',
                        ),
                    )) +
              btn('remove:' + v.uid, '移除') +
              '</div>',
            '搜索昵称，发送第一条好友申请。',
          ),
      )
    forms.search = async ({ search }) => {
      $('.found6', r).innerHTML = items(
        (await request('friends', { search })).people.filter(
          (p) => p.uid !== a.uid,
        ),
        (v) =>
          row(
            link('person/' + v.uid, v.nick) + btn('request:' + v.uid, '添加'),
          ),
      )
    }
    for (const op of ['request', 'accept', 'remove', 'set'])
      act[op] = async (id, key) => {
        const v = peers.find((p) => p.uid === id)
        if (op === 'remove' && !confirm('确定移除该联系人？')) return
        await request('friends', {
          op,
          id,
          ...(op === 'set' ? { pin: v.pin, mute: v.mute, [key]: !v[key] } : {}),
        })
        await refresh()
      }
    return
  }
  r.innerHTML =
    '<section class="chat6">' +
    nav +
    '<h2></h2><div class="thread6" role="log"></div>' +
    form(
      'send',
      '<div id="quote6"></div><textarea rows="2" placeholder="输入消息" name="text" maxlength="2000" aria-label="消息"></textarea>' +
        row(btn('emoji', '表情') + file('image', '图片'))+'<div class="faces61" hidden>'+palette('data-six="symbol"')+'</div>',
      '发送',
    ) +
    '</section>'
  const t = $('.thread6', r),
    f = $('form', r)
  let last = '',
    msgs = [],
    quote = '',
    version = 0
  const load = async (d = {}) => {
    const seq = ++version
    const { items, peer } = await request('message', { id, ...d })
    if (seq !== version || !r.isConnected) return
    $('h2', r).textContent = peer.nick
    const key = items.map((v) => v.id + v.recalled).join(',')
    if (last === key) return
    const bottom = !last || t.scrollTop + t.clientHeight >= t.scrollHeight - 40
    msgs = items
    last = key
    t.innerHTML = items
      .map(
        (v) =>
          '<article class="' +
          (v.uid === a.uid ? 'own6' : '') +
          '">' +
          small(date(v.at)) +
          '<div>' +
          (v.quote ? '<blockquote>' + expressed(v.quote) + '</blockquote>' : '') +
          (v.image
            ? '<img alt="图片" loading="lazy" src="' + e(v.image) + '">'
            : '') +
          expressed(v.text) +
          '</div>' +
          (v.recalled
            ? ''
            : row(
                btn('quote:' + v.id, '引用') +
                  (v.uid === a.uid && Date.now() - v.at < 120000
                    ? btn('recall:' + v.id, '撤回')
                    : ''),
              )) +
          '</article>',
      )
      .join('')
    if (bottom) t.scrollTop = t.scrollHeight
  }
  act.quote = (mid) => {
    quote = msgs.find((v) => v.id === mid).text.slice(0, 120) || '图片'
    $('#quote6').textContent = quote
    f.elements.text.focus()
  }
  const tray=$('.faces61',f)
  act.emoji=()=>{tray.hidden=!tray.hidden}
  tray.onclick=ev=>{
    const symbol=ev.target.closest('[data-symbol]')?.dataset.symbol
    if(!symbol)return
    const input=f.elements.text
    input.setRangeText(symbol,input.selectionStart,input.selectionEnd,'end')
    tray.hidden=true
    input.focus()
  }
  act.recall = (recall) => load({ recall })
  forms.send = async (d) => {
    if (!d.text.trim() && !d.image.size) return
    await load({
      text: d.text,
      quote,
      image: d.image.size ? await bitmap(d.image, 420) : '',
    })
    f.reset()
    quote = $('#quote6').textContent = ''
    t.scrollTop = t.scrollHeight
  }
  await load()
  const timer = setInterval(() => {
    if (!r.isConnected || !t.isConnected) return clearInterval(timer)
    if (!document.hidden) load().catch(() => clearInterval(timer))
  }, 6000)
}

function renderVisitSummary(v) {
  if ($('#stats6'))
    $('#stats6').textContent =
      '累计访问 ' +
      num(v.pv) +
      ' · 今日 ' +
      num(v.today) +
      ' 次 / ' +
      num(v.uv) +
      ' 位访客 / ' +
      num(v.sessions) +
      ' 次会话 · 统计覆盖 ' +
      num(v.days + 1) +
      ' 天'
}
