import {
  $,
  $$,
  S,
  esc,
  icon,
  link,
  btn,
  api,
  modal,
  sheet,
  htmlForm,
  field,
  select,
  toast,
  download,
  fileUrl,
  size,
  date,
  glyphs,
} from './ui.js'
import { upload, compress } from './importer.js'
Object.assign(glyphs, {
  grid: 'M3 3h7v7H3ZM14 3h7v7h-7ZM3 14h7v7H3ZM14 14h7v7h-7Z',
  list: 'M3 5h2m4 0h12M3 12h2m4 0h12M3 19h2m4 0h12',
  cloud: 'M6 18a5 5 0 0 1 0-10 7 7 0 0 1 13 2 4 4 0 0 1-1 8H6Z',
  upload: 'M12 16V3m-5 5 5-5 5 5M3 16v5h18v-5',
  time: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2',
  share:
    'M8 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0M21 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0M21 19a3 3 0 1 1-6 0 3 3 0 1 1 6 0M8 11l7-5M8 13l7 5',
  folderPlus: 'M3 6V4h7l2 3h9v13H3ZM12 10v7m-3-3.5h6',
})
const permissions = {
  private: '仅自己',
  public: '公开',
  code: '提取码',
  pending: '上传中',
}
const groups = {
  all: ['cloud', '全部文件'],
  recent: ['time', '最近上传'],
  shared: ['share', '分享中'],
  image: ['photos', '图片'],
  video: ['play', '视频'],
  audio: ['music', '音频'],
  doc: ['blog', '文档'],
  pack: ['games', '压缩包与游戏'],
  other: ['tools', '其他'],
}
const type = (f) =>
  f.mime?.match(/^(image|video|audio)\//)?.[1] ||
  (/\.(zip|rar|7z|esgame|es3d|gz|tar)$/i.test(f.name)
    ? 'pack'
    : /\.(pdf|docx?|xlsx?|pptx?|txt|md|csv)$/i.test(f.name)
      ? 'doc'
      : 'other')
const media = (f) => ['image', 'audio', 'video'].includes(type(f))
const b = (action, content, title, cls = '') =>
  `<button type="button" data-drive="${esc(action)}" class="${cls}" aria-label="${esc(title)}" title="${esc(title)}">${content}</button>`
const dl = (f) =>
  `<a href="${fileUrl(f.id)}?download=1" title="下载" aria-label="下载 ${esc(f.name)}" data-dl="${esc(f.id)}" download>${icon('files')}</a>`
const history = () => {
  try {
    return JSON.parse(localStorage.esDownloads || '[]')
  } catch {
    return []
  }
}
function remember(f) {
  try {
    localStorage.esDownloads = JSON.stringify(
      [
        {
          id: f.id,
          name: f.name,
          bytes: f.bytes,
          time: Date.now(),
          code: f.access === 'code',
        },
        ...history().filter((x) => x.id !== f.id),
      ].slice(0, 60),
    )
  } catch {}
}
export function downloadLog() {
  const log = history()
  modal(
    '下载记录',
    `<div class="stack"><small>仅本机记录发起时间，实际进度和完成状态请查看浏览器下载列表。</small>${log.map((f) => `<div class="logrow"><div><b>${esc(f.name)}</b><small>${size(f.bytes)} · ${new Date(f.time).toLocaleString('zh-CN')}</small></div>${f.code ? link('receive/' + f.id, '重新提取', 'soft') : dl(f)}</div>`).join('') || '<p class="empty">还没有下载记录</p>'}${log.length ? b('clear', '清空本机记录', '清空记录', 'soft') : ''}</div>`,
  )
}
document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-dl]')
  if (a) {
    const f =
      S.files?.find((v) => v.id === a.dataset.dl) ||
      history().find((v) => v.id === a.dataset.dl)
    if (f) remember(f)
  }
  if (e.target.closest('[data-drive=clear]')) {
    localStorage.removeItem('esDownloads')
    downloadLog()
  }
  if (e.target.closest('[data-drive=log]')) downloadLog()
})
export async function receive(id, pin, form) {
  const meta = await api('file/' + id + '?authorize=1', { pin })
  remember({ ...meta, id, access: 'code' })
  const url = fileUrl(id) + '?download=1'
  download(url, meta.name)
  form.innerHTML = `<b>${esc(meta.name)}</b><small>${size(meta.bytes)} · 已请求浏览器下载</small><a class="primary" href="${url}" download>再次下载</a>`
}
let undo = []
const state = [{}, {}]
export function drive(data, manage = false) {
  const files = data.files,
    st = state[+manage],
    selected = new Set()
  st.view ||= localStorage.esDriveView === 'grid' ? 'grid' : 'list'
  st.cat ||= 'all'
  st.folder ??= ''
  st.query ??= ''
  st.sort ||= 'new'
  const folders = [
    ...new Set(
      [...(data.folders || []), ...files.map((f) => f.folder)].filter(Boolean),
    ),
  ].sort((a, b) => a.localeCompare(b, 'zh-CN'))
  if (!folders.includes(st.folder)) st.folder = ''
  const root = document.createElement('section')
  root.className = 'disk'
  const cats = Object.keys(groups).filter((k) => manage || k !== 'shared')
  root.innerHTML = `<aside><div class="dbrand">${icon('cloud')}${manage ? '我的云盘' : '公开资源'}</div>${cats.map((k) => b('cat:' + k, icon(groups[k][0]) + groups[k][1], groups[k][1])).join('')}${manage ? `<div class="capacity"><b>${size(data.used)}</b> / 9.5 GB<div class="bar"><i style="width:${(100 * data.used) / data.cap}%"></i></div>${data.used >= 8e9 ? '空间即将用满' : '已用 ' + ((100 * data.used) / data.cap).toFixed(1) + '%'}</div>` : ''}</aside>
 <div class="diskmain"><div class="dtop">${manage ? b('upload', icon('upload') + '上传', '上传文件', 'primary') + b('new', icon('folderPlus') + '新建文件夹', '新建文件夹', 'soft') : link('drop', icon('files') + '提取文件', 'primary') + (S.admin ? link('admin/files', '我的云盘', 'soft') : '')}${b('log', icon('time') + '下载记录', '下载记录', 'logbtn')}<label>${icon('search')}<input type="search" placeholder="搜索文件或文件夹" name="fileQuery" value="${esc(st.query)}"></label></div>
 ${manage && undo.length ? b('undo', '撤销上次整理', '撤销上次整理', 'soft') : ''}<div class="dpath"><div id="trail"></div><select aria-label="排序"><option value="new">最新上传</option><option value="name">名称排序</option><option value="big">体积从大到小</option><option value="popular">下载最多</option></select>${['list', 'grid'].map((v, i) => b('view:' + v, icon(v), i ? '网格' : '列表')).join('')}</div>
 <div id="dirs"></div><div id="batch"></div><div id="filelist"></div></div>`
  const get = (s) => $(s, root)
  let visible = []
  function batch() {
    get('#batch').innerHTML =
      manage && visible.length
        ? `<label><input type="checkbox" aria-label="全选" ${selected.size === visible.length ? 'checked' : ''}>${selected.size ? '已选 ' + selected.size + ' 项' : '全选'}</label>${selected.size ? b('organize', '整理', '预览整理', 'soft') + b('move', '移动到…', '批量移动', 'soft') + b('cancel', '取消', '取消选择') : ''}<small>${visible.length} 个文件</small>`
        : ''
  }
  function show() {
    selected.clear()
    const q = st.query.trim().toLowerCase()
    for (const el of $$('[data-drive]', root))
      el.classList.toggle(
        'on',
        ['cat:' + st.cat, 'view:' + st.view].includes(el.dataset.drive),
      )
    get('#trail').innerHTML =
      b('root', groups[st.cat][1], groups[st.cat][1]) +
      (st.folder ? icon('right') + esc(st.folder) : '')
    const match = (f) =>
      (!st.folder || f.folder === st.folder) &&
      (st.cat === 'all' ||
        (st.cat === 'recent'
          ? f.created > Date.now() - 7 * 864e5
          : st.cat === 'shared'
            ? ['public', 'code'].includes(f.access)
            : type(f) === st.cat)) &&
      (f.name + ' ' + (f.folder || '')).toLowerCase().includes(q)
    visible = files
      .filter(match)
      .sort((a, b) =>
        st.sort === 'name'
          ? a.name.localeCompare(b.name, 'zh-CN', { numeric: true })
          : st.sort === 'big'
            ? b.bytes - a.bytes
            : st.sort === 'popular'
              ? b.downloads - a.downloads
              : b.created - a.created,
      )
    get('#dirs').innerHTML =
      !st.folder && st.cat === 'all'
        ? folders
            .filter((x) => x.toLowerCase().includes(q))
            .map((x) =>
              b(
                'folder:' + folders.indexOf(x),
                `<i></i><span>${esc(x)}<small>${files.filter((f) => f.folder === x).length} 项</small></span>`,
                x,
              ),
            )
            .join('')
        : ''
    batch()
    const list = get('#filelist')
    list.dataset.view = st.view
    list.innerHTML =
      visible
        .map((f) => {
          const k = type(f),
            expired = f.expiry && f.expiry <= Date.now(),
            act = media(f) ? 'view:' : 'info:'
          const pic =
            k === 'image' && !expired
              ? `<img loading="lazy" src="${fileUrl(f.id)}" alt="">`
              : icon(groups[k][0])
          return `<div class="fileline file-${k}">${manage ? `<input aria-label="选择 ${esc(f.name)}" type="checkbox" value="${f.id}">` : ''}${btn(act + f.id, `<i>${pic}</i><span>${esc(f.name)}<small>${esc(f.folder || '根目录')} · ${size(f.bytes)}</small></span>`, 'fileopen', f.name)}<span class="dmeta">${manage ? `<em class="perm-${f.access}">${expired ? '已过期' : permissions[f.access]}</em>` : f.downloads + ' 次下载'}<small>${date(f.created)}</small></span><div class="dactions">${!expired && f.access !== 'private' && f.access !== 'pending' ? btn('sharefile:' + f.id, icon('share'), '', '分享') : ''}${expired ? '' : dl(f)}${manage ? btn('editfile:' + f.id, icon('more'), '', '管理文件') : ''}</div></div>`
        })
        .join('') ||
      `<div class="dempty">${icon(q ? 'search' : 'works')}<b>${q ? '没有匹配的文件' : st.folder ? '文件夹是空的' : '这里还没有文件'}</b>${manage && !q ? '点击上传，或把文件拖到这里' : b('reset', '查看全部文件', '清除筛选', 'soft')}${manage && st.folder && !q && !files.some((f) => f.folder === st.folder) ? b('remove', '删除空文件夹', '删除空文件夹', 'soft') : ''}</div>`
  }
  get('select').value = st.sort
  get('select').onchange = (e) => {
    st.sort = e.target.value
    show()
  }
  get('[name=fileQuery]').oninput = (e) => {
    st.query = e.target.value
    show()
  }
  root.onchange = (e) => {
    if (e.target.type !== 'checkbox') return
    const all = e.target.closest('#batch')
    for (const el of $$('#filelist input', root)) {
      if (all) el.checked = e.target.checked
      el.checked ? selected.add(el.value) : selected.delete(el.value)
    }
    batch()
  }
  const reset = () => {
    st.cat = 'all'
    st.folder = ''
    st.query = ''
    get('[name=fileQuery]').value = ''
  }
  function form(title, fields, label, done) {
    modal(title, htmlForm('driveLocal', fields, label))
    const form = $('form', sheet)
    form.onsubmit = async (e) => {
      e.preventDefault()
      e.stopPropagation()
      const submit = $('[type=submit]', form)
      submit.disabled = true
      try {
        await done(Object.fromEntries(new FormData(form)), form)
        if (form.isConnected && sheet.open) sheet.close()
      } catch (err) {
        let p =
          $('.warning', form) || form.appendChild(document.createElement('p'))
        p.className = 'warning'
        p.textContent = err.message
      } finally {
        submit.disabled = false
      }
    }
    return form
  }
  const refresh = async (message) => {
    const d = await api('admin/dashboard')
    Object.assign(data, d)
    S.files = d.files
    root.replaceWith(drive(data, true))
    toast(message)
  }
  const places = `<datalist id="destinations">${folders.map((x) => `<option value="${esc(x)}">`).join('')}</datalist>`
  const destination = () =>
    field(
      '文件夹',
      'folder',
      st.folder || '中转',
      'text',
      'list="destinations" maxlength=40',
    ) + places
  function startUpload(dropped) {
    const f = form(
      '上传文件',
      `<label class="dropzone">${icon('upload')}选择文件 · 支持多选<input type="file" name="files" multiple required></label><small>每个文件最多 95 MB</small>` +
        destination() +
        select('访问权限', 'access', 'private', {
          private: '仅自己',
          code: '提取码分享',
          public: '公开资源库',
        }) +
        field('提取码', 'pin', '', 'text', 'placeholder="6–32 位英文或数字"') +
        select('有效期', 'days', '0', {
          0: '长期保留',
          1: '1 天',
          7: '7 天',
          30: '30 天',
        }) +
        '<label><input type="checkbox" name="compress"> 将照片压缩为 WebP</label><div class="queue"></div>',
      '开始上传',
      async (d, form) => {
        const failures = []
        for (const [i, file] of Array.from(
          form.elements.files.files,
        ).entries()) {
          const row = $$('.queue div', form)[i]
          if (row.dataset.done) continue
          try {
            const a =
              d.compress && /^image\/(jpeg|png|webp)$/.test(file.type)
                ? await compress(file, 2560, 86, 'webp')
                : file
            await upload(
              a,
              d,
              (n) => (row.textContent = file.name + ' · ' + n + '%'),
            )
            row.dataset.done = 1
            row.textContent = file.name + ' · 已上传'
          } catch (e) {
            failures.push(file.name)
            row.textContent = file.name + ' · ' + e.message
          }
        }
        reset()
        st.folder = d.folder.trim()
        if (root.isConnected && !failures.length)
          await refresh(
            '上传成功 ' +
              (form.elements.files.files.length - failures.length) +
              ' 项',
          )
        if (failures.length) {
          sheet.addEventListener(
            'close',
            () => {
              if (root.isConnected)
                refresh('列表已更新').catch((e) => toast(e.message))
            },
            { once: true },
          )
          throw Error('有 ' + failures.length + ' 项失败，重试只上传未完成项')
        }
      },
    )
    const update = () => {
      $('[name=pin]', f).closest('label').hidden =
        f.elements.access.value !== 'code'
      $('[name=pin]', f).required = f.elements.access.value === 'code'
    }
    f.elements.access.onchange = update
    update()
    const file = f.elements.files
    file.onchange = () =>
      ($('.queue', f).innerHTML = Array.from(
        file.files,
        (x) => '<div>' + esc(x.name) + ' · ' + size(x.size) + '</div>',
      ).join(''))
    if (dropped) {
      file.files = dropped
      file.onchange()
    }
  }
  root.onclick = async (e) => {
    const event = e.target.closest('[data-drive]')?.dataset.drive
    if (!event) return
    const [a, v] = event.split(':')
    if (a === 'view') {
      st.view = v
      localStorage.esDriveView = v
    } else if (a === 'folder') {
      st.folder = folders[Number(v)]
      st.query = ''
      get('[name=fileQuery]').value = ''
    } else if (a === 'cat') {
      reset()
      st.cat = v
    } else if (a === 'root' || a === 'reset') reset()
    else if (a === 'cancel') {
    } else if (!manage) return
    else if (a === 'upload') return startUpload()
    else if (a === 'new')
      return form(
        '新建文件夹',
        field('名称', 'folder', '', 'text', 'required maxlength=40'),
        '创建',
        async (d) => {
          if (folders.includes(d.folder.trim())) throw Error('已有同名文件夹')
          await api('admin/folders', d)
          reset()
          await refresh('已创建')
        },
      )
    else if (a === 'remove')
      return form('删除空文件夹', esc(st.folder), '确定删除', async () => {
        await api('admin/folders', { folder: st.folder, remove: true })
        reset()
        await refresh('已删除空文件夹')
      })
    else if (a === 'organize' || a === 'undo') {
      const back = a === 'undo'
      const changes = back
        ? undo
        : visible
            .filter((f) => selected.has(f.id))
            .map((f) => ({
              id: f.id,
              name: f.name,
              folder: f.folder || '',
              access: f.access,
              next: f.name,
              to: groups[type(f)][1],
            }))
      if (changes.length > 100) return toast('每次最多整理 100 项')
      const body = changes
        .map(
          (c, i) =>
            `<div class="box stack"><label><input type="checkbox" name="include${i}" checked> ${esc(c.folder || '根目录')} / ${esc(c.name)} · ${permissions[c.access]}</label>${field('新名称', 'next' + i, c.next, 'text', 'maxlength=160') + field('移到', 'to' + i, c.to, 'text', 'maxlength=40 list="destinations"')}</div>`,
        )
        .join('')
      return form(
        back ? '撤销整理' : '按文件类型整理',
        '<small>本机按格式建议目录，不读取文件内容。权限和原有链接保持不变。已修改的项目将跳过。</small>' +
          places +
          body,
        '确认移动',
        async (d) => {
          const entries = changes
            .map((c, i) =>
              d['include' + i]
                ? { ...c, next: d['next' + i], to: d['to' + i] }
                : null,
            )
            .filter(Boolean)
          if (!entries.length) throw Error('请至少选择一个文件')
          const { ok } = await api('admin/organize', { changes: entries })
          const done = entries.filter((_, i) => ok[i])
          undo = back
            ? []
            : done.map((c) => ({
                ...c,
                name: c.next.trim(),
                next: c.name,
                folder: c.to.trim(),
                to: c.folder,
              }))
          reset()
          await refresh(
            '已处理 ' +
              done.length +
              ' 项，跳过 ' +
              (entries.length - done.length) +
              ' 项',
          )
        },
      )
    } else if (a === 'move')
      return form(
        '移动 ' + selected.size + ' 个文件',
        destination(),
        '移动到这里',
        async (d) => {
          const r = await api('admin/move', {
            ids: [...selected],
            folder: d.folder,
          })
          reset()
          st.folder = d.folder.trim()
          await refresh('已移动 ' + r.count + ' 项')
        },
      )
    else return
    show()
  }
  if (manage) {
    root.ondragover = (e) => {
      e.preventDefault()
      root.classList.add('dropping')
    }
    root.ondragleave = (e) => {
      if (!root.contains(e.relatedTarget)) root.classList.remove('dropping')
    }
    root.ondrop = (e) => {
      e.preventDefault()
      root.classList.remove('dropping')
      if (e.dataTransfer.files.length) startUpload(e.dataTransfer.files)
    }
  }
  show()
  return root
}
export function fileInfo(f) {
  modal(
    f.name,
    `<div class="stack"><b>${esc(f.folder || '根目录')} · ${size(f.bytes)}</b><p>${date(f.created)} 上传　${f.downloads} 次下载</p><small>此格式请下载后查看</small><a class="primary" data-dl="${f.id}" href="${fileUrl(f.id)}?download=1" download>下载文件</a></div>`,
  )
}
