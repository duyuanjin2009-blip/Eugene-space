import {
  $,
  $$,
  S,
  esc,
  api,
  names,
  link,
  field,
  select,
  toast,
  merge,
  date,
  copy,
  safe,
  external,
  fileUrl,
  size,
  blobDownload,
  modal,
  sheet,
  list,
  on,
} from './ui.js'
import {
  b,
  row,
  box,
  bind,
  form,
  submit,
  values,
  saveFile,
  dashboard,
  storeSite,
} from './portal.js'
import { markdown } from './rich.js'
export const tick = (name, text, checked = false) =>
  `<label><input type="checkbox" name="${name}" ${checked ? 'checked' : ''}> ${text}</label>`
export const storageKey = () => (S.admin ? 'owner4' : S.member?'member4:'+S.member.uid:'guest4')
export const option = (items) => Object.fromEntries(items.map((x) => [x, x]))
export async function capture(node, name) {
  const { toBlob } = await import('./vendor/capture.js')
  const blob = await toBlob(node, {
    backgroundColor: getComputedStyle(document.body).backgroundColor,
    pixelRatio: 1.6,
    cacheBust: false,
    style: { maxHeight: 'none', height: 'auto', overflow: 'visible' },
  })
  if (blob) blobDownload(blob, name + '.png')
}
export async function openSection(root, k, id) {
  root.classList.add('space4')
  if (k === 'mine') return (await import('./navigation.js')).personal(root)
  if (k === 'messages' || k === 'rooms')
    return (await import('./conversation.js'))[k](root, id)
  if (k === 'publish' || k === 'posts')
    return (await import('./press.js'))[k](root, id)
  if (k === 'clone') return (await import('./capture.js')).clone(root)
  if (k === 'kits') return (await import('./kits.js')).kits(root,id)
  if (k === 'journal') return notes(root, id)
  if (k === 'cost') return costs(root)
  if (k === 'backup') return backups(root)
}
async function costs(root) {
  const [{ policy: p, series: s,pricePerMail=0 }, info] = await Promise.all([
    api('v4/cost'),
    api('admin/system'),
  ])
  const today = new Date(Date.now() + 28800000),
    month = today.toISOString().slice(0, 7)
  const day = today.toISOString().slice(0, 10),
    daysInMonth = new Date(
      Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + 1, 0),
    ).getUTCDate()
  const sum = (k, when = month) =>
    s
      .filter((x) => x.item === k && x.day.startsWith(when))
      .reduce((n, x) => n + x.n, 0)
  const amount = (n) => '$' + n.toFixed(4) + ' / ¥' + (n * p.rate).toFixed(2)
  const cost = (t) => sum('ai:micro', t) / 1e6,
    used = cost(month)
  const last = new Date(today)
  last.setUTCDate(1)
  last.setUTCMonth(last.getUTCMonth() - 1)
  const card = (title, data, sub = '') =>
    box(
      '<small>' +
        title +
        '</small><h2>' +
        esc(data) +
        '</h2><small>' +
        sub +
        '</small>',
    )
  const max = Math.max(
    1,
    ...s.filter((x) => x.item === 'ai:requests').map((x) => x.n),
  )
  const days = [...new Set(s.map((x) => x.day))]
  const snap = info.snapshot
  const metrics = {
    'ai:requests': 'AI 请求',
    'ai:input': '输入 Token',
    'ai:output': '输出 Token',
    'ai:micro': 'AI 费用（微美元）',
    'mail:sent':'发信成功','mail:failed':'发信失败',
    'room:connect': '房间连接请求',
    'room:bytes': '聊天上传字节',
    'capture:resources': '复刻资源',
    'r2:get': 'R2 读取',
    'r2:put': 'R2 写入',
  }
  root.innerHTML =
    row(
      link('admin/system', '版本与用量', 'soft') +
        link('admin/assistant', '模型和单价', 'soft') +
        b('csv', '导出 CSV') +
        b('excel', '导出 Excel'),
    ) +
    box(
      '<strong>站内估算 · 北京时间</strong><p>按模型配置单价估算 AI 费用，包含估算 Token。账户其他服务未计入，最终以服务商账单为准。</p>' +
        (p.budget > 0
          ? `<progress max="${p.budget}" value="${used}"></progress>月度 AI 预算已用 ${((100 * used) / p.budget).toFixed(1)}%${p.mode !== 'watch' && 100 * used >= p.budget * p.threshold ? '<b class="warning">已达预警线</b>' : ''}`
          : '未设置月度预算 · 不自动停用'),
    ) +
    '<div class="vgrid">' +
    card('本月邮件',sum('mail:sent')+' 封',sum('mail:failed')+' 次失败 · '+(pricePerMail?amount(sum('mail:sent')*pricePerMail):'未配置估算单价')) +
    card('今日 AI', amount(cost(day)), sum('ai:requests', day) + ' 次请求') +
    card(
      '昨日 AI',
      amount(cost(new Date(+today - 86400000).toISOString().slice(0, 10))),
    ) +
    card(
      '本月 AI',
      amount(used),
      sum('ai:input') + ' 输入 / ' + sum('ai:output') + ' 输出',
    ) +
    card('上月 AI', amount(cost(last.toISOString().slice(0, 7)))) +
    card(
      '按当月日均推算',
      amount((used / today.getUTCDate()) * daysInMonth),
      '不含未上报调用',
    ) +
    card('站内文件占用', size(info.used), '不含聊天室附件和独立备份') +
    card(
      '聊天上传 · 本月',
      size(sum('room:bytes')),
      sum('room:connect') + ' 次连接请求',
    ) +
    card('网页资源读取 · 本月', sum('capture:resources') + ' 个') +
    '</div>' +
    box(
      '<h2>Cloudflare 账户采样</h2>' +
        (snap
          ? '采样截止 ' +
            esc(snap.end) +
            '<p>Workers 当日 ' +
            snap.workers +
            ' 次 · R2 月度 A 类 ' +
            snap.A +
            ' / B 类 ' +
            snap.B +
            '</p>'
          : '暂无采样') +
        '<small>D1 行数、CPU、实时连接及 Durable Objects 运行时长未接入。以上站内事件并非计费请求数。</small>' +
        external('https://dash.cloudflare.com/', '查看账户账单'),
    ) +
    box(
      '<h2>费用策略</h2>' +
        form(
          select('模式', 'mode', p.mode, {
            watch: '仅监控',
            warn: '仅预警（默认）',
            budget: '达到预算时暂停新 AI 请求',
            custom: '达到预算时暂停所选请求',
          }) +
            row(
              field(
                '月度 AI 预算 USD · 0 不限',
                'budget',
                p.budget,
                'number',
                'min=0 step=0.01 required',
              ) +
                field(
                  '预警百分比',
                  'threshold',
                  p.threshold,
                  'number',
                  'min=1 max=100 required',
                ) +
                field(
                  '美元兑人民币 · 手动估值',
                  'rate',
                  p.rate,
                  'number',
                  'min=0.01 step=0.01 required',
                ),
            ) +
            row(
              tick('ai', '自定义 · AI', p.ai) +
                tick('clone', '自定义 · 网址读取', p.clone),
            ) +
            '<small>策略只对站内新请求生效，不会修改套餐或中断执行中的任务。预警在此页显示。</small>',
        ),
    ) +
    box(
      '<h2>AI 请求趋势 · 最近 90 天</h2>' +
        days
          .slice(0, 90)
          .map(
            (d) =>
              `<div class="trend4"><span>${d}</span><progress max="${max}" value="${sum('ai:requests', d)}"></progress><span>${sum('ai:requests', d)}</span></div>`,
          )
          .join(''),
    )
  submit(root, async (d) => {
    await api('v4/cost', d)
    await costs(root)
  })
  bind(root, async (a) => {
    const rows = [
      ['日期', ...Object.values(metrics)],
      ...days.map((d) => [d, ...Object.keys(metrics).map((k) => sum(k, d))]),
    ]
    if (a === 'csv')
      saveFile('\ufeff' + rows.map((x) => x.join(',')).join('\n'), 'usage.csv')
    if (a === 'excel') {
      const wb = new (await import('./vendor/book.js')).default.Workbook()
      wb.addWorksheet('用量').addRows(rows)
      blobDownload(new Blob([await wb.xlsx.writeBuffer()]), 'usage.xlsx')
    }
  })
}
async function notes(root, id = '') {
  const entries = (await api('v4/docs')).filter((x) => x.id.startsWith('note-'))
  const key = entries.some((x) => x.id === id)
      ? id
      : 'note-' + crypto.randomUUID(),
    doc = await api('v4/docs/' + key)
  const val = doc.data?.value || {}
  root.innerHTML =
    '<div class="vgrid">' +
    box(
      row(
        link('journal', '＋ 新建', 'soft') + link('vault', '云剪贴板', 'soft'),
      ) +
        entries
          .map((x) =>
            link('journal/' + x.id, esc(x.title) + ' · ' + date(x.at), 'soft'),
          )
          .join(''),
    ) +
    box(
      form(
        field('标题', 'title', doc.data?.title || '', 'text', 'required') +
          field(
            'Markdown 正文 · 仅管理员可见',
            'text',
            val.text,
            'area',
            'rows=10',
          ) +
          field('待办 · 每行一项', 'todo', val.todo, 'area') +
          row(
            b('preview', '预览') +
              b('export', '导出 Markdown') +
              b('delete', '删除'),
          ) +
          '<div id="notesPreview"></div>',
        '保存到云端',
      ),
    ) +
    '</div>'
  const f = $('form', root),
    preview = $('#notesPreview')
  function show() {
    const d = values(f)
    preview.innerHTML =
      '<div></div>' +
      d.todo
        .split('\n')
        .map((s, i) =>
          s
            ? tick('task' + i, esc(s.replace(/^✓ /, '')), s.startsWith('✓ '))
            : '',
        )
        .join('<br>')
    markdown(preview.firstChild, d.text)
  }
  show()
  preview.onchange = (e) => {
    const input = f.elements.todo,
      a = input.value.split('\n'),
      i = +e.target.name.slice(4)
    a[i] = (e.target.checked ? '✓ ' : '') + a[i].replace(/^✓ /, '')
    input.value = a.join('\n')
  }
  submit(root, async (d) => {
    doc.rev = (
      await api('v4/docs/' + key, {
        rev: doc.rev,
        title: d.title,
        value: { text: d.text, todo: d.todo },
      })
    ).rev
    if (id !== key) location.hash = 'journal/' + key
    else await notes(root, key)
  })
  bind(root, async (a) => {
    if (a === 'preview') show()
    if (a === 'export')
      saveFile(values(f).text + '\n\n' + values(f).todo, 'note.md')
    if (a === 'delete' && doc.rev && confirm('删除此笔记？')) {
      await api('v4/docs/' + key, { delete: true, rev: doc.rev })
      location.hash = 'journal'
    }
  })
}
async function backups(root) {
  root.innerHTML = box(
    '<h2>内容快照与文件核对</h2><p>备份包含站点配置、工作台、文件清单与业务表。文件原件、聊天记录和登录凭证不在其中。请妥善保存。</p>' +
      row(
        b('download', '导出站点 JSON', 'primary') +
          b('verify', '检查引用与重复文件') +
          link('admin/system', '配置历史与恢复', 'soft') +
          link('storage', '存储分析', 'soft'),
      ) +
      field('本地备份 · 只读对比', 'source', '', 'file', 'accept=".json"') +
      '<div id="result4"></div>',
  )
  const target = $('#result4')
  $('[name=source]', root).onchange = async (e) => {
    try {
      const past = JSON.parse(await e.target.files[0].text()),
        live = (await dashboard('content')).site.data?.items || []
      if (!Array.isArray(past.site.items)) throw Error('无法识别的备份')
      const a = past.site.items
      target.innerHTML =
        '<h3>与当前内容比较</h3>' +
        a
          .filter(
            (x) =>
              JSON.stringify(x) !==
              JSON.stringify(live.find((y) => y.id === x.id)),
          )
          .map(
            (x) =>
              '<p>' +
              esc(x.title) +
              ' · ' +
              (live.some((y) => y.id === x.id) ? '内容不同' : '仅备份中存在') +
              '</p>',
          )
          .join('') +
        '<p>备份 ' +
        a.length +
        ' 项 · 当前 ' +
        live.length +
        ' 项</p>'
    } catch (err) {
      toast(err.message)
    }
  }
  bind(root, async (a) => {
    const d = await api('admin/backup')
    if (a === 'download')
      return saveFile(
        JSON.stringify(d, null, 2),
        'Eugene-' + Date.now() + '.json',
      )
    const refs = JSON.stringify(d.site),
      files = d.tables.files,
      groups = new Map()
    for (const f of files) {
      const key = f.name + ' · ' + f.bytes
      groups.set(key, (groups.get(key) || 0) + 1)
    }
    const missing = [
      ...new Set(
        [...refs.matchAll(/\/api\/file\/([a-f0-9-]{36})/g)]
          .map((m) => m[1])
          .filter((id) => !files.some((f) => f.id === id)),
      ),
    ]
    target.innerHTML =
      '<h3>引用缺失 ' +
      missing.length +
      ' 项</h3><p>' +
      esc(missing.join(' ')) +
      '</p><h3>同名同大小 · 仅提示</h3>' +
      [...groups]
        .filter(([, n]) => n > 1)
        .map(([k, n]) => '<p>' + esc(k) + ' × ' + n + '</p>')
        .join('')
  })
}
