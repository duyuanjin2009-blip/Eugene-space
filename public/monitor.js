import { $, $$, esc, field, select, api, toast, external } from './ui.js'
const groups = {
  home: '个人主页',
  api: '网站接口',
  drive: '网盘存储',
  game: '游戏服务',
  web: '网页空间',
  cinema: '3D 放映厅',
  db: '内容数据库',
}
const date = (t) =>
  t
    ? new Date(t - new Date(t).getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16)
    : ''
export async function statusAdmin() {
  const root = $('#monitor'),
    config = await api('admin/status')
  if (!root?.isConnected) return
  root.innerHTML = `<form class="stack"><div class="spread"><h2>服务监控</h2>${external('https://status.duyuanjin2009.site/', '查看状态页')}</div><small>每 5 分钟采样。可添加同一主站内的静态文件，路径以 / 开头。</small>
 <div class="grid">${Object.entries(groups)
   .map(
     ([k, n]) =>
       `<label class="tick"><input type="checkbox" name="${k}" ${config.disabled?.includes(k) ? '' : 'checked'}>${n}</label>${field('显示名称', k + 'Label', config.labels?.[k] || n, 'text', 'required maxlength=28')}`,
   )
   .join(
     '',
   )}${field('慢响应阈值（毫秒）', 'limit', config.limit || 2000, 'number', 'min=100 max=8000 required')}</div>
 <div class="stack" id="extra"></div><button type="button" class="soft" id="addProbe">添加监控</button>
 <h2>维护与故障公告</h2><small>时间使用本机时区输入，状态页按北京时间显示。填写结束时间后会自动归档。</small><div class="stack" id="bulletins"></div>
 <div class="flow"><button type="button" id="addNote" class="soft">添加公告</button><button class="primary">保存并发布</button></div><p role="status"></p></form>`
  const add = (notice = false, d = {}) => {
    const el = document.createElement('div')
    el.className = 'box stack'
    el.dataset.key = notice ? '' : d[0] || 'x' + crypto.randomUUID()
    el.innerHTML =
      (notice
        ? select('类型', 'kind', d.kind || 'maintenance', {
            maintenance: '计划维护',
            issue: '故障',
          }) +
          field('标题', 'title', d.title, 'text', 'required maxlength=90') +
          field('说明与进展', 'body', d.body, 'area') +
          field(
            '开始',
            'start',
            date(d.start || Date.now()),
            'datetime-local',
            'required',
          ) +
          field('结束或恢复', 'end', date(d.end), 'datetime-local')
        : field('名称', 'name', d[1], 'text', 'required maxlength=28') +
          field('路径', 'path', d[2] || '/symbol.svg', 'text', 'required')) +
      '<button type="button" class="soft">移除此项</button>'
    $('button', el).onclick = () => el.remove()
    $(notice ? '#bulletins' : '#extra', root).append(el)
  }
  config.extra?.forEach((d) => add(false, d))
  config.notices?.forEach((d) => add(true, d))
  $('#addProbe').onclick = () => add()
  $('#addNote').onclick = () => add(true)
  $('form', root).onsubmit = async (e) => {
    e.preventDefault()
    const f = e.target
    const v = (el, k) => $('[name="' + k + '"]', el).value
    const keys = Object.keys(groups)
    try {
      await api('admin/status', {
        limit: +v(f, 'limit'),
        labels: Object.fromEntries(keys.map((k) => [k, v(f, k + 'Label')])),
        disabled: keys.filter((k) => !f.elements[k].checked),
        extra: $$('#extra>.box', f).map((el) => [
          el.dataset.key,
          v(el, 'name'),
          v(el, 'path'),
        ]),
        notices: $$('#bulletins>.box', f)
          .map((el) => ({
            kind: v(el, 'kind'),
            title: v(el, 'title'),
            body: v(el, 'body'),
            start: Date.parse(v(el, 'start')),
            end: Date.parse(v(el, 'end')) || 0,
          }))
          .sort((a, b) => b.start - a.start),
      })
      toast('已发布')
      $('[role=status]', f).textContent =
        '设置已保存，新增监控将在下一次采样时生效。'
    } catch (err) {
      $('[role=status]', f).textContent = err.message
    }
  }
}
