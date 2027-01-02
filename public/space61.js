import {
  S,
  api,
  esc as e,
  link,
  toast,
  modal,
  sheet,
  list,
  blobDownload,
  on,
  copy,
} from './ui.js'
import { face } from './avatar6.js'
import { historyOf } from './game-save.js?v=516'
export const features = {
  garden: '个性主页',
  puppy: '小狗之家',
  maker: '创客中心',
  years: '网站时光机',
  games61: '游戏挑战',
  club: '社区广场',
  copilot: '智能管家',
  plus: '工具工坊',
  desktop: '桌面云同步',
}
export const task = (op, d) =>
  api('space61?op=' + op, d ? { ...d, op: op.split('&')[0] } : undefined)
export const el = (s, r = document) => r.querySelector(s)
export const go = (k, t) => link(k, e(t || features[k] || k), 'soft')
export const button = (id, t, main = false) =>
  '<button type="button" data-pick="' +
  e(id) +
  '" class="' +
  (main ? 'primary' : 'soft') +
  '">' +
  e(t) +
  '</button>'
export const card = (title, body) =>
  '<section class="box stack unit61"><h2>' +
  e(title) +
  '</h2>' +
  body +
  '</section>'
export const row = (x) => '<div class="flow">' + x + '</div>'
export const input = (label, name, value = '', type = 'text', extra = '') =>
  '<label>' +
  e(label) +
  '<input class="entry" name="' +
  name +
  '" type="' +
  type +
  '" value="' +
  e(value) +
  '" ' +
  extra +
  '></label>'
export const tick = (label, k, v) =>
  '<label class="tick61"><input type="checkbox" name="' +
  k +
  '" ' +
  (v ? 'checked' : '') +
  '>' +
  e(label) +
  '</label>'
export const pick = (label, k, choices, v) =>
  '<label>' +
  e(label) +
  '<select name="' +
  k +
  '" class="entry">' +
  Object.entries(choices)
    .map(
      ([id, name]) =>
        '<option value="' +
        e(id) +
        '" ' +
        (id === v ? 'selected' : '') +
        '>' +
        e(name) +
        '</option>',
    )
    .join('') +
  '</select></label>'
export function bind(root, act) {
  root.onclick = async (ev) => {
    const b = ev.target.closest('button[data-pick]')
    if (!b || b.disabled) return
    b.disabled = true
    try {
      await act(b.dataset.pick, b)
    } catch (err) {
      toast(err.message)
    } finally {
      b.disabled = false
    }
  }
}
export function local(key, init) {
  const id =
      'space61:' + key + ':' + (S.member?.uid || (S.admin ? 'owner' : 'guest')),
    priv = localStorage.esPrivate === '1'
  let state = init
  if (!priv)
    try {
      Object.assign(state, JSON.parse(localStorage.getItem(id) || '{}'))
    } catch {}
  return [
    state,
    () => {
      if (!priv) localStorage.setItem(id, JSON.stringify(state))
    },
  ]
}
export const today = () =>
  new Date(Date.now() + 28800000).toISOString().slice(0, 10)
const publicItems = () =>
  S.c.items.filter(
    (x) =>
      on(x.type) &&
      !x.password &&
      !x.member &&
      !x.trash &&
      !x.draft &&
      (!x.publishAt || x.publishAt <= Date.now()) &&
      (!x.endAt || x.endAt > Date.now()),
  )
export async function open61(root, k, id) {
  root.innerHTML = '<p>正在打开…</p>'
  const { access, admin } = await task('access')
  if (!root.isConnected) return
  if (k === 'ops61' ? !admin : !access[k === 'u' ? 'garden' : k]) {
    root.innerHTML = card(
      '当前身份暂不可用',
      go('account', '切换账号') + go('atlas', '查看其他功能'),
    )
    return
  }
  if (k === 'puppy') return (await import('./puppy61.js')).puppy(root)
  if (k === 'maker' || k === 'plus')
    return (await import('./workshop61.js')).workshop(root, k)
  if (k === 'copilot') return (await import('./copilot61.js')).copilot(root)
  if (k === 'garden' || k === 'u') return garden(root, k === 'u' ? id : '')
  if (k === 'years') return years(root)
  if (k === 'ops61') return ops(root)
  return community(root, k === 'games61')
}
async function garden(root, slug) {
  if (!slug && !S.member) {
    root.innerHTML = card(
      '开通自己的主页',
      '<p>登录普通账号，设置专属地址、签名和展示内容。</p>' +
        row(
          go('account/login', '登录') +
            go('six/connect/sms', '手机验证码登录') +
            go('account/register', '注册'),
        ),
    )
    return
  }
  const a = await task(
      'garden' + (slug ? '&slug=' + encodeURIComponent(slug) : ''),
    ),
    p = a.p,
    edit = a.mine && !slug
  const me = edit ? await api('v6/me') : null
  const canShow = !!p.badges || edit
  const xp = a.stats.xp || 0,
    lv = 1 + Math.floor(Math.sqrt(xp / 50)),
    now = today(),
    logs = me?.logs || []
  const dates = new Set(
    logs
      .filter((x) => x.kind === 'checkin' || /签到/.test(x.label))
      .map((x) => new Date(x.at + 28800000).toISOString().slice(0, 10)),
  )
  const awards = [
    '初来乍到',
    ...(dates.size >= 7 ? ['晨光收藏家'] : []),
    ...(dates.has(now.slice(0, 4) + '-01-01') ? ['新年第一天'] : []),
    ...(me?.daily?.streak >= 3 ? ['坚持三日'] : []),
    ...(lv >= 2 ? ['空间访客'] : []),
    ...(a.articles.length ? ['创作者'] : []),
    ...(xp > 50 ? ['星际探索者'] : []),
  ]
  const works = publicItems().filter((x) =>
    ['projects', 'hardware', 'works', 'models', 'firmware', 'web'].includes(
      x.type,
    ),
  )
  const address = p.slug ? location.origin + '/u/' + p.slug : ''
  const sig = p.bio ?? me?.profile?.bio ?? ''
  root.innerHTML =
    '<section class="profile61 ' +
    e(p.bg || 'sea') + ' layout63-'+e(p.layout||'center')+
    '"><div class="portrait61" style="border-color:' +
    e(p.frame || '#ffca79') +
    '">' +
    face(a) +
    '</div><h2 style="color:' +
    e(p.nameColor || '#215f60') +
    '">' +
    e(a.nick) + (canShow&&p.badge&&p.badge!=='auto'?' · '+face({avatar:p.badge}):'') +
    '</h2><p>' +
    e(sig) +
    '</p>' +
    (canShow
      ? '<p>Lv.' + lv + '　' + xp + ' XP · ' + awards.join(' / ') + '</p>'
      : '') +
    (address ? '<small>' + e(address) + '</small>' : '') +
    '</section>' +
    (edit
      ? row(
          go('six/profile', '头像与隐私') +
            go('six/friends', '好友') +
            go('puppy') +
            button('badge', '分享成就卡') +
            (address ? button('copy', '复制主页地址') : ''),
        )
      : '') +
    (p.works?.length
      ? card(
          '作品展示柜',
          row(
            works
              .filter((x) => p.works.includes(x.id))
              .map((x) => go('item/' + x.id, x.title))
              .join('') || '暂无公开作品',
          ),
        )
      : '') +
    ((p.posts || edit) && a.articles.length
      ? card(
          '已发布文章',
          row(
            a.articles.map((x) => go('six/article/' + x.id, x.title)).join(''),
          ),
        )
      : '') +
    (a.friends.length
      ? card(
          '好友',
          row(a.friends.map((x) => '<span>' + e(x.nick) + '</span>').join('')),
        )
      : '')
  if (!edit) return
  const month = now.slice(0, 7),
    count = new Date(+now.slice(0, 4), +now.slice(5, 7), 0).getDate()
  const weekly = logs.filter((x) => x.at >= Date.now() - 604800000).length
  root.insertAdjacentHTML(
    'beforeend',
    card(
      '主页设置',
      '<form class="stack" id="settings61">' +
        input(
          '专属地址 /u/',
          'slug',
          p.slug || '',
          'text',
          'required minlength=3 maxlength=32 pattern="[A-Za-z0-9_\\-]+" ' +
            (p.slug ? 'readonly' : ''),
        ) +
        '<small>首次保存后地址固定，只使用字母、数字、短横线和下划线。</small>' +
        input('个性签名', 'bio', sig, 'text', 'maxlength=200') +
        '<div class="grid61">' +
        pick(
          '主页背景',
          'bg',
          { sea: '海盐', forest: '春日', sunset: '晚霞', ink: '星夜' },
          p.bg,
        ) +
        pick('布局模板','layout',{center:'居中名片',split:'左右排版',compact:'紧凑名片'},p.layout)+
        pick('个人徽章 · 开启成就后展示','badge',{auto:'默认','🌱':'新芽','⭐':'星光','☕':'拿铁','🌙':'弦月','🎧':'音乐'},p.badge)+
        input('昵称颜色', 'nameColor', p.nameColor || '#215f60', 'color') +
        input('头像框', 'frame', p.frame || '#ffca79', 'color') +
        pick(
          '谁可以看',
          'visibility',
          { private: '仅自己', friends: '仅好友', public: '公开' },
          p.visibility,
        ) +
        '</div>' +
        (a.private
          ? '<p>账号隐私设置已隐藏个人资料。即使这里选择公开，其他人仍无法访问。</p>'
          : '') +
        row(
          tick('文章', 'posts', p.posts) +
            tick('成就', 'badges', p.badges) +
            tick('好友昵称', 'friends', p.friends),
        ) +
        '<details><summary>展示站内作品（最多 8 件）</summary>' +
        works
          .map((x) => tick(x.title, 'work.' + e(x.id), p.works?.includes(x.id)))
          .join('') +
        '</details><button class="primary">保存主页</button><output></output></form>',
    ) +
      card(
        '成长日历 · ' + month,
        '<p>累计正向积分计入经验值。下一等级还差 ' +
          (lv * lv * 50 - xp) +
          ' XP。</p><progress max="' +
          lv * lv * 50 +
          '" value="' +
          xp +
          '"></progress><div class="days61">' +
          Array.from(
            { length: count },
            (_, i) =>
              '<span class="' +
              (dates.has(month + '-' + String(i + 1).padStart(2, '0'))
                ? 'done61'
                : '') +
              '">' +
              (i + 1) +
              '</span>',
          ).join('') +
          '</div><p>近七天任务 · 记录 ' +
          Math.min(weekly, 3) +
          ' / 3 次积分变动</p>' +
          row(
            button('checkin', '今日签到', true) +
              go('six/me', '积分中心') +
              button('annual', '年度回顾'),
          ),
      ),
  )
  const f = el('form', root)
  f.onsubmit = async (ev) => {
    ev.preventDefault()
    ev.stopPropagation()
    const d = Object.fromEntries(new FormData(f))
    const works = Object.keys(d)
      .filter((k) => k.startsWith('work.'))
      .map((k) => k.slice(5))
    try {
      if (works.length > 8) throw Error('最多展示 8 件作品')
      await task('garden', { ...d, works, rev: a.rev })
      toast('已保存')
      await garden(root, '')
    } catch (err) {
      el('output', f).textContent = err.message
    }
  }
  bind(root, async (key) => {
    if (key === 'checkin') {
      const v = await api('next/checkin', {})
      toast('已签到 · 连续 ' + v.streak + ' 天')
      return garden(root, '')
    }
    if (key === 'copy') return copy(address)
    if (key === 'annual') {
      const yr = logs.filter((x) =>
        new Date(x.at + 28800000).toISOString().startsWith(now.slice(0, 4)),
      )
      modal(
        now.slice(0, 4) + ' · 成长回顾',
        '<p>最近 ' +
          logs.length +
          ' 条积分记录中，今年有 ' +
          yr.length +
          ' 次变动，获得 ' +
          yr.reduce((sum, x) => sum + Math.max(0, x.amount), 0) +
          ' 积分。</p><p>共发表 ' +
          me.posts.filter(
            (x) =>
              x.status === 'published' &&
              new Date(x.at + 28800000)
                .toISOString()
                .startsWith(now.slice(0, 4)),
          ).length +
          ' 篇文章</p>',
      )
      return
    }
    const c = document.createElement('canvas')
    c.width = 900
    c.height = 520
    const ctx = c.getContext('2d')
    ctx.fillStyle = '#11393d'
    ctx.fillRect(0, 0, 900, 520)
    ctx.fillStyle = '#acf7d8'
    ctx.font = '32px sans-serif'
    ctx.fillText('EUGENE SPACE     /     ' + now, 55, 80)
    ctx.fillStyle = 'white'
    ctx.font = 'bold 62px sans-serif'
    ctx.fillText(a.nick, 55, 207, 790)
    ctx.fillText('Lv.' + lv + '    ' + xp + ' XP', 55, 310)
    ctx.font = '30px sans-serif'
    ctx.fillText(awards.join('  ·  '), 55, 431, 788)
    c.toBlob((b) => blobDownload(b, '我的成就.png'))
  })
}
function years(root) {
  const versions = [
    ['B1', '雪山星空'],
    ['B2', '工具工作台'],
    ['B3', '作品展厅'],
  ]
  const milestones = [
    ['6.1', '小狗之家、个性主页与硬件工作台'],
    ['6.0', '会员、社区、翻译和快捷登录'],
    ['5.1', '游戏存档、签名和节日互动'],
    ['4.0', '智能工作台、时钟、表单与纪念册'],
    ['3.7', '首页分区和建站计时'],
    ['3.1', '聊天室与创作台'],
    ['2.0', '文件管理、安全中心和发布流程'],
  ]
  root.innerHTML =
    card(
      '历代首页 · 拖动滑杆对比',
      row(
        pick('左侧', 'a', Object.fromEntries(versions), 'B1') +
          pick('右侧', 'b', Object.fromEntries(versions), 'B3'),
      ) +
        '<div class="compare61"><img alt="左侧历史截图"><img alt="右侧历史截图"></div><input type="range" aria-label="对比位置" min="0" max="100" value="50">' +
        row(
          go('preferences', '体验保留的主题') +
            go('journal5', '更新记录') +
            '<a class="soft" href="https://github.com/duyuanjin2009-blip/Eugene-space/commits/main/" target="_blank" rel="noopener">GitHub 提交时间线 ↗</a>',
        ),
    ) +
    card(
      '里程碑',
      milestones
        .map(([v, t]) => '<p><b>v' + v + '</b>　' + t + '</p>')
        .join(''),
    ) +
    card(
      '内容成长报告',
      Object.entries(
        publicItems().reduce((o, x) => {
          const y = new Date(x.updated).getFullYear()
          if (y) o[y] = (o[y] || 0) + 1
          return o
        }, {}),
      )
        .map(([y, n]) => '<p>' + y + ' 年更新的公开作品 ' + n + ' 件</p>')
        .join('') + '<small>按当前可见内容的最后更新时间统计。</small>',
    )
  const imgs = root.querySelectorAll('img'),
    draw = () => {
      for (const [i, k] of ['a', 'b'].entries())
        imgs[i].src =
          '/history61/' + el('[name=' + k + ']', root).value + '.jpg'
      imgs[1].style.clipPath = 'inset(0 0 0 ' + el('input', root).value + '%)'
    }
  root.oninput = draw
  draw()
  const [personal, save] = local('dates', {
    birthday: '',
    anniversary: '',
    prize: '',
    day: '',
  })
  root.insertAdjacentHTML(
    'beforeend',
    card(
      '我的纪念日',
      '<small>日期仅保存在本设备，清空后保存即可删除。</small>' +
        row(
          input('生日', 'birthday', personal.birthday, 'date') +
            input('纪念日', 'anniversary', personal.anniversary, 'date'),
        ) +
        row(button('dates', '保存日期') + button('draw', '每日幸运签')) +
        '<output id="count61"></output>',
    ),
  )
  const show = () => {
    const date = today(),
      yr = +date.slice(0, 4)
    const values = [
      ['birthday', '生日'],
      ['anniversary', '纪念日'],
    ]
      .filter(([k]) => personal[k])
      .map(([k, t]) => {
        const tail = personal[k].slice(4)
        const next = String(yr + Number(date.slice(4) > tail)) + tail
        const days = Math.round(
          (Date.parse(next) - Date.parse(date)) / 86400000,
        )
        return days
          ? '距' + t + '还有 ' + days + ' 天'
          : t + '快乐！今天值得留个纪念。'
      })
    if (date.endsWith('-12-24')) values.push('今天是空间建站纪念日！')
    if (personal.day === date) values.push('今日幸运签 · ' + personal.prize)
    el('#count61', root).textContent = values.join('　')
  }
  bind(root, (key) => {
    if (key === 'dates')
      for (const k of ['birthday', 'anniversary'])
        personal[k] = el('[name=' + k + ']', root).value
    if (key === 'draw' && personal.day !== today()) {
      personal.day = today()
      personal.prize = [
        '去小狗之家摸摸脑袋',
        '留下一句新的签名',
        '发一篇创作日记',
        '挑战一款没玩过的游戏',
        '去相册重温一刻',
      ][Math.floor(Math.random() * 5)]
    }
    save()
    show()
  })
  show()
  console.info(
    '🐾 Eugene Space · 在小狗之家，喂食、洗澡和摸摸每天各能获得一枚爪印。',
  )
}
async function community(root, game) {
  const k = game ? 'game' : 'post'
  const data = game
    ? publicItems().filter((x) => x.type === 'games')
    : await api('v6/community')
  const [store, save] = local(k, {
    saved: [],
    following: [],
    groups: {},
    versions: {},
    seen: {},
  })
  const groups = game
    ? ['全部', '收藏', '有更新']
    : ['全部', '关注', '收藏', '精选', '问答']
  const tag = (a) => a.title.match(/#[^\s#]{1,20}/g) || []
  let current = groups[0],
    needle = ''
  const challenge =
    game && data[Math.floor((Date.now() + 28800000) / 86400000) % data.length]
  const plays = game ? data.map((x) => historyOf(x)) : []
  root.innerHTML =
    card(
      game ? '今日挑战' : '社区动态',
      game
        ? challenge
          ? '<strong>' +
            e(challenge.title) +
            '</strong>' +
            row(
              go('item/' + challenge.id, '开始挑战') +
                button('random', '随机游戏') +
                button('stats', '我的游玩报告') +
                go('rooms', '联机约玩') +
                button('pad', '检测手柄'),
            )
          : '暂无公开游戏'
        : '<p>标题中用 #标签 归类文章，使用 #问答 收集回答。评论经审核公开。</p>' +
            row(
              go('six/editor', '写文章') +
                go('six/me', '我的投稿与申诉') +
                button('author', '创作统计与编辑历史') +
                button('reports', '举报进度'),
            ),
    ) +
    card(
      game ? '游戏库' : '话题与文章',
      input(
        '筛选',
        'search61',
        '',
        'search',
        'placeholder="标题、作者、话题"',
      ) +
        row(groups.map((g) => button('filter:' + g, g)).join('')) +
        (!game
          ? row(
              [...new Set(data.flatMap(tag))]
                .sort(
                  (a, b) =>
                    data.filter((v) => tag(v).includes(b)).length -
                    data.filter((v) => tag(v).includes(a)).length,
                )
                .slice(0, 10)
                .map((t) => button('tag:' + t, t))
                .join(''),
            )
          : '') +
        '<div id="feed61" class="grid61"></div>',
    )
  const draw = () => {
    el('#feed61', root).innerHTML =
      data
        .filter(
          (a) =>
            (a.title + ' ' + (a.nick || '') + ' ' + (store.groups[a.id] || ''))
              .toLowerCase()
              .includes(needle) &&
            (current === '全部' ||
              (current === '收藏' && store.saved.includes(a.id)) ||
              (current === '有更新' &&
                store.versions[a.id] &&
                store.versions[a.id] !== a.updated) ||
              (current === '关注' && store.following.includes(a.uid)) ||
              (current === '精选' && a.featured) ||
              (current === '问答' && a.title.includes('#问答'))),
        )
        .map(
          (a) =>
            '<section class="tile61"><b>' +
            e(a.title) +
            '</b><small>' +
            e(
              game
                ? [
                    a.version,
                    store.groups[a.id],
                    store.versions[a.id] && store.versions[a.id] !== a.updated
                      ? '有更新'
                      : '',
                  ]
                    .filter(Boolean)
                    .join(' · ')
                : a.nick,
            ) +
            '</small>' +
            row(
              go(
                (game ? 'item/' : 'six/article/') + a.id,
                game ? '游玩' : '阅读',
              ) +
                button(
                  'save:' + a.id,
                  store.saved.includes(a.id) ? '★ 已收藏' : '☆ 收藏',
                ) +
                button('chat:' + a.id, game ? '评分与评论' : '讨论与投票') +
                (game
                  ? button('rank:' + a.id, '成绩榜') +
                    button('group:' + a.id, '分组')
                  : button(
                      'follow:' + a.id,
                      store.following.includes(a.uid) ? '取消关注' : '关注作者',
                    )),
            ) +
            '</section>',
        )
        .join('') || '<p>暂无匹配内容</p>'
  }
  el('[name=search61]', root).oninput = (ev) => {
    needle = ev.target.value.toLowerCase()
    draw()
  }
  draw()
  bind(root, async (key, b) => {
    const i = key.indexOf(':'),
      id = key.slice(i + 1),
      a = data.find((x) => x.id === id)
    if (key.startsWith('filter:')) {
      current = id
      draw()
      return
    }
    if (key.startsWith('tag:')) {
      current = '全部'
      el('[name=search61]', root).value = id
      needle = id.toLowerCase()
      draw()
      return
    }
    if (key === 'reports') {
      const reports = await task('reports')
      modal(
        '我的举报',
        reports
          .map(
            (v) =>
              '<p>' +
              e(v.id.split(':')[0] === 'post' ? '文章讨论' : '游戏评价') +
              ' · ' +
              e(v.status) +
              '</p>',
          )
          .join('') || '暂无记录',
      )
      return
    }
    if (key === 'pad') {
      modal(
        '手柄连接',
        Array.from(navigator.getGamepads?.() || [])
          .filter(Boolean)
          .map((g) => e(g.id))
          .join('、') ||
          '请连接手柄后按任意键，再次检测。支持浏览器 Gamepad API 的游戏可直接接收输入。',
      )
      return
    }
    if (key === 'random') {
      location.hash = 'item/' + data[Math.floor(Math.random() * data.length)].id
      return
    }
    if (key === 'stats') {
      const total = plays.reduce((s, h) => s + (h.plays || 0), 0),
        year = today().slice(0, 4)
      modal(
        '本机游玩报告',
        '<p>累计启动 ' +
          total +
          ' 次 · ' +
          plays.filter((h) => h.at).length +
          ' 款游戏</p><p>' +
          year +
          ' 年前台游玩 ' +
          Math.floor(
            plays.reduce((n, h) => n + (h.durations?.[year] || 0), 0) / 60000,
          ) +
          ' 分钟</p><p>成就 · ' +
          (total >= 10 ? '常驻玩家' : total ? '初次出发' : '等待首次游玩') +
          '</p>' +
          data
            .map((x, i) =>
              plays[i].plays
                ? '<p>' + e(x.title) + '　' + plays[i].plays + ' 次</p>'
                : '',
            )
            .join(''),
      )
      return
    }
    if (key === 'author') {
      const mine = await api('v6/me')
      modal(
        '创作数据',
        '<p>投稿 ' +
          mine.posts.length +
          ' · 已发布 ' +
          mine.posts.filter((x) => x.status === 'published').length +
          '</p>' +
          mine.posts
            .map(
              (x) =>
                '<p>' +
                e(x.title) +
                ' ' +
                go('six/editor/' + x.id, '编辑') +
                button(x.id, '历史记录') +
                '</p>',
            )
            .join(''),
      )
      bind(el('.sheetbody'), async (id) => {
        const rev = await task('versions&id=' + encodeURIComponent(id))
        modal(
          '最近 5 次修改',
          rev
            .map(
              (x) =>
                '<details><summary>' +
                e(new Date(x.at).toLocaleString() + ' ' + x.title) +
                '</summary><p style="white-space:pre-wrap">' +
                e(x.body) +
                '</p></details>',
            )
            .join('') || '还没有历史版本',
        )
      })
      return
    }
    if (!a) return
    if (key.startsWith('chat:')) return discussion(a, game)
    if (key.startsWith('rank:')) {
      const ranks = async (period) => {
        const rows = await api(
          'v6/rank?id=' + encodeURIComponent(id) + '&span=' + period,
        )
        modal(
          '娱乐排行 · ' + a.title,
          row(
            [
              ['1', '日榜'],
              ['7', '周榜'],
              ['30', '30 天'],
              ['90', '90 天赛季'],
              ['friends', '好友榜'],
            ]
              .map(([v, t]) => button(v, t, v === period))
              .join(''),
          ) +
            (rows
              .map(
                (x, i) =>
                  '<p>' + (i + 1) + '　' + e(x.nick) + '　' + x.score + '</p>',
              )
              .join('') || '暂无公开成绩'),
        )
        bind(el('.sheetbody'), ranks)
      }
      return ranks('7')
    }
    if (key.startsWith('group:')) {
      const group = prompt('收藏分组，可按组名搜索', store.groups[id] || '')
      if (group === null) return
      store.groups[id] = group.slice(0, 30)
      if (!store.saved.includes(id)) store.saved.push(id)
    } else {
      const arr = key.startsWith('save:') ? store.saved : store.following,
        v = arr === store.saved ? id : a.uid
      if (arr.includes(v)) arr.splice(arr.indexOf(v), 1)
      else arr.push(v)
    }
    if (game) store.versions[id] = a.updated
    save()
    draw()
  })
}
async function discussion(a, game) {
  const topic = (game ? 'game:' : 'post:') + a.id
  const { rows, votes } = await task(
    'comments&topic=' + encodeURIComponent(topic),
  )
  const question = game ? '愿意推荐这款游戏吗？' : '这篇内容对你有帮助吗？'
  const vote = (v) => votes.find((x) => x.choice === v)?.n || 0
  const render = (t) =>
    e(t)
      .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
      .replace(/\x60([^\x60]+)\x60/g, '<code>$1</code>')
      .replace(/\n/g, '<br>')
  modal(
    a.title,
    '<div class="stack"><strong>' +
      question +
      '</strong>' +
      row(
        button('yes', '是 ' + vote('yes')) + button('no', '否 ' + vote('no')),
      ) +
      rows
        .map((x) => {
          const parent = rows.find((v) => v.id === x.parent)
          return (
            '<div class="box"><small>' +
            e(x.nick) +
            (parent ? ' 回复 ' + e(parent.nick) : '') +
            (game ? ' · ' + x.score + ' 星' : '') +
            '</small>' +
            (parent
              ? '<blockquote>' + e(parent.text.slice(0, 60)) + '</blockquote>'
              : '') +
            '<p>' +
            render(x.text) +
            '</p>' +
            row(
              button('reply/' + x.id, '回复') + button('flag/' + x.id, '举报'),
            ) +
            '</div>'
          )
        })
        .join('') +
      '<b id="reply61">写评论</b>' +
      (game
        ? pick(
            '打分',
            'stars',
            { 5: '五星', 4: '四星', 3: '三星', 2: '二星', 1: '一星' },
            '5',
          )
        : '') +
      '<textarea class="entry" maxlength="1200" placeholder="支持 **粗体** 和行内代码"></textarea>' +
      button('send', '提交审核', true) +
      '</div>',
  )
  let parent = ''
  const body = el('.sheetbody')
  bind(body, async (key) => {
    const [op, id] = key.split('/')
    if (op === 'reply') {
      parent = id
      el('#reply61').textContent = '回复 ' + rows.find((x) => x.id === id).nick
      el('textarea', body).focus()
      return
    }
    if (op === 'flag') {
      if (!confirm('举报并交给管理员复核？')) return
      await task('report', { topic, parent: id })
      toast('已提交举报')
    } else if (op === 'send') {
      await task('comment', {
        topic,
        parent,
        text: el('textarea', body).value,
        score: el('select', body)?.value,
      })
      toast('已提交审核')
    } else await task('vote', { topic, choice: op })
    await discussion(a, game)
  })
}
async function ops(root) {
  const v = await task('ops'),
    f = v.flags
  root.innerHTML = go('summary63','站长数据总览')+
    card(
      '功能开放与内测',
      '<form class="stack"><div class="grid61">' +
        Object.entries(features)
          .map(([k, t]) =>
            pick(t, k, { on: '开放', test: '指定会员', off: '关闭' }, f[k]),
          )
          .join('') +
        '</div>' +
        input(
          '内测会员 UID · 用空格分隔',
          'invite',
          (f.invite || []).join(' '),
        ) +
        tick(
          '每日自动备份站点配置，保留 7 天（不含文件和账号）',
          'backup',
          f.backup,
        ) +
        '<button class="primary">保存开放范围</button></form>',
    ) +
    card(
      '访问范围预览',
      pick('模拟身份 · 按已保存设置展示', 'simulate', {
        guest: '未登录访客',
        member: '普通会员',
        test: '受邀会员',
      }) +
        '<div id="sim61"></div><small>此处只预览功能开关，账号、隐私和短信服务另行校验。</small>',
    ) +
    card(
      '用户与安全',
      row(
        go('users', '领取普通测试账号') +
          go('six/panel/sms', '手机短信设置') +
          go('mailadmin', '邮件渠道') +
          go('pulse', '通知规则与数据大屏') +
          go('six/translations', '翻译覆盖') +
          go('admin/security', '登录安全'),
      ),
    ) +
    card(
      '运营概览',
      row(
        go('admin/system', 'Cloudflare 用量') +
          go('cost', '费用') +
          go('diagnose', '网站体检') +
          go('storage', '资源管理') +
          go('events40', '操作日志'),
      ) +
        v.visits
          .map(
            (x) =>
              '<div>' +
              e(x.day) +
              ' <meter value="' +
              x.pv +
              '" max="' +
              Math.max(...v.visits.map((y) => y.pv), 1) +
              '"></meter> ' +
              x.pv +
              ' 浏览 / ' +
              x.uv +
              ' 访客</div>',
          )
          .join(''),
    ) +
    card(
      '评论审核与举报',
      v.pending
        .map(
          (x) =>
            '<p>' +
            e(x.nick) +
            ' · ' +
            e(x.state) +
            ' · ' +
            e(x.text) +
            '</p>' +
            row(
              button('accept/' + x.id, '公开') +
                button('reject/' + x.id, '移除'),
            ),
        )
        .join('') || '没有待审核记录',
    ) +
    card(
      '定时任务与配置版本',
      '<p>每 5 分钟处理队列，整点后 17 分钟运行维护。配置快照计划为北京时间 00:17。</p>' +
        v.counts
          .map(
            (x) =>
              '<p>' +
              e(x.status) +
              ' · ' +
              x.n +
              ' 件 ' +
              (x.status === 'pending'
                ? ' · 最早到期 ' + new Date(x.due).toLocaleString()
                : '') +
              '</p>',
          )
          .join('') +
        row(
          (v.expired.n
            ? button('cleanup', '清理过期备份 · ' + v.expired.n)
            : '') +
            go('backup', '配置备份和恢复') +
            go('admin/security', '历史快照') +
            v.backups
              .map((x) =>
                button(
                  'backup/' + x.id,
                  '下载 ' +
                    new Date(Number(x.id.split(':').at(-1)) * 86400000)
                      .toISOString()
                      .slice(0, 10),
                ),
              )
              .join(''),
        ) +
        '<small>最近 ' +
        v.versions.length +
        ' 个保存版本</small>',
    ) +
    card(
      '可能重复的文件',
      v.duplicates
        .map(
          (x) => '<p>' + e(x.name) + ' · ' + x.bytes + ' B × ' + x.n + '</p>',
        )
        .join('') || '没有同名同大小的文件',
    ) +
    card(
      '近期操作',
      v.events
        .map(
          (x) =>
            '<details><summary>' +
            new Date(x.at).toLocaleString() +
            ' · ' +
            e(x.kind) +
            '</summary><p>' +
            e(x.body) +
            '</p></details>',
        )
        .join(''),
    )
  const sim = el('[name=simulate]', root)
  sim.onchange = () => {
    el('#sim61', root).innerHTML = Object.entries(features)
      .map(
        ([k, t]) =>
          '<p>' +
          t +
          ' · ' +
          (f[k] === 'off' || (f[k] === 'test' && sim.value !== 'test')
            ? '关闭'
            : sim.value === 'guest' && ['desktop', 'garden'].includes(k)
              ? '个人操作需登录'
              : '开放') +
          '</p>',
      )
      .join('')
  }
  sim.onchange()
  const form = el('form', root)
  form.onsubmit = async (ev) => {
    ev.preventDefault()
    ev.stopPropagation()
    try {
      await task('ops', {
        rev: v.rev,
        ...Object.fromEntries(new FormData(form)),
      })
      toast('设置已保存')
      await ops(root)
    } catch (err) {
      toast(err.message)
    }
  }
  bind(root, async (key) => {
    const [op, id] = key.split('/')
    if (op === 'cleanup') {
      if (confirm('确认删除超过 7 天的自动配置备份？')) {
        await task('cleanup', {})
        await ops(root)
      }
      return
    }
    if (op === 'backup')
      return blobDownload(
        new Blob([JSON.stringify(await task('archive&id=' + id))], {
          type: 'application/json',
        }),
        'site-settings.json',
      )
    await task('review', { id, accept: op === 'accept' })
    await ops(root)
  })
}
