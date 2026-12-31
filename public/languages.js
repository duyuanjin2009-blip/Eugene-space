import { locales, words } from './locale6.js'
import { S } from './ui.js'
export const en = Object.fromEntries(
  `首页|Home
作品|Work
作品集|Portfolio
项目库|Projects
游戏|Games
工具|Tools
博客|Blog
更多|More
探索空间|Explore
资源|Resources
娱乐|Play
动态|Feed
AI 助手|AI assistant
询问 AI|Ask AI
AI 创作台|AI Studio
创意实验室|Lab
硬件档案|Hardware
模型展厅|3D gallery
固件中心|Firmware
随手记|Moments
更新日志|Changelog
未来计划|Roadmap
时间线|Timeline
网站诊断|Diagnostics
在线工坊|Workshop
偏好设置|Preferences
问题反馈|Feedback
管理中心|Control panel
分享与收件|Sharing & inbox
内容管理|Content
存储分析|Storage
活动记录|Activity log
翻译管理|Translations
网页空间|Websites
公告|News
3D 放映厅|3D cinema
游戏厅|Arcade
工具箱|Toolbox
相册|Photos
资源库|Drive
音乐空间|Music
留言墙|Guestbook
网址导航|Links
活动中心|Events
关于我|About me
访问统计|Statistics
桌面模式|Desktop
管理后台|Admin
私人工作台|Private workspace
二维码|QR code
文件中转|File pickup
备忘录|Notes
剪贴板|Clipboard
全站搜索|Search
最近动态|Recent
排行榜|Leaderboard
联系我|Contact
返回首页|Home
切换明暗主题|Switch theme
概览|Overview
内容|Content
文件|Files
发布|Publish
设置|Settings
系统|System
安全|Security
登录|Sign in
管理登录|Admin sign-in
管理员密码|Admin password
退出登录|Sign out
保存|Save
取消|Cancel
删除|Delete
添加|Add
编辑|Edit
分享|Share
关闭|Close
加载中…|Loading…
下载|Download
上传|Upload
全部|All
栏目|Sections
网页|Web
操作|Actions
搜索工具、作品和文章|Find tools, projects and articles
没有找到相关内容|No results
我的云盘|My Drive
公开资源|Public files
新建文件夹|New folder
根目录|Root
图片|Images
视频|Video
音乐|Music
文档|Documents
其他|Other
回收站|Trash
全选|Select all
查看详情|Details
下载文件|Download file
复制链接|Copy link
开始放映|Play
新窗口开始游戏|Open game
文件名|File name
名称|Name
大小|Size
预览|Preview
保存草稿|Save draft
重新生成|Regenerate
清空|Clear
全站助手|Assistant
发送|Send
复制|Copy
想了解什么？|What would you like to know?
全站公开资料|Public site content
查找内容，或问我怎么用…|Ask about this site…
语言|Language
启动动画|Intro
播放速度|Speed
重播动画|Replay
每次会话|Once per session
每天一次|Daily
每次访问|Every visit
不播放|Off
应用|Apply
检查更新|Check for updates
暂无内容|Nothing here yet
运行|Run
项目|Project
新建|New
对话|Chat
搜索|Search
代码|Code
暂停|Pause
停止|Stop
继续|Continue
重试|Retry
历史|History
导出|Export
创建|Create
问题描述|Description
提交|Submit
标题|Title
简介|Summary
正文|Body
公开|Public
私有|Private
返回|Back
跳过|Skip
图片压缩|Image compression
进制转换|Base converter
计算器|Calculator
字数统计|Word count
实验室|Lab
个人名片|Profile
时间与天气|Weather
查看更多|View more
全部作品|All work
全部游戏|All games
最新文章|Latest posts
精选作品|Featured
近期动态|Recent updates
打开|Open
今天|Today
设置中心|Settings
控制台|Dashboard
站点管理|Site settings
首页设置|Home settings
正在读取管理数据…|Loading admin…
服务运行状态 ↗|Service status ↗
更新公告|Release news
管理员|Administrator
管理员已登录|Signed in as administrator
管理员 · 已登录|Admin · Signed in
网站动态|Site news
收件地址|Delivery address
报名资料|Registration details
搜索管理中心|Search console
返回首页|Back to home
回到顶部|Back to top`
    .split('\n')
    .map((l) => l.split('|')),
)
export function lang() {
  const pref = localStorage.esLang || 'zh-CN'
  if (pref !== 'auto' && Object.hasOwn(locales, pref)) return pref
  return /^zh-(tw|hk|mo|hant)/i.test(navigator.language)
    ? 'zh-TW'
    : Object.hasOwn(locales, navigator.language.split('-')[0])
      ? navigator.language.split('-')[0]
      : 'zh-CN'
}
let observer,
  epoch = 0,
  controller
const source = new WeakMap()
const skip =
  'textarea,script,style,pre,code,kbd,samp,math,.katex,.mermaid,[contenteditable=true],[translate=no],svg,option:not([value]),[data-no-translate]'
const noAI =
  '.payload4,.messenger article,.chat6 article,.phoneHint6,.turn,#messages,[data-private],.private6'
const labels = /\p{Script=Han}/u
export async function localize() {
  const current = ++epoch
  controller?.abort()
  controller = new AbortController()
  const signal = controller.signal
  observer?.disconnect()
  const l = lang()
  document.documentElement.lang = l
  document.documentElement.dir = l === 'ar' ? 'rtl' : 'ltr'
  const dict = Object.assign(Object.create(null), words(l))
  let convert, terms
  const status = (key) => {
    if (current !== epoch) return
    S.aiTranslation6 = key
    dispatchEvent(new Event('translateStatus6'))
  }
  status('')
  if (l !== 'zh-CN')
    try {
      const r = await fetch(
        '/api/v6/translate?site=1&lang=' + encodeURIComponent(l),
        { signal, cache: 'no-store' },
      )
      if (r.ok) {
        const v = await r.json()
        Object.assign(dict, v.words || v)
        if (v.auto && localStorage.autoAI6 !== 'off')
          terms = (await import('./terms6.js')).terms
        if (current === epoch) S.allowAI6 = !!v.auto
      }
    } catch {}
  if (l === 'zh-TW')
    try {
      convert = (await import('./vendor/traditional.js')).Converter({
        from: 'cn',
        to: 'tw',
      })
    } catch {}
  if (current !== epoch || l !== lang()) return
  if (l === 'zh-CN') S.allowAI6 = false
  const translations = new Map(),
    seen = new Set(),
    queue = new Set()
  let running = false,
    timer,
    failure = false,
    site,
    fields
  function publicText(text, el) {
    if (!el || el.closest(noAI) || /https?:|@|\d{7}/.test(text)) return false
    if (terms.has(text)) return true
    if (el.closest('[data-public-article] article,[data-public-article] h2'))
      return true
    if (!S.c) return false
    if (site !== S.c) {
      site = S.c
      fields = new Set([
        site.tagline,
        site.bio,
        site.footerNote,
        site.welcome?.status,
        site.edition?.activity?.title,
      ])
      for (const a of site.items || [])
        if (!a.password && !a.draft && !a.hidden && !a.private)
          for (const k of [
            'title',
            'summary',
            'desc',
            'description',
            'category',
            'subtitle',
          ])
            if (a[k]) fields.add(a[k].trim?.())
    }
    if (fields.has(text) || el.closest('.bubble6')) return true
    return (
      S.page === 'item' &&
      el.closest('article,.rich,.copy') &&
      text.length >= 2 &&
      site.items?.some(
        (a) =>
          !a.draft &&
          !a.password &&
          !a.private &&
          !a.hidden &&
          typeof a.body === 'string' &&
          a.body.includes(text),
      )
    )
  }
  async function flush() {
    if (current !== epoch || running || !queue.size || failure) return
    running = true
    status('working')
    try {
      while (queue.size && current === epoch) {
        const texts = []
        let total = 0
        for (const key of queue) {
          if (texts.length >= 36 || total + key.length > 3200) break
          total += key.length
          texts.push(key)
          queue.delete(key)
        }
        const article = document.querySelector('[data-public-article]')?.dataset
          .publicArticle
        const res = await fetch('/api/v6/translate', {
          method: 'POST',
          signal,
          cache: 'no-store',
          headers: { 'X-Space': '1', 'Content-Type': 'application/json' },
          body: JSON.stringify({ lang: l, texts, article }),
        })
        if (!res.ok) throw Error('translation')
        const data = await res.json()
        if (current !== epoch || l !== lang()) return
        for (const k of texts)
          if (typeof data.words?.[k] === 'string')
            translations.set(k, data.words[k])
        visit(document.body)
      }
      status('ready')
    } catch {
      failure = true
      status('unavailable')
    } finally {
      running = false
    }
  }
  function translate(t, el) {
    if (!t || typeof t !== 'string') return t
    const k = t.trim()
    if (!k || l === 'zh-CN') return t
    const direct = S.c?.words?.[l]?.[k] || dict[k] || (l === 'en' && en[k])
    if (direct && typeof direct === 'string') return t.replace(k, () => direct)
    if (terms && labels.test(k) && !el?.closest(noAI)) {
      let text = k
      const digits = []
      const pattern = k
        .replace(/\d+(?:[.,]\d+)*/g, (v) => '{' + (digits.push(v) - 1) + '}')
        .replace(/\s+/g, ' ')
      if (digits.length && terms.has(pattern)) text = pattern
      if (translations.has(text)) {
        const result = translations
          .get(text)
          .replace(/\{(\d+)\}/g, (v, i) => digits[i] ?? v)
        return t.replace(k, () => result)
      }
      if (
        !failure &&
        text.length <= 1800 &&
        !seen.has(text) &&
        publicText(text, el)
      ) {
        seen.add(text)
        queue.add(text)
        if (!timer && !running)
          timer = setTimeout(() => {
            timer = null
            flush()
          }, 160)
      }
    }
    const fallback = convert?.(k) || en[k]
    return typeof fallback === 'string' && fallback
      ? t.replace(k, () => fallback)
      : t
  }
  S.translate = (t) => translate(t)
  function replace(node, key, value, write) {
    let fields = source.get(node)
    const last = fields?.get(key)
    const original = last?.shown === value ? last.original : value
    const el = node.nodeType === 3 ? node.parentElement : node
    const shown = translate(original, el)
    if (shown !== value) write(shown)
    if (shown !== original) {
      if (!fields) source.set(node, (fields = new Map()))
      fields.set(key, { original, shown })
    } else fields?.delete(key)
  }
  const attrs = ['placeholder', 'aria-label', 'title', 'alt']
  function visit(node) {
    if (node.nodeType === 3) {
      if (!node.parentElement || node.parentElement.closest(skip)) return
      replace(node, 'text', node.data, (t) => {
        node.data = t
      })
    } else if (node.nodeType === 1) {
      if (node.closest(skip)) return
      for (const attr of attrs)
        if (node.hasAttribute(attr))
          replace(node, attr, node.getAttribute(attr), (v) =>
            node.setAttribute(attr, v),
          )
      for (const child of node.childNodes) visit(child)
    }
  }
  visit(document.body)
  status(terms ? 'ready' : '')
  if (l === 'zh-CN') return
  observer = new MutationObserver((changes) =>
    changes.forEach((x) =>
      x.type === 'childList' ? x.addedNodes.forEach(visit) : visit(x.target),
    ),
  )
  observer.observe(document.body, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: attrs,
  })
}

export function translated(x) {
  return { ...x, ...x.i18n?.[document.documentElement.lang] }
}
