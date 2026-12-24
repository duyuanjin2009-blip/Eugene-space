import {
  $,
  $$,
  S,
  esc,
  app,
  sheet,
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
  api,
  modal,
  metric,
  field,
  select,
  save,
  htmlForm,
  fileUrl,
  external,
  copy,
  date,
  size,
  urlFor,
  blobDownload,
} from './ui.js'
import {
  art,
  tile,
  header,
  foot,
  player,
  play,
  audioSync,
  brand,
  weather,
} from './home.js'
import { compress } from './importer.js'
export const empty = (t) => `<p class="empty">${esc(t)}</p>`
export const stub = (t) => `<section class="box stack">${t}</section>`
export const rows = (t) => `<div class="stack">${t}</div>`
export const group = (t) => `<div class="flow">${t}</div>`
export const headline = (t) => `<h2>${esc(t)}</h2>`
export function wrap(title, html, back = 'home') {
  app.className = 'inside'
  app.innerHTML =
    header(true) +
    `<main class="container"><div class="section-title"><h1>${esc(title)}</h1>${link(back, icon('left') + (names[back] || '返回'), 'backbtn')}</div>${html}</main>` +
    foot()
}
export const fileRows = (files, manage = false) =>
  files
    .map(
      (
        f,
      ) => `<div class="fileline"><div class="info"><strong>${esc(f.name)}</strong><small>${esc(f.folder || '根目录')} · ${size(f.bytes)} · ${f.downloads} 次下载${manage ? ' · ' + { code: '提取码', private: '私密', public: '公开', pending: '上传中' }[f.access] : ''}${f.expiry ? ' · ' + date(f.expiry) + ' 到期' : ''}</small></div>
${!f.mime.startsWith('application/') ? btn('view:' + f.id, '预览', 'soft') : ''}
${f.access !== 'private' ? btn('sharefile:' + f.id, '分享', 'soft') : ''}<a class="soft" href="${fileUrl(f.id)}?download=1">下载</a>
${manage ? btn('editfile:' + f.id, '管理', 'soft') : ''}</div>`,
    )
    .join('') || empty('此处还没有文件')
export function previewFile(f) {
  const url = fileUrl(f.id),
    tag = f.mime.startsWith('image')
      ? 'img'
      : f.mime.startsWith('video')
        ? 'video'
        : 'audio'
  modal(
    f.name,
    `<${tag} controls class="filepreview" src="${url}"></${tag}>`,
    'wide',
  )
}
export const toolDescriptions = {
  compress: '本地缩放、转换格式、控制画质',
  qr: '把文字和网址生成可下载的二维码',
  convert: '二、八、十、十六进制整数互转',
  drop: '用提取链接在设备之间传输文件',
  clip: '快速复制文本，登录后可跨设备同步',
  memo: '记下待办和日程，随时查看',
}
const challenge = '<div class="turn"></div>'
let loading
export function challenges() {
  if (!$('.turn') || !S.key) return
  if (!loading)
    loading = new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.src =
        'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
      script.onload = resolve
      script.onerror = reject
      document.head.append(script)
    })
  loading
    .then(() =>
      $$('.turn:empty').forEach((node) => {
        window.turnstile.render(node, {
          sitekey: S.key,
          theme: 'auto',
          size: 'flexible',
          language: 'zh-cn',
        })
      }),
    )
    .catch(() =>
      $$('.turn').forEach(
        (n) => (n.textContent = '验证服务暂不可用，请刷新重试'),
      ),
    )
}
export function commentBox(section) {
  return (
    stub(
      headline(section === 'guest' ? '写给我' : '评论') +
        htmlForm(
          'message',
          `<input type="hidden" name="section" value="${esc(section)}">` +
            field('昵称（可留空）', 'name', '', 'text', 'maxlength="20"') +
            field(
              '通过审核后公开显示',
              'body',
              '',
              'area',
              'maxlength="500" required',
            ) +
            challenge,
          '提交留言',
        ),
    ) + `<div id="comments" class="stack"></div>`
  )
}
export async function comments(section) {
  const dest = $('#comments')
  if (!dest) return
  const data = await api('board?section=' + encodeURIComponent(section))
  dest.innerHTML =
    data
      .map((r) =>
        stub(
          `<div class="spread"><b>${esc(r.name)}</b><small>${date(r.created)}</small></div><p class="copy">${esc(r.body)}</p>${r.reply ? `<p class="box copy">站长回复　${esc(r.reply)}</p>` : ''}<div>${btn('heart:' + r.id, '♡ ' + r.likes, 'soft')}</div>`,
        ),
      )
      .join('') || empty('暂无公开留言')
}
export function card(a) {
  return link(
    'item/' + a.id,
    `<div class="thumb">${art(a)}</div><div><strong>${esc(a.title)}</strong><p class="muted">${esc([a.subtitle, a.version].filter(Boolean).join(' · '))}</p></div>`,
    'previewitem',
  )
}
export function menu() {
  const keys = [
    'about',
    'works',
    'games',
    'tools',
    'blog',
    'photos',
    'files',
    'music',
    'links',
    'guest',
    'event',
    'activity',
    'stats',
    'desk',
    'vault',
    'admin',
  ]
  modal(
    '探索空间',
    `<div class="stack"><div class="quick">${keys
      .filter(on)
      .map((k) => link(k, tile(k) + names[k]))
      .join('')}</div>
 ${S.c.visitor ? `<div class="flow">首页模板 ${['B1', 'B2', 'B3', '默认'].map((m) => btn('switch:' + m, m, 'soft')).join('')}</div>` : ''}
 ${btn('theme', '切换明暗主题', 'soft')}</div>`,
  )
}
export function search(query = '') {
  modal(
    '全站搜索',
    `<div class="stack"><input class="entry" type="search" id="query" autofocus placeholder="搜索工具、作品和文章"><div id="hits" class="stack"></div></div>`,
  )
  const entries = [
    ...[
      'works',
      'games',
      'tools',
      'blog',
      'files',
      'guest',
      'music',
      'photos',
      'event',
      'links',
      'admin',
      ...S.c.tools,
    ]
      .filter(on)
      .map((k) => ({ k, t: names[k], d: toolDescriptions[k] })),
    ...S.c.items
      .filter((a) => on(a.type))
      .map((a) => ({
        k: 'item/' + a.id,
        t: a.title,
        d: a.subtitle,
        b: a.body,
      })),
  ]
  const q = $('#query')
  q.value = query
  q.focus()
  q.oninput = () => {
    $('#hits').innerHTML =
      entries
        .filter((e) =>
          [e.t, e.d, e.b]
            .join(' ')
            .toLowerCase()
            .includes(q.value.toLowerCase().trim()),
        )
        .slice(0, 32)
        .map((e) =>
          link(
            e.k,
            `<span>${esc(e.t)}<small>${esc(e.d)}</small></span>` +
              icon('arrow'),
            'listrow',
          ),
        )
        .join('') || empty('没有找到相关内容')
  }
  q.oninput()
}
export function desktop() {
  app.className = 'deskspace'
  app.innerHTML =
    art('alpine') +
    `<div class="desktopbar spread">${brand()}${link('home', icon('home') + '返回主页', 'soft')}</div><div class="deskicons">${S.c.shortcuts
      .filter(on)
      .map((k) => link(k, tile(k) + names[k]))
      .join('')}</div><div class="deskclock"></div>
 <div class="windowpane"><div class="spread"><b>个人名片</b><div class="flow">${btn('min', '—', 'round', '最小化')}${btn('max', '□', 'round', '放大')}${btn('min', '×', 'round', '关闭')}</div></div>
 <div class="stack"><h2>${esc(S.c.name)}</h2>${esc(S.c.tagline)}<div class="flow">${link('works', '浏览作品 ↗', 'primary')}${link('about', '关于我', 'soft')}</div></div></div>
 <div class="dock flow">${btn('restore', icon('about'), '', '个人名片')}${btn('search', icon('search'))}${[
   'works',
   'games',
   'tools',
   'music',
   'admin',
 ]
   .filter(on)
   .map((k) => link(k, tile(k)))
   .join('')}${btn('more', icon('more'))}</div>`
  const box = $('.windowpane'),
    bar = $('.windowpane .spread'),
    clock = $('.deskclock')
  const tick = () => {
    clock.innerHTML =
      new Date().toTimeString().slice(0, 5) +
      '<small>' +
      date(Date.now()) +
      '</small>'
    if (clock.isConnected) setTimeout(tick, 10000)
  }
  tick()
  bar.onpointerdown = (e) => {
    if (e.target.closest('button') || box.classList.contains('max')) return
    const rect = box.getBoundingClientRect(),
      x = e.clientX - rect.left,
      y = e.clientY - rect.top
    bar.setPointerCapture(e.pointerId)
    bar.onpointermove = (m) => {
      box.style.left =
        Math.max(0, Math.min(innerWidth - rect.width, m.clientX - x)) + 'px'
      box.style.top =
        Math.max(0, Math.min(innerHeight - 60, m.clientY - y)) + 'px'
    }
    bar.onlostpointercapture = () => (bar.onpointermove = null)
  }
}
export async function showPage(k, id) {
  const c = S.c,
    a = find(id)
  if (!on(k)) {
    wrap('暂未开放', empty('该功能已关闭'))
    return
  }
  if (k === 'desk') {
    desktop()
    return
  }
  if (k === 'tools') {
    wrap(
      names.tools,
      `<div class="grid">${c.tools
        .filter(on)
        .map((x) =>
          link(
            x,
            `<div class="toolpic">${tile(x)}${names[x]}</div><p class="muted">${toolDescriptions[x]}</p>`,
            'box stack',
          ),
        )
        .join('')}</div>`,
    )
  } else if (toolDescriptions[k]) {
    metric('tool:' + k)
    const v = localStorage['guest-' + k] || ''
    const forms = {
      compress:
        field('选择图片', 'picture', '', 'file', 'accept="image/*" required') +
        field(
          '最长边（像素）',
          'max',
          1920,
          'number',
          'min=32 max=8192 required',
        ) +
        field(
          '质量（1–100）',
          'quality',
          82,
          'number',
          'min=1 max=100 required',
        ) +
        select('输出格式', 'format', 'webp', {
          webp: 'WebP',
          jpeg: 'JPEG',
          png: 'PNG',
        }),
      qr: field('文字或网址', 'text', '', 'area', 'required maxlength=900'),
      convert:
        field('整数', 'integer', '255', 'text', 'required maxlength=200') +
        select('输入进制', 'base', '10', {
          2: '二进制',
          8: '八进制',
          10: '十进制',
          16: '十六进制',
        }),
      drop: field('分享链接或文件编号', 'url', '', 'text', 'required'),
      clip:
        field('仅保存在当前浏览器，请勿存放密码', 'text', v, 'area') +
        btn('copyclip', '复制内容', 'soft'),
      memo:
        field('本机速记', 'text', v, 'area') +
        field(
          '提醒时间',
          'due',
          localStorage['guest-due'] || '',
          'datetime-local',
        ),
    }
    wrap(
      names[k],
      `<div class="textbody stack">${stub(htmlForm(k, forms[k], { compress: '处理图片', qr: '生成二维码', convert: '转换', drop: '打开提取页', clip: '保存在本机', memo: '保存在本机' }[k]) + `<div class="output stack"></div>`)}
   ${['memo', 'clip', 'drop'].includes(k) ? stub(`<p>站长可以在私人工作台管理云剪贴板、待办或临时分享文件。</p>` + link(k === 'drop' ? 'admin/files' : 'vault', k === 'drop' ? '上传中转文件' : '打开私人工作台', 'soft')) : ''}</div>`,
      'tools',
    )
  } else if (
    ['works', 'games', 'blog', 'photos', 'links', 'activity', 'lab'].includes(k)
  ) {
    const entries =
      k === 'activity'
        ? [...c.items]
            .filter((x) => on(x.type))
            .sort((a, b) => (b.updated || 0) - (a.updated || 0))
        : list(k === 'lab' ? 'works' : k)
    const groups = [...new Set(entries.map((x) => x.subtitle).filter(Boolean))]
    wrap(
      names[k],
      rows(
        (k === 'games'
          ? group(link('ranking', 'SLICK STEPS 排行榜', 'soft'))
          : '') +
          (k === 'photos'
            ? group(
                ['全部', ...groups]
                  .map((v, i) => btn('filter:' + i, esc(v), 'soft'))
                  .join(''),
              )
            : '') +
          (entries.length
            ? `<div class="grid" id="catalog">${entries.map(card).join('')}</div>`
            : empty('还没有发布内容')),
      ),
    )
    if (k === 'photos')
      $$('[data-act^="filter:"]').forEach(
        (b, i) =>
          (b.onclick = () =>
            ($('#catalog').innerHTML = entries
              .filter((e) => !i || e.subtitle === groups[i - 1])
              .map(card)
              .join(''))),
      )
  } else if (k === 'item' && a && on(a.type)) {
    const isMovie = /\.(mp4|webm)(\?|$)/i.test(a.url) || a.video
    const media =
      a.type === 'photos' && safe(a.url)
        ? isMovie
          ? `<video controls class="galleryimg" src="${esc(safe(a.url))}"></video>`
          : `<img class="galleryimg" src="${esc(safe(a.url))}" alt="${esc(a.title)}">`
        : `<div class="articlepic">${art(a)}</div>`
    let action =
      a.type === 'games'
        ? a.package || a.id === 'slick'
          ? link('play/' + a.id, '开始游戏', 'primary')
          : external(a.url, '进入游戏')
        : a.type === 'music'
          ? link('music', '音乐空间', 'primary')
          : a.type === 'photos'
            ? ''
            : external(a.url, a.type === 'links' ? '打开链接' : '查看详情')
    if (a.download) action += external(a.download, '下载文件')
    wrap(
      a.title,
      `<div class="stack textbody">${media}${stub(`<div class="muted">${esc([a.subtitle, a.version, a.updated && date(a.updated)].filter(Boolean).join(' · '))}</div><p class="copy">${esc(a.body)}</p>` + group(action + btn('share', '分享', 'soft')))}${on('guest') ? commentBox(a.id) : ''}</div>`,
      a.type,
    )
    metric('project:' + a.id)
    challenges()
    await comments(a.id)
  } else if (
    k === 'play' &&
    a?.type === 'games' &&
    on('games') &&
    (a.package || a.id === 'slick')
  ) {
    metric('game:' + a.id)
    const path = a.package ? gamePath(a.package, a.entry) : '/slick/'
    wrap(
      a.title,
      `<div class="gamebox"><div class="spread game-tools">${link('games', '返回游戏厅', 'soft')}${btn('fullscreen', '全屏切换', 'soft')}</div><iframe class="gameframe" sandbox="allow-scripts allow-pointer-lock" allow="fullscreen; autoplay" src="${esc(path)}" title="游戏"></iframe></div><p class="muted copy">${esc(a.body)}</p>`,
      'games',
    )
  } else if (k === 'music') {
    wrap(
      names.music,
      `<div class="split">${rows(player() + '<p class="lyric muted"></p>')}${stub(
        list('music')
          .map((x, i) =>
            btn(
              'song:' + i,
              icon('play') +
                `<span>${esc(x.title)}<small>${esc(x.subtitle)}</small></span>`,
              'listrow',
            ),
          )
          .join('') || empty('播放列表为空'),
      )}</div>`,
    )
    audioSync()
  } else if (k === 'about') {
    wrap(
      names.about,
      rows(
        `<div class="banner">${art('alpine')}${safe(c.avatar) ? `<img class="avatar" src="${esc(safe(c.avatar))}" alt="">` : ''}<h2>${esc(c.name)}</h2><p class="copy">${esc(c.bio)}</p>${group(external(c.github, 'GitHub') + btn('contact', '联系我', 'soft') + btn('share', '分享名片', 'soft'))}</div>` +
          headline('我的作品') +
          `<div class="grid">${c.items
            .filter((x) => ['works', 'games'].includes(x.type) && on(x.type))
            .map(card)
            .join('')}</div>`,
      ),
    )
  } else if (k === 'guest') {
    wrap(names.guest, `<div class="split">${commentBox('guest')}</div>`)
    challenges()
    await comments('guest')
  } else if (k === 'files') {
    const f = (S.files = await api('files'))
    wrap(
      names.files,
      rows(
        stub(
          group(
            link('drop', '提取文件', 'soft') +
              (S.admin ? link('admin/files', '上传文件', 'primary') : ''),
          ) +
            field('搜索名称或文件夹', 'filterFile') +
            '<div id="filelist">' +
            fileRows(f) +
            '</div>',
        ) +
          (list('files').length
            ? stub(
                headline('外部资源') +
                  list('files')
                    .map((x) => external(x.url, x.title))
                    .join(''),
              )
            : ''),
      ),
    )
    $('[name=filterFile]').oninput = (e) =>
      ($('#filelist').innerHTML = fileRows(
        f.filter((x) =>
          (x.name + x.folder)
            .toLowerCase()
            .includes(e.target.value.toLowerCase()),
        ),
      ))
  } else if (k === 'receive' && /^[a-f0-9-]{36}$/.test(id)) {
    wrap(
      '提取文件',
      stub(
        htmlForm(
          'receive',
          field('提取码', 'pin', '', 'password', 'required') +
            `<input type="hidden" name="id" value="${id}">`,
          '下载文件',
        ),
      ),
    )
  } else if (k === 'ranking') {
    const scores = await api('ranking')
    wrap(
      'SLICK STEPS · 排行榜',
      stub(
        scores
          .map(
            (v, i) =>
              `<div class="spread"><span>${i + 1}　${esc(v.name)}</span><b>${v.score}</b></div>`,
          )
          .join('') || empty('成功通关后可以提交成绩'),
      ),
      'games',
    )
  } else if (k === 'event') {
    const e = c.event,
      r = await api('event')
    wrap(
      names.event,
      !e.id
        ? stub(
            empty('目前没有开放的活动') +
              link('activity', '看看最近动态', 'soft'),
          )
        : rows(
            `<div class="banner">${art('alpine')}<h2>${esc(e.title)}</h2><p class="copy">${esc(e.body)}</p><div id="countdown"></div><small>已有 ${r.count} 人报名</small></div>` +
              stub(
                r.winner
                  ? headline('中奖者 · ' + r.winner)
                  : Date.parse(e.end) > Date.now()
                    ? htmlForm(
                        'event',
                        field(
                          '昵称（中奖后公开）',
                          'name',
                          '',
                          'text',
                          'maxlength=20 required',
                        ) + challenge,
                        '报名参加',
                      )
                    : '报名已截止，等待开奖',
              ),
          ),
    )
    challenges()
    const clock = $('#countdown')
    function tick() {
      if (!clock?.isConnected || r.winner) return
      const n = Math.max(0, Math.ceil((Date.parse(e.end) - Date.now()) / 1000))
      clock.textContent =
        '距离截止 ' +
        Math.floor(n / 86400) +
        ' 天 ' +
        [Math.floor(n / 3600) % 24, Math.floor(n / 60) % 60, n % 60]
          .map((x) => String(x).padStart(2, 0))
          .join(':')
      if (n) setTimeout(tick, 1000)
    }
    tick()
  } else if (k === 'stats') {
    const a = await api('stats'),
      max = Math.max(1, ...a.stats.map((x) => x.count))
    wrap(
      names.stats,
      rows(
        `<div class="split">${stub('累计访问<strong class="result">' + a.total + '</strong>')}${stub('今日访问<strong class="result">' + a.today + '</strong>')}</div>` +
          stub(
            headline('最近 30 个有访问的日期') +
              `<div class="trends">${a.stats
                .reverse()
                .map(
                  (x) =>
                    `<i title="${x.day} · ${x.count}" style="height:${(x.count / max) * 84}%"><b>${x.count}</b></i>`,
                )
                .join('')}</div>`,
          ),
      ),
    )
  } else if (k === 'clock') {
    wrap(
      names.clock,
      stub(
        headline(c.city) +
          `<div class="result" data-temp>${esc(S.temp || '—°')}</div><p>${new Date().toLocaleString('zh-CN')}</p><span class="muted">本机时间 · 天气不可用时不显示温度</span>` +
          external('https://open-meteo.com/', '天气数据 · Open-Meteo'),
      ),
    )
    await weather()
  } else wrap('页面不存在', link('home', '返回首页', 'primary'))
}
export const gamePath = (id, path) =>
  '/api/play/' +
  encodeURIComponent(id) +
  '/' +
  path.split('/').map(encodeURIComponent).join('/')
export async function userSubmit(form, name, d) {
  const out = $('.output', form.parentNode)
  const token = d['cf-turnstile-response']
  if (name === 'message' || name === 'event' || name === 'rank') {
    try {
      await api(name === 'rank' ? 'ranking' : name, {
        name: d.name,
        body: d.body,
        section: d.section,
        id: S.c.event.id,
        token,
        value: S.score,
      })
      if (name === 'rank') {
        sheet.close()
        location.hash = 'ranking'
      } else if (name === 'event') {
        toast('报名成功')
        await showPage('event')
      } else {
        form.reset()
        toast('已提交，审核通过后显示')
      }
    } finally {
      if ($('.turn', form) && window.turnstile)
        window.turnstile.reset($('.turn', form))
    }
  } else if (name === 'convert') {
    const base = Number(d.base),
      raw = d.integer.trim().toUpperCase()
    if (!/^-?[0-9A-F]+$/.test(raw)) throw Error('请输入有效整数')
    let val = 0n
    for (const c of raw.replace(/^-/, '')) {
      const n = parseInt(c, 16)
      if (n >= base) throw Error('输入数字超出所选进制')
      val = val * BigInt(base) + BigInt(n)
    }
    if (raw.startsWith('-')) val = -val
    out.innerHTML = [2, 8, 10, 16]
      .map(
        (k) =>
          `<div class="box copy"><small>${k} 进制</small><br><strong>${val.toString(k).toUpperCase()}</strong></div>`,
      )
      .join('')
  } else if (name === 'compress') {
    const file = await compress(
      d.picture,
      Number(d.max),
      Number(d.quality) / 100,
      d.format,
    )
    if (S.output) URL.revokeObjectURL(S.output)
    S.output = URL.createObjectURL(file)
    out.innerHTML = `<img alt="处理结果" src="${S.output}"><p>${size(d.picture.size)} → ${size(file.size)}</p><a class="soft" download="${esc(file.name)}" href="${S.output}">下载图片</a>`
  } else if (name === 'qr') {
    const qr = (await import('./qr.js')).default
    out.innerHTML = '<canvas class="qr-result"></canvas>'
    const canvas = $('canvas', out)
    qr(canvas, d.text)
    out.insertAdjacentHTML(
      'beforeend',
      `<a download="QR.png" href="${canvas.toDataURL()}" class="soft">保存二维码</a>`,
    )
  } else if (name === 'drop') {
    const id = d.url.trim().split('/').at(-1)
    if (!/^[0-9a-f-]{36}$/.test(id)) throw Error('文件编号不正确')
    location.hash = 'receive/' + id
  } else if (name === 'receive') {
    const r = await fetch(fileUrl(d.id), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Space': '1' },
      body: JSON.stringify({ pin: d.pin }),
    })
    if (!r.ok) throw Error((await r.json()).error)
    const filename = decodeURIComponent(
      (r.headers.get('content-disposition') || '').split("''").at(-1),
    )
    blobDownload(await r.blob(), filename || 'download')
  } else if (['memo', 'clip'].includes(name)) {
    localStorage['guest-' + name] = d.text
    if (name === 'memo') localStorage['guest-due'] = d.due
    toast('已保存到本机')
  }
}
