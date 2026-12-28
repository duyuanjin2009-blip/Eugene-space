import { toast, api, esc as h, blobDownload } from './ui.js'
import { groups, labels, modes, defaults, fmt, alertLevel } from './signals.js'
import { world, china } from './geo354.js'
const options = (obj, v) =>
  Object.entries(obj)
    .map(
      ([k, t]) =>
        '<option value="' +
        h(k) +
        '" ' +
        (k === String(v) ? 'selected' : '') +
        '>' +
        h(t) +
        '</option>',
    )
    .join('')
const btn = (k, t) =>
  '<button class="soft" data-p="' + k + '">' + h(t) + '</button>'
const day = 86400000,
  date = (t) => fmt(t).slice(0, 10)
const empty = '<p>当前范围内暂无记录</p>'
function overview(s, c) {
  const cards = Object.entries({
    当前在线: s.online,
    浏览量: s.agg.pv,
    访客: s.agg.uv,
    独立IP: s.agg.ips,
    新访客: s.agg.fresh,
    会话: s.agg.sessions,
    活跃分钟: Math.round(s.agg.duration / 60),
    站点事件: s.types.reduce((n, x) => n + x.n, 0),
  })
    .map(
      ([k, n]) => '<div><span>' + k + '</span><strong>' + n + '</strong></div>',
    )
    .join('')
  const list = (k, t, v = s[k]) =>
    '<section class="box"><h3>' +
    t +
    '</h3>' +
    (v
      .map(
        (x) =>
          '<div class="bar354" style="--w:' +
          Math.min(100, (100 * x.n) / Math.max(...v.map((u) => u.n))) +
          '%">' +
          h(x.label || '未知') +
          ' <b>' +
          x.n +
          '</b></div>',
      )
      .join('') || empty) +
    '</section>'
  const map = (path, view, cn) =>
    '<div class="box"><h3>' +
    (cn ? '中国' : '全球') +
    ' · 访问分布</h3><svg width="100%" viewBox="' +
    view +
    '"><path fill="#829baf30" stroke="#8495ab" stroke-width="' +
    (cn ? 1 : 3) +
    '" d="' +
    path +
    '"/>' +
    s.dots
      .filter((x) => x.lon != null && (!cn || x.country === 'CN'))
      .map(
        (x) =>
          '<circle fill="#16b79a" opacity=".7" cx="' +
          10 * x.lon +
          '" cy="' +
          -10 * x.lat +
          '" r="' +
          (cn ? 4 : 15) * Math.min(3, Math.sqrt(x.n)) +
          '"><title>' +
          h(x.city) +
          ' × ' +
          x.n +
          '</title></circle>',
      )
      .join('') +
    '</svg><small>按网络估算，仅展示有坐标的访问</small></div>'
  const top =
    '<section class="box stack"><h2>访问概览</h2><div class="cards354">' +
    cards +
    '</div><small>当前在线按最近 100 秒估算 · 北京时间<br>访客统计' +
    (c.track ? '已开启' : '已关闭') +
    (c.track ? (c.askConsent ? '，自动询问已开启' : '，自动询问已关闭') : '') +
    (c.ignoreAdmin ? '，排除管理员' : '') +
    '。明细保留 ' +
    c.days +
    ' 天，超期仅保留每日汇总。</small></section>'
  if (!s.agg.pv && !s.trend.length)
    return (
      top +
      '<section class="box stack"><h3>所选日期暂无访客记录</h3><p>旧版浏览量不会补成访客明细。' +
      (c.track
        ? '访客可在偏好设置中更改统计选择。'
        : '请先在设置中开启访客统计。') +
      '</p><div class="flow">' +
      btn('settings', '检查采集设置') +
      btn('events', '查看站点事件') +
      '</div></section>'
    )
  return (
    top +
    '<div class="grid354">' +
    map(world, '-1810 -875 3620 1560', false) +
    map(china, '720 -550 660 410', true) +
    list(
      'trend',
      '每日 PV · UV · IP',
      s.trend.map((x) => ({
        label: x.day + '　' + x.pv + ' / ' + x.uv + ' / ' + x.ips,
        n: x.pv,
      })),
    ) +
    list(
      'types',
      '站点事件',
      s.types.map((x) => ({ label: labels[x.kind], n: x.n })),
    ) +
    Object.entries({
      pages: '页面排行',
      hours: '访问时段',
      source: '来源',
      country: '国家与地区',
      province: '省区',
      city: '城市',
      net: '运营商',
      network: '网络类型估算',
      browser: '浏览器',
      device: '设备',
      os: '系统',
    })
      .map(([k, v]) => list(k, v))
      .join('') +
    '<section class="box"><h3>IP 排行 · 点击查看</h3>' +
    s.ips
      .map((x) =>
        btn(
          'ipkey:' + x.ipkey,
          x.masked + ' · ' + x.n + ' 次 / ' + x.uv + ' 人',
        ),
      )
      .join(' ') +
    '</section></div>'
  )
}
function settings(info) {
  const c = info.config
  const field = (k, t, type = 'text', v = c[k]) =>
    '<label>' +
    t +
    '<input type="' +
    type +
    '" name="' +
    k +
    '" value="' +
    h(v) +
    '" ' +
    (type === 'password' ? 'autocomplete="new-password"' : '') +
    '></label>'
  const box = (k, t) =>
    '<label><input type="checkbox" name="' +
    k +
    '" ' +
    (c[k] ? 'checked' : '') +
    '> ' +
    t +
    '</label>'
  const area = (k, t, v = c[k]) =>
    '<label>' +
    t +
    '<textarea rows="3" name="' +
    k +
    '">' +
    h(v) +
    '</textarea></label>'
  return (
    '<form class="stack"><section class="box stack"><h2>邮件通知</h2>' +
    box('enabled', '开启全站通知邮件') +
    field('to', '默认收件人 · 多个邮箱用逗号分隔') +
    '<small>发信服务' +
    (info.mail ? '已配置' : '未配置') +
    ' · 留空并关闭总开关时只记录事件。测试使用已保存的地址。</small>' +
    area('template', '通用正文 · 支持 {{事件}} {{时间}} {{详情}}') +
    field('hour', '报表发送小时（北京时间 0–23）', 'number') +
    box('insights', '使用站点 AI 分析报表汇总数字') +
    field('storage', '文件预警百分比 · 按 10 GB 参考线', 'number') +
    '</section><section class="box stack"><h2>访客隐私</h2>' +
    box('track', '开启访客统计') +
    box('askConsent', '进入网站时询问统计许可') +
    '<small>弹窗默认关闭，未选择时默认允许统计。若开启弹窗，首次访问须选择后才开始。拒绝统计或启用隐私保护的访客不计入本模块。</small>' +
    box(
      'raw',
      '加密保存完整 IP（最多 30 天，仅管理员可见），关闭并保存将清除已存完整 IP',
    ) +
    box('trail', '保留浏览轨迹与点击，关闭后清除点击明细') +
    box('ignoreAdmin', '排除管理员') +
    box('bots', '单独记录爬虫事件') +
    '<label>明细与事件保留天数<select name="days">' +
    options({ 7: 7, 30: 30, 90: 90, 180: 180 }, c.days) +
    '</select></label>' +
    field('threshold', '同一 IP 每分钟浏览预警次数', 'number') +
    area('allow', '白名单 · 优先放行，一行一个 IP') +
    area('deny', '黑名单 · 限制公共数据接口，当前 IP ' + h(info.ip)) +
    '</section><h2>事件订阅</h2><small>选择发送频率，展开单项可指定收件人和正文，留空继承默认设置。</small>' +
    Object.entries(groups)
      .map(
        ([name, items]) =>
          '<details class="box"><summary>' +
          name +
          ' · ' +
          Object.keys(items).length +
          '</summary><label>批量设置<select data-group><option value="">保持各项设置</option>' +
          options(modes) +
          '</select></label>' +
          Object.entries(items)
            .map(
              ([k, t]) =>
                '<div class="rule354"><details><summary>' +
                t +
                ' <small>' +
                alertLevel(k) +
                '</small></summary>' +
                field('routes.' + k, '专用邮箱', 'text', c.routes[k] || '') +
                area('templates.' + k, '专用正文', c.templates[k] || '') +
                '</details><select aria-label="' +
                t +
                '" name="modes.' +
                k +
                '">' +
                options(modes, c.modes[k] ?? defaults(k)) +
                '</select></div>',
            )
            .join('') +
          '</details>',
      )
      .join('') +
    '<details class="box stack"><summary>外部平台 Webhook</summary><p>在对应平台添加 JSON 回调，配置与此处相同的密钥（至少 20 位）。GitHub 使用签名，Cloudflare 使用 cf-webhook-auth。</p>' +
    ['gh', 'cf']
      .map(
        (k) =>
          '<p>' +
          location.origin +
          '/api/hooks/' +
          k +
          '</p>' +
          field(
            k,
            (k === 'gh' ? 'GitHub' : 'Cloudflare') +
              (info[k] ? ' · 已配置，留空不变' : ' · 未配置'),
            'password',
            '',
          ) +
          box('clear' + k, '删除该密钥'),
      )
      .join('') +
    '</details><div class="box flow save354"><button class="primary" type="submit">保存设置</button><button type="button" class="soft" data-p="test">测试已保存邮箱</button></div></form>'
  )
}
export async function panel(root) {
  const call = (d) => api('pulse', d)
  let info = await call(),
    tab = 'summary',
    filter = {},
    offset = 0,
    dirty = false,
    seq = 0
  const tabs = {
    summary: '概览',
    visits: '访客',
    events: '事件',
    queue: '队列',
    settings: '设置',
  }
  root.className = 'stack'
  root.innerHTML =
    '<nav class="tabs" aria-label="通知与访客栏目">' +
    Object.entries(tabs)
      .map(([k, t]) => btn(k, t))
      .join('') +
    '</nav><div class="flow" id="dates354"><select aria-label="日期范围" style="width:auto">' +
    options(
      {
        1: '今天',
        2: '昨天',
        7: '近 7 天',
        30: '近 30 天',
        365: '近一年',
        custom: '自定义',
      },
      7,
    ) +
    '</select><input type="date" value="' +
    date(Date.now() - 6 * day) +
    '"><input type="date" value="' +
    date(Date.now()) +
    '">' +
    btn('refresh', '刷新') +
    '</div><div id="filters354" class="flow"></div><div role="status"></div><div class="stack" id="results354"></div>'
  const $ = (s) => root.querySelector(s),
    out = $('#results354'),
    msg = $('[role=status]'),
    dates = $('#dates354'),
    [a, b] = dates.querySelectorAll('input'),
    f = $('#filters354')
  function range() {
    if (!a.value || !b.value || a.value > b.value || a.value > date(Date.now()))
      throw Error('请选择有效的起止日期')
    return {
      from: Date.parse(a.value + 'T00:00:00+08:00'),
      to: Date.parse(b.value + 'T00:00:00+08:00') + day,
    }
  }
  function guard(fn) {
    return async (ev) => {
      try {
        await fn(ev)
      } catch (e) {
        msg.textContent = e.message
        toast(e.message)
      }
    }
  }
  dates.querySelector('select').onchange = guard(async (e) => {
    const n = +e.target.value
    dates.classList.toggle('custom', !n)
    if (!n) return
    a.value = date(Date.now() - (n - 1) * day)
    b.value = date(Date.now() - (n === 2 ? day : 0))
    offset = 0
    await show()
  })
  a.onchange = b.onchange = () =>
    (dates.querySelector('select').value = 'custom')
  async function show() {
    const s = ++seq
    root
      .querySelectorAll('nav button')
      .forEach((el) => el.setAttribute('aria-current', el.dataset.p === tab))
    dates.style.display = ['settings', 'queue'].includes(tab) ? 'none' : ''
    f.innerHTML =
      tab === 'visits'
        ? '<input aria-label="搜索访客" placeholder="IP、昵称、地区或页面" value="' +
          h(filter.search) +
          '">' +
          btn('find', '搜索') +
          btn('clear', '全部访客') +
          btn('csv', 'CSV') +
          btn('xlsx', 'Excel')
        : tab === 'events'
          ? '<select aria-label="筛选事件">' +
            options({ '': '全部事件', ...labels }, filter.kind) +
            '</select>'
          : ''
    if (tab === 'events')
      f.firstChild.onchange = guard(async (e) => {
        filter = { kind: e.target.value }
        offset = 0
        await show()
      })
    root
      .querySelectorAll('input:not([type=checkbox]),select,textarea')
      .forEach((el) => el.classList.add('entry'))
    msg.textContent = info.config.enabled
      ? '邮件通知已开启'
      : '邮件通知已关闭 · 仅记录事件'
    if (tab === 'settings') {
      out.innerHTML = settings(info)
      out
        .querySelectorAll('input:not([type=checkbox]),select,textarea')
        .forEach((el) => el.classList.add('entry'))
      out.querySelector('form').oninput = () => {
        dirty = true
      }
      out.querySelector('form').onchange = () => {
        dirty = true
      }
      out.querySelectorAll('[data-group]').forEach(
        (el) =>
          (el.onchange = () => {
            if (el.value)
              el.closest('details')
                .querySelectorAll('select[name]')
                .forEach((x) => (x.value = el.value))
          }),
      )
      out.querySelector('form').onsubmit = guard(async (ev) => {
        ev.preventDefault()
        const d = {
          op: 'save',
          version: info.config.version,
          modes: {},
          routes: {},
          templates: {},
        }
        for (const el of ev.target.elements)
          if (el.name) {
            const [k, l] = el.name.split('.')
            if (l) d[k][l] = el.value
            else d[k] = el.type === 'checkbox' ? el.checked : el.value
          }
        if (
          ((info.config.raw && !d.raw) ||
            (info.config.trail && !d.trail) ||
            +d.days < info.config.days) &&
          !confirm('保存后会清除部分历史明细，确定继续？')
        )
          return
        await call(d)
        dirty = false
        info = await call()
        await show()
        toast('设置已保存')
      })
      return
    }
    out.innerHTML = '正在读取…'
    let rows
    try {
      rows = await call({
        op: tab,
        ...(tab === 'queue' ? {} : range()),
        ...filter,
        offset,
      })
    } catch (e) {
      if (s === seq)
        out.innerHTML =
          '<section class="box stack"><h3>读取失败</h3><p>' +
          h(e.message) +
          '</p>' +
          btn('refresh', '重新读取') +
          '</section>'
      return
    }
    if (s !== seq) return
    if (tab === 'summary') {
      out.innerHTML = overview(rows, info.config)
      return
    }
    const size = tab === 'events' ? 100 : 150
    out.innerHTML =
      (rows
        .map((r) => {
          if (tab === 'visits') {
            const v = r.info
            return (
              '<details class="box"><summary>' +
              fmt(r.at) +
              ' · ' +
              h(r.ip) +
              ' · ' +
              h(v.user || '游客') +
              '<br>' +
              h(
                [r.path, v.country, v.city, v.device, r.seconds + ' 秒'].join(
                  ' · ',
                ),
              ) +
              '</summary><p>' +
              h(
                [
                  v.title,
                  v.permission || '主动同意',
                  v.new ? '首次访问' : '回访或继续浏览',
                  v.region,
                  v.net,
                  'AS' + v.asn,
                  v.network,
                  v.os,
                  v.browser,
                  v.lang,
                  v.screen,
                  v.viewport,
                  v.theme,
                  v.zone,
                  '来自 ' + v.source,
                ].join(' · '),
              ) +
              '</p>' +
              btn('visitor:' + r.visitor, '访客 ' + r.visitor.slice(0, 8)) +
              btn('sid:' + r.sid, '本次会话') +
              r.actions
                .map(
                  (x) =>
                    '<p>' +
                    fmt(x.at) +
                    ' ' +
                    h(labels[x.type]) +
                    ' · ' +
                    h(x.label) +
                    '</p>',
                )
                .join('') +
              '</details>'
            )
          }
          return (
            '<article class="box"><b>' +
            h(labels[r.kind]) +
            '</b> · ' +
            fmt(r.at || r.due) +
            '<p>' +
            h(
              r.body ??
                [
                  r.recipient,
                  {
                    accepted: '已受理',
                    failed: '失败',
                    pending: '待发送',
                    cancelled: '已取消',
                    sending: '发送中',
                  }[r.status],
                  r.tries + ' 次',
                  r.note,
                ].join(' · '),
            ) +
            '</p>' +
            (r.status === 'failed' ? btn('retry:' + r.id, '重试') : '') +
            '</article>'
          )
        })
        .join('') || empty) +
      (tab === 'queue'
        ? ''
        : '<div class="flow">' +
          (offset ? btn('prev', '上一页') : '') +
          (rows.length === size ? btn('next', '下一页') : '') +
          '</div>')
  }
  root.onclick = guard(async (ev) => {
    const action = ev.target.closest('[data-p]')?.dataset.p
    if (!action) return
    const [k, v] = action.split(':')
    if (k === 'test') {
      if (dirty) throw Error('请先保存设置再测试')
      await call({ op: 'test' })
      toast('测试邮件已提交')
      return
    }
    if (k === 'csv' || k === 'xlsx') {
      if (
        !confirm('导出当前筛选范围的访客明细，可能含完整 IP。请妥善保管文件。')
      )
        return
      const data = [
        [
          '时间',
          '访客',
          '昵称',
          'IP',
          '页面',
          '秒',
          '地区',
          '网络',
          '浏览器',
          '来源',
        ],
      ]
      const interval = range()
      for (let i = 0; ; i += 150) {
        const list = await call({
          op: 'visits',
          ...interval,
          ...filter,
          offset: i,
        })
        for (const r of list)
          data.push([
            fmt(r.at),
            r.visitor,
            r.info.user,
            r.ip,
            r.path,
            r.seconds,
            r.info.city,
            r.info.net,
            r.info.browser,
            r.info.source,
          ])
        if (list.length < 150) break
      }
      if (k === 'csv')
        blobDownload(
          new Blob(
            [
              '\uFEFF' +
                data
                  .map((row) =>
                    row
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
          '访客.csv',
        )
      else {
        const wb = new (await import('./vendor/book.js')).default.Workbook()
        wb.addWorksheet('访客').addRows(data)
        blobDownload(new Blob([await wb.xlsx.writeBuffer()]), '访客.xlsx')
      }
      return
    }
    if (k === 'retry') await call({ op: 'retry', id: +v })
    if (k in tabs) {
      if (tab === 'settings' && dirty && !confirm('有未保存的修改，确定放弃？'))
        return
      dirty = false
      tab = k
      filter = {}
    }
    if (
      k === 'find' ||
      (k === 'refresh' && tab === 'visits' && f.firstChild.value)
    )
      filter = { search: f.firstChild.value.trim() }
    if (k === 'clear') filter = {}
    if (['visitor', 'ipkey', 'sid'].includes(k)) {
      tab = 'visits'
      filter = { [k]: v }
    }
    offset = ['next', 'prev'].includes(k)
      ? Math.max(
          0,
          offset + (tab === 'events' ? 100 : 150) * (k === 'next' ? 1 : -1),
        )
      : 0
    await show()
  })
  await show()
}
