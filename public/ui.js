import {cleanPath} from './paths.js'
import {kitName} from './tool-list.js'
export const $ = (s, r = document) => r.querySelector(s)
export const $$ = (s, r = document) => [...r.querySelectorAll(s)]
export const app = $('#app'),
  sheet = $('#sheet')
export const esc = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ],
  )
export function safe(s) {
  try {
    if (!s) return ''
    const u = new URL(s, location.origin)
    if (u.protocol === 'https:' || u.origin === location.origin) return u.href
  } catch {}
  return ''
}
export const date = (t) => new Date(t).toLocaleDateString(document.documentElement.lang)
export const size = (n) =>
  n < 1000000
    ? (n / 1000).toFixed(1) + ' KB'
    : n < 1e9
      ? (n / 1e6).toFixed(1) + ' MB'
      : (n / 1e9).toFixed(2) + ' GB'
export const phone = matchMedia('(max-width: 760px)')
export const S = { c: null, admin: false, rev: 0, key: '', track: 0, slide: 0 }
export const additions={six:'会员中心','six/me':'会员中心','six/community':'社区文章','six/friends':'好友中心','six/panel':'内测与服务配置','six/review':'社区审核与订单',gallery:'公共图床',account:'用户账号',users:'用户管理',mailadmin:'邮件服务中心',member:'个人主页',layout:'首页编辑器',mine:'个人中心',messages:'AI 消息',rooms:'公共聊天室',clone:'网页复刻',publish:'写文章',posts:'文章管理',cost:'费用控制中心',kits:'实用工具',journal:'云笔记与待办',backup:'备份与检查',studio:'AI 创作台',experiments:'创意实验室',hardware:'硬件档案',models:'模型展厅',firmware:'固件中心',moments:'随手记',updates:'更新日志',roadmap:'未来计划',timeline:'时间线',diagnose:'网站诊断',workshop:'在线工坊',preferences:'偏好设置',report:'问题反馈',control:'管理中心',shares:'分享与收件',library:'内容管理',storage:'存储分析',records:'活动记录',languages:'翻译管理'}
export const names = {
  friends:'友情链接',friendAdmin:'友链管理',
  pulse:'通知与访客',
  seo:'SEO 管理中心',
  ...additions,
  home: '首页',
  projects: '项目库',
  assistant: 'AI 助手',
  ask: '询问 AI',
  works: '作品集',
  web: '网页空间',
  notice: '公告',
  cinema: '3D 放映厅',
  screen: '放映中',
  calc: '计算器',
  count: '字数统计',
  games: '游戏厅',
  tools: '工具箱',
  blog: '博客',
  photos: '相册',
  files: '资源库',
  music: '音乐空间',
  guest: '留言墙',
  links: '网址导航',
  event: '活动中心',
  about: '关于我',
  stats: '访问统计',
  desk: '桌面模式',
  admin: '管理后台',
  vault: '私人工作台',
  qr: '二维码',
  compress: '图片压缩',
  convert: '进制转换',
  drop: '文件中转',
  clip: '剪贴板',
  memo: '备忘录',
  search: '全站搜索',
  more: '更多',
  clock: '时间与天气',
  lab: '实验室',
  activity: '最近动态',
  ranking: '排行榜',
  contact: '联系我',
  profile: '个人名片',
  preview: '模板预览',
}
export const glyphs = {
  account:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-2q0-5 8-5t8 5v2Z',
  users:'M12 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M2 20v-2q0-4 6-4t6 4v2M16 5q6 3 0 6M17 14q5 0 5 6',
  mailadmin:'M3 5h18v14H3zM3 6l9 7 9-7',
  grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  list:'M4 6h.2M4 12h.2M4 18h.2M9 6h12M9 12h12M9 18h12',
  messages:'M4 4h16v13h-9l-6 4v-4H3V5zM8 10h.3M12 10h.3M16 10h.3',
  rooms:'M3 3h14v11H9l-5 4v-4H3zM20 8h1v11h-2v3l-4-3h-5M7 8h6',
  pulse:'M2 12h5l3-9 4 18 3-9h5',
  seo:'M16 16l5 5M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0M6 12l3-4 3 2 2-3',
  studio:'m5 19 12-12 3 3L8 22zm9-9 3 3M6 2v6M3 5h6M19 16v5m-2.5-2.5h5',
  workshop:'M2 9l3-6h14l3 6M4 12v9h16v-9M2 9q2 6 5 0 2 6 5 0 2 6 5 0 3 6 5 0M9 21v-6h6v6',
  kits:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM17 13v8m-4-4h8',
  mine:'M19 21v-2q0-5-7-5t-7 5v2M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  preferences:'M3 6h4m4 0h10M3 12h11m4 0h3M3 18h4m4 0h10M7 4h4v4H7zM14 10h4v4h-4zM7 16h4v4H7z',
  experiments:'M8 3h8m-6 0v7L4 20q0 1 2 1h12q2 0 2-1l-6-10V3M8 14h8m-6 3h1',
  hardware:'M6 6h12v12H6zM10 10h4v4h-4zM9 3v3m6-3v3M9 18v3m6-3v3M3 9h3m-3 6h3m12-6h3m-3 6h3',
  firmware:'M4 3h16v13H4zM8 21h8M12 6v7m-3-3 3 3 3-3',
  models:'m12 2 10 5-10 5L2 7zM2 12l10 5 10-5M2 17l10 5 10-5',
  moments:'M2 7h5l2-3h6l2 3h5v13H2zM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  timeline:'M6 2v20M3 7h6v4H3zM12 7h9m-9 4h6m-6 6h9',
  notice:'M3 10h5l12-6v16L8 14H3zM6 14l2 6h3l-2-5',
  updates:'M3 10a9 9 0 1 1 2 8M3 4v6h6M12 7v5l3 2',
  roadmap:'m2 5 6-2 8 3 6-2v15l-6 2-8-3-6 2zM8 3v15m8-12v15',
  diagnose:'M2 12h5l3-9 4 18 3-9h5',
  report:'M4 22V4q4-3 9 0t7 0v11q-4 3-9 0t-7 0',
  clone:'M8 8h13v13H8zM4 16H3V3h13v1M8 12h13',
  publish:'M4 20l1-5L17 3l4 4L9 19zM14 6l4 4M13 21h8',
  posts:'M6 3h14v15H6zM3 7v14h13M9 7h8m-8 4h8m-8 4h4',
  journal:'M5 3h15v18H5zM3 8h4m-4 8h4M10 8h6m-6 4h5',
  control:'M3 3h18v18H3zM3 9h18M10 9v12',
  cost:'M4 6h16v14H4zM4 6l14-4v4M21 11h-6v4h6z',
  backup:'M5 17q-6-6 1-8 3-10 11-2 9 1 4 10h-4M12 11v11m-4-7 4-4 4 4',
  library:'M3 4h4v16H3zM10 4h3v16h-3zM16 5l3-1 3 15-3 1z',
  storage:'M3 6q9-7 18 0v12q-9 7-18 0zM3 6q9 7 18 0M3 12q9 7 18 0',
  shares:'M8 11l8-5M8 13l8 5M8 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0M22 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0M22 19a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  records:'M4 4h16v16H4zM8 16v-3m4 3V8m4 8v-6',
  languages:'M2 6h12M8 3v3M4 9l7 8M12 6q-1 8-10 12M13 21l5-12 4 12m-7-4h6',
  clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 6v6l4 2',
  compress:'M3 9h6V3M3 3l6 6m12 6h-6v6m6 0-6-6M4 14v6h6M14 4h6v6',
  qr:'M3 3h6v6H3zM15 3h6v6h-6zM3 15h6v6H3zM14 14h3v3h4v4m-7-2v2m7-8v1',
  convert:'M3 7h17l-4-4M21 17H4l4 4',
  memo:'M4 3h16v13l-5 5H4zM15 21v-6h5M8 8h8m-8 4h5',
  clip:'M8 5H4v16h16V5h-4M8 3h8v4H8zM9 12h6m-6 4h4',
  drop:'M4 14v6h16v-6M12 16V3m-5 5 5-5 5 5',
  layout:'M3 4h18v16H3zM3 9h18M10 9v11M14 13h4m-4 3h4',
  vault: 'M5 10h14q2 0 2 2v8H3v-8q0-2 2-2Zm2 0V7a5 5 0 0 1 10 0v3m-5 4v3',
  links:
    'M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2',
  video: 'M3 5h13v14H3ZM16 10l6-4v12l-6-4Z',
  web: 'M3 4h18v16H3zM3 9h18M6 6.5h1m2 0h1m-2 7-2 2 2 2m8-4 2 2-2 2m-3-5-2 6',
  cinema: 'M12 2 3 7v10l9 5 9-5V7ZM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5',
  calc: 'M4 2h16v20H4zM8 6h8M8 11h1m6 0h1m-8 5h1m6 0h1',
  count: 'M4 5h16M4 11h16M4 17h10',
  home: 'M3 10 12 3l9 7v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1ZM10 21v-6h4v6',
  works:
    'M3 6a2 2 0 0 1 2-2h5l2 3h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2Z',
  tools:
    'M4 7h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2ZM8 7V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v3M2 12h20M12 12v2',
  more: 'M4 12h.3M12 12h.3M20 12h.3',
  arrow: 'M5 19 19 5M5 5h14v14',
  left: 'm15 5-7 7 7 7',
  right: 'm9 5 7 7-7 7',
  down: 'm5 9 7 7 7-7',
  search: 'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0ZM16 16l5 5',
  moon: 'M21 14a9 9 0 0 1-11-11A9.2 9.2 0 1 0 21 14Z',
  sun: 'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.4 1.4M18.6 18.6 20 20M4 20l1.4-1.4M18.6 5.4 20 4',
  desk: 'M4 3h16q2 0 2 2v11q0 1-2 1H4q-2 0-2-2V5q0-2 2-2M12 17v4m-5 0h10',
  contact: 'M4 5h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2Zm-1 1 9 7 9-7',
  blog: 'M5 2h10l5 5v15H5ZM14 2v6h6M9 12h7m-7 5h7',
  games:
    'M8 6h8q4 0 5 6l1 6q-1 4-6-2H8q-5 6-6 2l1-6q1-6 5-6ZM6 11h4m-2-2v4m7-1h.2m2-2h.2',
  photos:
    'M3 3H21V21H3ZM3 18l6-6 4 4 4-5 4 5M10 8a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0',
  files: 'M12 2v13m-5-5 5 5 5-5M3 15v5h18v-5',
  admin:
    'M9 3l1-1h4l1 3 3-1 3 4-2 3v2l2 3-3 4-3-1-1 3h-4l-1-3-3 1-3-4 2-3v-2L3 8l3-4 3 1ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  activity: 'M4 17h16l-2-4V9a6 6 0 0 0-12 0v4ZM10 20q2 3 4 0M12 2v1',
  close: 'M5 5l14 14M19 5 5 19',
  music:
    'M8 18V5l12-3v13M8 18a3 2.5 0 1 1-6 0 3 2.5 0 1 1 6 0M20 15a3 2.5 0 1 1-6 0 3 2.5 0 1 1 6 0',
  play: 'M7 4 20 12 7 20Z',
  pause: 'M6 5h3v14H6ZM15 5h3v14h-3Z',
  next: 'M5 5l10 7-10 7ZM17 5h2v14h-2Z',
  prev: 'M19 5 9 12l10 7ZM5 5h2v14H5Z',
  star: 'M12 1C14 10 14 10 23 12C14 14 14 14 12 23C10 14 10 14 1 12C10 10 10 10 12 1',
  about: 'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21q0-8 8-8t8 8',
  guest: 'M3 3h18v14H10l-6 4v-4H3Z',
  event: 'M3 6h18v15H3ZM7 3v5m10-5v5M3 11h18',
  stats: 'M4 20V9m8 11V4m8 16v-7',
  github:
    'M12 .7a11.6 11.6 0 0 0-3.7 22.6c.6.1.8-.3.8-.6v-2.3c-3.3.7-4-1.4-4-1.4-.5-1.4-1.3-1.7-1.3-1.7-1.1-.7 0-.7 0-.7 1.2.1 1.9 1.3 1.9 1.3 1.1 2 2.9 1.4 3.5 1.1.1-.8.4-1.3.8-1.6-2.6-.3-5.4-1.3-5.4-5.8 0-1.3.5-2.4 1.3-3.2-.1-.3-.6-1.5.1-3.2 0 0 1-.3 3.3 1.2a11 11 0 0 1 6 0c2.3-1.5 3.2-1.2 3.2-1.2.7 1.7.3 2.9.1 3.2.8.8 1.3 1.9 1.3 3.2 0 4.5-2.8 5.5-5.4 5.8.4.4.8 1.1.8 2.2v3.1c0 .3.2.7.8.6A11.6 11.6 0 0 0 12 .7',
}
export function icon(k) {
  if (k === 'gallery') k = 'photos'
  if (k === 'projects') k = 'github'
  if (k === 'assistant') k = 'star'
  const solid = ['github', 'play', 'prev', 'next', 'pause', 'star'].includes(k)
  return `<svg class="ico i-${esc(k)}" viewBox="0 0 24 24" aria-hidden="true" fill="${solid ? 'currentColor' : 'none'}" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="${k === 'github' ? 0 : k === 'more' ? 3.5 : 1.75}"><path d="${glyphs[k] || glyphs.arrow}"/></svg>`
}
export const link = (k, html, cls = '') =>
  `<a class="${cls}" ${k === 'cinema' || k.startsWith('screen/') || (k.startsWith('item/') && find(k.slice(5))?.type === 'cinema') ? 'target="_blank" rel="noopener noreferrer"' : ''} href="${esc(cleanPath(k,k.startsWith('item/')?find(k.slice(5)):null)||'#'+k)}"  aria-label="${esc((k.startsWith('kits/')&&kitName(k.slice(5)))||names[k]||k)}">${html ?? esc(names[k] || k)}</a>`
export const btn = (k, html, cls = '', label = '') =>
  `<button type="button" data-act="${esc(k)}" class="${cls}" aria-label="${esc(label || names[k] || k)}">${html}</button>`
export const defaultSettings = {
  brand: 'Eugene Space',
  name: 'Eugene Du',
  status: '正在折腾新项目',
  tagline: '写代码，做硬件，偶尔做游戏。',
  bio: '你好，我是 Eugene Du。这里收集了我做的智能硬件、课堂工具和手机小游戏。欢迎来试试，也可以在留言墙告诉我你的想法。',
  github: 'https://github.com/duyuanjin2009-blip',
  mail: '',
  desktop: 'B1',
  mobile: 'B1',
  visitor: false,
  lat: '30.75',
  lon: '120.75',
  city: '嘉兴',
  accent: '#389bff',
  glass: 82,
  background: '',
  holiday: 'auto',
  motion: true,
  theme: 'dark',
  skin: 'classic',
  layoutVersion: 2,
  homeVersion:'new',
  deskStyle: 'retro',
  shortcuts: ['works', 'games', 'tools', 'blog', 'photos', 'files'],
  tools: ['compress', 'qr', 'convert', 'drop', 'clip', 'memo'],
  cards: ['board', 'slick', 'player'],
  hidden: [],
  event: {},
  items: [
    {
      type: 'works',
      id: 'board',
      title: 'AMOLED216',
      subtitle: '智能屏幕固件',
      version: 'v1.7.0',
      art: 'board',
      body: '一块 2.16 英寸屏幕上的小工具合集。可以看时钟、玩小游戏，也可以通过网页推送新闻和管理文件。\n\nv1.7.0 · 稳定版\n优化内存使用和触控操作，保留时钟、游戏、网页管理及文件传输。',
    },
    {
      type: 'games',
      id: 'slick',
      title: 'SLICK STEPS',
      subtitle: '厨房里的奶酪追逐',
      art: 'slick',
      url: '/slick/index.html',
      body: '在小偷脚下快速滑动，把地板擦滑。在倒计时结束前抢回 12 份点心，别让 3 个小偷溜走。支持触摸和鼠标。',
    },
    {
      type: 'works',
      id: 'inkeys',
      title: 'Inkeys Classroom',
      subtitle: '课堂批注工具',
      version: 'v2.4',
      art: 'pen',
      body: '为大屏和课堂放映设计的窗口批注工具，支持画笔、橡皮、形状识别和可吸附工具栏。\n\nv2.4 · 调整翻页和退出放映按钮的尺寸。',
    },
    {
      type: 'blog',
      id: 'welcome',
      title: '我的个人空间上线了',
      subtitle: '站点日志',
      art: 'alpine',
      body: '从一块小小的智能屏幕，到在教室大屏上写字的工具，再到一只在厨房里偷点心的小老鼠，这些项目终于有了自己的家。\n\n可以在作品集里了解项目，在游戏厅玩一局，也可以给我留言。',
    },
    {
      type: 'photos',
      id: 'summit',
      title: '日照金山',
      subtitle: '山野',
      url: '/media/alpine.webp',
      art: 'alpine',
      body: '蓝调时刻的雪峰 · 站点视觉设计',
    },
    {
      type: 'links',
      id: 'github',
      title: 'GitHub',
      url: 'https://github.com/duyuanjin2009-blip',
      subtitle: 'Eugene Du',
    },
    {
      type: 'music',
      id: 'sunset',
      title: '日落之后',
      subtitle: 'Eugene Space · 纯音乐',
      art: 'album',
      url: '/media/sunset.mp3',
    },
    {
      type: 'music',
      id: 'night',
      title: '深蓝时刻',
      subtitle: 'Eugene Space · 纯音乐',
      art: 'alpine',
      url: '/media/night.mp3',
    },
  ],
}
export const merge = (s) => {
  const c = { ...structuredClone(defaultSettings), ...s }
  if(!s?.theme&&s?.edition?.dark)c.theme=s.edition.dark
  // Retain the effective homepage on sites saved before independent layouts.
  if (s?.skin === 'magazine' && !s.layoutVersion) c.desktop = c.mobile = 'M'
  c.layoutVersion = 2
  c.tools = [...new Set([...c.tools, 'calc', 'count'])]
  if(c.tagline==='Writing cmaking hardware, developing games') c.tagline='Writing code, building hardware, and creating games.'
  return c
}
export const list = (k) => S.c.items.filter((v) => v.type === k)
export const find = (id) => S.c.items.find((i) => i.id === id)
export const on = (k) => !S.c.hidden.includes(k)
export function toast(m,undo) {
  const t = $('#toast')
  t.setAttribute('role','status')
  t.textContent = m
  if(typeof undo==='function'){
    const b=document.createElement('button')
    b.type='button';b.textContent='撤销';b.className='soft'
    b.onclick=()=>{undo();toast('已撤销')}
    t.append(b)
  }
  t.classList.add('show')
  clearTimeout(toast.timer)
  toast.timer = setTimeout(() => t.classList.remove('show'), 3400)
}
export function modal(title, html, cls = '') {
  sheet.className = cls
  sheet.innerHTML = `<div class="sheethead"><h2>${esc(title)}</h2>${btn('close', icon('close'), 'round', '关闭')}</div><div class="sheetbody">${html}</div>`
  if (!sheet.open) sheet.showModal()
  sheet.scrollTop = 0
}
export async function api(path, data, options = {}) {
  if(data&&['admin/save','admin/web'].includes(path))await(await import('./bridges40.js')).mirrorChanged(data)
  const opts = { cache: 'no-store' }
  if (data !== undefined)
    Object.assign(opts, {
      method: 'POST',
      headers: { 'X-Space': '1', 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })
  let r
  try {
    r = await fetch('/api/' + path, { ...opts, ...options })
  } catch (e) {
    if (data !== undefined || options.method || options.signal?.aborted) throw e
    r = await fetch('/api/' + path, { ...opts, ...options })
  }
  const d = await r.json().catch(() => ({ error: '服务暂时无法访问' }))
  if (r.status===404||r.status>=500)dispatchEvent(new CustomEvent('es-fault',{detail:r.status===404?'notfound':'api'}))
  if (!r.ok || d.error) throw Error(d.error || '操作未完成')
  if (path.startsWith('admin/dashboard') && d.files.length === 500) {
    let more
    do {
      more = await api('admin/morefiles?offset=' + d.files.length)
      d.files.push(...more)
    } while (more.length === 500)
  }
  if (path === 'files' && d.length === 500) {
    let more
    do {
      more = await api('files?offset=' + d.length)
      d.push(...more)
    } while (more.length === 500)
  }
  return d
}
export function metric(item) {
  if (!S.admin) api('metrics', { item }).catch(() => {})
}
export function field(label, key, value = '', kind = 'text', extra = '') {
  const props = `name="${key}" ${extra}`
  return `<label class="field"><span>${esc(label)}</span>${kind === 'area' ? `<textarea ${props}>${esc(value)}</textarea>` : `<input type="${kind}" ${props} value="${esc(value)}">`}</label>`
}
export function select(label, k, v, options) {
  return `<label class="field"><span>${esc(label)}</span><select name="${k}">${Object.entries(
    options,
  )
    .map(
      ([key, name]) =>
        `<option value="${esc(key)}" ${key === v ? 'selected' : ''}>${esc(name)}</option>`,
    )
    .join('')}</select></label>`
}
export const save = (label = '保存') =>
  `<button class="primary" type="submit">${esc(label)}</button>`
export const htmlForm = (id, html, submit) =>
  `<form data-form="${id}" class="stack">${html}${save(submit)}</form>`
export const fileUrl = (id) => '/api/file/' + encodeURIComponent(id)
export const external = (u, label) =>
  safe(u)
    ? `<a class="primary" href="${esc(safe(u))}" target="_blank" rel="noopener noreferrer">${esc(label)} ${icon('arrow')}</a>`
    : ''
export function download(href, name) {
  const a = document.createElement('a')
  a.href = href
  a.download = name
  a.click()
}
export function blobDownload(blob, name) {
  const u = URL.createObjectURL(blob)
  download(u, name)
  setTimeout(() => URL.revokeObjectURL(u), 60000)
}
export const copy = async (val) => {
  try {
    await navigator.clipboard.writeText(val)
    toast('已复制')
  } catch {
    modal('长按复制', field('内容', 'copy', val, 'area', 'readonly'))
  }
}
export const urlFor = (k) => location.origin + '/#' + k
export const prettyName = (k) => names[k] || find(k)?.title || k
