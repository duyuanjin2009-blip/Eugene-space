import { api, esc, link, names, modal, field, sheet, toast } from './ui.js'
import { b, row, saveFile } from './portal.js'
export function desk(root, c, nav, dash) {
  const el = document.createElement('section')
  el.className = 'box stack'
  root.prepend(el)
  const routes = Object.entries({
    ...Object.fromEntries(
      Object.entries(nav).map(([k, v]) => ['admin/' + k, v]),
    ),
    ...Object.fromEntries(
      [
        'layout',
        'publish',
        'posts',
        'seo',
        'pulse',
        'studio',
        'library',
        'backup',
        'users',
        'mailadmin',
        'gallery',
        'diagnose',
        'friendAdmin',
        'control',
        'shares',
        'records',
      ].map((k) => [
        k,
        names[k] ||
          { seo: '搜索管理', pulse: '通知与访客', friendAdmin: '友情链接' }[
            k
          ] ||
          k,
      ]),
    ),
  })
  const pins = JSON.parse(
    localStorage.deskPins37 || '["layout","publish","seo","pulse"]',
  )
  el.innerHTML =
    '<div class="spread"><h2>工作台</h2>' + link('summary63','站长数据总览','primary') +
    b('year', '年度报告') +
    '</div><div id="stats37" class="grid"></div><div id="extras37" class="flow"></div>' +
    field(
      '查找管理功能 · 星标置顶',
      'search37',
      '',
      'search',
      'placeholder="输入栏目名称或关键词"',
    ) +
    '<div id="matches37" class="flow"></div>'
  const input = el.querySelector('input'),
    out = el.querySelector('#matches37')
  function draw() {
    const q = input.value.toLowerCase().trim()
    out.innerHTML =
      routes
        .filter(([k, v]) =>
          q ? (k + v).toLowerCase().includes(q) : pins.includes(k),
        )
        .map(
          ([k, v]) =>
            '<div class="pin37">' +
            link(k, esc(v)) +
            '<button type="button" aria-label="置顶或取消置顶 ' +
            esc(v) +
            '" data-pin="' +
            esc(k) +
            '">' +
            (pins.includes(k) ? '★' : '☆') +
            '</button></div>',
        )
        .join('') || '<small>输入关键词查找更多功能</small>'
  }
  draw()
  input.oninput = draw
  let info
  async function load() {
    if (!el.isConnected || document.hidden) return
    try {
      info = await api('admin/summary37')
      el.querySelector('#stats37').innerHTML = Object.entries({
        当前在线: info.online,
        今日浏览: info.pv,
        独立访客: info.uv,
        待审友链: info.requests,
        定时待发: c.items.filter((a) => !a.draft && a.publishAt > Date.now())
          .length,
        近七天异常: info.errors,
      })
        .map(
          ([k, v]) =>
            '<div class="stat37"><span>' +
            k +
            '</span><b>' +
            Number(v || 0).toLocaleString() +
            '</b></div>',
        )
        .join('')
      el.querySelector('#extras37').innerHTML =
        row(
          link('pulse', '地区与来源', 'soft') +
            link('seo', '搜索表现', 'soft') +
            link('admin/system', '资源用量', 'soft') +
            link('admin/security', '恢复快照', 'soft') +
            link('studio/site', 'AI 站务分析', 'soft'),
        ) +
        '<small>数据库查询 ' +
        info.ms +
        ' ms · 最近 ' +
        info.pages +
        ' 次首页 DOM 就绪均值 ' +
        (info.pages ? info.avg + ' ms' : '暂无') +
        '</small>'
    } catch {
      el.querySelector('#stats37').textContent = '暂无实时数据'
    }
  }
  load()
  const timer = setInterval(() => {
    if (!el.isConnected) clearInterval(timer)
    else load()
  }, 60000)
  el.onclick = async (e) => {
    const k = e.target.dataset.pin
    if (k) {
      if (pins.includes(k)) pins.splice(pins.indexOf(k), 1)
      else pins.push(k)
      localStorage.deskPins37 = JSON.stringify(pins)
      draw()
    }
    if (e.target.dataset.do !== 'year') return
    try {
      const y = new Date().getFullYear()
      modal(
        '年度报告',
        '<div class="stack">' +
          field('年份', 'year37', y, 'number', 'min=2020 max=' + y) +
          '<div id="report37" class="stack"></div>' +
          b('report', '导出报告') +
          '</div>',
      )
      const year = sheet.querySelector('[name=year37]'),
        report = sheet.querySelector('#report37'),
        save = sheet.querySelector('[data-do=report]')
      const update = async () => {
        if (!year.value || !year.checkValidity()) return
        const n = year.value
        save.disabled = true
        try {
          const r = await api('admin/year37?year=' + n)
          if (year.value !== n) return
          const text = [
            n + ' 年 · ' + c.brand,
            '有记录的月份 ' +
              r.months.length +
              ' 个月 · 累计访问 ' +
              r.months.reduce((s, m) => s + m.n, 0),
            '当年更新且当前公开的内容 ' +
              c.items.filter(
                (a) =>
                  !a.draft &&
                  !(a.publishAt > Date.now()) &&
                  !(a.endAt && a.endAt <= Date.now()) &&
                  new Date(a.updated).getFullYear() === +n,
              ).length +
              ' 项',
            '',
            ...r.months.map((m) => m.month + '　' + m.n + ' 次访问'),
            '',
            '热门内容 · 阅读或游玩',
            ...r.top
              .map((x) => [c.items.find((a) => a.id === x.id)?.title, x.n])
              .filter((a) => a[0])
              .map((a) => a.join('　')),
          ].join('\n')
          report.innerHTML = '<pre class="copy">' + esc(text) + '</pre>'
          save.disabled = false
          save.onclick = () => saveFile(text, 'Eugene-' + n + '.txt')
        } catch (e) {
          report.textContent = e.message
        }
      }
      year.onchange = update
      await update()
    } catch (e) {
      toast(e.message)
    }
  }
}
