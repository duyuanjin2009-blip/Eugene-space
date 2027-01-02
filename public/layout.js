import { $, S, app, esc, link, icon, names, on, phone } from './ui.js'
export const categories = [
  [
    '消息与创作',
    ['work40','search40','assistant','studio','workshop','messages','rooms','guest'],
  ],
  [
    '作品与资源',
    [
      'works',
      'projects',
      'web',
      'blog',
      'files',
      'links',
      'photos','gallery',
      'music',
      'cinema',
      'games',
    ],
  ],
  [
    '日常工具',
    [
      'tools',
      'kits',
      'qr',
      'compress',
      'convert',
      'calc',
      'count',
      'memo',
      'clip',
      'drop',
      'clock',
    ],
  ],
  [
    '项目动态',
    [
      'moments',
      'timeline',
      'updates',
      'notice',
      'roadmap',
      'activity',
      'event',
      'experiments',
      'hardware',
      'models',
      'firmware',
    ],
  ],
  [
    '站点服务', ['atlas','recent','support','forms','memory','rank','look40','inbox40','channel40']
  ],
  [
    '个人与设置',
    [
      'mine','account',
      'preferences',
      'desk',
      'diagnose',
      'report',
      'stats',
      'about',
      'admin',
    ],
  ],
]
export const privateKeys = [
  'lab40','create40','auto40','load40','links40','auth40','memo40','form40','media40','events40','export40','draw40','bots40','social40','games40',
  'layout','users','mailadmin',
  'publish',
  'posts',
  'clone',
  'cost',
  'control',
  'journal',
  'backup',
  'library',
  'storage',
  'shares',
  'records',
  'languages',
  'vault',
]
export const quickDefaults = [
  'messages',
  'rooms',
  'studio',
  'blog',
  'files',
  'music',
  'mine',
  'preferences',
]
import { groups,upgrade,floor,mountRail } from './floors.js'
export const titles = {
  ...Object.fromEntries(Object.entries(groups).map(([k,v])=>[k,v[0]])),
  quick: '常用功能',
  intro: '模板主视觉',
  links: '模板原有快捷栏',
  cards: '精选卡片',
  newest: '最新文章',
  feed: '近期更新',
  directory: '全部功能',
  note: '自定义文字',
}
export const baseDesign = () => ({
  blocks: ['quick', 'intro', 'links', 'cards', 'directory'],
  quick: [...quickDefaults],
  look: 'line',
  note: '',
})
const short = {
  rooms: '聊天室',
  studio: '创作台',
  blog: '博客',
  files: '资源库',
  mine: '个人中心',
  preferences: '设置',
  messages: 'AI 消息',
  music: '音乐',
}
const section = (cls, html) => {
  const node = document.createElement('section')
  node.className = 'homeExtra ' + cls
  node.innerHTML = html
  return node
}
const entry = (k, compact = false) =>
  link(
    k,
    icon(k) + '<span>' + esc(k==='account'&&S.admin?'管理员':k==='account'&&!S.member?'登录 / 注册':(compact && short[k]) || names[k]) + '</span>',
  )
const enabled = (k) => !(k==='desk'&&S.c.edition?.beta==='hide')&&on(k) && (!privateKeys.includes(k) || S.admin)
function quick(d) {
  const list = d.quick.filter(enabled)
  return list.length
    ? section(
        'homeQuick ' + (d.look === 'tiles' ? 'tiles' : 'line'),
        list.map((k) => entry(k, true)).join(''),
      )
    : null
}
function directory() {
  const groups = S.admin
    ? [...categories, ['管理工具', privateKeys]]
    : categories
  return section(
    'homeIndex',
    '<div class="homeIndexHead"><strong>功能导航</strong>' +
      link('preferences', icon('preferences') + ' 首页设置') +
      '</div>' +
      groups
        .map(([title, ks]) => {
          const keys = ks.filter(enabled)
          return keys.length
            ? '<div class="indexLine"><b>' +
                title +
                '</b><div>' +
                keys.map((k) => entry(k)).join('') +
                '</div></div>'
            : ''
        })
        .join(''),
  )
}
function recent(kind) {
  const list = S.c.items
    .filter(
      (x) =>
        !x.draft &&
        on(x.type) &&
        (kind === 'newest' ? x.type === 'blog' : x.updated),
    )
    .sort((a, b) => (b.updated || 0) - (a.updated || 0))
    .slice(0, 5)
  return section(
    'homeIndex',
    '<strong>' +
      titles[kind] +
      '</strong>' +
      (list
        .map((v) =>
          link(
            'item/' + v.id,
            '<span>' + esc(v.title) + '</span>' + icon('arrow'),
            'indexPost',
          ),
        )
        .join('') || '<p>暂无内容</p>'),
  )
}
import {prefs63} from './pref63.js'
export function arrange(mode) {
  const version = S.previewDesign
    ? 'new'
    : localStorage.esHomeVersion || S.c.homeVersion || 'new'
  if (version === 'original' && !S.preview) return
  if (S.preview && S.c.homeVersion === 'original' && !S.previewDesign) return
  const side = phone.matches ? 'mobile' : 'desktop'
  const d = upgrade(S.previewDesign || S.c.homeDesign?.[side] || baseDesign())
  const host = mode === 'B2' ? $('.workspace', app) : app
  const top = $(
    mode === 'B2' ? '.bar2' : mode === 'M' ? '.mag-top-wrap' : '.top',
    host,
  )
  if (!top || !Array.isArray(d.blocks) || !Array.isArray(d.quick)) return
  const original =
    mode === 'M'
      ? { intro: '.mag-hero', cards: '.mag-section' }
      : mode === 'B1'
        ? { intro: '.hero', links: '.shortcuts', cards: '.rowcards' }
        : mode === 'B2'
          ? { intro: '.row2', links: '.frequent', cards: '.rowcards' }
          : { intro: '.gallery' }
  const items = {}
  for (const [key, sel] of Object.entries(original)) items[key] = $(sel, host)
  const edges = []
  const custom=S.preview?{}:prefs63()
  const priority=custom.blocks||[]
  const order=[...new Set([...priority.filter(k=>d.blocks.includes(k)),...d.blocks])]
  const shown=order.filter(k=>!custom.hidden?.includes(k))
  for (const key of (shown.length?shown:order)) {
    const node =
      items[key] || (Object.hasOwn(groups,key) ? floor(key,d) : null) ||
      (key === 'quick'
        ? quick(d)
        : key === 'directory'
          ? directory()
          : key === 'feed' || key === 'newest'
            ? recent(key)
            : key === 'note' && d.note
              ? section('homeIndex homeNote', esc(d.note))
              : null)
    if(node&&!edges.includes(node)){node.dataset.block37=key;edges.push(node)}
  }
  if (!edges.length) return
  for (const el of Object.values(items)) el?.remove()
  if (
    mode === 'B1' &&
    items.intro &&
    edges.indexOf(items.intro) > 0 &&
    (edges.indexOf(items.intro) > 1 ||
      !edges[0].classList.contains('homeQuick') ||
      d.quick.length > 8)
  )
    app.classList.add('insideHero')
  app.querySelector('.friendFoot36')?.remove()
  top.after(...edges)
  mountRail(d,edges)
  app.classList.add('expandedHome')
}
