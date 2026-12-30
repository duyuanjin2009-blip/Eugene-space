import { S, $, $$, esc, api, toast } from './ui.js'
import { nav, go, staff, groups, button as b, listen } from './edition.js'
export async function enhance40(k, id) {
  const url=new URL(location.href)
  if(url.searchParams.has('googleResult')){
    toast(url.searchParams.get('googleResult').slice(0,85))
    url.searchParams.delete('googleResult')
    history.replaceState(history.state,'',url)
  }
  const place = $('#app .section-title') || $('#seo35 > div') || $('#app main')
  if (!place || $('#short40')) return
  const bar = document.createElement('div')
  bar.id = 'short40'
  bar.className = 'stack'
  const links = {
    games: ['rank', 'recent','videos'],
    account: ['look40', 'inbox40'],
    files: ['shares'],
    rooms: ['look40'],
    preferences: ['look40', 'atlas'],
    assistant: ['work40', 'search40'],
    studio: ['work40', 'search40'],
    workshop: ['work40'],
  }
  const admin = {
    admin: ['lab40', 'create40', 'events40', 'auto40', 'export40'],
    account: ['auth40'],
    games: ['admin/games'],
    projects: ['games40'],
    files: ['load40', 'links40', 'media40'],
    gallery: ['media40'],
    studio: ['bots40', 'auto40'],
    rooms: ['lab40'],
    backup: ['export40'],
    users: ['auth40'],
    event: ['form40', 'lab40'],
    web: ['memo40'],
    posts: ['create40'],
    control: ['lab40', 'events40', 'export40'],
    library: ['create40', 'load40'],
    storage: ['load40'],
    preferences: ['lab40', 'draw40'],
    workshop: ['auto40'],
  }
  const arr = [...(links[k] || []), ...(S.admin ? admin[k] || [] : [])]
  if (k === 'admin' && S.admin)
    arr.unshift(
      ...({
        security: ['auth40'],
        appearance: ['draw40'],
        profile: ['social40'],
        assistant: ['bots40'],
        files: ['load40'],
        projects: ['games40'],
        web: ['memo40'],
        popups: ['inbox40'],
        games: ['rank'],
        event: ['form40'],
      }[id] || []),
    )
  if(S.admin&&localStorage.esPrivate!=='1'){
    const keys=Object.values(staff).flat()
    let recent=[]
    try{recent=JSON.parse(localStorage.adminRecent40||'[]').filter(v=>keys.includes(v))}catch{}
    if(keys.includes(k)&&k!=='admin')localStorage.adminRecent40=JSON.stringify([k,...recent.filter(v=>v!==k)].slice(0,5))
    if(k==='admin')arr.unshift(...recent)
  }
  if(arr.length)bar.innerHTML=nav(...new Set(arr))
  if (S.admin && k === 'admin')
    bar.innerHTML +=
      '<details class="box"><summary>全部后台功能 · 按分类查找</summary><div class="seek40"><span aria-hidden="true">⌕</span><input type="search" class="entry" placeholder="搜索功能，例如微信、固件、转存" aria-label="搜索后台功能"></div><div class="pair40">' +
      groups(staff) +
      '</div></details>'
  const search=bar.querySelector('input[type=search]')
  if(search)search.oninput=()=>{bar.querySelector('.pair40').innerHTML=groups(staff,search.value.trim().toLowerCase())||'<small>没有匹配的后台功能</small>'}
  if (k === 'seo') {
    const panels = $$('#seo35 section.stack').filter((x) =>
      /Google Search Console|Bing Webmaster/.test(
        $('h3', x)?.textContent || '',
      ),
    )
    bar.innerHTML =
      '<div class="flow">' +
      b('all', '全部平台') +
      b('google', 'Google 专栏') +
      b('bing', 'Bing 专栏') +
      go('diagnose') +
      go('cost') +
      '</div>'
    listen(bar, (key) => {
      for (const x of panels)
        x.hidden =
          key !== 'all' && !$('h3', x).textContent.toLowerCase().includes(key)
      for (const n of $$('#seo35 label.field')) {
        const text = n.firstElementChild?.textContent || ''
        n.hidden =
          key !== 'all' &&
          /Google|Bing/.test(text) &&
          !text.toLowerCase().includes(key)
      }
      for (const x of $$('button', bar))
        x.className = x.dataset.e4 === key ? 'primary' : 'soft'
      panels.find((x) => !x.hidden)?.scrollIntoView({ block: 'center' })
    })
  }
  if (place.matches('main')) place.prepend(bar)
  else place.after(bar)
  if ((k === 'account' && !$('.accountAuth')) || (k === 'admin' && !S.admin && $('[data-form=login]')))
    try {
      await (await import('./panel40.js')).google(k==='admin'?$('[data-form=login]'):bar, k === 'admin')
    } catch {}
  if (!bar.childNodes.length) bar.remove()
}
export async function mirrorChanged(d) {
  if (!S.admin || !d) return
  const rows = d.id === 'site' ? d.data?.items || [] : [d.data || d]
  const urls = new Map()
  for (const x of rows) {
    if (
      !/^https:\/\//i.test(x.cover) ||
      x.cover.startsWith(location.origin + '/') ||
      S.c?.items?.some((y) => y.id === x.id && y.cover === x.cover)
    )
      continue
    if (!urls.has(x.cover))
      urls.set(
        x.cover,
        (await api('next/load', { op: 'mirror', url: x.cover })).path,
      )
    x.cover = urls.get(x.cover)
  }
}
