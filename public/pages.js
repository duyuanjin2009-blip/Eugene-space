import {eventForm,eventFields} from './event-fields.js'
import {launchGame} from './game-save.js?v=516'
import {stations as allStations, staff as staffRoutes,hints40} from './edition.js'
import {kitTools} from './tool-list.js'
import {
  $,
  $$,
  S,
  esc,
  app,
  sheet,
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
  metric,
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
} from './ui.js'
import {
  art,
  tile,
  header,
  foot,
  player,
  play,
  audioSync,
  brand,
  weather,
} from './home.js'
export const empty = (t) => `<p class="empty">${esc(t)}</p>`
export const stub = (t) => `<section class="box stack">${t}</section>`
export const rows = (t) => `<div class="stack">${t}</div>`
export const group = (t) => `<div class="flow">${t}</div>`
export const headline = (t) => `<h2>${esc(t)}</h2>`
export function wrap(title, html, back = 'home') {
  app.className = 'inside'
  app.innerHTML =
    header(true) +
    `<main class="container"><div class="section-title"><h1>${esc(title)}</h1>${link(back, icon('left') + (names[back] || '返回'), 'backbtn')}</div>${html}</main>` +
    foot()
}
function swipe(el, next, prev) {
  let x, y
  el.ontouchstart = (e) => {
    x = e.touches[0].clientX
    y = e.touches[0].clientY
  }
  el.ontouchend = (e) => {
    let t = e.changedTouches[0]
    if (Math.abs(t.clientX - x) > 55 && Math.abs(t.clientY - y) < 60)
      (t.clientX < x ? next : prev)()
  }
}
export function previewFile(f) {
  const url = fileUrl(f.id),
    tag = f.mime.startsWith('image')
      ? 'img'
      : f.mime.startsWith('video')
        ? 'video'
        : 'audio'
  modal(
    f.name,
    `<${tag} controls class="filepreview" src="${url}"></${tag}><div class="spread"><small>${size(f.bytes)}</small><a download class="primary" data-dl="${f.id}" href="${url}?download=1">下载原件</a></div>`,
    'wide',
  )
  if (tag === 'img') {
    const pics = (S.visibleFiles || S.files || []).filter((v) =>
      v.mime.startsWith('image'),
    )
    const next = (n) =>
      previewFile(pics[(pics.indexOf(f) + n + pics.length) % pics.length])
    if (pics.length > 1) {
      swipe(
        $('.filepreview'),
        () => next(1),
        () => next(-1),
      )
      $('.filepreview').after(
        ...[-1, 1].map((n) => {
          const x = document.createElement('button')
          x.className = 'soft'
          x.textContent = n < 0 ? '上一张' : '下一张'
          x.onclick = () => next(n)
          return x
        }),
      )
    }
  }
}
export const toolDescriptions = {
  count: '字数、字符与阅读时间',
  calc: '加减乘除与百分比换算',
  compress: '本地缩放、转换格式、控制画质',
  qr: '把文字和网址生成可下载的二维码',
  convert: '二、八、十、十六进制整数互转',
  drop: '用提取链接在设备之间传输文件',
  clip: '快速复制文本，登录后可跨设备同步',
  memo: '记下待办和日程，随时查看',
}
const challenge = '<div class="turn"></div>'
let loading
export function challenges() {
  if (!$('.turn') || (!S.key&&!$('.turn[data-key]'))) return
  if (!loading)
    loading = new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.src =
        'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
      script.onload = resolve
      script.onerror = reject
      document.head.append(script)
    })
  loading
    .then(() =>
      $$('.turn:empty').forEach((node) => {
        window.turnstile.render(node, {
          sitekey: node.dataset.key||S.key,
          ...(node.dataset.scene?{action:'es_'+node.dataset.scene}:{}),
          'refresh-expired':'auto',
          callback:()=>queueMicrotask(()=>node.dispatchEvent(new Event('verified'))),
          theme: 'auto',
          size: node.clientWidth<300?'compact':'flexible',
          language: 'zh-cn',
        })
      }),
    )
    .catch(() =>
      $$('.turn').forEach(
        (n) => (n.textContent = '验证服务暂不可用，请刷新重试'),
      ),
    )
}
export function commentBox(section) {
  return (
    stub(
      headline(section === 'guest' ? '写给我' : '评论') +
        htmlForm(
          'message',
          `<input type="hidden" name="section" value="${esc(section)}">` +
            field('昵称（可留空）', 'name', '', 'text', 'maxlength="20"') +
            field(
              '通过审核后公开显示',
              'body',
              '',
              'area',
              'maxlength="500" required',
            ) +
            challenge,
          '提交留言',
        ),
    ) + `<div id="comments" class="stack"></div>`
  )
}
export async function comments(section) {
  const dest = $('#comments')
  if (!dest) return
  const data = await api('board?section=' + encodeURIComponent(section))
  dest.innerHTML =
    data
      .map((r) =>
        stub(
          `<div class="spread"><b>${esc(r.name)}</b><small>${date(r.created)}</small></div><p class="copy">${esc(r.body)}</p>${r.reply ? `<p class="box copy">站长回复　${esc(r.reply)}</p>` : ''}<div>${btn('heart:' + r.id, '♡ ' + r.likes, 'soft')}</div>`,
        ),
      )
      .join('') || empty('暂无公开留言')
}
export function card(a) {
  return link(
    'item/' + a.id,
    `<div class="thumb">${art(a)}</div><div><strong>${esc(a.title)}</strong><p class="muted">${esc([a.subtitle, a.version].filter(Boolean).join(' · '))}</p></div>`,
    'previewitem',
  )
}
import {additions} from './ui.js'
const groupsForSite=()=>[
 ['首页',['home','about','desk','mine','account']],
 ['消息',['messages','rooms']],
 ['作品',['works','projects','experiments','hardware','firmware','models','web']],
 ['娱乐',['games','cinema','photos','music','event']],
 ['资源',['gallery','files','drop','links']],
 ['工具',['assistant','studio','workshop','tools','kits','diagnose',...(S.admin?['clone','journal']:[])]],
 ['动态',['blog','moments','timeline','notice','activity','updates','roadmap']],
 ['更多',['preferences','guest','report','stats',...(S.admin?['vault','control','pulse','seo','users','mailadmin','layout','publish','posts','cost','backup','library','shares','storage','records','languages']:[]),'admin']]
]
export function menu() {
  const groups=groupsForSite()
  modal(
    '探索空间',
    `<div class="stack explore35"><input class="entry" id="navFind" placeholder="查找功能" type="search">${groups
      .map(
        ([title, keys]) =>
          '<small>' +
          title +
          '</small><div class="quick">' +
          keys
            .filter(on)
            .map((k) => link(k, icon(k) + names[k]))
            .join('') +
          '</div>',
      )
      .join(
        '',
      )}<a class="soft" href="https://status.duyuanjin2009.site" target="_blank" rel="noopener">${icon('activity')}服务运行状态 ↗</a>
 <label><input id="fastIntro" type=checkbox ${localStorage.fastIntro === '1' ? 'checked' : ''} onchange="localStorage.fastIntro=this.checked?'1':'0'"> 快速进入 · 跳过启动动画</label> ${S.c.visitor ? '<div class="flow">首页模板 ' + ['B1', 'B2', 'B3', 'M', '默认'].map((m) => btn('switch:' + m, m === 'M' ? '独立杂志' : m, 'soft')).join('') + '</div>' : ''}${btn('theme', '切换明暗主题', 'soft')}</div>`,
  )
  $('#navFind').oninput=e=>{for(const grid of $$('.quick',sheet)){for(const a of $$('a',grid))a.hidden=!a.textContent.toLowerCase().includes(e.target.value.trim().toLowerCase());grid.hidden=grid.previousElementSibling.hidden=!$('a:not([hidden])',grid)}}
}
export function search(query = '') {
  modal(
    '全站搜索',
    `<div class="stack"><input class="entry" type="search" id="query" autofocus placeholder="搜索功能、设置、文章、游戏或工具"><div class="flow tabs3" id="searchKinds"><button type=button class="soft" data-kind="0">全部</button><button type=button class="soft" data-kind="1">栏目</button><button type=button class="soft" data-kind="2">内容</button><button type=button class="soft" data-kind="3">文件</button><button type=button class="soft" data-kind="4">网页</button><button type=button class="soft" data-kind="5">操作</button></div>${on('assistant') ? btn('ask', '✦　问 AI', 'soft') : ''}<div id="hits" class="stack"></div></div>`,
  )
  let filter=0,limit=32,phonetic
  import('./vendor/pinyin.js').then(m=>{if(q.isConnected){phonetic=m.pinyin;q.oninput()}}).catch(()=>{})
  const entries = [
    ...(on('kits')?kitTools.map(([key,t,d])=>({k:'kits/'+key,t,d})):[]),
    ...[['@theme','切换明暗主题'],['diagnose','网站诊断'],['preferences','切换语言 · 启动动画'],['report','反馈问题'],['studio','编写网页 · AI 写作'],...(S.admin?[['admin/files','上传文件'],['admin/web','创建网页'],['admin/popups','发布弹窗公告'],['storage','查看 R2 用量'],['languages','翻译管理'],['admin/content','发布内容'],['shares','创建分享链接'],['admin/system','检查版本']]:[])].filter(([k])=>on(k)).map(([k,t])=>({k,t,kind:5})),
    ...[...groupsForSite().flatMap(x=>x[1]).filter(k=>Object.hasOwn(additions,k)||['desk','about','stats','clock','activity','home'].includes(k)),
      'works',
      'games',
      'tools',
      'blog',
      'files',
      'guest',
      'cinema',
      'web',
      'notice',
      'projects',
      'assistant',
      'music',
      'photos',
      'event',
      'links',
      'admin',
      ...S.c.tools,
    ]
      .filter(on)
      .map((k) => ({ k, t: names[k], d: k==='account'?'登录 注册 个人资料 密码 邮箱':k==='gallery'?'公共相册 图片上传 分享直链':toolDescriptions[k] })),
    ...S.c.items
      .filter((a) => on(a.type))
      .map((a) => ({
        k: 'item/' + a.id,
        t: a.title,
        d: a.subtitle,
        b: [
          a.body,
          a.platform,
          a.kind,
          a.github?.repo,
          a.tags,
          a.version,
          a.github?.releases?.flatMap((r) => r.assets?.map((v) => v.name)),
          a.attachments?.map((v) => v.name),
        ].join(' '),
      })),
  ]
  for (const [section,keys] of Object.entries({...allStations,...(S.admin?staffRoutes:{})})) {
    for (const k of keys) {
      if(!on(k)||k==='desk'&&S.c.edition?.beta==='hide') continue
      const match=entries.find(e=>e.k===k)
      if(match){match.b=[match.b,section,hints40[k]].join(' ');continue}
      if(names[k]||hints40[k])entries.push({k,t:names[k]||hints40[k],d:section,b:hints40[k]})
    }
  }
  const aliases63={preferences:'动画 播放速度 语言 弱网 省流 启动',personal63:'底部导航 首页排序 收藏 拖动 最近使用 同步',account:'头像历史 登录设备 远程下线', 'six/notices':'通知 申诉 消息','six/me':'导出 个人数据 积分', puppy:'小狗 玩具 换装 睡觉 天气',summary63:'数据总览 邮件 访客 统计 部署',seo:'收录 Google Bing 搜索引擎'}
  for(const [k,b] of Object.entries(aliases63)){
    if(!S.admin&&['summary63','seo'].includes(k)||!on(k))continue
    const hit=entries.find(x=>x.k===k)
    if(hit)hit.b=[hit.b,b].join(' ')
    else entries.push({k,t:names[k]||({'six/notices':'会员通知','six/me':'会员中心'})[k]||k,d:b})
  }
  const q = $('#query')
  $('#searchKinds').onclick=e=>{if(e.target.dataset.kind){filter=+e.target.dataset.kind;q.oninput()}}
  q.onkeydown=e=>{if(e.isComposing)return;if(e.key==='Enter')$('#hits :is(a,button)')?.click();if(e.key==='ArrowDown')$('#hits :is(a,button)')?.focus()}
  q.value = query
  q.focus()
  q.oninput = () => {
    $$('#searchKinds button').forEach((b,i)=>b.setAttribute('aria-pressed',filter===i))
    const words=q.value.trim().toLowerCase().split(/\s+/)
    const results=entries
        .filter(e=>!filter||(e.kind||(e.k.startsWith('item/')?2:e.k.startsWith('files/')?3:1))===filter)
        .filter(e=>{
          if(phonetic && !e.py && words.some(w=>/^[a-z]+$/.test(w))){
            const syllables=phonetic(String(e.t||''),{toneType:'none',type:'array'})
            e.py=syllables.join('')+' '+syllables.map(x=>x[0]).join('')
          }
          const txt=[e.t,e.d,e.b,e.k,e.py,S.translate?.(e.t)].join(' ').toLowerCase()
          return words.every(w=>txt.includes(w))
        })
    if(words[0])results.sort((a,b)=>Number(String(b.t).toLowerCase().startsWith(words[0]))-Number(String(a.t).toLowerCase().startsWith(words[0])))
    $('#hits').innerHTML=results.slice(0,limit)
        .map((e) =>
          e.url?`<a class="listrow" href="${esc(e.url)}" rel="noopener" target="_blank">${esc(e.t)} ↗</a>`:e.k==='@theme'?btn('theme',esc(e.t),'listrow'):link(
            e.k,
            `<span>${esc(e.t)}<small>${esc(e.d)}</small></span>` +
              icon('arrow'),
            'listrow',
          ),
        )
        .join('') || empty('没有找到相关内容')
    if(results.length>limit){
      const more=document.createElement('button');more.className='soft';more.textContent='加载更多 · 共 '+results.length+' 项'
      more.onclick=()=>{limit+=32;q.oninput()};$('#hits').append(more)
    }
  }
  q.oninput()
  Promise.all([api('files').catch(()=>[]), api('web').catch(()=>[]), api('site').catch(()=>({}))])
    .then(([files, web, full]) => {
      for (const a of full.data?.items || []) {
        const e = entries.find((e) => e.k === 'item/' + a.id)
        if (e && a.github?.releases)
          e.b +=
            ' ' +
            a.github.releases
              .flatMap((r) => r.assets.map((v) => v.name))
              .join(' ')
      }
      if (!q.isConnected) return
      if (on('files'))
        entries.push(
          ...files.map((f) => ({
            k: 'files/' + f.id,
            t: f.name,
            d: '资源库 · ' + (f.folder || '根目录'),
          })),
        )
      if (on('web'))
        entries.push(
          ...web.map((x) => ({ k:'web',url:'https://pages.duyuanjin2009.site/'+encodeURIComponent(x.slug)+'/',kind:4, t: x.title, d: x.subtitle })),
        )
      q.oninput()
    })
    .catch(() => {})
}
export async function showPage(k, id) {
  const c = S.c,
    a = find(id)&&{...find(id),...find(id).i18n?.[document.documentElement.lang]}
  if (!on(k)) {
    wrap('暂未开放', empty('该功能已关闭'))
    return
  }
  if(['friends','friendAdmin'].includes(k)){
    wrap(names[k],'<div id="friends36" class="stack"></div>',k==='friends'?'home':'admin')
    return (await import('./friends.js')).panel($('#friends36'),k==='friendAdmin')
  }
  if(Object.hasOwn(additions,k)||k==='share')return (await import('./portal.js')).route(k,id,wrap)
  if (k === 'desk') {
    const {desktop}=await import('./desktop.js')
    if(S.page===k)desktop()
    return
  }
  if (k === 'assistant') {const m=await import('./assistant.js');if(S.page===k)return m.assistantPage(wrap);return}
  if (k === 'projects') {const m=await import('./projects.js');if(S.page===k)return m.projects(wrap);return}
  if (k === 'web') return (await import('./web.js')).webSpace(wrap)
  if (k === 'notice')
    return wrap('公告', ((S.popups||[]).map(x=>'<details class="box vbox"><summary>'+esc(x.title)+'</summary><p class="copy">'+esc(x.body)+'</p></details>').join('')+list('notice').map(card).join('')) || empty('暂无公告'))
  if (k === 'cinema') {
    const films = list('cinema')
    wrap(
      names.cinema,
      `<div class="cinemahero"><div><small>WEBGL　/　INTERACTIVE</small><h2>${esc(films[0]?.title || '星环漫游')}</h2><p>${esc(films[0]?.subtitle || '拖动视角，探索星空里的行星。')}</p>${link('screen/' + (films[0]?.id || 'orbit'), icon('play') + '开始放映', 'primary')} ${S.admin ? link('admin/cinema', '管理作品', 'soft') : ''}</div><i></i></div><div class="grid films">${films.map((a) => link('screen/' + a.id, '<div class="thumb">' + art(a) + '</div><div><strong>' + esc(a.title) + '</strong><p>' + esc(a.subtitle) + '</p></div>', 'previewitem')).join('')}${films.length ? link('screen/orbit', '星环漫游 · 内置演示', 'box') : ''}</div>`,
    )
    for (const el of $$('a[href^="#screen/"]')) {
      const key = el.hash.split('/')[1],
        film = find(key)
      const u =
        key === 'orbit'
          ? location.origin + '/orbit.html'
          : new URL(packageUrl(film), location.origin).href
      el.href = u
      const share = document.createElement('button')
      share.dataset.act = 'shareurl'
      share.dataset.url = u
      share.dataset.title = film?.title || '星环漫游'
      share.className = 'soft'
      share.textContent = '分享'
      if (el.closest('.films')) {
        const wrapper = document.createElement('article')
        wrapper.className = 'film'
        el.before(wrapper)
        wrapper.append(el, share)
      } else el.after(share)
    }
    return
  }
  if (
    k === 'screen' &&
    on('cinema') &&
    (id === 'orbit' || (a?.type === 'cinema' && a.package))
  ) {
    const src = id === 'orbit' ? '/orbit.html' : packageUrl(a)
    location.replace(src)
    return
  }
  if (k === 'tools') {
    const cards=c.tools.filter(x=>on(x)&&Object.hasOwn(toolDescriptions,x)).map(x=>[x,names[x],toolDescriptions[x],tile(x)])
    if(on('kits'))for(const [key,label,detail,path] of kitTools)cards.push(['kits/'+key,label,detail,'<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg>'])
    wrap(names.tools,
      '<div class="flow vlinks">'+['studio','messages','workshop','diagnose'].filter(on).map(x=>link(x,names[x],'soft')).join('')+'</div>'+
      '<input type="search" id="toolFind" aria-label="搜索工具" class="entry" placeholder="搜索工具名称或用途">'+
      '<div class="grid toolGrid">'+cards.map(([key,title,desc,glyph])=>link(key,'<div class="toolpic">'+glyph+esc(title)+'</div><p class="muted">'+esc(desc)+'</p>','box stack')).join('')+'</div><p id="noTool" hidden>没有符合条件的工具</p>')
    $('#toolFind').oninput=e=>{
      const words=e.target.value.trim().toLowerCase().split(/\s+/)
      let shown=0
      $$('.toolGrid a').forEach((a,i)=>{
        a.hidden=!words.every(w=>cards[i].slice(0,3).join(' ').toLowerCase().includes(w))
        if(!a.hidden)shown++
      })
      $('#noTool').hidden=!!shown
    }
  } else if (toolDescriptions[k]) {
    metric('tool:' + k)
    const v = localStorage['guest-' + k] || ''
    const forms = {
      calc:
        field('第一个数', 'x', 0, 'number', 'step=any required') +
        select('运算', 'op', 'add', {
          add: '加',
          sub: '减',
          mul: '乘',
          div: '除',
          pct: '占比 %',
        }) +
        field('第二个数', 'y', 0, 'number', 'step=any required'),
      count: field('输入或粘贴文字', 'text', '', 'area', 'required'),
      compress:
        field('选择图片', 'picture', '', 'file', 'accept="image/*" required') +
        field(
          '最长边（像素）',
          'max',
          1920,
          'number',
          'min=32 max=8192 required',
        ) +
        field(
          '质量（1–100）',
          'quality',
          82,
          'number',
          'min=1 max=100 required',
        ) +
        select('输出格式', 'format', 'webp', {
          webp: 'WebP',
          jpeg: 'JPEG',
          png: 'PNG',
        }),
      qr: field('文字或网址', 'text', '', 'area', 'required maxlength=900'),
      convert:
        field('整数', 'integer', '255', 'text', 'required maxlength=200') +
        select('输入进制', 'base', '10', {
          2: '二进制',
          8: '八进制',
          10: '十进制',
          16: '十六进制',
        }),
      drop: field('分享链接或文件编号', 'url', '', 'text', 'required'),
      clip:
        field('仅保存在当前浏览器，请勿存放密码', 'text', v, 'area') +
        btn('copyclip', '复制内容', 'soft'),
      memo:
        field('本机速记', 'text', v, 'area') +
        field(
          '提醒时间',
          'due',
          localStorage['guest-due'] || '',
          'datetime-local',
        ),
    }
    wrap(
      names[k],
      `<div class="textbody stack">${stub(htmlForm(k, forms[k], { count: '统计文字', calc: '计算', compress: '处理图片', qr: '生成二维码', convert: '转换', drop: '打开提取页', clip: '保存在本机', memo: '保存在本机' }[k]) + `<div class="output stack"></div>`)}
   ${['memo', 'clip', 'drop'].includes(k) ? stub(`<p>站长可以在私人工作台管理云剪贴板、待办或临时分享文件。</p>` + link(k === 'drop' ? 'admin/files' : 'vault', k === 'drop' ? '上传中转文件' : '打开私人工作台', 'soft')) : ''}</div>`,
      'tools',
    )
  } else if (
    ['works', 'games', 'blog', 'photos', 'links', 'activity', 'lab'].includes(k)
  ) {
    const entries =
      k==='works'&&!list(k).length?c.items.filter(x=>on(x.type)&&['web','games','cinema','hardware','models','firmware','experiments'].includes(x.type)):k === 'activity'
        ? [...c.items]
            .filter((x) => on(x.type))
            .sort((a, b) => (b.updated || 0) - (a.updated || 0))
        : list(k === 'lab' ? 'works' : k)
    if(k==='blog')entries.sort((a,b)=>Number(!!b.featured)-Number(!!a.featured)||(b.updated||0)-(a.updated||0))
    const groups = [...new Set(entries.map((x) => x.subtitle).filter(Boolean))]
    wrap(
      names[k],
      rows(
        (k === 'games'
          ? group(link('ranking', 'SLICK STEPS 排行榜', 'soft'))
          : '') +
          (k === 'photos'
            ? group(
                ['全部', ...groups]
                  .map((v, i) => btn('filter:' + i, esc(v), 'soft'))
                  .join(''),
              )
            : '') +
          (entries.length
            ? `<div class="grid" id="catalog">${entries.map(card).join('')}</div>`
            : empty('还没有发布内容')),
      ),
    )
    if(k==='photos'&&on('gallery'))$('.section-title').insertAdjacentHTML('afterend',link('gallery',icon('gallery')+' 公共图床 · 上传与分享','soft'))
    if (k==='blog'&&S.admin) $('.section-title').insertAdjacentHTML('afterend','<div class="flow">'+link('publish','＋ 写文章','primary')+link('posts','文章管理','soft')+'</div>')
    if (k === 'games' && entries.length) {
      const recent = localStorage.esPrivate!=='1' && entries.find((e) => e.id === localStorage.lastGame)
      $('#catalog').insertAdjacentHTML(
        'beforebegin',
        `<div class="flow">${recent ? `<a class="primary" href="/play.html?id=${encodeURIComponent(recent.id)}" target="_blank" rel="noopener">最近打开 · ${esc(recent.title)}</a>` : ''}<input class="entry" type="search" placeholder="搜索游戏" id="gameFind"><select class="entry" id="gameFilter"><option value="">全部游戏</option><option value="portrait">竖屏</option><option value="landscape">横屏</option><option value="star">我的收藏</option><option value="link">外链</option></select></div>`,
      )
      $('#gameFind').oninput = $('#gameFilter').onchange = () => {
        $('#catalog').innerHTML =
          entries
            .filter(
              (a) =>
                (a.title + ' ' + a.subtitle)
                  .toLowerCase()
                  .includes($('#gameFind').value.toLowerCase()) &&
                (!$('#gameFilter').value || ($('#gameFilter').value==='star'&&JSON.parse(localStorage.games3||'{}')[a.id]?.star)||
                  $('#gameFilter').value ===
                    (a.id === 'slick'
                      ? 'portrait'
                      : a.package
                        ? a.orientation
                        : 'link')),
            )
            .map(card)
            .join('') || empty('暂无匹配游戏')
      }
    }
    if (k === 'photos' && entries.length) {
      $('#catalog').classList.add('wall')
      $('#catalog').onclick = (e) => {
        const a = e.target.closest('a')
        if (!a) return
        e.preventDefault()
        e.stopPropagation()
        const entries = $$('#catalog a')
          .map((el) => find(el.hash.split('/')[1]))
          .filter(Boolean)
        let i = entries.findIndex((x) => x.id === a.hash.split('/')[1])
        const display = () => {
          const item = entries[i]
          modal(
            item.title,
            `<div class="stack"><${item.video ? 'video controls' : 'img'} class="galleryimg" src="${esc(safe(item.url || item.cover))}">${item.video ? '</video>' : ''}<div class="spread"><button class="soft" id="older">上一张</button>${link('item/' + item.id, '查看详情', 'soft')}<button class="soft" id="newer">下一张</button></div></div>`,
            'wide',
          )
          swipe(
            $('.galleryimg'),
            () => $('#newer').click(),
            () => $('#older').click(),
          )
          $('#older').onclick = () => {
            i = (i + entries.length - 1) % entries.length
            display()
          }
          $('#newer').onclick = () => {
            i = (i + 1) % entries.length
            display()
          }
        }
        display()
      }
    }
    if (k === 'photos' && entries.length)
      $$('[data-act^="filter:"]').forEach(
        (b, i) =>
          (b.onclick = () =>
            ($('#catalog').innerHTML = entries
              .filter((e) => !i || e.subtitle === groups[i - 1])
              .map(card)
              .join(''))),
      )
  } else if (k === 'item' && a && on(a.type)) {
    if(Object.hasOwn(additions,a.type))return (await import('./portal.js')).detail(a,wrap)
    if (a.type === 'projects') {
      const {details,setupClone}=await import('./projects.js')
      if(S.page!==k)return
      wrap(a.title, details(a), 'projects')
      setupClone(a)
      metric('project:' + a.id)
      return
    }
    if (a.type === 'cinema') {
      location.replace('#screen/' + a.id)
      return
    }
    const isMovie = /\.(mp4|webm)(\?|$)/i.test(a.url) || a.video
    const media =
      a.type === 'photos' && safe(a.url)
        ? isMovie
          ? `<video controls class="galleryimg" src="${esc(safe(a.url))}"></video>`
          : `<img class="galleryimg" src="${esc(safe(a.url))}" alt="${esc(a.title)}">`
        : `<div class="articlepic">${art(a)}</div>`
    let action =
      a.type === 'games'
        ? a.package || a.id === 'slick'
          ? `<a class="primary" href="/play.html?id=${encodeURIComponent(a.id)}" target="_blank" rel="noopener">新窗口开始游戏</a>`
          : external(a.url, '进入游戏')
        : a.type === 'music'
          ? link('music', '音乐空间', 'primary')
          : a.type === 'photos'
            ? ''
            : external(a.url, a.type === 'links' ? '打开链接' : '查看详情')
    if (a.download) action += external(a.download, '下载文件')
    wrap(
      a.title,
      `<div class="stack textbody">${media}${stub(`<div class="muted">${esc([a.subtitle, a.version, a.updated && date(a.updated)].filter(Boolean).join(' · '))}</div><p class="copy">${esc(a.body)}</p>` + group(action + btn('share', '分享', 'soft')))}${on('guest') && !a.noComments ? commentBox(a.id) : ''}</div>`,
      a.type,
    )
    if(a.type==='games')(await import('./portal.js')).gameExtras(a)
    if(['works','blog','notice','models','experiments','roadmap','hardware','updates','moments','firmware'].includes(a.type)&&$('.textbody .copy'))await (await import('./reader.js')).read(a,$('.textbody .copy'))
    metric('project:' + a.id)
    challenges()
    await comments(a.id)
  } else if (
    k === 'play' &&
    a?.type === 'games' &&
    on('games') &&
    (a.package || a.id === 'slick')
  ) {
    const path = a.package ? packageUrl(a) : '/slick/'
    const standalone = '/play.html?id=' + encodeURIComponent(a.id)
    wrap(
      a.title,
      `<div class="gamebox"><div class="spread game-tools">${link('games', '返回游戏厅', 'soft')}${external(standalone, '新窗口') + btn('fullscreen', '全屏切换', 'soft')}</div><iframe class="gameframe" sandbox="allow-scripts allow-pointer-lock" allow="fullscreen; autoplay" title="游戏"></iframe></div><p class="muted copy">${esc(a.body)}</p>`,
      'games',
    )
    monitorGame($('.gameframe'), a, (msg) => toast(msg))
    await launchGame($('.gameframe'),a,path)
  } else if (k === 'music') {
    wrap(
      names.music,
      `<div class="split">${rows(player() + '<p class="lyric muted"></p>')}${stub(
        list('music')
          .map((x, i) =>
            btn(
              'song:' + i,
              icon('play') +
                `<span>${esc(x.title)}<small>${esc(x.subtitle)}</small></span>`,
              'listrow',
            ),
          )
          .join('') || empty('播放列表为空'),
      )}</div>`,
    )
    audioSync()
  } else if (k === 'about') {
    wrap(
      names.about,
      rows(
        `<div class="banner">${art('alpine')}${safe(c.avatar) ? `<img class="avatar" src="${esc(safe(c.avatar))}" alt="">` : ''}<h2>${esc(c.name)}</h2><p class="copy">${esc(c.bio)}</p>${group(external(c.github, 'GitHub') + btn('contact', '联系我', 'soft') + btn('share', '分享名片', 'soft'))}</div>` +
          headline('我的作品') +
          `<div class="grid">${c.items
            .filter((x) => ['works', 'games'].includes(x.type) && on(x.type))
            .map(card)
            .join('')}</div>`,
      ),
    )
  } else if (k === 'guest') {
    wrap(names.guest, `<div class="split">${commentBox('guest')}</div>`)
    challenges()
    await comments('guest')
  } else if (k === 'files') {
    const f = await api('files')
    if (S.page !== k) return
    S.files = f
    wrap(
      names.files,
      '<div id="disk"></div>' +
        (list('files').length
          ? stub(
              headline('外部资源') +
                group(
                  list('files')
                    .map((x) =>
                      x.url?.startsWith('/api/file/')
                        ? '<a class="primary" download href="' +
                          esc(safe(x.url)) +
                          '">' +
                          esc(x.title) +
                          '</a>'
                        : external(x.url, x.title),
                    )
                    .join(''),
                ),
            )
          : ''),
    )
    const {drive}=await import('./drive.js')
    if(S.page!==k)return
    $('#disk').replaceWith(drive({ files: f, focus: id }))
  } else if (k === 'receive' && /^[a-f0-9-]{36}$/.test(id)) {
    wrap(
      '提取文件',
      stub(
        htmlForm(
          'receive',
          field(
            '输入分享者提供的提取码',
            'pin',
            '',
            'password',
            'required autocomplete=off',
          ) + `<input type="hidden" name="id" value="${id}">`,
          '下载文件',
        ),
      ),
    )
  } else if (k === 'ranking') {
    const scores = await api('ranking')
    wrap(
      'SLICK STEPS · 排行榜',
      stub(
        scores
          .map(
            (v, i) =>
              `<div class="spread"><span>${i + 1}　${esc(v.name)}</span><b>${v.score}</b></div>`,
          )
          .join('') || empty('成功通关后可以提交成绩'),
      ),
      'games',
    )
  } else if (k === 'event') {
    const e = c.event,
      r = await api('event')
    wrap(
      names.event,
      !e.id
        ? stub(
            empty('目前没有开放的活动') +
              link('activity', '看看最近动态', 'soft'),
          )
        : rows(
            `<div class="banner">${art('alpine')}<h2>${esc(e.title)}</h2><p class="copy">${esc(e.body)}</p><div id="countdown"></div><small>已有 ${r.count} 人报名</small></div>` +
              stub(
                r.winner
                  ? headline('中奖者 · ' + r.winner)
                  : Date.parse(e.end) > Date.now()
                    ? htmlForm(
                        'event',
                        field(
                          '昵称（中奖后公开）',
                          'name',
                          '',
                          'text',
                          'maxlength=20 required',
                        ) + eventForm(e,field) + challenge,
                        '报名参加',
                      )
                    : '报名已截止，等待开奖',
              ),
          ),
    )
    challenges()
    const clock = $('#countdown')
    function tick() {
      if (!clock?.isConnected || r.winner) return
      const n = Math.max(0, Math.ceil((Date.parse(e.end) - Date.now()) / 1000))
      clock.textContent =
        '距离截止 ' +
        Math.floor(n / 86400) +
        ' 天 ' +
        [Math.floor(n / 3600) % 24, Math.floor(n / 60) % 60, n % 60]
          .map((x) => String(x).padStart(2, 0))
          .join(':')
      if (n) setTimeout(tick, 1000)
    }
    tick()
  } else if (k === 'stats') {
    const a = await api('stats'),
      max = Math.max(1, ...a.stats.map((x) => x.count))
    wrap(
      names.stats,
      rows(
        `<div class="split">${stub('累计访问<strong class="result">' + a.total + '</strong>')}${stub('今日访问<strong class="result">' + a.today + '</strong>')}</div>` +
          stub(
            headline('最近 30 个有访问的日期') +
              `<div class="trends">${a.stats
                .reverse()
                .map(
                  (x) =>
                    `<i title="${x.day} · ${x.count}" style="height:${(x.count / max) * 84}%"><b>${x.count}</b></i>`,
                )
                .join('')}</div>`,
          ),
      ),
    )
  } else if (k === 'clock') {
    wrap(
      names.clock,
      stub(
        headline(c.city) +'<div class="dialset" id="weatherClock5"></div>'+(S.admin?link('lab40','编辑时钟','soft'):'')+
          `<div class="result" data-temp>${esc(S.temp || '—°')}</div><p>${new Date().toLocaleString('zh-CN')}</p><span class="muted">本机时间 · 天气不可用时不显示温度</span>` +
          external('https://open-meteo.com/', '天气数据 · Open-Meteo'),
      ),
    )
    const {clocks,deviceClock}=await import('./dials40.js')
    const mount=$('#weatherClock5')
    const spec=deviceClock(c.edition||{})
    if(mount&&spec.clock!=='off')window.addEventListener('hashchange',clocks(mount,spec),{once:true})
    await weather()
  } else if(['item','screen','play','receive'].includes(k)){
    wrap('内容暂不可用',stub('<p>内容可能已下架、未公开或链接不完整。</p>'+group(link(k==='screen'?'cinema':k==='play'?'games':k==='receive'?'drop':'activity','浏览可用内容','primary')+btn('search','全站搜索','soft'))))
  } else wrap('页面不存在', group(link('home', '返回首页', 'primary')+btn('more','查看全部功能','soft')))
}
export function packageUrl(item, token = '') {
  const pkg = item.package + (token ? '~' + token : '')
  if (item.type==='games'||['localhost', '127.0.0.1'].includes(location.hostname))
    return gamePath(pkg, item.entry||'index.html')
  const host = item.type === 'cinema' ? '3d' : 'games'
  return (
    'https://' +
    host +
    '.duyuanjin2009.site/' +
    encodeURIComponent(pkg) +
    '/' +
    String(item.entry || 'index.html')
      .split('/')
      .map(encodeURIComponent)
      .join('/')
  )
}
import {pacePanel} from './pace.js?v=516'
export function monitorGame(
  frame,
  item,
  onTimeout,
  onReady = () => {},
  preview = false,
) {
  if(!preview && item.type==='games')pacePanel(frame,item)
  let seen = false,
    startupWarning = false
  const cleanup = () => {
    clearTimeout(timer)
    window.removeEventListener('message', receiveStatus)
    frame.removeEventListener('load', builtin)
    observer.disconnect()
  }
  const ready = () => {
    if (seen || !frame.isConnected) return
    seen = true
    cleanup()
    if (!preview && item.type === 'games') {
      try {
        if(localStorage.esPrivate!=='1')localStorage.lastGame = item.id
      } catch {}
      metric('game:' + item.id)
    }
    onReady()
  }
  const builtin = () => {
    if (!item.package && item.id === 'slick') ready()
  }
  function receiveStatus(event) {
    if (event.source !== frame.contentWindow || event.origin !== 'null') return
    if (event.data?.spaceGame === 'webgl-unavailable') {
      cleanup()
      onTimeout(
        '浏览器未能启用 WebGL。请开启硬件加速后重试，或用支持 WebGL 的系统浏览器打开。',
      )
      return
    }
    if(preview&&['restricted-dependency','script-missing','runtime-error'].includes(event.data?.spaceGame)){
      const note=document.querySelector('#trialNote')
      if(!note||!note.dataset.issue){
        if(note)note.dataset.issue='1'
        onTimeout({'restricted-dependency':'游戏引用了受限的外部脚本或服务。若画面空白，请检查离线依赖。','script-missing':'脚本未载入。请检查压缩包中的文件是否完整及路径大小写。','runtime-error':'游戏脚本出现运行异常。请检查浏览器兼容性及 WebGL 支持。'}[event.data.spaceGame])
      }
    }
    if (event.data?.spaceGame === 'loaded') ready()
    // Optional scripts can fail inside the sandbox while the game keeps loading.
    // Only a verified graphics failure warrants an immediate blocking message.
    if (event.data?.spaceGame === 'runtime-error') startupWarning = true
  }
  const timer = setTimeout(
    () =>
      onTimeout(
        startupWarning
          ? '若游戏仍未出现，请刷新重试或更换浏览器。'
          : '游戏启动较慢，请继续等待或重试',
        'slow',
      ),
    25000,
  )
  const observer = new MutationObserver(() => {
    if (!frame.isConnected) cleanup()
  })
  observer.observe(document.body, { childList: true, subtree: true })
  window.addEventListener('message', receiveStatus)
  frame.addEventListener('load', builtin)
}
export const gamePath = (id, path) =>
  '/api/play/' +
  encodeURIComponent(id) +
  '/' +
  path.split('/').map(encodeURIComponent).join('/')
export async function userSubmit(form, name, d) {
  const out = $('.output', form.parentNode)
  const token = d['cf-turnstile-response']
  if (name === 'message' || name === 'event' || name === 'rank') {
    try {
      await api(name === 'rank' ? 'ranking' : name, {
        name: d.name,
        body: d.body,
        section: d.section,
        id: S.c.event.id,
        details:name==='event'?Object.fromEntries(eventFields.map(([k])=>[k,d['enroll_'+k]])):undefined,
        token,
        value: S.score,
      })
      if (name === 'rank') {
        sheet.close()
        location.hash = 'ranking'
      } else if (name === 'event') {
        toast('报名成功')
        await showPage('event')
      } else {
        form.reset()
        toast('已提交，审核通过后显示')
      }
    } finally {
      if ($('.turn', form) && window.turnstile)
        window.turnstile.reset($('.turn', form))
    }
  } else if (name === 'calc') {
    const x = Number(d.x),
      y = Number(d.y)
    if (!y && ['div', 'pct'].includes(d.op)) throw Error('除数不能为零')
    const n = {
      add: x + y,
      sub: x - y,
      mul: x * y,
      div: x / y,
      pct: (x / y) * 100,
    }[d.op]
    out.textContent =
      '结果　' + Number(n.toPrecision(13)) + (d.op === 'pct' ? '%' : '')
  } else if (name === 'count') {
    const n = Array.from(d.text.trim()).length
    out.textContent =
      n +
      ' 个字符 · ' +
      Array.from(d.text.replace(/\s/g, '')).length +
      ' 个非空白字符 · 阅读约 ' +
      Math.ceil(n / 400) +
      ' 分钟'
  } else if (name === 'convert') {
    const base = Number(d.base),
      raw = d.integer.trim().toUpperCase()
    if (!/^-?[0-9A-F]+$/.test(raw)) throw Error('请输入有效整数')
    let val = 0n
    for (const c of raw.replace(/^-/, '')) {
      const n = parseInt(c, 16)
      if (n >= base) throw Error('输入数字超出所选进制')
      val = val * BigInt(base) + BigInt(n)
    }
    if (raw.startsWith('-')) val = -val
    out.innerHTML = [2, 8, 10, 16]
      .map(
        (k) =>
          `<div class="box copy"><small>${k} 进制</small><br><strong>${val.toString(k).toUpperCase()}</strong></div>`,
      )
      .join('')
  } else if (name === 'compress') {
    const file = await (await import('./importer.js')).compress(
      d.picture,
      Number(d.max),
      Number(d.quality) / 100,
      d.format,
    )
    if (S.output) URL.revokeObjectURL(S.output)
    S.output = URL.createObjectURL(file)
    out.innerHTML = `<img alt="处理结果" src="${S.output}"><p>${size(d.picture.size)} → ${size(file.size)}</p><a class="soft" download="${esc(file.name)}" href="${S.output}">下载图片</a>`
  } else if (name === 'qr') {
    const qr = (await import('./qr.js')).default
    out.innerHTML = '<canvas class="qr-result"></canvas>'
    const canvas = $('canvas', out)
    qr(canvas, d.text)
    out.insertAdjacentHTML(
      'beforeend',
      `<a download="QR.png" href="${canvas.toDataURL()}" class="soft">保存二维码</a>`,
    )
  } else if (name === 'drop') {
    const raw = d.url.trim(),
      id = raw.split('?')[0].split('/').at(-1)
    if (raw.includes('/api/file/') && /^[a-f0-9-]{36}$/.test(id)) {
      return location.assign(fileUrl(id) + '?download=1')
    }
    if (!/^[0-9a-f-]{36}$/.test(id)) throw Error('文件编号不正确')
    location.hash = 'receive/' + id
  } else if (name === 'receive') {
    await (await import('./drive.js')).receive(d.id, d.pin, form)
  } else if (['memo', 'clip'].includes(name)) {
    localStorage['guest-' + name] = d.text
    if (name === 'memo') localStorage['guest-due'] = d.due
    toast('已保存到本机')
  }
}
