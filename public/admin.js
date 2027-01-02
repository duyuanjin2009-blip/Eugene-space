import {eventFields,mode,fieldModes} from './event-fields.js'
import {brandedTitle} from './paths.js'
import {welcomeFields,previewWelcome,welcomeSettings} from './welcome.js'
import { publishPackage } from './importer.js'
import {
  loginOptions,
  signIn,
  securityCenter,
  proofFields,
} from './identity.js'
import { projectEditor, githubSettings } from './projects.js'
import { assistantSettings, writing } from './assistant.js'
import { drive } from './drive.js'
import { statusAdmin } from './monitor.js'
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
  gamePath,
  packageUrl,
  monitorGame,
} from './pages.js'
import { art, home } from './home.js'
import { scan, upload, compress } from './importer.js'
import { webAdmin } from './web.js'
const nav = {
  overview: '概览',
  appearance: '外观',
  profile: '资料与首屏',
  content: '发布中心',
  web: '静态网页',
  works: '作品',
  projects: '项目库',
  blog: '博客',
  notice: '公告',
  photos: '相册',
  music: '音乐',
  links: '网址',
  resources: '下载资源',
  games: '游戏',
  cinema: '3D 放映厅',
  files: '文件',
  messages: '留言与审核',
  event: '活动',
  vault: '私人工作台',
  assistant: 'AI 设置',
  status: '运行状态',
  security: '安全中心',
  system: '版本与用量',
  popups: '弹窗公告',
}
const types = {
  projects: '项目库',
  works: '作品',
  games: '游戏',
  cinema: '3D 放映厅',
  blog: '博客',
  notice: '公告',
  music: '音乐',
  photos: '相册',
  links: '导航',
  files: '下载链接',
}
const layouts = {
  B1: 'B1 · 雪山星空',
  B2: 'B2 · 工具工作台',
  B3: 'B3 · 作品展厅',
  M: 'M · 独立杂志',
}
const req = 'required'
const tick = (name, checked, label) =>
  `<label class="tick"><input type="checkbox" name="${esc(name)}" ${checked ? 'checked' : ''}>${esc(label)}</label>`
const idField = (id) => `<input type="hidden" name="id" value="${esc(id)}">`
const count = (n, label) =>
  stub(`<small>${label}</small><b class="result">${n}</b>`)
const access = {
  private: '仅管理员',
  code: '提取码分享',
  public: '公开资源库',
}
const two = (a, b) => `<div class="split">${a}${b}</div>`
const strongPass =
  'minlength=12 maxlength=128 required autocomplete="new-password"'
const heading = (k, tools) =>
  `<div class="spread">${headline(k)}${group(tools)}</div>`
import {coverControls,setupCover} from './game-cover.js'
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
    `<div class="textbody">${stub(htmlForm('login', fields, setup ? '完成初始化' : '登录')+link('account','返回用户登录','soft'))}</div>`,
  )
}
async function persist(c) {
  const r = await api('admin/save', {
    id: 'site',
    rev: dash.site.rev,
    data: c,
  })
  if (dash.site.data?.theme !== c.theme && c.theme) localStorage.removeItem('esTheme')
  dash.site = { data: c, rev: r.rev }
  S.rev = r.rev
  S.c = merge(c)
  S.c.items = S.c.items.filter(x=>!x.draft&&(!x.publishAt||x.publishAt<=Date.now())&&(!x.endAt||x.endAt>Date.now()))
  S.track = 0
  S.slide = 0
  document.title = brandedTitle(S.c.brand)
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
      `<b class="${dash.used > 8e9 ? 'warning' : ''}">${size(dash.used)} / 9 GB</b><div class="bar"><i style="width:${(100 * dash.used) / dash.cap}%"></i></div>
 <p class="muted">${dash.used >= 8e9 ? '已达 8 GB 预警值，请整理文件。' : dash.used >= 7e9 ? '已达 7 GB，请关注剩余容量。' : ''}本月站内读取 ${dash.ops?.find((x) => x.item === 'r2:get')?.n || 0} 次，写入 ${dash.ops?.find((x) => x.item === 'r2:put')?.n || 0} 次。按站内文件合计，到 9 GB 停止上传。账单用量和操作次数以 Cloudflare 为准。</p>`,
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
    '<section class="box stack"><h2>账号与验证</h2><div class="flow">'+link('six/panel/sms','短信服务设置','primary')+link('users','用户与测试账号','soft')+link('users/guard','人机验证','soft')+link('mailadmin','邮件服务','soft')+link('six/panel','第三方登录','soft')+link('ops61','运营与功能管理','soft')+'</div></section>'+
    '<div class="flow">'+['cost','backup','posts','journal','rooms','clone'].map(k=>link(k,names[k],'soft')).join('')+'</div>'+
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
              link('layout','首页布局与毛玻璃','soft') + link('admin/appearance', '切换模板', 'primary') +
                link('admin/content', '发布中心', 'soft'),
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
          `<div class="optionpic">${art(['alpine', 'board', 'pen', 'album'][i])}<span>${layouts[k]}</span></div>` +
            btn('preview:' + k, '预览此布局', 'soft'),
        ),
      )
      .join('')}</div>` +
      htmlForm(
        'appearance',
        two(
          stub(
            headline('默认模板') +
              link('admin/profile','编辑首屏 Logo 与联系方式','soft') +
              link('layout','首页编辑器 · Beta','soft') +
              select('首页版本','homeVersion',c.homeVersion,{new:'新版首页 · 功能直达',original:'原版首页 · 保留原布局'}) +
              select('电脑端', 'desktop', c.desktop, layouts) +
              select('手机端', 'mobile', c.mobile, layouts) +
              tick('visitor', c.visitor, '允许访客在「更多」中选择个人模板') +
              tick('motion', c.motion, '开启背景动效'),
          ),
          stub(
            headline('外观和节日') +
              select('内页与后台配色', 'skin', c.skin, {
                magazine: '独立杂志',
                classic: '经典雪山（原版）',
              }) +
              select('桌面模式外观', 'deskStyle', c.deskStyle, {
                retro: '复古彩色',
                classic: '经典壁纸',
              }) +
              select('默认主题', 'theme', c.theme, {
                dark: '深色',
                day: '浅色',
                black: '纯黑',
                cycle: '按时间 · 7–19 时日间',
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
                auto: '全年自动 · 节日优先，其余按四季',
                dragon:'端午 · 竹叶粽香',
                christmas:'圣诞 · 松树礼物',
                winter: '冬日飘雪',
                spring: '落樱',
                autumn: '秋叶',
                stars: '星光',
                newyear: '新年 · 红灯金雨',
                fireworks:'跨年 · 灯笼烟花',
                moon:'中秋 · 月桂流光',
                summer:'仲夏 · 萤火',
                heart:'七夕 · 心愿',
                lantern:'元宵 · 天灯',
              })+
              select('节日效果密度','seasonPower',c.seasonPower||'normal',{light:'轻柔',normal:'适中',rich:'丰富'})+
              select('随机掉落彩蛋','giftRate',c.giftRate||'normal',{normal:'开启 · 适中',rare:'开启 · 偶尔',often:'开启 · 频繁',off:'关闭'})+
              '<small>开启背景动效后，自动模式每天都有装饰。浏览时有机会接到礼物，点开查看祝福。减少动态效果时暂停。</small>'+
              select('点击特效 · 独立开关','tapStyle',c.tapStyle||'off',{off:'关闭',prism:'棱镜彩带',halo:'水光双环',spark:'开启 · 碎星',wave:'开启 · 涟漪',flower:'开启 · 花瓣',heart:'开启 · 爱心'}),
          ),
        ) +
          `<div class="grid">${stub(headline('快捷入口') + order('shortcuts', c.shortcuts)) + stub(headline('常用工具') + order('tools', c.tools)) + stub(headline('首页卡片顺序（B1、B2、杂志）') + order('cards', c.cards))}</div>` +
          stub(
            headline('首页卡片与入口') +
              ['desktop', 'mobile']
                .map(
                  (side) =>
                    '<div class="stack"><b>' +
                    (side === 'mobile' ? '手机' : '电脑') +
                    '</b>' +
                    [0, 1, 2]
                      .map((i) =>
                        select(
                          '卡片 ' + (i + 1),
                          side + 'Slot' + i,
                          c[side + 'Slots']?.[i] || '',
                          {
                            '': '跟随默认顺序',
                            off: '不展示',
                            player: '音乐播放器',
                            ...Object.fromEntries(
                              c.items
                                .filter((a) => !a.draft)
                                .map((a) => [a.id, a.title]),
                            ),
                          },
                        ),
                      )
                      .join('') +
                    field(
                      '快捷入口顺序 · 用英文逗号分隔',
                      side + 'Pins',
                      (c[side + 'Pins'] || c.shortcuts).join(','),
                    ) +
                    '</div>',
                )
                .join('') +
              '<small>可选入口 ' +
              [
                ...new Set([
                  ...c.shortcuts,
                  'web',
                  'notice',
                  'cinema',
                  'games',
                  'projects',
                  'files',
                  'photos','account','gallery',
                  'music',
                  'tools',
                  'assistant',
                  'desk',
                ]),
              ].join(' / ') +
              '</small>' +
              headline('显示栏目') +
              group(
                [
                  ...defaultSettings.shortcuts,'gallery',
                  'about',
                  'assistant',
                  ...c.tools,
                  'cinema',
                  'web',
                  'notice',
                  'projects',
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
        welcomeFields(c) +
        field('签名', 'tagline', c.tagline, 'text', 'maxlength=60') +
        field('个人介绍', 'bio', c.bio, 'area') +
        field('头像图片地址', 'avatar', c.avatar) +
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
      '保存并发布资料与首屏',
    ),
  )
}
const currentType = () => (page === 'resources' ? 'files' : page)
const prompts = {
  works: '新建作品',
  blog: '撰写文章',
  notice: '发布公告',
  web: '发布静态网页',
  video: '上传视频',
  drive: '上传文件',
  photos: '上传照片',
  music: '添加音乐',
  links: '添加网址',
  files: '添加下载资源',
  games: '上传游戏',
  cinema: '上传 3D 网页',
  projects: '添加项目',
}
function publishCenter(c) {
  return (
    '<div class="flow">'+link('publish','＋ 写文章','primary')+link('posts','文章管理','soft')+link('clone','网页复刻','soft')+'</div><div class="pubgrid">' +
    Object.entries(prompts)
      .map(([k, label]) => {
        const items = c.items.filter((i) => i.type === k),
          drafts = items.filter((i) => i.draft).length
        const dest =
          { files: 'resources', drive: 'files', video: 'photos' }[k] || k
        return (
          '<article class="box pubTile">' +
          btn(
            'quick:' + k,
            icon(
              {
                projects: 'github',
                drive: 'files',
                video: 'play',
                notice: 'blog',
              }[k] || k,
            ) +
              '<strong>' +
              label +
              '</strong>',
          ) +
          link(
            'admin/' + dest,
            '管理' +
              (k === 'video' ? '相册' : nav[dest]) +
              ' ↗' +
              (['web', 'video', 'drive'].includes(k)
                ? ''
                : ' · ' + drafts + ' 草稿'),
          ) +
          '</article>'
        )
      })
      .join('') +
    '</div>'
  )
}
function catalog(c, games = false) {
  const cinema = page === 'cinema',
    type = currentType(),
    items = c.items.filter((a) => a.type === type)
  return rows(
    stub(
      heading(
        nav[page],
        cinema
          ? btn('import', '上传 3D 网页', 'primary')
          : btn(
              'edit:new',
              games ? '添加游戏链接' : prompts[type],
              games ? 'soft' : 'primary',
            ) + (games ? btn('import', '上传游戏', 'primary') : ''),
      ) +
        (cinema
          ? '<p class="muted">上传静态 ZIP，自动查找 index.html。模型、纹理和脚本请随包提供，使用相对路径。保存草稿后可预览。</p>'
          : games
            ? '<p class="muted">可上传 HTML 或 ZIP。识别入口、名称、简介、版本、操作说明、方向和封面后，先保存成草稿再试玩。</p>'
            : '') +
        field('快速筛选', 'filterItem') +
        (items
          .map(
            (
              a,
            ) => `<div class="fileline" data-item="${esc(a.title)}"><div class="info"><b>${esc(a.title)}</b><small>${types[a.type]} · ${a.draft ? '草稿' : '已发布'}　${esc(a.version)}</small></div>
 ${['games', 'cinema'].includes(a.type) && (a.package || a.id === 'slick') ? btn('trial:' + a.id, cinema ? '预览' : '试玩', 'soft') : !a.draft ? link('item/' + a.id, '查看', 'soft') : ''}
 ${btn('edit:' + a.id, '编辑', 'soft') + btn('publish:' + a.id, a.draft ? '发布' : '下架', a.draft ? 'primary' : 'soft') + btn('remove:' + a.id, '删除', 'danger')}</div>`,
          )
          .join('') || empty('还没有内容')),
    ) +
      (games && !cinema
        ? stub(
            headline('最近提交的游戏成绩') +
              (dash.scores
                .map(
                  (x) =>
                    `<div class="spread">${esc(x.name)} · ${x.value}${btn('scoreDelete:' + x.id, '移除', 'danger')}</div>`,
                )
                .join('') || empty('暂无成绩')),
          )
        : page === 'projects'
          ? '<section id="githubSettings" class="box stack">正在加载 GitHub 设置…</section>'
          : ''),
  )
}
function edit(a) {
  const k = a.type,
    has = (...keys) => keys.includes(k)
  const url = (label) => field(label, 'url', a.url)
  const uploadField = (label, accept) =>
    field(
      label,
      'mediaFile',
      '',
      'file',
      (accept ? 'accept="' + accept + '"' : '') +
        (!a.id && k === 'photos' ? ' multiple' : ''),
    )
  const body = (label) =>
    field(
      label,
      'body',
      a.body,
      'area',
      k === 'blog' ? 'style="min-height:32vh"' : '',
    )
  const title = field(
    {
      blog: '文章标题',
      music: '曲名',
      photos: '标题（多选时按文件名命名）',
      links: '网站名称',
    }[k] || '名称',
    'title',
    a.title,
    'text',
    'required maxlength=90',
  )
  const sub = field(
    { blog: '摘要', music: '歌手 / 专辑', photos: '相册名称', links: '分组' }[
      k
    ] || '分类或简介',
    'subtitle',
    a.subtitle,
  )
  const version = field('版本', 'version', a.version)
  const cover =
    field('封面地址', 'cover', a.cover) +
    field('选择封面', 'coverFile', '', 'file', 'accept="image/*"')
  const download = field('下载地址', 'download', a.download)
  const blocks = {
    notice: title + sub + body('公告正文'),
    works:
      title +
      two(sub, version) +
      body('作品介绍') +
      url('演示地址') +
      download +
      cover,
    blog: title + sub + body('正文') + cover,
    music:
      uploadField('选择音频', 'audio/*') +
      url('或填写音频地址') +
      title +
      sub +
      body('歌词（支持 LRC 时间标记）') +
      cover,
    photos:
      uploadField(
        a.id ? '替换照片或视频' : '选择照片或视频，可多选',
        'image/*,video/*',
      ) +
      url('或填写单个媒体地址') +
      title +
      sub +
      body('拍摄说明'),
    links: title + url('网站地址') + sub + body('网站简介'),
    files:
      uploadField('选择公开下载文件', '') +
      url('或填写下载地址') +
      title +
      two(sub, version) +
      body('下载说明'),
    games:
      title +
      two(sub, version) +
      body('玩法与操作') +
      (!a.package && a.id !== 'slick' ? url('游戏网址') : '') +
      cover +
      download,
    cinema: title + two(sub, version) + body('观影说明') + cover,
  }
  modal(
    (a.id ? '编辑' : '新建') + types[k],
    htmlForm(
      'content',
      idField(a.id || '') +
        '<input type=hidden name=type value="' +
        k +
        '">' +
        blocks[k] +
        field('标签 · 逗号分隔', 'tags', a.tags) +
        (has('works', 'games')
          ? tick('featured', !a.unfeatured, '在 B3 精选轮播展示')
          : '') +
        (k !== 'links'
          ? '<small>新上传的素材随内容发布和下架，草稿素材仅站主可见。已有公开链接的权限保持不变。</small>'
          : '') +
        tick('listed', !!a.listed, '发布时将新素材单独列入公开资源库') +
        tick('draft', !!a.draft, '保存为草稿，暂不展示条目') +
        '<div class="muted progress"></div>',
      '保存' + types[k],
    ),
    'wide',
  )
  const form = $('#sheet form')
  writing(form)
  const writer = $('.writer', form)
  if (writer) {
    const leaf = document.createElement('select')
    leaf.className = 'entry'
    leaf.ariaLabel = '生成内容'
    leaf.innerHTML =
      '<option value="body">正文</option><option value="title">标题</option><option value="subtitle">分类 / 简介</option><option value="tags">标签</option>'
    leaf.onchange = () => {
      form.elements.instruction.value =
        '根据材料生成' +
        leaf.selectedOptions[0].textContent +
        '，只输出最终文本。标签用逗号分隔。'
    }
    $('[data-ai=compose]', form).before(leaf)
  }
  const key = 'draft:' + k + ':' + (a.id || 'new')
  form.dataset.draft = key
  const bar = document.createElement('div')
  bar.className = 'flow editorActions'
  bar.innerHTML =
    '<button type="button" class="soft" id="draftIt">存草稿</button><button type="button" class="soft" id="seeIt">预览</button><button type="button" class="primary" id="publishIt">发布</button><small></small>'
  form.append(bar)
  $('#draftIt').onclick = () => {
    form.elements.draft.checked = true
    form.requestSubmit()
  }
  $('#publishIt').onclick = () => {
    form.elements.draft.checked = false
    form.requestSubmit()
  }
  $('#seeIt').onclick = () => {
    const old = $('.draftPreview', form)
    if (old) return old.remove()
    const view = document.createElement('article')
    view.className = 'draftPreview box stack'
    const v = form.elements,
      src = v.mediaFile?.files[0] || v.coverFile?.files[0]
    view.innerHTML =
      '<h2>' +
      esc(v.title.value) +
      '</h2><small>' +
      esc(v.subtitle?.value) +
      '</small><p class="copy">' +
      esc(v.body?.value) +
      '</p>'
    if (src && /^(image|video|audio)\//.test(src.type)) {
      const media = document.createElement(
        src.type.startsWith('image') ? 'img' : src.type.split('/')[0],
      )
      media.src = URL.createObjectURL(src)
      media.controls = true
      media.style.maxWidth = '100%'
      view.prepend(media)
      sheet.addEventListener('close', () => URL.revokeObjectURL(media.src), {
        once: true,
      })
    }
    bar.before(view)
    view.scrollIntoView({ block: 'center' })
  }
  if (sessionStorage[key]) {
    const recover = document.createElement('button')
    recover.type = 'button'
    recover.className = 'soft'
    recover.textContent = '恢复本机未保存内容（文件需重选）'
    recover.onclick = () => {
      for (const [name, value] of Object.entries(
        JSON.parse(sessionStorage[key]),
      ))
        if (form.elements[name]) form.elements[name].value = value
      recover.remove()
    }
    form.prepend(recover)
  }
  form.addEventListener('input', () => {
    const data = {}
    for (const el of $$('input[type=text],textarea', form))
      if (el.name) data[el.name] = el.value
    try {
      sessionStorage[key] = JSON.stringify(data)
      $('small', bar).textContent = '已暂存文字'
    } catch {}
  })

  const media = $('#sheet [name=mediaFile]')
  if (media)
    media.onchange = () => {
      const f = media.files[0]
      if (!f) return
      const fields = media.form.elements
      if (!fields.title.value || fields.title.value === media.dataset.auto)
        fields.title.value = media.dataset.auto = baseName(f)
      const match = f.name.match(/v\d+(?:\.\d+)+/i)
      if (match && fields.version && !fields.version.value)
        fields.version.value = match[0]
      if (k === 'files' && !fields.subtitle.value)
        fields.subtitle.value = (f.type || '文件') + ' · ' + size(f.size)
      $('.progress', media.form).textContent =
        media.files.length +
        ' 项 · ' +
        size([...media.files].reduce((s, i) => s + i.size, 0))
    }
}
function baseName(f) {
  return (
    f.name
      .replace(/\.[^.]+$/, '')
      .replace(/[-_]/g, ' ')
      .trim()
      .slice(0, 90) || f.name.slice(0, 90)
  )
}
function messages() {
  return '<section class="box stack" id="review5">读取初审队列…</section>'+rows(
    dash.board
      .map((r) =>
        stub(
          heading(
            esc(r.name),
            `<small>${esc(prettyName(r.section))} · ${date(r.created)} · ${r.shown ? '已公开' : '待审核'}</small>`,
          ) +
            `<p class="copy">${esc(r.body)}</p>` +
            '<div id="note5-'+esc(r.id)+'"></div>'+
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
          '<fieldset class="enroll516 config516"><legend>报名表单</legend><small>按当前活动选择收集项。关闭后新报名不再收集，已有资料保留。仅管理员可查看详情。</small>'+
          eventFields.map(([k,t])=>select(t,'enroll_'+k,mode(e.fields,k),fieldModes)).join('')+'</fieldset>'+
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
          .map(x=>'<div class="spread"><p>'+esc(x.name)+'　'+date(x.created)+'</p>'+(x.hasData?btn('entryDetails:'+x.num,'查看报名资料','soft','查看报名资料'):'')+'</div>')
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
  return '<section class="box stack"><h2>管理员登录与账号绑定</h2><p>保留主邮箱，可另绑 Google 账号用于登录。</p>'+link('auth40','Google 授权与绑定','primary')+'</section>'+two(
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
      headline('最近 15 次配置与内容快照') +
        '<div class="stack" style="max-height:200px;overflow:auto" id="snapshots"></div>' +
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
  return '<div id="disk"></div>'
}
export async function admin(k = 'overview') {
  const here = location.hash
  const auth = await api('auth')
  if (here !== location.hash) return
  S.admin = auth.admin
  if (!S.admin) {
    authorise(auth.setup)
    if (!auth.setup) loginOptions(auth)
    if(auth.challenge){
      $('button[type=submit]',$('[data-form=login]')).insertAdjacentHTML('beforebegin','<div class="turn" data-scene="admin" data-key="'+esc(auth.challenge)+'"></div>')
      ;(await import('./pages.js')).challenges()
    }
    return
  }
  page = Object.hasOwn(nav, k) ? k : 'overview'
  const next = await api('admin/dashboard?section=' + page)
  if (here !== location.hash) return
  dash = next
  S.files = dash.files
  const c = cfg()
  S.c = merge(c)
  S.c.items = S.c.items.filter((a) => !a.draft)
  const render = {
    overview,
    appearance: () => appearance(c),
    profile: () => profile(c),
    assistant: () =>
      '<section id="aiSettings" class="box stack">正在加载…</section>',
    projects: () => catalog(c),
    content: () => publishCenter(c),
    web: () => '<section id="webAdmin" class="box stack">加载网页…</section>',
    ...Object.fromEntries(
      ['works', 'notice', 'blog', 'photos', 'links', 'music', 'resources'].map(
        (k) => [k, () => catalog(c)],
      ),
    ),
    games: () => catalog(c, true),
    cinema: () => catalog(c, true),
    messages,
    event: () => events(c.event),
    vault,
    security: () =>
      '<div class="stack"><div class="stack" id="securityBox"></div>' +
      security() +
      '</div>',
    system: () => '<div id="systemInfo" class="stack"></div>',
    popups: () => '<div id="popupAdmin" class="stack"></div>',
    files,
    status: () => '<section class="box" id="monitor">正在加载…</section>',
  }
  wrap(
    nav[page],
    `<nav class="adminnav">${Object.entries(nav)
      .map(([x, t]) => link('admin/' + x, t, x === page ? 'active' : ''))
      .join('')}<small>会员管理</small><a href="#six/panel">内测与服务</a><a href="#six/review">审核与订单</a><a href="#six/translations">翻译中心</a></nav><div class="flow vlinks">${["control","friendAdmin","pulse","seo","users","mailadmin","studio","library","shares","storage","records","languages"].map(k=>link(k,names[k],"soft")).join("")}</div>${render[page]()}`,
  )
  if(page==='messages')import('./review5.js').then(m=>m.start($('#review5'))).catch(()=>toast('初审面板暂时不可用，可继续人工审核'))
  $('.container').classList.add('console')
  const navLabels = {
    overview: '站点管理',
    content: '内容发布',
    files: '资源与互动',
    assistant: '服务与系统',
  }
  for (const [k, title] of Object.entries(navLabels))
    $('.adminnav a[href="#admin/' + k + '"]')?.insertAdjacentHTML(
      'beforebegin',
      '<small>' + title + '</small>',
    )
  const active = $('.adminnav .active')
  if (active)
    active.parentNode.scrollLeft =
      window.innerWidth < 1000 ? active.offsetLeft - 70 : 0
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
  if (innerWidth < 1000) {
    const navEl = $('.adminnav')
    const jump = document.createElement('select')
    jump.setAttribute('aria-label', '切换后台栏目')
    for (const [k, n] of Object.entries(nav))
      jump.add(new Option(n, k, false, k === page))
    for (const a of navEl.querySelectorAll('a[href^="#six/"]'))
      jump.add(new Option(a.textContent, a.hash))
    jump.onchange = () => (location.hash = jump.value.startsWith('#') ? jump.value : 'admin/' + jump.value)
    $('.section-title h1').after(jump)
  }
  if (page === 'profile') previewWelcome($('[data-form=profile]'))
  if (page === 'files') $('#disk').replaceWith(drive(dash, true))
  if (page === 'overview') {
    const issues = c.items.filter(
      (x) =>
        !x.draft &&
        ['games', 'cinema', 'works'].includes(x.type) &&
        !x.cover &&
        !x.art,
    )
    const duplicates = c.items.filter(
      (a, i) => a.url && c.items.slice(0, i).some((x) => x.url === a.url),
    )
    const first = $('.console > .stack')
    if (first) {
      ;(await import('./desk37.js')).desk(first,c,nav,dash)
      const section = document.createElement('section')
      section.className = 'box stack'
      section.innerHTML =
        '<h2>内容检查</h2><div class="flow">' +
        link(
          'admin/content',
          c.items.filter((x) => x.draft).length + ' 个草稿',
          'soft',
        ) +
        link('admin/files', '文件管理', 'soft') +
        btn('ask', 'AI 分析站点', 'soft') +
        '</div><small>缺少封面 ' +
        issues.length +
        ' 项 · 重复链接 ' +
        duplicates.length +
        ' 项</small><div class="flow">' +
        [...new Set([...issues, ...duplicates])]
          .slice(0, 12)
          .map((x) => link('admin/' + x.type, esc(x.title), 'soft'))
          .join('') +
        '</div><button type="button" class="soft">检查站内资源链接</button><p role=status></p>'
      first.append(section)
      $(
        'button:last-of-type',
        section.querySelector(':scope > .flow'),
      )?.setAttribute('title', '勾选分析授权后再提问')
      section.querySelector(':scope > button').onclick = async (e) => {
        const t = $('[role=status]', section),
          b = e.target
        b.disabled = true
        const paths = [
          ...new Set(
            c.items
              .flatMap((a) => [a.url, a.cover, a.download])
              .filter((v) => v?.startsWith('/api/file/')),
          ),
        ]
        let bad = 0
        for (const [i, v] of paths.entries()) {
          t.textContent = '正在检查 ' + (i + 1) + ' / ' + paths.length
          if (
            !(await fetch(v, { method: 'HEAD' })
              .then((r) => r.ok)
              .catch(() => false))
          )
            bad++
        }
        t.textContent =
          '已查 ' + paths.length + ' 个站内资源 · ' + bad + ' 个无法读取'
        b.disabled = false
      }
    }
  }
  const quick = S.quick
  delete S.quick
  if (page === 'web') await webAdmin(quick === 'web')
  if (page === 'system') await (await import('./system.js')).systemPanel()
  if (page === 'popups') await (await import('./popups.js')).popupAdmin()
  if (page === 'security') {
    securityCenter().catch((e) => toast(e.message))
    const logs = await api('admin/history')
    if ($('#snapshots')) {
      $('#snapshots').innerHTML =
        logs
          .map(
            (x) =>
              '<button class="soft" data-snap="' +
              x.id +
              '">' +
              new Date(x.time).toLocaleString() +
              ' · 恢复</button>',
          )
          .join('') || '暂无历史'
      $('#snapshots').onclick = async (e) => {
        const id = e.target.dataset.snap
        if (!id || !confirm('恢复这次站点配置和内容？不会恢复已删除的文件。'))
          return
        try {
          await persist((await api('admin/snapshot?id=' + id)).site)
          await refresh()
        } catch (err) {
          toast(err.message)
        }
      }
    }
  }
  if (quick && page !== 'web') {
    if (quick === 'drive') $('[data-drive=upload]').click()
    else if (['games', 'cinema'].includes(page)) importDialog()
    else if (page === 'photos') {
      edit({ type: 'photos', draft: true })
      const video = quick === 'video'
      const f = $('[name=mediaFile]', sheet)
      f.accept = video ? 'video/*' : 'image/*'
      f.closest('label').querySelector('span').textContent = video
        ? '选择视频，可多选'
        : '选择图片，可多选'
    } else $('[data-act="edit:new"]')?.click()
  }
  if (page === 'status') await statusAdmin()
  if (page === 'assistant') await assistantSettings()
  if (page === 'projects') await githubSettings()
  if (active && innerWidth >= 1000)
    active.parentElement.scrollTop = Math.max(0, active.offsetTop - 190)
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
let coverUrls = []
function clearCoverUrls() {
  for (const u of coverUrls) URL.revokeObjectURL(u)
  coverUrls = []
}
function inspect(entry) {
  const a = entryPack.inspect(entry)
  entryPack.auto = a
  if (scanUrl) URL.revokeObjectURL(scanUrl)
  clearCoverUrls()
  scanUrl = a.cover ? URL.createObjectURL(a.cover) : ''
  const st = entryPack.fileStats || {}
  const statsParts = [
    st.html ? `HTML ${st.html}` : '',
    st.js ? `脚本 ${st.js}` : '',
    st.css ? `样式 ${st.css}` : '',
    st.img ? `图片 ${st.img}` : '',
    st.audio ? `音频 ${st.audio}` : '',
    st.model ? `模型 ${st.model}` : '',
  ].filter(Boolean)
  const warnings = [
    entryPack.skipped?.length
      ? '已排除隐藏文件或开发资料：' + entryPack.skipped.join('、')
      : '',
    a.sdk?.length
      ? '检测到 SDK 或统计脚本：' +
        a.sdk.join('、') +
        '。外部请求受限，发布前请在草稿中试玩。'
      : '',
    a.wasm ? '包含 WebAssembly，请在目标设备上预览启动和操作。' : '',
    a.missing.length
      ? '缺少本地文件或路径有误：' + a.missing.slice(0, 8).join('、')
      : '',
    a.caseMismatch?.length
      ? '检测到路径大小写不一致（上线后可能加载失败）：' +
        a.caseMismatch.slice(0, 5).join('、')
      : '',
    a.external.length
      ? '发现外部依赖。隔离环境会拦截外部脚本及网络请求，请随包提供依赖。'
      : '',
    cfg().items.some((x) => x.title.toLowerCase() === a.title.toLowerCase())
      ? '已存在同名作品，本次将新增草稿，不覆盖原作。'
      : '',
  ].filter(Boolean)
  const coverPicker =
    a.covers?.length > 1
      ? `<div class="flow" style="gap:8px;flex-wrap:wrap" id="coverChoices">${a.covers
          .map((c, idx) => {
            const u = URL.createObjectURL(c.file)
            coverUrls.push(u)
            return `<button type="button" class="soft" data-cover-idx="${idx}" title="${esc(c.key)}" style="padding:3px;border-radius:10px;${idx === 0 ? 'outline:2px solid var(--accent,#10c981)' : ''}"><img src="${u}" alt="" style="width:68px;height:44px;object-fit:cover;border-radius:7px;display:block"></button>`
          })
          .join('')}</div>`
      : ''
  $('#details').innerHTML = rows(
    `<small>${entryPack.count} 个文件 · 解压后 ${size(entryPack.blob.size)} · 最大资源 ${size(Math.max(...entryPack.index.map((x) => x[2])))} · ${esc({ portrait: '竖屏', landscape: '横屏' }[a.orientation] || '自适应')}${entryPack.skippedCount ? ` · 已自动过滤 ${entryPack.skippedCount} 个冗余文件` : ''}</small>` +
      (statsParts.length ? `<small>${statsParts.join(' · ')}</small>` : '') +
      warnings.map((t) => `<p class="warning copy">${esc(t)}</p>`).join('') +
      field(
        page === 'cinema' ? '作品名称' : '游戏名称',
        'title',
        a.title,
        'text',
        'required maxlength=90',
      ) +
      two(
        field('简介', 'subtitle', a.subtitle),
        field('版本', 'version', a.version),
      ) +
      field(
        page === 'cinema' ? '观看说明' : '玩法说明',
        'body',
        a.body,
        'area',
      ) +
      (scanUrl
        ? `<img id="scanPreview" class="filepreview" src="${scanUrl}" alt="识别出的封面">`
        : '<small>未检测到封面，可自行选择。</small>') +
      (page==='games'&&entryPack.count===1?coverControls():'') +
      coverPicker +
      field(
        '替换封面（随作品发布）',
        'poster',
        '',
        'file',
        'accept="image/*"',
      ) +
      '<div class="progress muted"></div>' +
      save('上传并保存为草稿'),
  )
  if($('#gameCover'))setupCover($('#gameCover'),entryPack,entry)
  const picker = $('#coverChoices')
  if (picker) {
    picker.onclick = (ev) => {
      const btnEl = ev.target.closest('[data-cover-idx]')
      if (!btnEl) return
      const idx = Number(btnEl.dataset.coverIdx)
      const picked = a.covers[idx]
      if (!picked) return
      entryPack.auto.cover = picked.file
      const prev = $('#scanPreview')
      if (prev) prev.src = coverUrls[idx]
      for (const el of $$('[data-cover-idx]', picker))
        el.style.outline = el === btnEl ? '2px solid var(--accent,#10c981)' : ''
    }
  }
  const form = $('#sheet form')
  writing(form)
}
function importDialog() {
  entryPack = null
  clearCoverUrls()
  modal(
    page === 'cinema' ? '导入 3D 网页' : '智能导入游戏',
    `<form data-form="package" class="stack">${field(page === 'cinema' ? '选择 ZIP 或单个 HTML' : 'HTML 或 ZIP · 自动查找游戏入口', 'packageFile', '', 'file', 'required accept=".html,.htm,.zip"')}<small>ZIP 最多 300 MB，解压后最多 500 MB、5000 个文件，单个资源最多 200 MB。请在上传期间保留此页面。</small><div id="entries"></div><div id="details"></div></form>`,
    'wide',
  )
  $('[name=packageFile]').onchange = async (e) => {
    const file = e.target.files[0],
      details = $('#details')
    entryPack = null
    details.textContent = '正在识别文件…'
    $('#entries').innerHTML = ''
    try {
      const pack = await scan(file, (msg) => {
        if (details.isConnected && e.target.files[0] === file)
          details.textContent = msg
      })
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
      if (details.isConnected && e.target.files[0] === file)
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
    case 'quick': {
      const dest =
        { files: 'resources', drive: 'files', video: 'photos' }[id] || id
      S.quick = id
      location.hash = 'admin/' + dest
      return
    }
    case 'preview':
      S.preview = id
      home(id)
      window.scrollTo(0, 0)
      app.insertAdjacentHTML(
        'beforeend',
        `<div class="previewbar">${Object.keys(layouts)
          .map((x) => btn('preview:' + x, x, 'soft'))
          .join('')}${btn('exitpreview', '返回设置', 'primary')}</div>`,
      )
      return
    case 'exitpreview':
      S.preview = null
      S.setSkin(null)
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
      delete c.accentSelected
      for (const k of [
        'desktopSlots',
        'mobileSlots',
        'desktopPins',
        'mobilePins',
      ])
        delete c[k]
      for (const key of [
        'desktop',
        'mobile',
        'visitor',
        'skin',
        'homeVersion',
        'deskStyle',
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
      c.edition = {...c.edition,dark:c.theme}
      c.tapStyle='off';c.seasonPower='normal';c.giftRate='normal'
      break
    case 'import':
      importDialog()
      return
    case 'edit':
      if (page === 'projects')
        return projectEditor(a || {}, dash.files, async (item) => {
          c.items = [item, ...c.items.filter((i) => i.id !== item.id)]
          await persist(c)
          await refresh()
        })
      edit(a || { type: currentType(), draft: true })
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
      if (a.type === 'cinema') {
        const win = window.open('about:blank', '_blank')
        if (win) win.opener = null
        try {
          const token = (await api('admin/preview?id=' + a.package)).token
          const dest =
            location.hostname === 'localhost'
              ? gamePath(a.package + '~' + token, a.entry)
              : 'https://3d.duyuanjin2009.site/' + a.package + '~' + token + '/'
          if (win) win.location.replace(dest)
          else
            modal(
              '预览',
              '<a class="primary" target="_blank" rel="noopener" href="' +
                esc(dest) +
                '">新窗口打开</a>',
            )
        } catch (err) {
          win?.close()
          throw err
        }
        return
      }
      const {item,token}=await api('admin/game-trial?id='+encodeURIComponent(a.id))
      const src=item.package?packageUrl(item,token):'/slick/index.html'
      modal(
        (a.type === 'cinema' ? '预览 · ' : '试玩 · ') + a.title,
        `<div class="flow"><a class="soft" href="/play.html?preview=1&amp;id=${encodeURIComponent(a.id)}" target="_blank" rel="noopener">独立窗口试玩 ↗</a><small id="trialNote" role="status">正在装入游戏，试玩数据保存在本机，与正式游玩分开。</small></div><iframe title="游戏试玩" class="gameframe" sandbox="allow-scripts allow-pointer-lock" allow="fullscreen; gamepad; autoplay"></iframe>`,
        'wide',
      )
      monitorGame(
        $('#sheet iframe'),
        a,
        (msg) => {const note=$('#trialNote');if(note)note.textContent=msg},
        () => {const note=$('#trialNote');if(note&&!note.dataset.issue)note.textContent='已加载游戏页面 · 试玩不会公开作品'},
        true,
      )
      await (await import('./game-save.js?v=516')).launchGame($('#sheet iframe'),item,src,true)
      return
    }
    case 'editfile': {
      const f = dash.files.find((i) => i.id === id)
      if (f.name.endsWith('.esweb'))
        return modal(
          '网页源文件',
          rows(
            '<p>源文件包只对管理员可见。通过网页管理更改发布范围，删除前请先检查历史版本。</p>' +
              link('admin/web', '管理网页', 'soft') +
              btn('trashFile:' + id, '移入回收站', 'danger'),
          ),
        )
      if (f.access.startsWith('trash:')) {
        modal(
          '回收站',
          group(
            btn('recoverFile:' + id, '还原文件', 'primary') +
              btn('deleteFile:' + id, '永久删除', 'danger'),
          ),
        )
        return
      }
      if (['attached', 'listed', 'staged'].includes(f.access))
        return modal(
          '内容素材',
          rows(
            '<p>发布状态由关联内容管理。</p>' +
              btn('trashFile:' + id, '移入回收站', 'danger'),
          ),
        )
      modal(
        '管理文件',
        htmlForm(
          'editfile',
          idField(id) +
            field('名称', 'name', f.name, 'text', req) +
            field('文件夹', 'folder', f.folder) +
            select('权限', 'access', f.access, access) +
            field('新提取码（已有提取码可留空保留）', 'pin') +
            btn('trashFile:' + id, '移入回收站', 'danger'),
        ),
      )
      return
    }
    case 'recoverFile':
    case 'trashFile':
      await post('trash', { id, restore: action === 'recoverFile' })
      return refresh(action === 'recoverFile' ? '已还原' : '已移入回收站')
    case 'deleteFile':
      if (
        c.items.some(
          (i) =>
            [
              i.url,
              i.cover,
              i.download,
              ...(i.attachments || []).map((f) => f.url),
            ].some((s) => s?.includes(id)) || i.package === id,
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
    case 'entryDetails': {
      const data=await api('admin/event-detail?id='+encodeURIComponent(c.event.id)+'&n='+encodeURIComponent(id))
      modal('报名资料 · '+data.name,rows(eventFields.map(([k,t])=>data.details[k]?'<div><small>'+esc(t)+'</small><p class="copy" style="overflow-wrap:anywhere">'+esc(data.details[k])+'</p></div>':'').join('')))
      return
    }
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
      try{localStorage.esAdminChanged=Date.now()}catch{}
      for (const key of Object.keys(sessionStorage))
        if (/^(draft:|webDraft:|esChat)/.test(key)) delete sessionStorage[key]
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

// Both sizes follow the parent item's draft and file visibility rules.
export async function uploadCover63(file, send) {
  const full = await compress(file, 1920, 0.9, 'webp').catch(() => file)
  const uploadSize = async (f) =>
    fileUrl(await send(f, { folder: '封面', access: 'staged' }))
  const cover = await uploadSize(full)
  let coverSmall63 = ''
  if (full !== file && full.size > 80000) {
    try {
      const small = await compress(full, 720, 0.82, 'webp')
      if (small.size < full.size * 0.7) coverSmall63 = await uploadSize(small)
    } catch {
      toast('小图生成失败，手机将使用完整封面')
    }
  }
  return { cover, coverSmall63 }
}

export async function adminSubmit(form, key, d) {
  if (key === 'login') {
    if (d.code && d.password !== d.repeat) throw Error('两次输入的密码不一致')
    await signIn(d)
    try{localStorage.esAdminChanged=Date.now()}catch{}
    await admin(S.page === 'vault' ? 'vault' : location.hash.split('/')[1])
    ;(await import('./edition.js')).shell('admin')
    await (await import('./bridges40.js')).enhance40('admin',location.hash.split('/')[1])
    ;(await import('./refresh.js')).refresh('admin',location.hash.split('/')[1])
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
  switch (key) {
    case 'appearance':
      c.accentSelected = !!c.accentSelected || c.accent !== d.accent
      for (const k of ['visitor', 'motion']) c[k] = !!d[k]
      for (const k of [
        'desktop',
        'mobile',
        'skin',
        'homeVersion',
        'deskStyle',
        'theme',
        'accent',
        'glass',
        'holiday',
        'tapStyle',
        'seasonPower',
        'giftRate',
        'background',
      ])
        c[k] = d[k]
      if (c.background && !safe(c.background)) throw Error('背景地址无效')
      for (const k of ['tools', 'shortcuts', 'cards'])
        c[k] = $$('div[data-order="' + k + '"] > div').map(
          (el) => el.dataset.key,
        )
      for (const side of ['desktop', 'mobile']) {
        c[side + 'Slots'] = [0, 1, 2].map((i) => d[side + 'Slot' + i])
        const pins = [
          ...new Set(
            d[side + 'Pins']
              .split(',')
              .map((x) => x.trim())
              .filter((x) => Object.hasOwn(names, x)&&!['screen','member'].includes(x)),
          ),
        ].slice(0, 8)
        if (pins.join(',') === (cfg().shortcuts || []).join(','))
          delete c[side + 'Pins']
        else c[side + 'Pins'] = pins
      }
      c.hidden = $$('[name^="show-"]', form)
        .filter((el) => !el.checked)
        .map((el) => el.name.slice(5))
      delete localStorage.esHomeVersion
      delete localStorage.esHome
      c.edition = {...c.edition,dark:c.theme}
      delete localStorage.esSkin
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
      if (c.github && !/^https:\/\//i.test(c.github)) throw Error('请使用 HTTPS 的 GitHub 地址')
      c.welcome=welcomeSettings(d)
      if(c.welcome.ink==='image'){
        if(d.logoFile?.size){
          if(!/^image\/(png|jpeg|webp)$/.test(d.logoFile.type)||d.logoFile.size>12*1024*1024)throw Error('请上传 12 MB 以内的 PNG、JPEG 或 WebP 图片')
          c.welcome.image=fileUrl(await send(await compress(d.logoFile,2048,95,'webp'), {folder:'首屏', access:'staged'}))
        }
        if(!safe(c.welcome.image))throw Error('请设置 Logo 图片地址或上传图片')
      }
      break
    case 'package': {
      const pack = entryPack
      if (!pack || !pack.entries.includes(d.entry))
        throw Error('请重新选择游戏')
      const file = d.poster?.size ? d.poster : pack.auto.cover
      const {cover, coverSmall63} = file ? await uploadCover63(file, send) : {cover:'',coverSmall63:''}
      const id = await publishPackage(
        pack,
        {
          name: d.title + (page === 'cinema' ? '.es3d' : '.esgame'),
          folder: page === 'cinema' ? '放映厅' : '游戏包',
          access: 'private',
        },
        d.entry,
        (n) => progress('正在上传 ' + n + '%'),
      )
      c.items.unshift({
        type: page === 'cinema' ? 'cinema' : 'games',
        id: crypto.randomUUID(),
        title: d.title,
        subtitle: d.subtitle,
        cover, coverSmall63,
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
      const batch = Array.from(form.elements.mediaFile?.files || [])
      if (
        batch.some(
          (f) =>
            (d.type === 'photos' && !/^(image|video)\//.test(f.type)) ||
            (d.type === 'music' && !f.type.startsWith('audio/')),
        )
      )
        throw Error('请检查所选文件的类型')
      if (!d.id && d.type === 'photos' && batch.length > 1) {
        const items = []
        for (const f of batch) {
          const url = fileUrl(
              await send(f, {
                folder: d.subtitle.trim() || '相册',
                access: 'staged',
              }),
            ),
            video = f.type.startsWith('video/')
          items.push({
            id: crypto.randomUUID(),
            type: 'photos',
            title: baseName(f),
            subtitle: d.subtitle.trim(),
            body: d.body.trim(),
            updated: Date.now(),
            draft: !!d.draft,
            listed: !!d.listed,
            url,
            video,
            cover: video ? '' : url,
          })
        }
        c.items.unshift(...items)
        break
      }
      let a = c.items.find((i) => i.id === d.id)
      if (a && d.cover != null && a.cover !== d.cover.trim()) delete a.coverSmall63
      if (!a) {
        a = { type: d.type, id: crypto.randomUUID() }
        c.items.unshift(a)
      }
      for (const k of [
        'title',
        'tags',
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
      if (d.coverFile?.size) Object.assign(a, await uploadCover63(d.coverFile, send))
      if (d.mediaFile?.size) {
        a.url = fileUrl(
          await send(d.mediaFile, { folder: types[a.type], access: 'staged' }),
        )
        a.video = d.mediaFile.type.startsWith('video/')
      }
      if (a.type === 'photos') {
        if (!d.mediaFile?.size && a.url && !a.url.startsWith('/api/file/'))
          a.video = /\.(mp4|webm)(\?|$)/i.test(a.url)
        a.cover = a.video ? '' : a.url
      }
      if (a.type === 'files' && d.mediaFile?.size) a.url += '?download=1'
      if (
        ['photos', 'links', 'files', 'games', 'music'].includes(a.type) &&
        !a.url &&
        !a.package
      )
        throw Error('请提供媒体或目标地址')
      a.unfeatured = !d.featured
      a.listed = !!d.listed
      a.draft = !!d.draft
      a.updated = Date.now()
      break
    }
    case 'editfile':
      await api('admin/file', d)
      return refresh()
    case 'moderate':
      await api('admin/moderate', d)
      return refresh()
    case 'eventEdit':
      c.event = {
        ...(!d.newEvent?c.event:{}),
        fields:Object.fromEntries(eventFields.map(([k])=>[k,mode(d,'enroll_'+k)])),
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
      await api('admin/password', { ...d, ...proofFields() })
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
  if (form.dataset.draft) delete sessionStorage[form.dataset.draft]
  await refresh(key === 'package' ? '草稿已保存，可先试玩再发布' : '已保存')
}
