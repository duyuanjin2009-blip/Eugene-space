import {kitName} from './tool-list.js'
import { $, $$, S, find, names, esc, link, toast, on } from './ui.js'
let here = ''
const positions = new Map()
export const readList = (k) => {
  try {
    return JSON.parse(localStorage['es4:'+(S.member?S.member.uid+':':'')+k] || '[]')
  } catch {
    return []
  }
}
export const saveList = (k, a) => {
  localStorage['es4:'+(S.member?S.member.uid+':':'')+k] = JSON.stringify(a)
}
export function remember() {
  if(localStorage.esPrivate==='1'){positions.clear();return}
  if (!here) return
  const v = { top: scrollY }
  for (const el of $$('#gameFilter,#gameFind,#webList input,#webList select')) {
    const key = el.id || el.name || 'query'
    v[key] = el.value
  }
  positions.set(here, v)
}
export function enhance(k, id) {
  here = location.hash.slice(1) || document.querySelector('meta[name=space-route]')?.content || 'home'
  const a = k === 'item' ? find(id) : null
  const v = localStorage.esPrivate==='1'?null:positions.get(here)
  if (v) {
    for (const el of $$(
      '#gameFilter,#gameFind,#webList input,#webList select',
    )) {
      const value = v[el.id || el.name || 'query']
      if (value != null) {
        el.value = value
        el.dispatchEvent(
          new Event(el.tagName === 'INPUT' ? 'input' : 'change', {
            bubbles: true,
          }),
        )
      }
    }
    requestAnimationFrame(() => {
      if (v === positions.get(here))
        scrollTo({ top: v.top, behavior: 'instant' })
    })
  }
  if (
    [
      'home',
      'admin','summary63','ops61','seo','personal63',
      'layout','account','mailadmin','users',
      'share',
      'vault',
      'desk',
      'publish',
      'posts',
      'messages',
      'rooms',
      'cost',
      'backup',
      'journal',
      'clone',
      'mine',
      'control',
      'records',
      'shares',
      'library',
      'storage',
      'languages',
      'drop',
      'report',
    ].includes(k) ||
    localStorage.esPrivate === '1'
  )
    return
  const tool=k==='kits'&&kitName(id)
  const title = a?.title || tool || names[k]
  if (!title || !on(a?.type || k)) return
  if(k==='member'&&!id)return
  const path = a || tool || k==='member'||k==='six' ? here : k
  const rec = { path, title, at: Date.now(), kind: a?.type || k }
  saveList(
    'recent',
    [rec, ...readList('recent').filter((x) => x.path !== path)].slice(0, 100),
  )
  const h = $('.section-title')
  if (!h) return
  const fav = document.createElement('button')
  fav.type = 'button'
  fav.className = 'soft fav4'
  const show = () => {
    fav.textContent = readList('stars').some((x) => x.path === path)
      ? '★ 已收藏'
      : '☆ 收藏'
    fav.ariaLabel = '收藏' + title
  }
  show()
  h.insertBefore(fav, h.lastElementChild)
  fav.onclick = () => {
    const old = readList('stars')
    saveList(
      'stars',
      old.some((x) => x.path === path)
        ? old.filter((x) => x.path !== path)
        : [rec, ...old],
    )
    show()
    toast('收藏已更新',()=>{saveList('stars',old);show()})
  }
  if (k === 'games' && $('#catalog')) {
    const r = document.createElement('button')
    r.className = 'soft'
    r.textContent = '随机游戏'
    r.onclick = () => {
      const all = $$('#catalog a')
      if (all.length) all[Math.floor(Math.random() * all.length)].click()
      else toast('没有匹配结果')
    }
    $('#gameFind')?.parentNode.append(r)
  }
  if (k === 'music') {
    const ctl = document.createElement('div')
    ctl.className = 'flow'
    ctl.innerHTML =
      '<select class="entry" aria-label="播放模式"><option value="all">列表循环</option><option value="single">单曲循环</option><option value="random">随机播放</option><option value="stop">播放后停止</option></select><button class="soft">定时停止</button>'
    h.after(ctl)
    const sel = $('select', ctl)
    sel.value = localStorage.esRepeat || 'all'
    sel.onchange = () => (localStorage.esRepeat = sel.value)
    $('button', ctl).onclick = () => {
      const n = prompt('多少分钟后暂停？0 取消定时', '30')
      if (n === null || !(+n >= 0)) return
      clearTimeout(S.sleep)
      if (+n) S.sleep = setTimeout(() => $('#music').pause(), n * 60000)
      toast(+n ? '已设置定时' : '已取消定时')
    }
  }
}
export function personal(root) {
  const render = () => {
    const block = (k, t) =>
      '<section class="box stack vbox"><div class="spread"><h2>' +
      t +
      '</h2><button class="soft" data-clear="' +
      k +
      '">清空</button></div>' +
      (readList(k)
        .map(
          (x, i) =>
            '<div class="spread">' +
            link(
              x.path,
              esc(x.title) + ' <small>' + esc(names[x.kind] || '') + '</small>',
            ) +
            '<div class="flow"><button class="soft" data-top="' +
            k +
            i +
            '">置顶</button><button class="soft" data-x="' +
            k +
            i +
            '">移除</button></div></div>',
        )
        .join('') || '<p>暂无记录</p>') +
      '</section>'
    root.innerHTML =
      '<div class="spread box"><strong>'+esc(S.admin?'管理员':S.member?.nick||'游客')+'</strong>'+(S.admin?link('admin','进入管理后台','primary'):link('account',S.member?'账号与安全':'登录 / 注册','primary'))+'</div><div class="flow">' +
      ['gallery','preferences', 'messages', 'rooms', 'notice', 'updates', 'kits']
        .filter(on)
        .map((k) => link(k, names[k], 'soft'))
        .join('') +
      '</div><label><input type="checkbox" id="privacy4" ' +
      (localStorage.esPrivate === '1' ? 'checked' : '') +
      '> 暂停本机浏览记录</label><small>仅保存在此浏览器，不包含私人分享、聊天与管理页面。</small><div class="vgrid">' +
      block('stars', '收藏与常用') +
      block('recent', '最近访问') +
      '</div>'
    $('#privacy4').onchange = (e) =>
      (localStorage.esPrivate = e.target.checked ? '1' : '0')
  }
  root.onclick = (e) => {
    const { x, top, clear } = e.target.dataset
    if (clear && confirm('清空这组本机记录？')) saveList(clear, [])
    else if (top || x) {
      const [, k, i] = (x || top).match(/^(\D+)(\d+)$/)
      const a = readList(k),
        [v] = a.splice(+i, 1)
      if (top) a.unshift(v)
      saveList(k, a)
    } else return
    render()
  }
  render()
}
