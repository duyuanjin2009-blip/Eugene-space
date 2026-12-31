import {launchGame} from './game-save.js?v=516'
import {brandedTitle} from './paths.js'
import {observe} from './observe.js'
import { $, S, api, merge, on, safe } from './ui.js'
import { packageUrl, challenges, monitorGame } from './pages.js?v=516'

const id = new URLSearchParams(location.search).get('id')
const frame = $('#game-frame'),
  box = $('#state-box'),
  rank = $('#rank')
const full = $('#expand')
function problem(message, waiting = false) {
  $('#state-msg').textContent = message
  $('#retry').hidden = false
  $('#wait').hidden = !waiting
  box.hidden = false
}
$('#retry').onclick = () => location.reload()
$('#wait').onclick = () => {
  box.hidden = true
}
full.onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {
    problem('当前浏览器不支持全屏，可以继续在此窗口游玩', true)
  }
}
document.onfullscreenchange = () => {
  full.textContent = document.fullscreenElement ? '退出全屏' : '全屏'
}
function scores() {
  const form = rank.querySelector('form')
  window.addEventListener('message', (e) => {
    if (
      e.source !== frame.contentWindow ||
      e.origin !== 'null' ||
      e.data?.game !== 'slick' ||
      rank.open
    )
      return
    const n = e.data.score
    if (!Number.isInteger(n) || n < 1 || n > 15000) return
    S.score = n
    $('#score-title').textContent = '通关成功 · ' + n + ' 分'
    $('#score-msg').textContent = ''
    rank.showModal()
    challenges()
  })
  $('#skip').onclick = () => rank.close()
  rank.onclose = () => {
    if (window.turnstile && $('.turn').children.length)
      window.turnstile.reset($('.turn'))
  }
  form.onsubmit = async (e) => {
    e.preventDefault()
    const submit = form.querySelector('[type=submit]')
    if (submit.disabled) return
    submit.disabled = true
    const data = new FormData(form)
    try {
      await api('ranking', {
        name: data.get('name'),
        token: data.get('cf-turnstile-response'),
        value: S.score,
      })
      location.replace('/#ranking')
    } catch (err) {
      $('#score-msg').textContent = err.message
      if (window.turnstile && $('.turn').children.length)
        window.turnstile.reset($('.turn'))
    } finally {
      submit.disabled = false
    }
  }
}
async function start() {
  if (!id) return problem('缺少游戏参数')
  const site = await api('site?lite', undefined, {
    signal: AbortSignal.timeout(12000),
  })
  S.c = merge(site.data)
  S.admin = !!site.admin
  S.member=site.member
  S.key = site.key
  $('#site-brand').textContent = S.c.brand
  let item = S.c.items.find(
    (x) => x.id === id && !x.draft && ['games', 'cinema'].includes(x.type),
  )
  let preview='',trialMode=false
  if(S.admin&&(!item||new URLSearchParams(location.search).has('preview'))){
    const trial=await api('admin/game-trial?id='+encodeURIComponent(id))
    trialMode=true
    item=trial.item
    preview=trial.token
    document.querySelector('#site-brand').textContent='管理员试玩 · '+item.title
  }
  if (!item || (!on(item.type)&&!S.admin)) return problem('未找到该作品或尚未发布')
  if(!trialMode)observe(site.analytics,'play',id)
  if (item.type === 'cinema') {
    if (item.package) return location.replace(packageUrl(item))
    if (item.id === 'orbit') return location.replace('/orbit.html')
    return problem('缺少作品入口')
  }
  if(!trialMode&&item.type==='games'){
    if(!S.member&&!S.admin&&!sessionStorage.sixGuest){
      const bar=document.createElement('aside')
      bar.style.cssText='position:fixed;top:max(12px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);max-width:94vw;width:max-content;display:flex;align-items:center;gap:12px;z-index:10000;background:#172b31ee;color:#fff;padding:8px 15px;border-radius:24px;font:14px system-ui'
      bar.innerHTML='<a style="color:#80ebcf" target="_blank" rel="noopener" href="/#account">登录同步进度与成绩</a><button style="border:0;padding:10px;background:none;color:inherit">继续试玩</button>'
      document.body.append(bar);bar.lastChild.onclick=()=>{sessionStorage.sixGuest=1;bar.remove()}
      setTimeout(()=>bar.remove(),7000)
    }else if(S.member)addEventListener('message',e=>{
      if(e.source===frame.contentWindow&&(e.data?.type==='eugene:score'||(id==='slick'&&e.data?.game==='slick'))&&Number.isSafeInteger(e.data.score))api('v6/rank',{id,score:e.data.score}).catch(()=>{})
    })
  }
  document.title = brandedTitle(item.title + ' · ' + S.c.brand)
  if (!item.package && id !== 'slick') {
    if (safe(item.url)) return location.replace(safe(item.url))
    return problem('缺少游戏入口')
  }
  if (!trialMode&&id === 'slick' && !item.package) scores()
  const path = item.package ? packageUrl(item,preview) : '/slick/index.html'
  frame.title = item.title
  frame.addEventListener(
    'load',
    () => {
      if ($('#retry').hidden) box.hidden = true
    },
    { once: true },
  )
  monitorGame(
    frame,
    item,
    (msg, reason) => {
      if (trialMode&&reason!=='slow'&&!msg.includes('未能启用 WebGL')){const hint=$('#slow-hint');hint.textContent=msg;hint.hidden=false;setTimeout(()=>hint.hidden=true,5200);return}
      if (reason !== 'slow') return problem(msg, true)
      box.hidden=true
      const hint = $('#slow-hint')
      hint.textContent = msg
      hint.hidden = false
      setTimeout(() => {
        hint.hidden = true
      }, 5000)
    },
    () => {
      $('#slow-hint').hidden = true
      box.hidden = true
    },
    trialMode,
  )
  await launchGame(frame,item,path,trialMode)
  full.hidden = !document.fullscreenEnabled
}
start().catch(() => problem('暂时无法读取游戏信息，请重试'))
