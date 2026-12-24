import {
  $,
  esc,
  api,
  field,
  select,
  modal,
  sheet,
  toast,
  link,
  icon,
  blobDownload,
  fileUrl,
  S,
  safe,
  copy,
} from './ui.js'
import { excludedPath } from './package-rules.js'
import { scan, upload } from './importer.js'
import { zipSync } from './zip.js'
const origin = 'https://pages.duyuanjin2009.site/'
const open = (url, title = '打开网页') =>
  '<a class="primary" target="_blank" rel="noopener noreferrer" href="' +
  esc(url) +
  '">' +
  title +
  icon('arrow') +
  '</a>'
const b = (k, label, cls = 'soft') =>
  '<button type="button" class="' +
  cls +
  '" data-w="' +
  k +
  '">' +
  label +
  '</button>'
const modes = {
  private: '私密 · 仅站主预览',
  public: '公开',
  link: '仅链接访问',
  password: '密码访问',
}
const tag = (x) =>
  x.mode === 'private'
    ? '私密'
    : x.end && x.end <= Date.now()
      ? '已到期'
      : x.start > Date.now()
        ? '待上线'
        : modes[x.mode]
const when = (n) =>
  n
    ? new Date(n - new Date(n).getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16)
    : ''
const url = (x) => origin + x.slug + '/'
const preview = (x) => origin + x.slug + '~' + x.preview + '/'
const enc = (t) => new TextEncoder().encode(t)
function bind(root, fn) {
  root.onclick = async (e) => {
    const el = e.target.closest('[data-w]')
    if (!el) return
    e.preventDefault()
    el.disabled = true
    try {
      await fn(...el.dataset.w.split(':'), el)
    } catch (err) {
      const msg = $('.warning', root)
      if (msg) msg.textContent = err.message
      else toast(err.message)
    } finally {
      el.disabled = false
    }
  }
}
async function share(x) {
  const u = url(x)
  modal(
    '分享网页',
    '<div class="stack"><canvas class="qr-result"></canvas>' +
      field('访问地址', 'webUrl', u, 'text', 'readonly') +
      b('copy', '复制链接') +
      b('qr', '保存二维码') +
      '</div>',
  )
  const canvas = $('canvas', sheet)
  ;(await import('./qr.js')).default(canvas, u)
  bind($('.sheetbody .stack'), (k) =>
    k === 'copy'
      ? copy(u)
      : canvas.toBlob((blob) => blobDownload(blob, x.slug + '.png')),
  )
}
export async function webSpace(wrap) {
  wrap('网页空间', '<section class="stack" id="webList">读取网页中…</section>')
  const root = $('#webList'),
    all = await api('web')
  let stars = JSON.parse(localStorage.esWebStars || '[]')
  root.innerHTML =
    '<div class="webHero"><small>WEB　/　COLLECTION</small><h2>独立网页</h2><p>小工具、活动页面与创意实验</p>' +
    (S.admin ? link('admin/web', '管理网页', 'soft') : '') +
    '</div><div class="wbar2"><input class="entry" type="search" placeholder="搜索标题、简介…" aria-label="搜索网页">' +
    select('分类', 'filter', '', {
      '': '所有分类',
      ...Object.fromEntries(
        all.filter((x) => x.category).map((x) => [x.category, x.category]),
      ),
    }) +
    select('排序', 'sort', 'new', {
      new: '最近更新',
      az: '按名称',
      star: '我的收藏',
    }) +
    '</div><div class="webgrid"></div>'
  function draw() {
    const q = $('input', root).value.toLowerCase(),
      cat = $('[name=filter]', root).value,
      sort = $('[name=sort]', root).value
    const items = all.filter(
      (x) =>
        (!cat || x.category === cat) &&
        (sort !== 'star' || stars.includes(x.slug)) &&
        [x.title, x.subtitle, x.category].join(' ').toLowerCase().includes(q),
    )
    if (sort === 'az')
      items.sort((a, b) => a.title.localeCompare(b.title, 'zh-CN'))
    $('.webgrid', root).innerHTML =
      items
        .map(
          (x) =>
            '<article class="box webcard"><a class="webart" href="' +
            url(x) +
            '" target="_blank" rel="noopener">' +
            (safe(x.cover)
              ? '<img loading="lazy" src="' + esc(safe(x.cover)) + '" alt="">'
              : icon('web')) +
            '</a><small>' +
            esc(x.category || '网页') +
            '　·　' +
            (x.mode === 'password'
              ? '需要密码'
              : new Date(x.updated).toLocaleDateString()) +
            '</small><h2>' +
            esc(x.title) +
            '</h2><p>' +
            esc(x.subtitle) +
            '</p><div class="flow">' +
            open(url(x)) +
            b(
              'star:' + x.slug,
              stars.includes(x.slug) ? '★ 已收藏' : '☆ 收藏',
            ) +
            b('share:' + x.slug, '分享') +
            '</div></article>',
        )
        .join('') || '<p class="empty">这里还没有符合条件的网页</p>'
  }
  root.oninput = draw
  bind(root, (k, slug) => {
    if (k === 'share') return share(all.find((x) => x.slug === slug))
    stars = stars.includes(slug)
      ? stars.filter((v) => v !== slug)
      : [...stars, slug]
    localStorage.esWebStars = JSON.stringify(stars)
    draw()
  })
  draw()
}
async function source(id) {
  const { index } = await api('admin/websource?id=' + id)
  const r = await fetch(fileUrl(id) + '?download=1')
  if (!r.ok) throw Error('无法读取源文件')
  const bytes = new Uint8Array(await r.arrayBuffer())
  return new Map(index.map(([p, n, l]) => [p, bytes.subarray(n, n + l)]))
}
const zip = (map) =>
  new File([zipSync(Object.fromEntries(map), { level: 0 })], 'site.zip', {
    type: 'application/zip',
  })
export async function webAdmin(create = false) {
  const root = $('#webAdmin')
  const items = await api('admin/web')
  if (!root?.isConnected) return
  root.innerHTML =
    '<div class="spread"><h2>静态网页 · ' +
    items.length +
    '</h2><div class="flow">' +
    link('web', '网页空间', 'soft') +
    b('new', '＋ 发布网页', 'primary') +
    '</div></div><small>上传 HTML、ZIP、文件夹或直接编写。网页在独立域名打开。</small>' +
    items
      .map(
        (x, i) =>
          '<article class="box stack"><div class="spread"><b>' +
          esc(x.title) +
          '</b><small>' +
          tag(x) +
          ' · ' +
          x.views +
          ' 次访问</small></div><small>' +
          url(x) +
          '</small><div class="flow">' +
          open(preview(x), '预览') +
          b('edit:' + i, '编辑 / 更新') +
          b('history:' + i, '版本 · ' + (1 + x.history.length)) +
          b('export:' + i, '源码 ZIP') +
          (x.mode !== 'private' ? b('share:' + i, '分享') : '') +
          b('delete:' + i, '移除', 'danger') +
          '</div></article>',
      )
      .join('')
  bind(root, async (k, i) => {
    const x = items[i]
    if (k === 'new' || k === 'edit') return editor(x)
    if (k === 'share') return share(x)
    if (k === 'export')
      return blobDownload(zip(await source(x.pkg)), x.slug + '.zip')
    if (
      k === 'delete' &&
      confirm('移除该网页及版本记录？源文件包仍保留在网盘。')
    ) {
      await api('admin/web', { ...x, remove: true, history: undefined })
      return webAdmin()
    }
    if (k === 'history') {
      modal(
        '网页版本',
        '<div class="stack versions">' +
          [x, ...x.history]
            .map(
              (h, n) =>
                '<div class="box stack">' +
                esc(new Date(h.updated).toLocaleString()) +
                ' · ' +
                esc(h.entry) +
                '<div class="flow">' +
                b('download:' + n, '下载') +
                (n ? b('rollback:' + n, '回滚到此版本') : '当前版本') +
                '</div></div>',
            )
            .join('') +
          '</div>',
      )
      bind($('.versions'), async (action, n) => {
        const h = [x, ...x.history][n]
        if (action === 'download')
          return blobDownload(
            zip(await source(h.pkg)),
            x.slug + '-v' + n + '.zip',
          )
        if (confirm('切换线上版本？当前文件将保留在历史记录中。')) {
          await api('admin/web', {
            ...x,
            pkg: h.pkg,
            entry: h.entry,
            history: undefined,
          })
          sheet.close()
          await webAdmin()
        }
      })
    }
  })
  if (create) editor()
}
async function editor(x = {}) {
  const draftKey = 'webDraft:' + (x.slug || 'new')
  modal(
    x.slug ? '编辑网页' : '发布静态网页',
    '<form id="webEditor" class="stack"><div class="webdrop">' +
      field('HTML / ZIP', 'package', '', 'file', 'accept=".html,.htm,.zip"') +
      field('整个目录', 'folder', '', 'file', 'webkitdirectory multiple') +
      '</div><div class="flow">' +
      b('add', '＋ 新建文件') +
      b('rename', '重命名') +
      b('remove', '移除文件') +
      b('recover', '恢复本机编辑') +
      '</div><div class="codearea"><select aria-label="文件" class="entry" name="path"></select><textarea spellcheck=false autocapitalize=off aria-label="源代码"></textarea></div><div id="webEntry"></div><small role=status></small><div class="split">' +
      field('网页名称', 'title', x.title, 'text', 'required maxlength=120') +
      field(
        '访问路径 · 小写字母、数字、短横线',
        'slug',
        x.slug,
        'text',
        'required pattern="[a-z0-9][a-z0-9\\-]{0,49}" ' +
          (x.slug ? 'readonly' : ''),
      ) +
      '</div>' +
      field('简介', 'subtitle', x.subtitle) +
      field('分类', 'category', x.category) +
      field('封面图片地址', 'cover', x.cover, 'url') +
      field(
        '或上传封面（确认发布时公开）',
        'poster',
        '',
        'file',
        'accept="image/*"',
      ) +
      select('访问方式', 'mode', x.mode || 'private', modes) +
      field(
        x.hasPassword ? '新密码（留空沿用）' : '访问密码',
        'password',
        '',
        'password',
        'minlength=6 autocomplete=new-password',
      ) +
      '<label><input name="listed" type=checkbox ' +
      (x.listed !== false ? 'checked' : '') +
      '> 在网页空间展示（私密和仅链接除外）</label><div class="split">' +
      field('上线 · 本地时间', 'start', when(x.start), 'datetime-local') +
      field('下线 · 本地时间', 'end', when(x.end), 'datetime-local') +
      '</div><div class="flow editorActions">' +
      b('preview', '预览草稿') +
      b('inspect', '检查资源') +
      '<button class="primary" type="submit">保存并应用</button></div><p class="warning"></p></form>',
    'wide',
  )
  const f = $('#webEditor'),
    el = f.elements,
    code = $('textarea', f),
    status = $('[role=status]', f),
    warning = $('.warning', f)
  let map = new Map([
      [
        'index.html',
        enc(
          '<!doctype html>\n<html lang="zh-CN">\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1">\n<title>新网页</title>\n<body>\n  <h1>Hello, world!</h1>\n</body>\n</html>',
        ),
      ],
    ]),
    entry = x.entry || 'index.html',
    dirty = !x.pkg,
    active,
    ready = !x.pkg,
    excluded = []
  function show(name) {
    active = name
    el.path.innerHTML = [...map.keys()]
      .map((k) => '<option>' + esc(k) + '</option>')
      .join('')
    el.path.value = name
    code.readOnly =
      !/\.(html?|m?js|css|txt|json|svg|xml|md|glsl|csv|webmanifest)$/i.test(
        name,
      )
    code.value = code.readOnly
      ? '二进制资源 · ' + map.get(name).length + ' bytes'
      : new TextDecoder().decode(map.get(name))
    $('#webEntry').innerHTML = select(
      '启动文件',
      'entry',
      entry,
      Object.fromEntries(
        [...map.keys()].filter((k) => /\.html?$/i.test(k)).map((k) => [k, k]),
      ),
    )
    el.entry.onchange = () => {
      entry = el.entry.value
      dirty = true
      inspect().catch((e) => (warning.textContent = e.message))
    }
    entry = el.entry.value
  }
  el.path.onchange = () => show(el.path.value)
  code.oninput = () => {
    dirty = true
    map.set(active, enc(code.value))
    try {
      sessionStorage[draftKey] = JSON.stringify([active, code.value])
      status.textContent = '已在本机暂存当前文件'
    } catch {
      status.textContent = '本机暂存空间不足'
    }
  }
  const access = () => {
    el.password.closest('label').hidden = el.mode.value !== 'password'
    el.listed.disabled = ['private', 'link'].includes(el.mode.value)
  }
  el.mode.onchange = access
  access()
  const inspect = async () => {
    const pack = await scan(zip(map)),
      meta = pack.inspect(entry || pack.entry)
    if (!pack.entries.includes(entry))
      throw Error('该入口文件已被过滤，请重新选择')
    if (!el.title.value) el.title.value = meta.title
    if (!el.subtitle.value) el.subtitle.value = meta.subtitle
    status.textContent =
      pack.count +
      ' 个文件 · ' +
      (meta.caseMismatch.length
        ? '路径大小写不一致：' + meta.caseMismatch.slice(0, 5).join('、') + '。'
        : '') +
      (meta.missing.length
        ? '缺少或需改路径：' + meta.missing.join('、')
        : meta.caseMismatch.length || meta.external.length
          ? ''
          : '静态引用检查通过') +
      (excluded.length || pack.skipped.length
        ? ' · 已过滤：' +
          [...new Set([...excluded, ...pack.skipped])].join('、')
        : '') +
      (meta.sdk.length ? ' · 检测到 SDK：' + meta.sdk.join('、') : '') +
      (meta.external.length ? ' · 外部资源可能被隔离策略拦截，请一同打包' : '')
    return { pack, meta }
  }
  el.folder.onchange = el.package.onchange = async (e) => {
    try {
      const files = [...e.target.files]
      if (!files.length) return
      if (files.reduce((a, v) => a + v.size, 0) > 95000000)
        throw Error('上传包最多 95 MB')
      const skipped = []
      const pkg =
        e.target === el.folder
          ? zip(
              new Map(
                await Promise.all(
                  files
                    .filter((v) => {
                      const path = v.webkitRelativePath
                        .split('/')
                        .slice(1)
                        .join('/')
                      if (!excludedPath(path)) return true
                      if (skipped.length < 12) skipped.push(path)
                      return false
                    })
                    .map(async (v) => [
                      v.webkitRelativePath.split('/').slice(1).join('/'),
                      new Uint8Array(await v.arrayBuffer()),
                    ]),
                ),
              ),
            )
          : files[0]
      const pack = await scan(pkg)
      excluded = [...skipped, ...pack.skipped]
      map = pack.map
      entry = pack.entry
      dirty = true
      show(entry)
      await inspect()
    } catch (err) {
      warning.textContent = err.message
    }
  }
  async function save(test) {
    if (!ready) throw Error('文件尚未加载完成')
    if (!entry) throw Error('请保留至少一个 HTML 入口')
    const { pack, meta } = await inspect()
    if (
      !test &&
      (meta.missing.length ||
        meta.external.length ||
        meta.caseMismatch.length) &&
      !confirm('存在路径不符、资源缺失或外部依赖，请先确认预览效果。继续保存？')
    )
      return
    let pkg = x.pkg
    if (dirty || test) {
      pkg = await upload(
        pack.blob,
        {
          folder: '网页包',
          name: (el.slug.value || 'preview') + '.esweb',
          days: test ? 1 : 0,
        },
        (n) => (status.textContent = '上传中 ' + n + '%'),
      )
      await api('admin/package', { id: pkg, index: pack.index, entry })
    }
    if (test) {
      const { token } = await api('admin/preview?id=' + pkg)
      status.innerHTML =
        open(origin + 'preview-' + pkg + '~' + token + '/', '新窗口查看预览') +
        ' 预览包一天后自动清理'
      return
    }
    const data = Object.fromEntries(new FormData(f))
    for (const k of ['folder', 'package', 'poster', 'path']) delete data[k]
    if (el.poster.files[0]) {
      if (!confirm('封面图片将公开在资源库，是否继续？')) return
      data.cover =
        location.origin +
        fileUrl(
          await upload(el.poster.files[0], {
            folder: '网页封面',
            access: 'public',
          }),
        )
    }
    for (const k of ['start', 'end']) data[k] = Date.parse(data[k]) || 0
    await api('admin/web', {
      ...data,
      listed: el.listed.checked,
      entry,
      pkg,
      rev: x.rev || 0,
    })
    delete sessionStorage[draftKey]
    sheet.close()
    await webAdmin()
    toast('网页已保存')
  }
  bind(f, async (k) => {
    if (k === 'preview') return save(true)
    if (k === 'inspect') return inspect()
    if (k === 'recover') {
      if (!sessionStorage[draftKey]) throw Error('没有本机编辑记录')
      const [name, text] = JSON.parse(sessionStorage[draftKey])
      map.set(name, enc(text))
      show(name)
      dirty = true
      return
    }
    if (k === 'remove') {
      if (map.size < 2 || !confirm('从本次编辑中移除文件？')) return
      map.delete(active)
      show(map.keys().next().value)
      dirty = true
      return
    }
    const name = prompt(
      '相对路径，例如 css/main.css',
      k === 'rename' ? active : '',
    )
    if (!name) return
    if (map.has(name) || /(^|\/)\.|^\/|\\|[?#]|\/$/.test(name))
      throw Error('路径无效或已存在')
    map.set(name, k === 'rename' ? map.get(active) : enc(''))
    if (k === 'rename') {
      map.delete(active)
      if (entry === active) entry = name
    }
    dirty = true
    show(name)
  })
  f.onsubmit = async (e) => {
    e.preventDefault()
    e.stopPropagation()
    const btn = $('[type=submit]', f)
    btn.disabled = true
    try {
      await save(false)
    } catch (err) {
      warning.textContent = err.message
    } finally {
      btn.disabled = false
    }
  }
  try {
    if (x.pkg) {
      status.textContent = '正在读取原始文件…'
      map = await source(x.pkg)
      status.textContent = ''
    }
    ready = true
    show(entry)
  } catch (err) {
    warning.textContent = err.message
  }
}
