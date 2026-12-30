import {
  S,
  api,
  esc,
  field as f,
  select as sel,
  copy,
  safe,
  $,
  $$,
  toast,
  modal,
  sheet,
  blobDownload,
  size,
  fileUrl,
  merge,
} from './ui.js'
import {
  cfg,
  go,
  button as b,
  listen,
  files,
  check,
  when,
  pair,
  showDate,
  blank,
  nav,
  safeRun,
  wrap40,
} from './edition.js'
import { box, row, form, submit, dashboard, storeSite } from './portal.js'
import { labels } from './signals.js'
export async function report(rows, type, name) {
  if (type === 'pdf') {
    const page = document.createElement('div')
    page.className = 'print40'
    page.innerHTML =
      '<h1>' +
      esc(name) +
      '</h1><table>' +
      rows
        .map(
          (r) =>
            '<tr>' + r.map((x) => '<td>' + esc(x) + '</td>').join('') + '</tr>',
        )
        .join('') +
      '</table>'
    const show = sheet.open
    if (show) sheet.close()
    document.body.append(page)
    try {
      window.print()
    } finally {
      page.remove()
      if (show) sheet.showModal()
    }
    return
  }
  if (type === 'csv')
    return blobDownload(
      new Blob(
        [
          '\ufeff',
          rows
            .map((r) =>
              r
                .map(
                  (x) =>
                    '"' +
                    String(x ?? '')
                      .replace(/^\s*[=+@\-\t\r]/, "'$&")
                      .replaceAll('"', '""') +
                    '"',
                )
                .join(','),
            )
            .join('\r\n'),
        ],
        { type: 'text/csv' },
      ),
      name + '.csv',
    )
  const Excel = (await import('./vendor/book.js')).default,
    book = new Excel.Workbook(),
    ws = book.addWorksheet(name.slice(0, 26))
  ws.addRows(rows)
  ws.views = [{ state: 'frozen', ySplit: 1 }]
  ws.columns.forEach((c) => {
    c.width = 32
    c.alignment = { vertical: 'top', wrapText: true }
  })
  ws.getRow(1).font = { bold: true }
  blobDownload(new Blob([await book.xlsx.writeBuffer()]), name + '.xlsx')
}
const to64 = (v) => {
  let s = ''
  for (let i = 0; i < v.length; i += 24576)
    s += btoa(String.fromCharCode(...v.subarray(i, i + 24576)))
  return s
}
const from64 = (v) => Uint8Array.from(atob(v), (c) => c.charCodeAt(0))
const encode = new TextEncoder()
async function crypt(pass, payload, unlock = false) {
  const salt = unlock
      ? from64(payload.salt)
      : crypto.getRandomValues(new Uint8Array(16)),
    iv = unlock
      ? from64(payload.iv)
      : crypto.getRandomValues(new Uint8Array(12))
  const material = await crypto.subtle.importKey(
    'raw',
    encode.encode(pass),
    'PBKDF2',
    false,
    ['deriveKey'],
  )
  const key = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 600000 },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
  if (unlock)
    return JSON.parse(
      new TextDecoder().decode(
        await crypto.subtle.decrypt(
          { name: 'AES-GCM', iv },
          key,
          from64(payload.content),
        ),
      ),
    )
  return {
    format: 'Eugene.v4',
    salt: to64(salt),
    iv: to64(iv),
    content: to64(
      new Uint8Array(
        await crypto.subtle.encrypt(
          { name: 'AES-GCM', iv },
          key,
          encode.encode(JSON.stringify(payload)),
        ),
      ),
    ),
  }
}
const sets = {
  content: '站点内容与网页记录',
  prefs: '通知与站点偏好',
  apps: '表单、短链接、纪念册与答卷',
  files: '资源库清单',
  comments: '留言与评论',
  stats: '统计',
  records: '账号与邮件事件',
  visits: '访问记录',
  events: '通知记录',
  secrets: '服务配置与已加密的 API 凭据',
}
export async function open(parent, k) {
  return wrap40(parent, async (root) => {
    if (k === 'events40') {
      root.innerHTML =
        nav('pulse', 'mailadmin', 'records') +
        box(
          pair(
            sel('数据集', 'source', 'events', {
              events: '全站事件',
              visits: '访问轨迹',
            }) +
              f('关键词', 'filter', '', 'search') +
              f('起始日期', 'start', '', 'date') +
              f('结束日期', 'end', '', 'date'),
          ) +
            row(
              b('load', '加载更多') +
                b('all', '读取全部') +
                b('csv', 'CSV') +
                b('xlsx', 'Excel') +
                b('pdf', '打印 PDF'),
            ) +
            '<small id="total40"></small>',
        ) +
        '<div class="cards40"></div>'
      const source = $('[name=source]', root),
        cards = $('.cards40', root)
      let items = [],
        filtered = [],
        end = false,
        visits = false
      function draw() {
        const text = $('[name=filter]', root).value.trim().toLowerCase(),
          from = Date.parse($('[name=start]', root).value + 'T00:00:00') || 0,
          to =
            Date.parse($('[name=end]', root).value + 'T23:59:59.999') ||
            Infinity
        filtered = items.filter(
          (x) =>
            x.at >= from &&
            x.at <= to &&
            (JSON.stringify(x) + labels[x.kind]).toLowerCase().includes(text),
        )
        $('#total40').textContent =
          '已读取 ' +
          items.length +
          ' 条 · 匹配 ' +
          filtered.length +
          ' 条 · 导出时自动读取全部匹配记录'
        cards.innerHTML =
          filtered
            .map((x) =>
              box(
                '<small>' +
                  showDate(x.at) +
                  '　' +
                  esc(x.state || '') +
                  '</small><strong>' +
                  esc(labels[x.kind] || x.kind || '访问') +
                  '</strong><div class="copy">' +
                  esc(
                    visits
                      ? [x.path, x.masked, x.seconds + ' 秒', x.actions].join(
                          '\n',
                        )
                      : x.body,
                  ) +
                  '</div>',
              ),
            )
            .join('') || blank('没有符合条件的记录')
      }
      let reading=false
      async function read(all = false) {
        if(reading)return
        reading=true
        source.disabled=true
        try{
        do {
          const a = await api(
            'next/events?skip=' + items.length + (visits ? '&visits=1' : ''),
          )
          items.push(...a)
          end = a.length < 250
        } while (all && !end)
        $('[data-e4=load]', root).hidden = end
        draw()
        }finally{source.disabled=false;reading=false}
      }
      source.onchange = safeRun(() => {
        visits = source.value === 'visits'
        items = []
        return read()
      })
      for (const el of $$('input', root)) el.oninput = draw
      listen(root, async (a) => {
        if(reading)return toast('正在加载记录')
        if(['load','all'].includes(a))return read(a==='all')
        if(!end)await read(true)
        if(!filtered.length)return toast('当前条件没有匹配记录')
        return report(
              [
                [
                  '时间',
                  '类型',
                  '详情',
                  '状态 / 时长',
                  '访客标识 / 来源',
                  '轨迹',
                ],
                ...filtered.map((x) => [
                  showDate(x.at),
                  labels[x.kind] || x.kind,
                  x.body || x.path,
                  x.state || x.seconds,
                  x.visit || x.masked,
                  x.actions,
                ]),
              ],
              a,
              visits ? '访客记录' : '事件记录',
            )},
      )
      return read()
    }
    if (k === 'export40') {
      const { data, rev } = await api('next/maintenance'),
        x = data || {}
      root.innerHTML =
        nav('backup', 'admin/system', 'diagnose') +
        box(
          '<h2>全站维护</h2><small>生效期间访客只能看到首屏和维护说明。管理员仍可以登录。</small>' +
            form(
              check('live', '开启或预约维护', x.live) +
                f('标题', 'title', x.title || '网站维护中') +
                f(
                  '说明',
                  'text',
                  x.text || '正在更新网站，感谢耐心等待。',
                  'area',
                ) +
                pair(
                  f(
                    '开始 · 默认立即',
                    'start',
                    when(x.start),
                    'datetime-local',
                  ) +
                    f(
                      '恢复 · 留空手动关闭',
                      'end',
                      when(x.end),
                      'datetime-local',
                    ),
                ),
              '保存维护设置',
            ),
        ) +
        box(
          '<h2>选择性加密导出</h2><small>只包含所选数据库记录。文件原件仍在对象存储中，已加密凭据依赖原站的加密环境。请单独保管口令。</small>' +
            form(
              '<div class="pair40">' +
                Object.entries(sets)
                  .map(([k, v]) =>
                    check(
                      k,
                      v,
                      ['content', 'apps', 'prefs', 'files'].includes(k),
                    ),
                  )
                  .join('') +
                '</div>' +
                f(
                  '加密口令 · 至少 12 位',
                  'pass',
                  '',
                  'password',
                  'minlength=12 required autocomplete=new-password',
                ),
              '下载备份',
            ),
        ) +
        box(
          '<h2>检查备份与恢复内容</h2>' +
            form(
              f('备份文件', 'file', '', 'file', 'required accept=.json') +
                f('解密口令', 'pass', '', 'password', 'required'),
              '解密并检查',
            ) +
            '<div id="audit40" class="stack"></div>',
        )
      const [maintenance, backup, restore] = $$('form', root)
      submit(maintenance, async (d) => {
        if (d.live && !confirm('保存后将按指定时间限制全站访问，继续？')) return
        await api('next/maintenance', {
          ...d,
          live: !!d.live,
          start: Date.parse(d.start) || 0,
          end: Date.parse(d.end) || 0,
          rev,
        })
        await open(parent, k)
      })
      submit(backup, async (d) => {
        const hint=$('[role=status]',backup)
        const data = { at: Date.now(), origin: location.origin, entries: {} }
        for (const k of Object.keys(sets).filter((k) => d[k])) {
          const dest = (data.entries[k] = [])
          for (;;) {
            const a = await api('next/backup', { group: k, skip: dest.length })
            dest.push(...a)
            hint.textContent='正在备份 '+sets[k]+' · '+dest.length+' 条'
            if (a.length < 50) break
          }
        }
        if (!Object.keys(data.entries).length) throw Error('请选择至少一项')
        hint.textContent='正在加密备份…'
        blobDownload(
          new Blob([JSON.stringify(await crypt(d.pass, data))], {
            type: 'application/json',
          }),
          'Eugene-' + data.at + '.json',
        )
        backup.elements.pass.value=''
        toast('已导出 '+Object.values(data.entries).reduce((sum,list)=>sum+list.length,0)+' 条记录，文件清单不含文件本体')
      })
      submit(restore, async (d) => {
        const r = await crypt(d.pass, JSON.parse(await d.file.text()), true)
        const view = $('#audit40')
        view.innerHTML =
          '<small>' +
          esc(r.origin) +
          ' · ' +
          showDate(r.at) +
          '</small>' +
          Object.entries(r.entries)
            .map(
              ([n, a]) => '<p>' + esc(sets[n]) + ' · ' + a.length + ' 条</p>',
            )
            .join('')
        const entries = r.entries.content,
          site = entries?.find((v) => v.id === 'site')
        if (!site) return
        const old = JSON.parse(site.data)
        for (const x of old.items)
          if (x.detailId) {
            Object.assign(
              x,
              JSON.parse(entries.find((r) => r.id === x.detailId).data),
            )
            delete x.detailId
          }
        const { site: now } = await dashboard('content'),
          c = merge(now.data)
        const missing = old.items.filter(
          (x) => !c.items.some((t) => t.id === x.id),
        )
        const changed=old.items.filter(x=>c.items.some(y=>y.id===x.id&&(y.title!==x.title||y.body!==x.body||y.version!==x.version)))
        view.insertAdjacentHTML('beforeend','<details><summary>备份差异 · 缺失 '+missing.length+' · 同 ID 内容有变动 '+changed.length+'</summary>'+[...missing,...changed].map(x=>'<p>'+ (missing.includes(x)?'可补回':'仅对照')+' · '+esc(x.title)+' · '+esc(x.version||x.type)+'</p>').join('')+'</details>')
        if (missing.length) {
          view.insertAdjacentHTML(
            'beforeend',
            '<p>可补回 ' +
              missing.length +
              ' 条缺失内容，已存在的项目不会被覆盖。</p>' +
              b('restore', '作为草稿补回'),
          )
          $('button', view).onclick = safeRun(async () => {
            if (!confirm('补回这些草稿？')) return
            await storeSite(now, {
              ...c,
              items: c.items.concat(
                missing.map((x) => ({ ...x, draft: true })),
              ),
            })
            view.textContent = '草稿已补回'
          })
        }
      })
      return
    }
    if (k === 'games40') {
      const { site } = await dashboard('projects')
      const projects = (site.data?.items || []).filter((x) => x.github)
      root.innerHTML =
        nav('load40', 'admin/projects', 'projects') +
        '<small>访客可在项目页选择原站或本站代理。这里可以提前转存附件。</small>' +
        projects
          .map((x) =>
            box(
              '<h2>' +
                esc(x.title) +
                '</h2>' +
                x.github.releases
                  .flatMap((r) => r.assets)
                  .map(
                    (v) =>
                      '<button class="soft" data-url="' +
                      esc(v.url) +
                      '">' +
                      esc(v.name) +
                      ' · ' +
                      size(v.bytes) +
                      '</button>',
                  )
                  .join(''),
            ),
          )
          .join('')
      for (const btn of $$('[data-url]', root))
        btn.onclick = safeRun(async () => {
          await api('next/load', {
            op: 'add',
            url: btn.dataset.url,
            access: 'private',
            folder: '项目库',
          })
          location.hash = 'load40'
        })
      return
    }
    root.innerHTML =
      nav('storage', 'admin/files', 'games40') +
      box(
        '<h2>添加离线任务</h2><small>每行一个 HTTPS 文件直链，单文件最大 2 GB。超过 8 MiB 的文件需要来源支持分片。关闭页面后由站点定时任务接续。</small>' +
          form(
            f('文件地址', 'url', '', 'area', 'required') +
              pair(
                f('保存到', 'folder', '离线下载') +
                  f('单个任务重命名', 'name') +f('定时开始 · 留空立即加入','start5','','datetime-local')+
                  sel('可见范围', 'access', 'private', {
                    private: '仅管理员',
                    public: '公开下载',
                  }),
              ),
            '加入队列',
          ),
      ) +
      box(
        '<h2>外链封面</h2><small>发布时自动转存。历史内容可以单独检查。</small>' +
          row(b('scan', '查找历史外链')) +
          '<div id="covers40" class="stack"></div>',
      ) +
      b('report5','导出任务记录')+'<div class="cards40"></div>'
    let rows = []
    const listing = async () => {
      rows = await api('next/load')
      $('.cards40', root).innerHTML =
        rows
          .map((x, i) =>
            box(
              '<small>' +
                showDate(x.at) +
                ' · ' +
                esc(new URL(x.url).hostname) +
                '</small><b>' +
                esc(x.name) +
                '</b><progress value="' +
                x.offset +
                '" max="' +
                (x.bytes || 1) +
                '"></progress><small>' +
                esc(
                  {
                    queue: '排队或下载中',
                    failed: '失败',
                    paused: '已暂停',
                    done: '已入库',
                    cancelled: '已取消',
                  }[x.state],
                ) +
                ' · ' +
                size(x.offset) +
                ' / ' +
                (x.bytes ? size(x.bytes) : '—') +
                ' · ' +
                esc(x.folder||'离线下载')+' · '+(x.access==='public'?'公开':'私有')+
                (x.bytes?' · '+Math.floor(x.offset*100/x.bytes)+'%':'')+
                (x.speed&&x.state==='queue'?' · 最近分片 '+size(x.speed)+'/秒'+(x.bytes>x.offset?' · 预计 '+Math.ceil((x.bytes-x.offset)/x.speed)+' 秒':''):'')+
                (x.start5>Date.now()?' · 等待 '+showDate(x.start5):'')+
                (x.speeds?.length?'<span class="curve5" aria-label="最近分片速度">'+x.speeds.map(n=>'<i style="height:'+Math.round(30*n/Math.max(...x.speeds,1))+'px"></i>').join('')+'</span>':'')+
                (x.note?' · '+esc(x.note):'') +
                '</small>' +
                row(
                  x.state === 'done'
                    ? '<a class="soft" download href="' +
                        fileUrl(x.id) +
                        '?download=1">保存文件</a>' +
                        b('copy:' + i, '复制地址')
                    : x.state==='cancelled'?b('resume:'+i,'重新下载'):b(
                        (x.state === 'queue' ? 'pause' : 'resume') + ':' + i,
                        x.state === 'queue' ? '暂停' : '继续',
                      ) + b('cancel:' + i, '取消'),
                ),
            ),
          )
          .join('') || blank('暂无任务')
    }
    submit(root, async (d) => {
      await api('next/load', { ...d,start5:Date.parse(d.start5)||0, op: 'add' })
      $('textarea', root).value = ''
      await listing()
    })
    listen(root, async (a, i) => {
      if (a==='report5')return blobDownload(new Blob([JSON.stringify(rows.map(({url,...v})=>({...v,host:new URL(url).host})),null,2)],{type:'application/json'}),'transfers.json')
      if (a === 'copy') return copy(location.origin + fileUrl(rows[i].id))
      if (a === 'scan') {
        const { site } = await dashboard('content'),
          c = merge(site.data),
          view = $('#covers40', root)
        const items = c.items.filter(
          (x) =>
            /^https:\/\//.test(x.cover) &&
            !x.cover.startsWith(location.origin + '/'),
        )
        view.textContent = items.length + ' 张外部封面'
        if (items.length) {
          view.innerHTML +=
            items.map((x) => check('key40', x.title, true)).join('') +
            b('migrate', '转存已选')
          $('button', view).onclick = safeRun(async () => {
            for (const [i, el] of $$('input', view).entries())
              if (el.checked) {
                const x = items[i]
                try {
                  x.cover = (
                    await api('next/load', { op: 'mirror', url: x.cover })
                  ).path
                  el.disabled = true
                } catch {
                  el.checked = false
                  el.parentNode.append(' · 暂未转存')
                }
              }
            await storeSite(site, c)
            toast('已保存可用封面')
          })
        }
        return
      }
      if (a === 'migrate') return
      await api('next/load', { op: a, id: rows[i].id })
      await listing()
    })
    await listing()
    async function poll() {
      if (!root.isConnected || S.page !== 'load40') return
      try {
        if (rows.some((x) => x.state === 'queue')) {
          await api('next/load', { op: 'pump' })
          await listing()
        }
      } finally {
        if (root.isConnected) setTimeout(() => safeRun(poll)(), 3500)
      }
    }
    setTimeout(() => safeRun(poll)(), 2500)
  })
}
