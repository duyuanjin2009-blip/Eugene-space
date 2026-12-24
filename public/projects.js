import { writing } from './assistant.js'
import {
  $,
  $$,
  S,
  esc,
  link,
  btn,
  api,
  modal,
  sheet,
  field,
  select,
  icon,
  size,
  date,
  fileUrl,
  external,
  safe,
  list,
  toast,
  copy,
} from './ui.js'
const kinds = [
  '桌面软件',
  '移动应用',
  '固件',
  '硬件与模型',
  '命令行工具',
  '库与 SDK',
  '网页应用',
  '服务端',
  '游戏',
  '数据与文档',
  '其他',
]
const opts = (items) => Object.fromEntries(items.map((v) => [v, v]))
const facts = (g) =>
  [
    g.language,
    g.license && g.license !== 'NOASSERTION' ? g.license : '',
    g.stars != null ? '★ ' + g.stars : '',
    ...(g.topics || []).slice(0, 4),
  ]
    .filter(Boolean)
    .join('  ·  ')
const meta = (a) =>
  [a.kind, a.platform, a.version].filter(Boolean).join('  ·  ')
function guess(g) {
  const hints = [
    ...g.rootFiles,
    ...g.topics,
    ...g.releases.flatMap((r) => r.assets.map((f) => f.name)),
  ].join(' ')
  return (
    [
      /\.apk\b|\.aab\b|android|ios\b/i,
      /\.ino\b|platformio|\.uf2\b|esp32|firmware/i,
      /\.stl\b|\.step\b|\.kicad|gerber/i,
      /\.exe\b|\.dmg\b|\.msi\b|\.appimage\b|\.sln\b/i,
      /\bcli\b/i,
      /\bsdk\b|library/i,
      /index\.html|vite\.config/i,
    ]
      .map((r, i) => (r.test(hints) ? [1, 2, 3, 0, 4, 5, 6][i] : null))
      .map((i) => kinds[i])
      .find(Boolean) || '其他'
  )
}
const repoUrl = (g) => 'https://github.com/' + g.repo
const downloadRow = (f) =>
  `<div class="asset"><div><b>${esc(f.name)}</b><small>${f.bytes ? size(f.bytes) : ''} ${esc(f.digest)}</small></div>${external(f.url, '下载')}</div>`
export function details(a) {
  const g = a.github || {},
    rels = g.releases || [],
    picked = rels.find((r) => r.tag === a.version)
  const release = (r) =>
    `<div class="stack"><small>${r.pre ? '预发行版' : '正式版'}　${date(r.date)}</small><p class="copy">${esc(r.notes)}</p>${r.assets.map(downloadRow).join('') || '<small>没有附加安装包</small>'}<div class="flow">${external(r.link, r.total > r.assets.length ? '查看全部 ' + r.total + ' 个附件' : '在 GitHub 查看版本')}${external(repoUrl(g) + '/archive/refs/tags/' + encodeURIComponent(r.tag) + '.zip', '源码 ZIP')}</div></div>`
  return `<div class="stack project"><section class="box stack"><div class="spread"><strong>${esc(meta(a))}</strong>${btn('share', '分享', 'soft')}</div><small>${esc(facts(g))}</small><p class="copy">${esc(a.body || a.subtitle)}</p><div class="flow">${g.repo ? external(repoUrl(g), 'GitHub 仓库') + external(repoUrl(g) + '/archive/refs/heads/' + encodeURIComponent(g.branch) + '.zip', '分支源码') : ''}${external(a.url, '打开演示')}${btn('ask', '✦ 问问这个项目', 'soft')}</div></section>
 ${a.attachments?.length ? '<section class="box stack"><h2>站内发布</h2>' + a.attachments.map(downloadRow).join('') + '</section>' : ''}
 ${picked ? '<section class="box stack"><h2>' + esc(picked.tag) + '</h2>' + release(picked) + '</section>' : ''}
 ${rels
   .filter((r) => r !== picked)
   .map(
     (r) =>
       '<details class="box"><summary>' +
       esc(r.tag) +
       (r.pre ? ' · 预发行' : '') +
       '</summary>' +
       release(r) +
       '</details>',
   )
   .join('')}
 ${g.repo ? '<section class="box stack"><small>同步于 ' + date(g.checked) + ' · ' + esc(g.repo) + ' / ' + esc(g.branch) + '</small>' + (!rels.length ? '<p>仓库暂无公开发行版，可查看源码。</p>' : '') + (g.readme ? '<details><summary>README 摘录</summary><p class="copy">' + esc(g.readme) + '</p></details>' : '') + '<details><summary>仓库根目录</summary><p class="copy">' + esc(g.rootFiles.join('\n')) + '</p></details><button type="button" class="soft" id="clone">复制 Git 克隆命令</button></section>' : ''}</div>`
}
export function projects(wrap) {
  const items = list('projects')
  wrap(
    '项目库',
    `<div class="stack project"><div class="box stack"><div class="spread"><h2>${icon('github')}　软件、硬件与源码</h2>${S.admin ? link('admin/projects', '管理项目', 'primary') : ''}</div><div class="flow"><input type="search" class="entry" id="projSearch" placeholder="项目名称、平台、语言或版本">${select('类型', 'category', '', { '': '全部类型', ...opts([...new Set(items.map((a) => a.kind))]) })}${select('排序', 'sort', 'date', { date: '最近更新', name: '按名称', stars: 'GitHub 星标' })}</div></div><div class="grid" id="projectList"></div></div>`,
  )
  const update = () => {
    const text = $('#projSearch').value.trim().toLowerCase(),
      kind = $('[name=category]').value,
      sort = $('[name=sort]').value
    const filtered = items
      .filter(
        (a) =>
          (!kind || kind === a.kind) &&
          [a.title, a.subtitle, a.github?.repo, meta(a), facts(a.github || {})]
            .join(' ')
            .toLowerCase()
            .includes(text),
      )
      .sort((a, b) =>
        sort === 'name'
          ? a.title.localeCompare(b.title, 'zh-CN')
          : sort === 'stars'
            ? (b.github?.stars || 0) - (a.github?.stars || 0)
            : b.updated - a.updated,
      )
    $('#projectList').innerHTML =
      filtered
        .map((a) =>
          link(
            'item/' + a.id,
            `<div class="spread"><b>${esc(a.title)}</b>${icon(a.github ? 'github' : 'works')}</div><small>${esc(meta(a))}</small><p>${esc(a.subtitle)}</p><small>${esc(facts(a.github || {}))}</small>`,
            'box stack',
          ),
        )
        .join('') ||
      (items.length
        ? '<p>没有符合筛选的项目</p>'
        : '<div class="box stack"><h2>还没有公开项目</h2><p>项目发布后会在这里展示版本说明、源码和安装包。</p>' +
          link('works', '浏览作品集', 'soft') +
          '</div>')
  }
  $('#projSearch').oninput =
    $('[name=category]').onchange =
    $('[name=sort]').onchange =
      update
  update()
}
export function setupClone(a) {
  if ($('#clone'))
    $('#clone').onclick = () => copy('git clone ' + repoUrl(a.github) + '.git')
}
export function projectEditor(a, files, done) {
  let g = a.github || null
  const local = files.filter(
    (f) =>
      f.access === 'public' &&
      (!f.expiry || f.expiry > Date.now()) &&
      !/\.es(game|3d)$/.test(f.name),
  )
  modal(
    a.id ? '编辑项目' : '新建项目',
    `<form id="projectEdit" class="project stack"><section class="box stack">${field('公开 GitHub 仓库（选填）', 'repo', g?.repo, 'text', 'placeholder="owner/repo 或 GitHub 网址"')}<button class="soft" type="button" id="pull">${icon('github')} ${g ? '检查更新' : '拉取项目'}</button><small>仅拉取公开资料。主站代码和部署不会改变。</small><div id="repoPreview"></div></section>
 ${field('项目名称', 'title', a.title, 'text', 'required maxlength=90')}<div class="split">${select('类型', 'kind', a.kind || '其他', opts(kinds))}${field('系统、架构或适用板型', 'platform', a.platform, 'text', 'placeholder="例如 Windows x64"')}</div>
 ${field('版本（可手填或选择发行版）', 'version', a.version, 'text', 'list="versions"')}<datalist id="versions"></datalist>${field('一句话简介', 'subtitle', a.subtitle)}${field('安装、使用说明和注意事项', 'body', a.body, 'area')}${field('在线演示地址（可选）', 'url', a.url)}
 <div class="stack"><strong>附加下载</strong><small>仅使用已公开文件或 HTTPS 链接。每种系统或型号可单独命名。</small><div id="attachments" class="stack"></div>${select('从网盘选择', 'local', '', { '': '请选择公开文件', ...Object.fromEntries(local.map((f) => [f.id, f.name + ' · ' + size(f.bytes)])) })}<button type="button" class="soft" id="attach">添加其他下载地址</button></div>
 <p class="warning" role="alert"></p><button class="primary" type="submit">${a.id && !a.draft ? '确认更新公开项目' : '保存草稿'}</button></form>`,
    'wide',
  )
  const form = $('#projectEdit'),
    v = form.elements,
    msg = $('[role=alert]', form)
  writing(form)
  const add = (f = {}) => {
    const el = document.createElement('div')
    el.className = 'box stack'
    el.innerHTML =
      field(
        '文件名与适用平台',
        'label',
        f.name,
        'text',
        'required maxlength=160',
      ) +
      field('文件地址', 'asset', f.url, 'text', 'required') +
      '<button class="soft" type="button">移除此项</button>'
    $('button', el).onclick = () => el.remove()
    $('#attachments').append(el)
  }
  for (const f of a.attachments || []) add(f)
  $('#attach').onclick = () => add()
  v.local.onchange = () => {
    const f = local.find((i) => i.id === v.local.value)
    if (f) add({ name: f.name, url: fileUrl(f.id) + '?download=1' })
    v.local.value = ''
  }
  function preview() {
    if (!g) return
    $('#versions').innerHTML = g.releases
      .map((r) => '<option value="' + esc(r.tag) + '"></option>')
      .join('')
    $('#repoPreview').innerHTML =
      `<div class="stack"><b>${esc(g.repo)}</b><small>${esc(facts(g))}</small><p>${esc(g.description)}</p><div class="flow">${g.releases.map((r, i) => '<button class="soft" type="button" data-tag="' + i + '">' + esc(r.tag) + (r.pre ? ' 预发行' : '') + ' · ' + r.total + ' 个附件</button>').join('') || '无发行版'}</div><details><summary>核对将保存的仓库资料</summary><p class="copy">${esc([g.readme, ...g.releases.map((r) => r.tag + '\n' + r.notes + '\n' + r.assets.map((f) => f.name).join('\n'))].join('\n'))}</p></details></div>`
    $('#repoPreview').onclick = (e) => {
      const i = e.target.closest('[data-tag]')?.dataset.tag
      if (i != null) v.version.value = g.releases[i].tag
    }
  }
  preview()
  $('#pull').onclick = async (e) => {
    const b = e.currentTarget
    b.disabled = true
    v.repo.readOnly = true
    msg.textContent = '正在读取仓库…'
    try {
      const next = await api('admin/github', { repo: v.repo.value })
      if (!form.isConnected) return
      if (
        g &&
        g.repo !== next.repo &&
        !confirm('切换仓库将替换 README 和发行记录，是否继续？')
      ) {
        msg.textContent = '已取消'
        return
      }
      const old = g
      g = next
      v.repo.value = g.repo
      if (!v.title.value) v.title.value = g.repo.split('/')[1]
      if (!v.subtitle.value) v.subtitle.value = g.description
      if (!v.version.value)
        v.version.value = g.releases.find((r) => !r.pre)?.tag || ''
      if (v.kind.value === '其他') v.kind.value = guess(g)
      preview()
      msg.textContent = old
        ? '最新正式版 ' +
          (g.releases.find((r) => !r.pre)?.tag || '暂无') +
          ' · 当前版本 ' +
          (v.version.value || '未设置') +
          '。请核对后保存。'
        : '已读取，请核对分类、版本和附件。'
    } catch (err) {
      msg.textContent = err.message
    } finally {
      v.repo.readOnly = false
      b.disabled = false
    }
  }
  form.onsubmit = async (e) => {
    e.preventDefault()
    e.stopPropagation()
    const b = $('[type=submit]', form)
    b.disabled = true
    try {
      if (v.repo.readOnly || v.repo.value.trim() !== (g?.repo || ''))
        throw Error('请先拉取并核对仓库')
      const attachments = $$('#attachments>.box').map((el) => ({
        name: $('[name=label]', el).value.trim(),
        url: $('[name=asset]', el).value.trim(),
      }))
      if (
        [...attachments.map((f) => f.url), v.url.value].some(
          (url) =>
            url &&
            !/^https:\/\//i.test(url) &&
            !/^\/api\/file\/[a-f0-9-]+\?download=1$/.test(url),
        )
      )
        throw Error('请使用 HTTPS 或网盘的公开下载地址')
      if (attachments.some((f) => !f.name || !f.url))
        throw Error('请补全附件的名称和地址')
      if (!v.title.value.trim()) throw Error('请填写项目名称')
      await done({
        ...a,
        type: 'projects',
        github: g,
        attachments,
        ...Object.fromEntries(
          [
            'title',
            'kind',
            'platform',
            'version',
            'subtitle',
            'body',
            'url',
          ].map((k) => [k, v[k].value.trim()]),
        ),
        updated: Date.now(),
        draft: a.id ? a.draft : true,
        id: a.id || crypto.randomUUID(),
      })
    } catch (err) {
      msg.textContent = err.message
    } finally {
      b.disabled = false
    }
  }
}
