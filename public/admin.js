import {
  $,
  $$,
  S,
  esc,
  sheet,
  app,
  phone,
  safe,
  names,
  icon,
  link,
  btn,
  on,
  list,
  find,
  toast,
  api,
  modal,
  field,
  select,
  save,
  htmlForm,
  fileUrl,
  external,
  copy,
  date,
  size,
  urlFor,
  blobDownload,
  merge,
  defaultSettings,
  prettyName,
} from './ui.js'
import {
  wrap,
  rows,
  stub,
  group,
  headline,
  empty,
  fileRows,
  gamePath,
} from './pages.js'
import { art, home } from './home.js'
import { scan, upload, compress } from './importer.js'
const nav = {
  overview: '概览',
  appearance: '外观',
  profile: '资料',
  content: '内容',
  games: '游戏',
  files: '文件',
  messages: '留言',
  event: '活动',
  vault: '私人工作台',
  security: '系统',
}
const types = {
  works: '作品',
  games: '游戏',
  blog: '博客',
  music: '音乐',
  photos: '相册',
  links: '导航',
  files: '下载链接',
}
const layouts = {
  B1: 'B1 · 雪山星空',
  B2: 'B2 · 工具工作台',
  B3: 'B3 · 作品展厅',
}
const req = 'required'
const tick = (name, checked, label) =>
  `<label class="tick"><input type="checkbox" name="${esc(name)}" ${checked ? 'checked' : ''}>${esc(label)}</label>`
const idField = (id) => `<input type="hidden" name="id" value="${esc(id)}">`
const count = (n, label) =>
  stub(`<small>${label}</small><b class="result">${n}</b>`)
const access = { private: '仅管理员', code: '提取码分享', public: '公开资源库' }
const two = (a, b) => `<div class="split">${a}${b}</div>`
const strongPass =
  'minlength=12 maxlength=128 required autocomplete="new-password"'
const heading = (k, tools) =>
  `<div class="spread">${headline(k)}${group(tools)}</div>`
let dash, page, entryPack, scanUrl
function authorise(setup) {
  const fields =
    (setup
      ? field(
          '一次性初始化码',
          'code',
          '',
          'password',
          'required autocomplete="off"',
        )
      : '') +
    field(
      setup ? '设置管理员密码（至少 12 位）' : '管理员密码',
      'password',
      '',
      'password',
      setup ? strongPass : 'required autocomplete="current-password"',
    ) +
    (setup ? field('确认密码', 'repeat', '', 'password', strongPass) : '')
  wrap(
    setup ? '首次设置' : '管理登录',
    `<div class="textbody">${stub(htmlForm('login', fields, setup ? '完成初始化' : '登录'))}</div>`,
  )
}
async function persist(c) {
  const r = await api('admin/save', { id: 'site', rev: dash.site.rev, data: c })
  dash.site = { data: c, rev: r.rev }
  S.rev = r.rev
  S.c = merge(c)
  S.c.items = S.c.items.filter((x) => !x.draft)
  S.track = 0
  S.slide = 0
  document.title = S.c.brand
  S.apply()
}
function cfg() {
  return merge(dash.site.data)
}
async function vaultSave(data) {
  const r = await api('admin/save', { id: 'vault', data, rev: dash.vault.rev })
  dash.vault = { data, rev: r.rev }
}
const privateData = () =>
  structuredClone(dash.vault.data || { clip: '', notes: [] })
function storage() {
  return stub(
    heading('R2 文件空间', link('admin/files', '管理', 'soft')) +
      `<b class="${dash.used > 8e9 ? 'warning' : ''}">${size(dash.used)} / 9.5 GB</b><div class="bar"><i style="width:${(100 * dash.used) / dash.cap}%"></i></div>
 <p class="muted">${dash.used >= 8e9 ? '已达 8 GB 预警值，请整理文件。' : ''}本月站内读取 ${dash.ops?.find((x) => x.item === 'r2:get')?.n || 0} 次，写入 ${dash.ops?.find((x) => x.item === 'r2:put')?.n || 0} 次。按站内文件合计，到 9.5 GB 停止上传。账单用量和操作次数以 Cloudflare 为准。</p>`,
  )
}
function overview() {
  const visits = dash.traffic.filter((x) => x.item.startsWith('visit:'))
  const rank = dash.traffic.filter(
    (x) => !x.item.startsWith('visit:') && !x.item.startsWith('r2:'),
  )
  const metricList = (arr) =>
    arr
      .slice(0, 18)
      .map(
        (x) =>
          `<div class="spread"><span>${esc(prettyName(x.item.split(':')[1]))}</span><b>${x.n}</b></div>`,
      )
      .join('') || empty('暂无访问记录')
  return rows(
    `<div class="grid">${
      count(
        visits.reduce((a, x) => a + x.n, 0),
        '累计访问',
      ) +
      count(S.c.items.length, '已发布内容') +
      count(dash.board.filter((x) => !x.shown).length, '待审留言')
    }</div>` +
      two(
        stub(
          headline('当前首页') +
            `<p>电脑端　${layouts[S.c.desktop]}<br>手机端　${layouts[S.c.mobile]}</p>` +
            group(
              link('admin/appearance', '切换模板', 'primary') +
                link('admin/games', '上传游戏', 'soft'),
            ),
        ),
        storage(),
      ) +
      two(
        stub(headline('热门内容') + metricList(rank)),
        stub(headline('访问来源 · 国家或地区代码') + metricList(visits)),
      ),
  )
}
function order(k, values) {
  return `<div class="stack sortable" data-order="${k}">${values.map((x, i) => `<div class="spread" data-key="${x}" draggable="true"><span>☰　${esc(x === 'player' ? '音乐播放器' : prettyName(x))}</span><div class="flow">${btn('up', '↑', 'round', '上移') + btn('down', '↓', 'round', '下移')}</div></div>`).join('')}</div>`
}
function appearance(c) {
  return rows(
    `<div class="grid">${Object.keys(layouts)
      .map((k, i) =>
        stub(
          `<div class="optionpic">${art(['alpine', 'board', 'pen'][i])}<span>${layouts[k]}</span></div>` +
            btn('preview:' + k, '预览此布局', 'soft'),
        ),
      )
      .join('')}</div>` +
      htmlForm(
        'appearance',
        two(
          stub(
            headline('默认模板') +
              select('电脑端', 'desktop', c.desktop, layouts) +
              select('手机端', 'mobile', c.mobile, layouts) +
              tick('visitor', c.visitor, '允许访客在「更多」中选择个人模板') +
              tick('motion', c.motion, '开启背景动效'),
          ),
          stub(
            headline('外观和节日') +
              select('默认主题', 'theme', c.theme, {
                dark: '深色',
                day: '浅色',
                auto: '跟随系统',
              }) +
              field('强调色', 'accent', c.accent, 'color') +
              field(
                '卡片不透明度 · %',
                'glass',
                c.glass,
                'range',
                'min=25 max=100',
              ) +
              field('背景图片地址，留空恢复雪山', 'background', c.background) +
              select('节日特效', 'holiday', c.holiday, {
                off: '关闭',
                auto: '自动',
                winter: '冬日飘雪',
                spring: '落樱',
                autumn: '秋叶',
                stars: '星光',
                newyear: '新年',
              }),
          ),
        ) +
          `<div class="grid">${stub(headline('快捷入口') + order('shortcuts', c.shortcuts)) + stub(headline('常用工具') + order('tools', c.tools)) + stub(headline('B1 / B2 卡片顺序') + order('cards', c.cards))}</div>` +
          stub(
            headline('显示栏目') +
              group(
                [
                  ...defaultSettings.shortcuts,
                  ...defaultSettings.tools,
                  'music',
                  'guest',
                  'links',
                  'event',
                  'stats',
                  'desk',
                ]
                  .map((k) => tick('show-' + k, on(k), names[k]))
                  .join(''),
              ) +
              btn('resetDesign', '恢复默认布局', 'soft'),
          ),
        '保存并发布外观',
      ),
  )
}
function profile(c) {
  return stub(
    htmlForm(
      'profile',
      two(
        field('网站名称', 'brand', c.brand, 'text', 'required maxlength=26'),
        field('显示姓名', 'name', c.name, 'text', 'required maxlength=24'),
      ) +
        field('状态', 'status', c.status, 'text', 'maxlength=32') +
        field('签名', 'tagline', c.tagline, 'text', 'maxlength=60') +
        field('个人介绍', 'bio', c.bio, 'area') +
        field('头像图片地址', 'avatar', c.avatar) +
        two(
          field('GitHub 地址', 'github', c.github, 'url'),
          field('公开邮箱（留空则跳转留言墙）', 'mail', c.mail, 'email'),
        ) +
        field('天气城市名称', 'city', c.city, 'text', req) +
        two(
          field(
            '纬度',
            'lat',
            c.lat,
            'number',
            'min=-90 max=90 step=any required',
          ),
          field(
            '经度',
            'lon',
            c.lon,
            'number',
            'min=-180 max=180 step=any required',
          ),
        ),
      '保存资料',
    ),
  )
}
function catalog(c, games) {
  const items = c.items.filter((a) =>
    games ? a.type === 'games' : a.type !== 'games',
  )
  return rows(
    stub(
      heading(
        games ? '游戏库' : '作品、文章与媒体',
        btn('edit:new', games ? '添加游戏链接' : '新建内容', 'soft') +
          (games ? btn('import', '上传游戏', 'primary') : ''),
      ) +
        (games
          ? '<p class="muted">可上传 HTML 或 ZIP。识别入口、名称、简介、版本、操作说明、方向和封面后，先保存成草稿再试玩。</p>'
          : '') +
        field('快速筛选', 'filterItem') +
        (items
          .map(
            (
              a,
            ) => `<div class="fileline" data-item="${esc(a.title)}"><div class="info"><b>${esc(a.title)}</b><small>${types[a.type]} · ${a.draft ? '草稿' : '已发布'}　${esc(a.version)}</small></div>
 ${a.type === 'games' && (a.package || a.id === 'slick') ? btn('trial:' + a.id, '试玩', 'soft') : !a.draft ? link('item/' + a.id, '查看', 'soft') : ''}
 ${btn('edit:' + a.id, '编辑', 'soft') + btn('publish:' + a.id, a.draft ? '发布' : '下架', a.draft ? 'primary' : 'soft') + btn('remove:' + a.id, '删除', 'danger')}</div>`,
          )
          .join('') || empty('还没有内容')),
    ) +
      (games
        ? stub(
            headline('最近提交的游戏成绩') +
              (dash.scores
                .map(
                  (x) =>
                    `<div class="spread">${esc(x.name)} · ${x.value}${btn('scoreDelete:' + x.id, '移除', 'danger')}</div>`,
                )
                .join('') || empty('暂无成绩')),
          )
        : ''),
  )
}
function edit(a) {
  modal(
    a.id ? '编辑内容' : '新建内容',
    htmlForm(
      'content',
      idField(a.id || '') +
        (a.id
          ? headline(types[a.type])
          : select(
              '内容类型',
              'type',
              a.type,
              page === 'games'
                ? { games: '游戏' }
                : Object.fromEntries(
                    Object.entries(types).filter(([k]) => k !== 'games'),
                  ),
            )) +
        field(
          '名称 / 标题',
          'title',
          a.title,
          'text',
          'required maxlength=90',
        ) +
        two(
          field('副标题 / 分类', 'subtitle', a.subtitle),
          field('版本', 'version', a.version),
        ) +
        field(
          '正文 / 玩法 / 歌词（可用 LRC 时间标记）',
          'body',
          a.body,
          'area',
        ) +
        field('封面地址（可粘贴公开文件的分享链接）', 'cover', a.cover) +
        field(
          '上传新封面（单独公开）',
          'coverFile',
          '',
          'file',
          'accept="image/*"',
        ) +
        (!a.package && a.id !== 'slick'
          ? field('链接或媒体地址', 'url', a.url) +
            field(
              '上传图片、音频或视频（单独公开）',
              'mediaFile',
              '',
              'file',
              'accept="image/*,video/*,audio/*"',
            )
          : '') +
        field('下载地址', 'download', a.download) +
        tick('featured', !a.unfeatured, '在 B3 精选轮播展示（仅作品和游戏）') +
        tick('draft', !!a.draft, '保存为草稿，暂不公开') +
        '<div class="muted progress"></div>',
      '保存内容',
    ),
    'wide',
  )
  const media = $('[name=mediaFile]')
  if (media)
    media.onchange = () => {
      const f = media.files[0]
      if (!f) return
      const label = $('#sheet [name=title]'),
        sub = $('#sheet [name=subtitle]'),
        version = $('#sheet [name=version]')
      if (!label.value)
        label.value = f.name.replace(/\.[^.]+$/, '').replace(/[-_]/g, ' ')
      if (!sub.value) sub.value = (f.type || '文件') + ' · ' + size(f.size)
      const match = f.name.match(/v\d+(?:\.\d+)+/i)
      if (match && !version.value) version.value = match[0]
      const selectType = $('#sheet [name=type]')
      if (selectType)
        selectType.value = f.type.startsWith('audio/') ? 'music' : 'photos'
    }
}
function messages() {
  return rows(
    dash.board
      .map((r) =>
        stub(
          heading(
            esc(r.name),
            `<small>${esc(prettyName(r.section))} · ${date(r.created)} · ${r.shown ? '已公开' : '待审核'}</small>`,
          ) +
            `<p class="copy">${esc(r.body)}</p>` +
            htmlForm(
              'moderate',
              idField(r.id) +
                field('站长回复', 'reply', r.reply) +
                tick('shown', !!r.shown, '公开此留言') +
                btn('delmsg:' + r.id, '永久删除', 'danger'),
              '保存审核结果',
            ),
        ),
      )
      .join('') || empty('暂时没有留言'),
  )
}
function events(e) {
  return two(
    stub(
      htmlForm(
        'eventEdit',
        field('活动名称', 'title', e.title, 'text', req) +
          field('奖品、参与规则', 'body', e.body, 'area') +
          field(
            '报名截止（本机时间）',
            'end',
            e.endLocal,
            'datetime-local',
            req,
          ) +
          tick('newEvent', false, '新一期活动，另建报名名单'),
        '保存活动',
      ) +
        (e.id
          ? group(
              btn('draw', '随机抽取一位', 'primary') +
                btn('endEvent', '关闭活动', 'danger'),
            )
          : ''),
    ),
    stub(
      headline('报名名单 · ' + dash.entrants.length) +
        dash.entrants
          .map((x) => `<p>${esc(x.name)}　${date(x.created)}</p>`)
          .join('') +
        link('event', '查看活动与结果', 'soft'),
    ),
  )
}
function vault() {
  const v = privateData()
  return two(
    rows(
      stub(
        htmlForm(
          'vault',
          field('云剪贴板（仅管理员可见）', 'text', v.clip, 'area') +
            btn('copyvault', '复制', 'soft'),
          '保存到云端',
        ),
      ) +
        stub(headline('文件中转') + link('admin/files', '上传与分享', 'soft')),
    ),
    stub(
      htmlForm(
        'note',
        field('笔记或待办', 'text', '', 'area', req) +
          field('日程', 'due', '', 'datetime-local'),
        '添加',
      ) +
        v.notes
          .map(
            (n) =>
              `<div class="box stack"><p class="copy">${esc(n.text)}</p><small>${esc(n.due?.replace('T', ' '))}</small>${group(btn('done:' + n.id, n.done ? '已完成 · 撤回' : '标为完成', 'soft') + btn('delnote:' + n.id, '删除', 'danger'))}</div>`,
          )
          .join(''),
    ),
  )
}
function security() {
  return two(
    stub(
      htmlForm(
        'password',
        field(
          '当前密码',
          'old',
          '',
          'password',
          'required autocomplete="current-password"',
        ) +
          field('新密码', 'next', '', 'password', strongPass) +
          field('确认新密码', 'repeat', '', 'password', strongPass),
        '修改密码并退出',
      ),
    ),
    stub(
      headline('数据备份') +
        '<p class="muted">导出站点内容、工作台和记录。媒体仅含清单，请单独下载。恢复只替换站点配置、内容和工作台，保留当前留言、统计与文件。</p>' +
        btn('backup', '导出私密备份', 'soft') +
        htmlForm(
          'restore',
          field(
            '选择本站导出的 JSON 文件',
            'backup',
            '',
            'file',
            'accept=".json" required',
          ),
          '恢复配置及工作台',
        ) +
        btn('logout', '退出登录', 'danger'),
    ),
  )
}
function files() {
  return rows(
    two(
      storage(),
      stub(
        htmlForm(
          'upload',
          field(
            '选择文件（单个最多 95 MB）',
            'files',
            '',
            'file',
            'multiple required',
          ) +
            two(
              field('文件夹', 'folder', '中转'),
              select('访问权限', 'access', 'private', access),
            ) +
            two(
              field(
                '提取码',
                'pin',
                '',
                'text',
                'placeholder="6–32 位字母或数字"',
              ),
              select('有效期', 'days', '0', {
                0: '长期保留',
                1: '1 天',
                7: '7 天',
                30: '30 天',
              }),
            ) +
            tick('compress', false, '上传前将照片压缩为 WebP（最长边 2560）') +
            '<div class="progress muted"></div>',
          '开始上传',
        ),
      ),
    ) +
      stub(
        headline('文件管理') +
          field('按文件名或文件夹查找', 'fileQuery') +
          `<div id="filelist">${fileRows(dash.files, true)}</div>`,
      ),
  )
}
export async function admin(k = 'overview') {
  const auth = await api('auth')
  S.admin = auth.admin
  if (!S.admin) {
    authorise(auth.setup)
    return
  }
  page = Object.hasOwn(nav, k) ? k : 'overview'
  dash = await api('admin/dashboard')
  S.files = dash.files
  const c = cfg()
  S.c = merge(c)
  S.c.items = S.c.items.filter((a) => !a.draft)
  const render = {
    overview,
    appearance: () => appearance(c),
    profile: () => profile(c),
    content: () => catalog(c, false),
    games: () => catalog(c, true),
    messages,
    event: () => events(c.event),
    vault,
    security,
    files,
  }
  wrap(
    nav[page],
    `<nav class="adminnav">${Object.entries(nav)
      .map(([x, t]) => link('admin/' + x, t, x === page ? 'active' : ''))
      .join('')}</nav>${render[page]()}`,
  )
  const active = $('.adminnav .active')
  if (active) active.parentNode.scrollLeft = active.offsetLeft - 70
  if ($('[name=filterItem]'))
    $('[name=filterItem]').oninput = (e) =>
      $$('[data-item]').forEach(
        (el) =>
          (el.style.display = el.dataset.item
            .toLowerCase()
            .includes(e.target.value.toLowerCase())
            ? ''
            : 'none'),
      )
  if ($('[name=fileQuery]'))
    $('[name=fileQuery]').oninput = (e) =>
      ($('#filelist').innerHTML = fileRows(
        dash.files.filter((f) =>
          (f.name + f.folder)
            .toLowerCase()
            .includes(e.target.value.toLowerCase()),
        ),
        true,
      ))
  for (const parent of $$('.sortable')) {
    let item
    parent.ondragstart = (e) => {
      item = e.target.closest('[data-key]')
      e.dataTransfer.setData('text/plain', item.dataset.key)
    }
    parent.ondragover = (e) => {
      e.preventDefault()
      const other = e.target.closest('[data-key]')
      if (item && other && other !== item)
        other[
          e.clientY > other.getBoundingClientRect().top + other.offsetHeight / 2
            ? 'after'
            : 'before'
        ](item)
    }
    parent.ondragend = () => (item = null)
  }
}
function inspect(entry) {
  const a = entryPack.inspect(entry)
  entryPack.auto = a
  if (scanUrl) URL.revokeObjectURL(scanUrl)
  scanUrl = a.cover ? URL.createObjectURL(a.cover) : ''
  const warnings = [
    a.missing.length
      ? '缺少本地文件或路径有误：' + a.missing.slice(0, 8).join('、')
      : '',
    a.external.length
      ? '发现外部依赖。隔离环境会拦截外部脚本及网络请求，请随包提供依赖。'
      : '',
    cfg().items.some((x) => x.title.toLowerCase() === a.title.toLowerCase())
      ? '已存在同名游戏，本次将新增草稿，不覆盖原作。'
      : '',
  ].filter(Boolean)
  $('#details').innerHTML = rows(
    `<small>${entryPack.count} 个文件 · ${size(entryPack.blob.size)} · ${esc({ portrait: '竖屏', landscape: '横屏' }[a.orientation] || '自适应')}</small>` +
      warnings.map((t) => `<p class="warning copy">${esc(t)}</p>`).join('') +
      field('游戏名称', 'title', a.title, 'text', 'required maxlength=90') +
      two(
        field('简介', 'subtitle', a.subtitle),
        field('版本', 'version', a.version),
      ) +
      field('玩法说明', 'body', a.body, 'area') +
      (scanUrl
        ? `<img class="filepreview" src="${scanUrl}" alt="识别出的封面">`
        : '<small>未检测到封面，可另选图片。</small>') +
      field('替换封面（单独公开）', 'poster', '', 'file', 'accept="image/*"') +
      '<div class="progress muted"></div>' +
      save('上传并保存为草稿'),
  )
}
function importDialog() {
  entryPack = null
  modal(
    '智能导入游戏',
    `<form data-form="package" class="stack">${field('HTML 或 ZIP · 自动查找游戏入口', 'packageFile', '', 'file', 'required accept=".html,.htm,.zip"')}<div id="entries"></div><div id="details"></div></form>`,
    'wide',
  )
  $('[name=packageFile]').onchange = async (e) => {
    const file = e.target.files[0],
      details = $('#details')
    details.textContent = '正在识别文件…'
    $('#entries').innerHTML = ''
    try {
      const pack = await scan(file)
      if (e.target.files[0] !== file || !details.isConnected) return
      entryPack = pack
      $('#entries').innerHTML = select(
        '入口文件',
        'entry',
        pack.entry,
        Object.fromEntries(pack.entries.map((x) => [x, x])),
      )
      $('[name=entry]').onchange = (e) => inspect(e.target.value)
      inspect(pack.entry)
    } catch (err) {
      details.textContent = err.message
    }
  }
}
const refresh = async (message = '已保存') => {
  sheet.close()
  await admin(page)
  toast(message)
}
export async function adminClick(action, id, el) {
  const c = cfg(),
    a = c.items.find((v) => v.id === id),
    v = privateData()
  const post = (name, data) => api('admin/' + name, data)
  switch (action) {
    case 'preview':
      S.preview = id
      home(id)
      window.scrollTo(0, 0)
      app.insertAdjacentHTML(
        'beforeend',
        `<div class="previewbar">${['B1', 'B2', 'B3'].map((x) => btn('preview:' + x, x, 'soft')).join('')}${btn('exitpreview', '返回设置', 'primary')}</div>`,
      )
      return
    case 'exitpreview':
      S.preview = null
      await admin('appearance')
      return
    case 'up':
    case 'down': {
      const row = el.closest('[data-key]')
      if (action === 'up') row.previousElementSibling?.before(row)
      else row.nextElementSibling?.after(row)
      return
    }
    case 'resetDesign':
      if (!confirm('恢复默认首页布局、配色与快捷入口？')) return
      for (const key of [
        'desktop',
        'mobile',
        'visitor',
        'theme',
        'holiday',
        'motion',
        'accent',
        'background',
        'glass',
        'cards',
        'hidden',
        'tools',
        'shortcuts',
      ])
        c[key] = defaultSettings[key]
      break
    case 'import':
      importDialog()
      return
    case 'edit':
      edit(a || { type: page === 'games' ? 'games' : 'works', draft: true })
      return
    case 'publish':
      a.draft = !a.draft
      a.updated = Date.now()
      break
    case 'remove':
      if (!confirm('删除这条内容？关联文件将保留在文件管理。')) return
      c.items = c.items.filter((x) => x.id !== id)
      break
    case 'trial': {
      const src = a.package
        ? gamePath(
            a.package +
              '~' +
              (await api('admin/preview?id=' + a.package)).token,
            a.entry,
          )
        : '/slick/'
      modal(
        '试玩 · ' + a.title,
        `<iframe class="gameframe" sandbox="allow-scripts allow-pointer-lock" src="${esc(src)}"></iframe>`,
        'wide',
      )
      return
    }
    case 'editfile': {
      const f = dash.files.find((i) => i.id === id)
      modal(
        '管理文件',
        htmlForm(
          'editfile',
          idField(id) +
            field('名称', 'name', f.name, 'text', req) +
            field('文件夹', 'folder', f.folder) +
            select('权限', 'access', f.access, access) +
            field('新提取码（提取码模式需重填）', 'pin') +
            btn('deleteFile:' + id, '永久删除', 'danger'),
        ),
      )
      return
    }
    case 'deleteFile':
      if (
        c.items.some(
          (i) =>
            [i.url, i.cover, i.download].some((s) => s?.includes(id)) ||
            i.package === id,
        )
      )
        throw Error('文件仍有关联内容，请先解除关联')
      if (!confirm('永久删除这个文件？操作无法撤销。')) return
      await post('deleteFile', { id })
      return refresh()
    case 'scoreDelete':
      if (confirm('删除这条成绩？')) {
        await post('removeScore', { id })
        await refresh()
      }
      return
    case 'delmsg':
      if (confirm('删除这条留言？')) {
        await post('moderate', { id, remove: true })
        await refresh()
      }
      return
    case 'endEvent':
      if (!confirm('关闭当前活动？')) return
      c.event = {}
      break
    case 'draw':
      if (confirm('确认开奖？本期只能开奖一次。')) {
        const winner = await post('draw', { id: c.event.id })
        modal('抽奖结果', headline(winner.name))
      }
      return
    case 'done':
      v.notes.find((n) => n.id === id).done = !v.notes.find((n) => n.id === id)
        .done
      await vaultSave(v)
      return refresh()
    case 'delnote':
      if (confirm('删除此条？')) {
        v.notes = v.notes.filter((n) => n.id !== id)
        await vaultSave(v)
        await refresh()
      }
      return
    case 'copyvault':
      return copy($('textarea[name=text]').value)
    case 'logout':
      await api('logout', {})
      location.reload()
      return
    case 'backup':
      blobDownload(
        new Blob([JSON.stringify(await api('admin/backup'), null, 2)], {
          type: 'application/json',
        }),
        'Eugene-Space-' + new Date().toISOString().slice(0, 10) + '.json',
      )
      return
    default:
      return
  }
  await persist(c)
  await refresh()
}

export async function adminSubmit(form, key, d) {
  if (key === 'login') {
    if (d.code && d.password !== d.repeat) throw Error('两次输入的密码不一致')
    await api('login', d)
    await admin(S.page === 'vault' ? 'vault' : location.hash.split('/')[1])
    return toast('登录成功')
  }
  const c = cfg(),
    v = privateData()
  const progress = (t) => {
    const node = $('.progress', form)
    if (node) node.textContent = t
  }
  const send = (f, opts) =>
    upload(f, opts, (n) =>
      progress('正在上传 ' + (opts.name || f.name) + ' · ' + n + '%'),
    )
  const poster = async (f) =>
    fileUrl(
      await send(await compress(f, 1920, 90, 'webp').catch(() => f), {
        folder: '封面',
        access: 'public',
      }),
    )
  switch (key) {
    case 'appearance':
      for (const k of ['visitor', 'motion']) c[k] = !!d[k]
      for (const k of [
        'desktop',
        'mobile',
        'theme',
        'accent',
        'glass',
        'holiday',
        'background',
      ])
        c[k] = d[k]
      if (c.background && !safe(c.background)) throw Error('背景地址无效')
      for (const k of ['tools', 'shortcuts', 'cards'])
        c[k] = $$('div[data-order="' + k + '"] > div').map(
          (el) => el.dataset.key,
        )
      c.hidden = $$('[name^="show-"]', form)
        .filter((el) => !el.checked)
        .map((el) => el.name.slice(5))
      delete localStorage.esHome
      delete localStorage.esTheme
      break
    case 'profile':
      for (const k of [
        'name',
        'brand',
        'tagline',
        'status',
        'avatar',
        'bio',
        'github',
        'mail',
        'city',
        'lon',
        'lat',
      ])
        c[k] = d[k].trim()
      break
    case 'package': {
      const pack = entryPack
      if (!pack || !pack.entries.includes(d.entry))
        throw Error('请重新选择游戏')
      const file = d.poster?.size ? d.poster : pack.auto.cover
      const cover = file ? await poster(file) : ''
      const id = await send(pack.blob, {
        name: d.title + '.esgame',
        folder: '游戏包',
        access: 'private',
      })
      await api('admin/package', { id, entry: d.entry, index: pack.index })
      c.items.unshift({
        type: 'games',
        id: crypto.randomUUID(),
        title: d.title,
        subtitle: d.subtitle,
        cover,
        body: d.body,
        version: d.version,
        package: id,
        entry: d.entry,
        orientation: pack.auto.orientation,
        updated: Date.now(),
        draft: true,
        unfeatured: true,
      })
      break
    }
    case 'content': {
      let a = c.items.find((i) => i.id === d.id)
      if (!a) {
        a = { type: d.type, id: crypto.randomUUID() }
        c.items.unshift(a)
      }
      for (const k of [
        'title',
        'subtitle',
        'body',
        'version',
        'cover',
        'url',
        'download',
      ])
        if (k in d) a[k] = d[k].trim()
      for (const k of ['cover', 'url', 'download'])
        if (a[k] && !safe(a[k])) throw Error('请输入有效的安全地址')
      if (d.coverFile?.size) a.cover = await poster(d.coverFile)
      if (d.mediaFile?.size) {
        a.url = fileUrl(
          await send(d.mediaFile, { folder: types[a.type], access: 'public' }),
        )
        a.video = d.mediaFile.type.startsWith('video/')
      }
      if (a.type === 'photos' && !a.video && !a.cover) a.cover = a.url
      if (
        ['photos', 'links', 'files', 'games', 'music'].includes(a.type) &&
        !a.url &&
        !a.package
      )
        throw Error('请提供媒体或目标地址')
      a.unfeatured = !d.featured
      a.draft = !!d.draft
      a.updated = Date.now()
      break
    }
    case 'upload':
      for (let f of form.elements.files.files) {
        if (d.compress && /^image\/(jpeg|png|webp)$/.test(f.type))
          f = await compress(f, 2560, 86, 'webp')
        await send(f, d)
      }
      return refresh('上传完成')
    case 'editfile':
      await api('admin/file', d)
      return refresh()
    case 'moderate':
      await api('admin/moderate', d)
      return refresh()
    case 'eventEdit':
      c.event = {
        id: d.newEvent || !c.event.id ? crypto.randomUUID() : c.event.id,
        title: d.title,
        body: d.body,
        endLocal: d.end,
        end: new Date(d.end).toISOString(),
      }
      break
    case 'vault':
      v.clip = d.text
      await vaultSave(v)
      return refresh()
    case 'note':
      v.notes.unshift({ text: d.text, due: d.due, id: crypto.randomUUID() })
      await vaultSave(v)
      return refresh()
    case 'password':
      if (d.next !== d.repeat) throw Error('两次输入的密码不一致')
      await api('admin/password', d)
      location.reload()
      return
    case 'restore': {
      if (d.backup.size > 5000000) throw Error('备份超过 5 MB')
      const parsed = JSON.parse(await d.backup.text())
      if (!parsed.tables || !('site' in parsed)) throw Error('无法识别该备份')
      if (!confirm('确认恢复配置和工作台？将替换当前内容。')) return
      const site = merge(parsed.site)
      if (
        !['shortcuts', 'tools', 'cards', 'hidden', 'items'].every((k) =>
          Array.isArray(site[k]),
        )
      )
        throw Error('备份内容错误')
      await persist(site)
      await vaultSave(parsed.vault || { clip: '', notes: [] })
      return refresh()
    }
    default:
      throw Error('操作无效')
  }
  await persist(c)
  await refresh(key === 'package' ? '草稿已保存，可先试玩再发布' : '已保存')
}
