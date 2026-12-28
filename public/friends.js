import {
  $,
  $$,
  S,
  api,
  field,
  select,
  link,
  esc,
  toast,
  sheet,
  modal,
} from './ui.js'
import { b, bind, box, form, submit, values, row, saveFile } from './portal.js'
import { card, visible } from './friend-cards.js'
import { challenges } from './pages.js'
const call = (op, d = {}) => api('friend', { ...d, op })
const mode = { mini: '极简', card: '卡片', cover: '封面' }
const tick = (k, t, v) =>
  '<label><input name="' +
  k +
  '" type="checkbox" ' +
  (v ? 'checked' : '') +
  '> ' +
  t +
  '</label>'
const host = (url) => {
  try {
    return new URL(url).hostname
  } catch {
    return ''
  }
}
const urlField = (v) =>
  field(
    '网站地址',
    'url',
    v,
    'url',
    'required maxlength="500" placeholder="https://example.com"',
  )
function publicPage(root) {
  const c = S.c,
    links = visible(c),
    o = c.friendOptions || {}
  const groups = Array.from(new Set(links.map((v) => v.category || '其他')))
  const cards = groups
    .map(
      (g) =>
        '<section class="stack"><h2>' +
        esc(g) +
        '</h2><div class="' +
        (o.page === 'mini' ? 'flow' : 'grid36') +
        '">' +
        links
          .filter((v) => (v.category || '其他') === g)
          .map((v) => card(v, o.page))
          .join('') +
        '</div></section>',
    )
    .join('')
  root.innerHTML =
    (S.admin ? row(link('friendAdmin', '管理友链', 'soft')) : '') +
    (cards || box('<h2>还没有公开的友链</h2>')) +
    (o.applications
      ? box(
          '<h2>申请友链</h2><small>提交时会自动读取公开站点信息，审核通过后展示。联系方式和申请理由仅供管理员查看，待审核申请保留 30 天。</small>' +
            form(
              urlField('') +
                field(
                  '联系方式',
                  'contact',
                  '',
                  'text',
                  'required maxlength="120"',
                ) +
                field(
                  '申请理由',
                  'reason',
                  '',
                  'area',
                  'required maxlength="350"',
                ) +
                '<div class="turn"></div>',
              '提交申请',
            ),
        )
      : '')
  if (o.applications) {
    challenges()
    submit(root, async (d, f) => {
      const r = await call('apply', { ...d, token: d['cf-turnstile-response'] })
      f.innerHTML = '<strong>' + esc(r.name) + ' · 已提交审核</strong>'
    })
  }
}
function analytics(data) {
  const dates = Array.from({ length: 30 }, (_, i) =>
    new Date(Date.now() + 28800000 - i * 86400000).toISOString().slice(0, 10),
  )
  const ranks = data.list
    .map((x) => {
      const m = data.metrics[x.url] || {},
        n = dates.map((d) => m[d] || 0),
        sum = (len) => n.slice(0, len).reduce((a, b) => a + b, 0)
      const incoming = data.incoming
        .filter((v) => v.host === host(x.url))
        .reduce((a, v) => a + v.n, 0)
      const max = Math.max(1, ...n)
      return {
        hits: sum(30),
        html:
          '<section class="friendMetric36"><strong>' +
          esc(x.name) +
          '</strong><div class="trend36">' +
          n
            .map(
              (v, i) =>
                '<i title="' +
                dates[i] +
                ' · ' +
                v +
                '" style="height:' +
                Math.max(4, (v / max) * 100) +
                '%"></i>',
            )
            .reverse()
            .join('') +
          '</div><small>今日 ' +
          n[0] +
          ' · 7 天 ' +
          sum(7) +
          ' · 30 天 ' +
          sum(30) +
          ' · 累计 ' +
          (m[''] || 0) +
          '</small><small>同域名近 30 天引荐 ' +
          incoming +
          ' 次会话</small></section>',
      }
    })
    .sort((a, b) => b.hits - a.hits)
  return (
    '<details class="box"><summary>点击排行与来源 · 近 30 天</summary><p>按出站点击排序。引荐仅统计有来源域名且允许统计的访问，同域名共享引荐数。</p><div class="grid36">' +
    ranks.map((v) => v.html).join('') +
    '</div></details>'
  )
}
export async function panel(root, admin) {
  if (!root) return
  if (!admin) return publicPage(root)
  if (!S.admin) {
    root.innerHTML = link('admin', '请先登录管理后台', 'primary')
    return
  }
  let data = await call('panel'),
    busy = false,
    drag
  async function save(list, options = data.options, requestId) {
    if (busy) throw Error('正在保存，请稍候')
    busy = true
    try {
      const out = await call('save', {
        list,
        options,
        requestId,
        rev: data.rev,
      })
      Object.assign(data, out)
      S.c.friends = out.list
      S.c.friendOptions = out.options
      S.rev = out.rev
      if (requestId)
        data.requests = data.requests.filter((x) => x.requestId !== requestId)
      draw()
      toast('已保存')
    } finally {
      busy = false
    }
  }
  async function image(url) {
    if (!url || url.startsWith('/api/friend/image/')) return url || ''
    return (await call('image', { url })).path
  }
  function editor(i = -1, req) {
    const x = req || data.list[i] || {}
    modal(
      req ? '审核申请' : i < 0 ? '添加友链' : '编辑友链',
      form(
        urlField(x.url) +
          row(
            b('fetch', '重新读取') +
              '<small id="reach36">输入网址后自动读取</small>',
          ) +
          '<div id="peek36"></div>' +
          field('名称', 'name', x.name, 'text', 'required maxlength=60') +
          field('简介', 'description', x.description, 'area', 'maxlength=240') +
          field(
            '分类',
            'category',
            x.category,
            'text',
            'maxlength=32 list=groups36',
          ) +
          '<datalist id=groups36>' +
          Array.from(new Set(data.list.map((v) => v.category).filter(Boolean)))
            .map((g) => '<option value="' + esc(g) + '"></option>')
            .join('') +
          '</datalist>' +
          field('图标地址', 'icon', x.icon) +
          '<label class="field"><span>或上传图标 · 1 MB 以内</span><input id="file36" type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/x-icon"></label>' +
          field('封面地址', 'cover', x.cover) +
          field('主题色', 'color', x.color || '#238a79', 'color') +
          row(
            tick('pinned', '置顶', x.pinned) +
              tick('hidden', '隐藏', x.hidden) +
              tick('nofollow', 'nofollow', x.nofollow),
          ),
        req ? '通过并发布' : '保存友链',
      ),
    )
    const f = $('.sheetbody form'),
      el = f.elements,
      hint = $('#reach36'),
      preview = $('#peek36')
    let timer,
      seq = 0
    function drawPreview() {
      preview.innerHTML = card(
        values(f),
        el.cover.value ? 'cover' : 'card',
        true,
      )
    }
    async function extract(force = false) {
      const v = el.url.value.trim()
      if (!host(v) || !el.url.validity.valid) return
      const key = ++seq,
        before = values(f)
      hint.textContent = '读取中…'
      try {
        const info = await call('extract', { url: v })
        if (key !== seq || !f.isConnected) return
        const warnings = []
        for (const k of ['name', 'description', 'color'])
          if (
            info[k] &&
            el[k].value === before[k] &&
            (force || !before[k] || k === 'color')
          )
            el[k].value = info[k]
        await Promise.all(
          ['icon', 'cover'].map(async (k) => {
            if (!info[k] || (!force && before[k])) return
            const path = await image(info[k]).catch(() => {
              warnings.push(k === 'icon' ? '图标' : '封面')
              return ''
            })
            if (key === seq && path && el[k].value === before[k])
              el[k].value = path
          }),
        )
        if (key !== seq) return
        hint.textContent =
          '可访问 · ' +
          (info.reciprocal ? '发现回链' : '未发现回链') +
          (warnings.length
            ? ' · ' + warnings.join('、') + '未缓存，可手动添加'
            : '')
        drawPreview()
      } catch (e) {
        if (key === seq) hint.textContent = e.message + '，可手动填写'
      }
    }
    f.oninput = (e) => {
      if (e.target === el.url) {
        seq++
        clearTimeout(timer)
        timer = setTimeout(() => extract(), 700)
      }
      drawPreview()
    }
    $('[data-do=fetch]', f).onclick = () => {
      clearTimeout(timer)
      extract(true)
    }
    $('#file36').onchange = async (e) => {
      const file = e.target.files[0]
      if (!file) return
      if (file.size > 1048576) return toast('图标不能超过 1 MB')
      const reader = new FileReader()
      reader.onload = async () => {
        try {
          el.icon.value = await image(reader.result)
          drawPreview()
          hint.textContent = '图标已缓存'
        } catch (e) {
          toast(e.message)
        }
      }
      reader.readAsDataURL(file)
    }
    drawPreview()
    if (req) extract(true)
    sheet.addEventListener(
      'close',
      () => {
        seq++
        clearTimeout(timer)
      },
      { once: true },
    )
    submit(f, async (v) => {
      ++seq
      clearTimeout(timer)
      for (const k of ['icon', 'cover'])
        if (v[k]) v[k] = await image(v[k].trim())
      const next = data.list.slice()
      next[i < 0 ? next.length : i] = v
      await save(next, data.options, req?.requestId)
      sheet.close()
    })
  }
  const move = async (i, j) => {
    const next = data.list.slice()
    if (j < 0 || j >= next.length || i === j) return
    next.splice(j, 0, next.splice(i, 1)[0])
    await save(next)
  }
  function draw() {
    const { list, options: o, health, requests } = data
    root.innerHTML =
      row(
        b('add', '＋ 添加友链', 'primary') +
          link('friends', '查看前台 ↗', 'soft') +
          b('export', '导出') +
          b('import', '导入') +
          '<input type=file hidden id="json36" accept=".json">',
      ) +
      (requests.length
        ? box(
            '<h2>待审核 · ' +
              requests.length +
              '</h2>' +
              requests
                .map(
                  (x, i) =>
                    '<div class="req36">' +
                    card({ ...x, icon: '', cover: '' }, 'card', true) +
                    '<small>' +
                    esc(x.url) +
                    '</small><p>' +
                    esc(x.reason) +
                    '</p><small>' +
                    esc(x.contact) +
                    '</small>' +
                    row(
                      b('approve:' + i, '通过并发布', 'primary') +
                        b('review:' + i, '编辑审核') +
                        b('reject:' + i, '拒绝'),
                    ) +
                    '</div>',
                )
                .join(''),
          )
        : '') +
      '<details class="box"><summary>展示、申请与巡检设置</summary>' +
      form(
        select('页脚样式', 'footer', o.footer || 'mini', mode) +
          select('友链页样式', 'page', o.page || 'card', mode) +
          tick('applications', '开放访客申请', o.applications) +
          tick(
            'monitor',
            '每小时轮巡 3 个站点，检测可访问性、回链、名称和图标',
            o.monitor,
          ) +
          tick(
            'autoHide',
            '巡检连续 3 次失败时自动隐藏，恢复后自动展示',
            o.autoHide,
          ) +
          link('pulse', '管理邮件通知 ↗'),
        '保存设置',
      ) +
      '</details>' +
      (list.length ? analytics(data) : '') +
      box(
        '<div class="spread"><h2>站点 · ' +
          list.length +
          '</h2><small>拖动排序 · 置顶优先展示</small></div>' +
          (list
            .map((v, i) => {
              const h = health[v.url]
              return (
                '<article class="entry36" draggable="true" data-idx="' +
                i +
                '"><div>' +
                card(v, 'card', true) +
                '<small>' +
                esc(
                  [
                    v.pinned ? '置顶' : '',
                    v.auto ? '自动隐藏' : v.hidden ? '已隐藏' : '公开',
                    v.category,
                    h
                      ? h.fails
                        ? '读取失败 × ' + h.fails
                        : '可访问 · ' + (h.reciprocal ? '有回链' : '未发现回链')
                      : '尚未巡检',
                    h && new Date(h.at).toLocaleString(),
                  ]
                    .filter(Boolean)
                    .join(' · '),
                ) +
                '</small></div>' +
                row(
                  b('edit:' + i, '编辑') +
                    b('up:' + i, '上移') +
                    b('down:' + i, '下移') +
                    b('hide:' + i, v.hidden ? '显示' : '隐藏') +
                    b('remove:' + i, '删除'),
                ) +
                '</article>'
              )
            })
            .join('') ||
            '<p>添加第一个网址，自动读取站点名称、简介和图标。</p>'),
      )
    submit(root, (d) => save(list, d))
    for (const el of $$('[data-idx]', root)) {
      el.ondragstart = (e) => {
        drag = +el.dataset.idx
        e.dataTransfer.setData('text/plain', String(drag))
      }
      el.ondragover = (e) => e.preventDefault()
      el.ondrop = (e) => {
        e.preventDefault()
        if (Number.isInteger(drag))
          move(drag, +el.dataset.idx).catch((e) => toast(e.message))
        drag = null
      }
      el.ondragend = () => {
        drag = null
      }
    }
    $('#json36', root).onchange = async (e) => {
      try {
        const file = e.target.files[0]
        if (!file || file.size > 400000)
          throw Error('请选择 400 KB 以内的 JSON')
        const items = JSON.parse(await file.text())
        if (!Array.isArray(items) || !items.length)
          throw Error('请导入友链列表')
        if (confirm('追加 ' + items.length + ' 条友链？重复网址不会写入。'))
          await save([...list, ...items])
      } catch (e) {
        toast(e.message)
      }
    }
    bind(root, async (a, id) => {
      const i = +id,
        req = requests[i],
        next = structuredClone(list)
      if (a === 'add') editor()
      if (a === 'edit') editor(i)
      if (a === 'review') editor(-1, req)
      if (a === 'approve') {
        const v = { ...req }
        for (const k of ['icon', 'cover'])
          v[k] = await image(v[k]).catch(() => '')
        await save([...list, v], o, req.requestId)
      }
      if (a === 'reject' && confirm('拒绝并删除这条申请？')) {
        await call('reject', { requestId: req.requestId })
        requests.splice(i, 1)
        draw()
      }
      if (a === 'export')
        saveFile(JSON.stringify(list, null, 2), 'friends.json')
      if (a === 'import') $('#json36', root).click()
      if (a === 'up' || a === 'down') await move(i, i + (a === 'up' ? -1 : 1))
      if (a === 'hide') {
        next[i].hidden = !next[i].hidden
        next[i].auto = false
        await save(next)
      }
      if (a === 'remove' && confirm('删除这条友链？')) {
        next.splice(i, 1)
        await save(next)
      }
    })
  }
  draw()
}
