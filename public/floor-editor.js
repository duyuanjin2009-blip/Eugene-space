import { esc, field, select, names } from './ui.js'
import { groups, settings, entries, railDefaults, bound } from './floors.js'
export function controls(d, side, c, active) {
  const mobile = side === 'mobile',
    o = { ...railDefaults(mobile), ...d.rail }
  const yes = (k, label, val) =>
    '<label class="check37"><input type="checkbox" name="' +
    k +
    '" ' +
    (val ? 'checked' : '') +
    '> ' +
    label +
    '</label>'
  const num = (label, k, min, max, unit = 'px') =>
    field(
      label + ' · ' + unit,
      'rail.' + k,
      o[k],
      'number',
      'min=' + min + ' max=' + max,
    )
  const k = active || 'journal',
    cfg = settings(k, d, mobile),
    id = 'detail.'
  return (
    '<details class="labExtra" id="guide37"><summary>左侧定位与毛玻璃背景</summary><div class="stack">' +
    yes('rail.glass', '启用首页毛玻璃效果', o.glass) +
    select('毛玻璃背景', 'rail.background', o.background, {
      aurora: '青碧微光',
      image: '雪山风景',
      plain: '主题底色',
    }) +
    '<div class="fields37">' +
    num('模糊', 'blur', 0, 40) +
    num('底色浓度', 'tint', 48, 100, '%') +
    '</div>' +
    yes('rail.enabled', '启用左侧快速定位', o.enabled) +
    '<div class="fields37">' +
    [
      ['labels', '展开名称'],
      ['cover', '封面'],
      ['intro', '个人简介'],
      ['footer', '导航与页脚'],
    ]
      .map(([n, t]) => yes('rail.' + n, t, o[n]))
      .join('') +
    num('横杠长度', 'length', 6, 30) +
    num('粗细', 'thickness', 1, 5) +
    num('间距', 'gap', 0, 22) +
    num('左边距', 'edge', mobile ? 14 : 0, 60) +
    num('不透明度', 'opacity', 25, 100, '%') +
    num('自动收起', 'delay', 0, 15000, 'ms') +
    field('高亮色', 'rail.highlight', o.highlight, 'color') +
    '</div><small>自动收起填 0 可关闭计时。短屏会自动缩小间距。</small></div></details>' +
    '<details class="labExtra" id="cards37"><summary>分类排列与内容设置</summary><div class="stack">' +
    select(
      '编辑栏目',
      'section37',
      k,
      Object.fromEntries(
        Object.entries(groups).map(([n, v]) => [
          n,
          v[0] + (d.blocks.includes(n) ? '' : ' · 已隐藏'),
        ]),
      ),
    ) +
    yes('show37', '在首页展示此栏目', d.blocks.includes(k)) +
    yes('detail.auto', '内容为空时自动隐藏', cfg.auto) +
    '<div class="fields37">' +
    field('标题', id + 'title', cfg.title, 'text', 'maxlength=20') +
    field('副标题', id + 'sub', cfg.sub, 'text', 'maxlength=36') +
    select('排列方式', id + 'layout', cfg.layout, {
      1: '单列',
      2: '双列',
      3: '三列',
      4: '四列',
      mag: '杂志',
      waterfall: '瀑布流',
      strip: '横向滑动',
    }) +
    select('卡片样式', id + 'style', cfg.style, {
      large: '大图',
      cover: '标准图文',
      small: '小图标',
      split: '左右图文',
      text: '文字列表',
    }) +
    field('数量', id + 'count', cfg.count, 'number', 'min=1 max=24') +
    field('圆角 · px', id + 'radius', cfg.radius, 'number', 'min=0 max=42') +
    select('图标', id + 'glyph', cfg.glyph, {
      none: '不显示',
      blog: '博客',
      games: '游戏',
      works: '作品',
      tools: '工具',
      hardware: '硬件',
      photos: '相册',
      clock: '时间',
      links: '链接',
      github: 'GitHub',
      music: '音乐',
      star: '星标',
    }) +
    field(
      '背景色 · 留空随主题',
      id + 'bg',
      cfg.bg || '',
      'text',
      'placeholder="#24353a" maxlength=7',
    ) +
    '</div>' +
    select('内容排序', id + 'sort', cfg.sort, {
      latest: '置顶优先 · 最新',
      hot: '热门优先',
      random: '随机',
      manual: '手动指定',
    }) +
    (cfg.sort === 'manual'
      ? '<small>按勾选顺序展示，取消再选可移到末尾。</small><div class="manual37">' +
        entries(k, c)
          .map(
            (v) =>
              '<label><input type="checkbox" name="manual37" value="' +
              esc(v.id) +
              '" ' +
              (cfg.manual.includes(v.id) ? 'checked' : '') +
              '>' +
              esc(v.title) +
              '</label>',
          )
          .join('') +
        '</div>'
      : '') +
    '<small>窄屏会自动减少过密的列数。预览使用已公开的内容。</small></div></details>'
  )
}
export function applyOption(d, k, input) {
  const [kind, prop] = input.name.split('.')
  let v = input.type === 'checkbox' ? input.checked : input.value
  if (input.type === 'number') v = bound(v, +input.min, +input.max, +input.min)
  if (kind === 'show37') {
    if (!v) d.blocks = d.blocks.filter((n) => n !== k)
    else if (!d.blocks.includes(k)) {
      const i = d.blocks.indexOf('directory')
      d.blocks.splice(i === -1 ? d.blocks.length : i, 0, k)
    }
  } else if (kind === 'rail') (d.rail ??= {})[prop] = v
  else {
    const item = ((d.floor ??= {})[k] ??= {})
    if (kind === 'manual37') {
      item.manual = (item.manual || []).filter((a) => a !== input.value)
      if (v) item.manual.push(input.value)
    } else item[prop] = v
  }
}
