import {
  $,
  $$,
  S,
  api,
  esc,
  safe,
  field,
  select,
  fileUrl,
  toast,icon,
} from './ui.js'
import { upload, transfers } from './importer.js'
const styles = {
    center: '居中通知',
    poster: '图片海报',
    banner: '顶部横幅',
    float: '底部浮窗',corner:'右上角滑入 · 手机顶部',
  },
  audience = { all: '全部设备', mobile: '手机', desktop: '电脑' },
  frequencies = {
    once: '仅一次',
    day: '每天一次',
    session: '每次会话',
    visit: '每次访问',
  },
  states = { draft: '草稿', live: '发布', off: '停用' }
const types = {
  info: '普通通知',
  important: '重要通知',
  update: '更新公告',
  maintenance: '维护通知',
  event: '活动推广',
}
const pages = {
  all: '全站',
  home: '首页',
  games: '游戏厅',
  files: '资源库',
  tools: '工具箱',
  projects: '项目库',
  custom: '指定页面',
}
const events = []
function flush() {
  if (!events.length) return
  const batch = events.splice(0, 30)
  api('popup-events', { events: batch }, { keepalive: true }).catch(() => {})
}
let pending
function event(x, k) {
  events.push(x.id + ':' + k)
  clearTimeout(pending)
  pending = setTimeout(flush, 2000)
}
window.addEventListener('pagehide', flush)
function content(x) {
  const text = esc(x.body)
    .replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
    .replace(/__([^_\n]+)__/g, '<u>$1</u>')
    .replace(/^## (.+)$/gm, '<b class="popHead">$1</b>')
  const img = safe(x.image)
    ? '<img alt="" src="' + esc(safe(x.image)) + '">'
    : ''
  return (
    (x.style === 'poster' ? img : '') +
    '<div class="popCopy"><small>'+icon(({important:'star',event:'event',update:'updates',maintenance:'tools'})[x.type]||'notice') +
    types[x.type] +
    '</small><h2>' +
    esc(x.title) +
    '</h2>' +
    (x.style === 'poster' ? '' : img) +
    '<div class="popText">' +
    text +
    '</div></div>'
  )
}

function noticeMarkup(x,preview=false){
 const main=safe(x.href)
 return '<div class="popScroll37">'+content(x)+'</div>'+
 '<div class="popActions"><div class="confirm37"><button type="button" class="popAck37 '+(main?'soft':'primary')+'">'+esc(x.close||'我知道了')+'</button>'+
 (main?'<a class="primary" rel="noopener" '+(preview?'':'href="'+esc(main)+'"')+'>'+esc(x.label||'查看详情')+icon('arrow')+'</a>':'')+'</div></div>'
}
function wireNotice(box,x){
 import('./rich.js').then(m=>m.markdown($('.popText',box),x.body))
}
function display(x, done) {
  const box = document.createElement('aside'),
    modal = ['center', 'poster'].includes(x.style)
  box.className = 'newsLayer ' + x.style
  box.innerHTML =
    '<section class="newsCard" role="dialog" aria-label="' +
    esc(x.title) +
    '">' +
    noticeMarkup(x)+'</section>'
  const previous=document.activeElement
  document.body.append(box)
  const card=$('.newsCard',box)
  card.dataset.tone=x.type
  card.tabIndex=-1
  if(modal)card.setAttribute('aria-modal','true')
  wireNotice(box,x)
  event(x, 'view')
  let wait = ['important','maintenance'].includes(x.type)?Number(x.delay)||0:0
  const btn = $('.popAck37', box),
    tick = () => {
      btn.disabled = wait > 0
      close.disabled=wait>0
      btn.textContent =
        wait > 0 ? '请阅读 ' + wait + ' 秒' : x.close || '我知道了'
    }
  const close=document.createElement('button')
  close.className='popExit';close.type='button';close.innerHTML='<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';close.ariaLabel='关闭公告'
  if(x.dismiss||!wait)$('.newsCard',box).append(close)
  close.onclick=()=>{if(!wait)exit('close')}
  if(x.image)$('img',box)?.addEventListener('click',e=>e.target.classList.toggle('zoomNews'))
  tick()
  const timer = setInterval(() => {
    if (wait > 0) {
      wait--
      tick()
    } else clearInterval(timer)
  }, 1000)
  let left=Math.max(0,Math.min(120,Number(x.autoClose)||0)),paused=false
  const bar=document.createElement('progress')
  if(x.style==='corner'&&left){
    bar.max=bar.value=left;card.append(bar)
    card.onmouseenter=()=>paused=true;card.onmouseleave=()=>paused=false
    card.addEventListener('touchstart',()=>paused=true,{passive:true})
    for(const type of ['touchend','touchcancel'])card.addEventListener(type,()=>paused=false,{passive:true})
  }
  const ticker=x.style==='corner'&&left?setInterval(()=>{if(!wait&&!paused&&!document.hidden&&!card.contains(document.activeElement)){bar.value=--left;if(!left)exit('close')}},1000):0
  function exit(k) {
    clearInterval(ticker)
    if (!box.isConnected) return
    clearInterval(timer)
    removeEventListener('hashchange', nav)
    removeEventListener('keydown', key)
    box.remove()
    if (k) event(x, k)
    if(modal&&previous?.isConnected)previous.focus({preventScroll:true})
    done()
  }
  const nav = () => exit('close'),
    key = (e) => {
      if(e.key==='Escape'&&!wait&&x.dismiss)nav()
      if(e.key==='Tab'&&modal){
        const items=$$('button:not(:disabled),a[href],summary,input:checked',box).filter(n=>n.getClientRects().length)
        if(!items.length)return
        if(!box.contains(document.activeElement)||document.activeElement===(e.shiftKey?items[0]:items.at(-1))){
          e.preventDefault();(e.shiftKey?items.at(-1):items[0]).focus()
        }
      }
    }
  addEventListener('hashchange', nav)
  addEventListener('keydown', key)
  box.onclick = (e) => {
    if (e.target.closest('a')) exit('click')
    else if (
      !wait &&
      (e.target === btn || (e.target === box && x.dismiss && modal))
    )
      nav()
  }
  if (modal) (wait?card:btn).focus({ preventScroll: true })
}
const visited = new Set()
let busy = false
export function announcements(list) {
  if (window !== parent || !list?.length) return
  const run = () => {
    if (
      busy ||
      S.admin ||
      S.preview ||
      ['admin', 'vault', 'play', 'screen', 'desk', 'cinema'].includes(S.page)
    )
      return
    if (
      document.querySelector('#launch,dialog[open],body.onCover') ||
      transfers.some((x) => x.status === '上传中' || x.paused) ||
      document.hidden
    ) {
      setTimeout(run, 1200)
      return
    }
    const route = location.hash.slice(1) || 'home',
      device = matchMedia('(max-width:760px)').matches ? 'mobile' : 'desktop'
    const day = new Date(Date.now() + 28800000).toISOString().slice(0, 10)
    for (const x of list) {
      const key = 'esNotice:' + x.id + ':' + x.revision
      if (
        visited.has(key) ||
        (x.end && x.end <= Date.now()) ||
        !['all', device].includes(x.device) ||
        !['all', S.page, route].includes(x.page === 'custom' ? x.route : x.page)
      )
        continue
      try {
        if (((x.frequency||'once')==='once'&&localStorage[key]==='never')||(x.frequency==='day'&&localStorage[key]===day)||(x.frequency==='session'&&sessionStorage[key]))
          continue
      } catch {}
      visited.add(key)
      busy = true
      try{localStorage['newsRead:'+x.id]=x.revision}catch{}
      display(x, () => {
        try {
          if ((x.frequency||'once')==='once')localStorage[key]='never'
          else if (x.frequency==='day')localStorage[key]=day
          else if (x.frequency==='session')sessionStorage[key]='1'
        } catch {}
        busy = false
        if(list.length>1)toast('更多通知可在「公告」中查看')
      })
      break
    }
  }
  list.sort((a, b) => b.priority - a.priority)
  addEventListener('hashchange', () => setTimeout(run, 500))
  run()
}
const local = (t) =>
  t
    ? new Date(t - new Date(t).getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16)
    : ''
const status = (x) =>
  x.state !== 'live'
    ? states[x.state]
    : x.end && x.end <= Date.now()
      ? '已过期'
      : x.start > Date.now()
        ? '定时中'
        : '展示中'
export async function popupAdmin() {
  const root = $('#popupAdmin')
  const { rev, data, stats } = await api('admin/popups')
  if (!root?.isConnected) return
  const list = data || [],
    count = (x, k) =>
      stats.find((v) => v.item === 'popup:' + x.id + ':' + k)?.n || 0
  async function save(items) {
    await api('admin/popups', { rev, items })
    toast('公告已更新')
    await popupAdmin()
  }
  const button = (action, text) =>
    '<button class="soft" type="button" data-popup="' +
    action +
    '">' +
    text +
    '</button>'
  root.innerHTML =
    '<div class="spread"><strong>访客提醒 · ' +
    list.length +
    '</strong>' +
    button('new', '新建弹窗') +
    '</div>' +
    list
      .map(
        (x, i) =>
          '<article data-i="' +
          i +
          '" class="box stack"><small>' +
          status(x) +
          ' · ' +
          styles[x.style] +
          ' · ' +
          audience[x.device] +
          ' · 优先级 ' +
          x.priority +
          '</small><h2>' +
          esc(x.title) +
          '</h2><p>展示 ' +
          count(x, 'view') +
          '　点击 ' +
          count(x, 'click') +
          '　关闭 ' +
          count(x, 'close') +
          '</p><div class="flow">' +
          button('edit', '编辑') +
          button('copy', '复制') +
          button('flip', x.state === 'live' ? '停用' : '启用') +
          button('delete', '删除') +
          '</div></article>',
      )
      .join('') +
    '<small>只向访客展示。起止时间使用当前设备时区，日提醒按北京时间重置。</small>'
  root.onclick = async (e) => {
    const action = e.target.dataset.popup
    if (!action) return
    const i = Number(e.target.closest('article')?.dataset.i),
      x = list[i]
    try {
      if (action === 'delete') {
        if (confirm('删除这条弹窗公告？'))
          await save(list.filter((a) => a !== x))
      } else if (action === 'flip')
        await save(
          list.map((a) =>
            a === x ? { ...a, state: a.state === 'live' ? 'off' : 'live' } : a,
          ),
        )
      else
        edit(
          action === 'copy'
            ? { ...x, id: null, title: x.title + '（副本）', state: 'draft' }
            : x || {},
        )
    } catch (err) {
      toast(err.message)
    }
  }
  function edit(x) {
    const images = S.files.filter(
      (a) =>
        ['public', 'listed'].includes(a.access) && a.mime.startsWith('image/'),
    )
    root.innerHTML =
      '<div class="secgrid"><form class="box stack" id="noticeEdit">' +
      field('公告标题', 'title', x.title, 'text', 'required maxlength=100') +
      select('类别', 'type', x.type, types) +
      select('样式', 'style', x.style, styles) +
      field(
        '正文 · **粗体**、__下划线__、## 小标题',
        'body',
        x.body,
        'area',
        'maxlength=6000',
      ) +
      field('图片地址', 'image', x.image) +
      select('选择公开网盘图片', 'pick', '', {
        '': '不更换',
        ...Object.fromEntries(images.map((a) => [fileUrl(a.id), a.name])),
      }) +
      field(
        '上传图片（保存后公开）',
        'picture',
        '',
        'file',
        'accept="image/*"',
      ) +
      field('跳转地址 · HTTPS 或 #games', 'href', x.href) +
      field('跳转按钮', 'label', x.label || '查看详情') +
      field('确认按钮', 'close', x.close || '我知道了') +
      select('展示范围', 'page', x.page, pages) +
      field('指定页面 · 例如 item/编号', 'route', x.route) +
      select('设备', 'device', x.device, audience) +
      '<fieldset class="frequency37"><legend>通知频率</legend>'+Object.entries(frequencies).map(([k,v])=>'<label><input type="radio" name="frequency" value="'+k+'" '+((x.frequency||'once')===k?'checked':'')+'><span>'+v+'</span></label>').join('')+'</fieldset>' +
      field('开始时间（空为立即）', 'start', local(x.start), 'datetime-local') +
      field('结束时间（空为长期）', 'end', local(x.end), 'datetime-local') +
      field(
        '优先级（数字大优先）',
        'priority',
        x.priority || 0,
        'number',
        'min=0 max=999',
      ) +
      field(
        '右上角停留秒数 · 0 常驻','autoClose',x.autoClose??8,'number','min=0 max=120') + field('确认倒计时（秒）',
        'delay',
        x.delay || 0,
        'number',
        'min=0 max=30',
      ) +
      '<label><input type=checkbox name=dismiss ' +
      (x.dismiss !== false ? 'checked' : '') +
      '> 允许点空白处或 Esc 关闭</label><label><input type=checkbox name=renew> 向已读访客重新提醒</label>' +
      select('状态', 'state', x.state, states) +
      '<div class="flow"><button class="primary" type=submit>保存公告</button>' +
      button('back', '返回列表') +
      '</div></form><div class="box stack noticeSample"><div class="flow"><strong>实时预览</strong><button class="soft" id="viewPhone">手机 / 电脑</button></div><div id="mock"></div></div></div>'
    const f = $('#noticeEdit'),
      mock = $('#mock')
    root.onclick = (e) => {
      if (e.target.dataset.popup === 'back') popupAdmin()
      if (e.target.id === 'viewPhone') mock.classList.toggle('narrow')
    }
    let url = ''
    function read() {
      const v = Object.fromEntries(new FormData(f))
      delete v.picture
      delete v.pick
      return {
        ...v,
        start: Date.parse(v.start) || 0,
        end: Date.parse(v.end) || 0,
        priority: +v.priority,
        delay: +v.delay,
        dismiss: !!v.dismiss,
        route: v.route.replace(/^#/, '').trim(),
        revision: (x.revision || 0) + (v.renew ? 1 : 0),
        id: x.id || crypto.randomUUID(),
      }
    }
    f.oninput = (e) => {
      if (e.target.name === 'pick' && e.target.value)
        f.elements.image.value = e.target.value
      if (e.target.name === 'picture') {
        if (url) URL.revokeObjectURL(url)
        url = e.target.files[0] ? URL.createObjectURL(e.target.files[0]) : ''
      }
      const v = read()
      mock.innerHTML =
        '<div class="newsCard ' +
        v.style +
        '">' +
        noticeMarkup({ ...v, image: url || v.image },true) + '</div>'
      $('.newsCard',mock).dataset.tone=v.type
      wireNotice(mock,v)
    }
    f.oninput({ target: {} })
    f.onsubmit = async (e) => {
      e.preventDefault()
      const v = read(),
        pic = f.elements.picture.files[0],
        b = $('[type=submit]', f)
      b.disabled = true
      try {
        if (v.page === 'custom' && !v.route) throw Error('请输入指定页面')
        if (pic)
          v.image = fileUrl(
            await upload(pic, { folder: '公告', access: 'public' }),
          )
        await save(x.id ? list.map((a) => (a === x ? v : a)) : [v, ...list])
        if (url) URL.revokeObjectURL(url)
      } catch (err) {
        toast(err.message)
        b.disabled = false
      }
    }
  }
}
