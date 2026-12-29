import {
  $,
  $$,
  S,
  esc,
  link,
  api,
  select,
  field,
  merge,
  toast,
  names,
  phone,
} from './ui.js'
import { b, row, bind, dashboard, storeSite } from './portal.js'
import { baseDesign, categories, titles, privateKeys } from './layout.js'

import {upgrade,groups} from './floors.js'
import {controls,applyOption} from './floor-editor.js'
export async function editor(root) {
  const [{ site }, doc] = await Promise.all([
    dashboard('content'),
    api('v4/docs/layout-beta'),
  ])
  const c = merge(site.data)
  const copy = structuredClone
  const initial = () => ({
    desktop: copy(c.homeDesign?.desktop || baseDesign()),
    mobile: copy(c.homeDesign?.mobile || baseDesign()),
  })
  const presets = doc.data?.value?.presets || []
  let current = initial(),
    side = phone.matches ? 'mobile' : 'desktop',
    rev = doc.rev,
    active = '',
    undo = [],
    redo = [],
    ready = false,
    drag = null
  const allowed = [
    ...new Set(categories.flatMap((g) => g[1]).concat(privateKeys)),
  ].filter((k) => !c.hidden.includes(k))
  const modes = { B1: '经典雪山', B2: '工作台', B3: '作品展厅', M: '独立杂志' }
  root.innerHTML = `<div class="spread">${row('<b>首页布局管理</b>' + link('admin/appearance', '外观设置', 'soft') + link('home', '查看首页', 'soft'))}${row(b('old', '切回原版') + b('live', '发布新版', 'primary'))}</div>
 <p class="muted" id="layoutHint" role="status">编辑只影响预览，发布时同时应用电脑和手机布局。当前站点使用${c.homeVersion === 'original' ? '原版' : '新版'}。</p>
 <div class="layoutLab">
  <div class="labOptions box stack">
   <div id="labActions" class="flow"></div>
   <div id="labPanel" class="stack"></div>
   <details class="labExtra"><summary>保存与管理方案</summary>
    <div class="stack">${field('方案名称', 'presetName', '', 'text', 'maxlength=40 placeholder="例如 日常主页"')}${row(b('savePlan', '保存方案') + b('saveAs', '另存一份'))}<div id="plans" class="stack"></div></div>
   </details>
  </div>
  <div class="labView">
   <div class="spread"><strong id="previewTitle">实时预览</strong>${row(b('copySide', '复制到另一端') + b('resetSide', '恢复默认'))}</div>
   <div class="labClip"><iframe title="首页实时预览" id="labPreview" src="about:blank"></iframe></div>
  </div>
 </div>`
  const panel = $('#labPanel'),
    hint = $('#layoutHint'),
    frame = $('#labPreview'),
    clip = $('.labClip')
  const notify = (t) => (hint.textContent = t)
  let activeSection='journal',tablet=false
  const design = () => current[side]=upgrade(current[side])
  const template = () => design().template || c[side]
  const display = () => {
    const w = tablet?820:side === 'desktop' ? 1366 : 390
    const scale = Math.min(1, clip.clientWidth / w)
    if (!scale) return
    frame.style.width = w + 'px'
    frame.style.height = Math.round(clip.clientHeight / scale) + 'px'
    frame.style.transform = 'scale(' + scale + ')'
    frame.style.left = Math.max(0, (clip.clientWidth - w * scale) / 2) + 'px'
    $('#previewTitle', root).textContent =
      (tablet?'平板':side === 'desktop' ? '电脑' : '手机') + ' · ' + w + ' px'
    if (ready)
      frame.contentWindow.postMessage(
        { type: 'es-layout-preview', design: design(), mode: template() },
        location.origin,
      )
  }
  const message = (e) => {
    if (
      e.origin === location.origin &&
      e.source === frame.contentWindow &&
      e.data?.type === 'es-layout-ready'
    ) {
      ready = true
      display()
    }
  }
  addEventListener('message', message)
  const observer = new ResizeObserver(() => {
    if (root.isConnected) display()
    else observer.disconnect()
  })
  observer.observe(clip)
  let local = 'layout-beta-' + site.rev
  let cached
  try {
    cached = JSON.parse(localStorage[local] || 'null')
  } catch {}
  if (cached?.desktop && cached.mobile) {
    current = cached
    notify('已恢复此设备尚未发布的编辑。可用“载入线上”重新开始。')
  }
  addEventListener(
    'hashchange',
    () => {
      observer.disconnect()
      removeEventListener('message', message)
    },
    { once: true },
  )
  frame.src = '/?layout-preview#home'
  const saveDraft = () => {
    try {
      localStorage[local] = JSON.stringify(current)
      notify('本机草稿已保存 · 访客首页未改变')
    } catch {
      notify('本机存储不可用，请保存为云端方案')
    }
  }
  const refresh = () => {
    const openIds=[...panel.querySelectorAll('details[open][id]')].map(el=>el.id)
    const d = design(),
      mode = template(),
      options = { ...titles }
    if (['B3', 'M'].includes(mode)) delete options.links
    if (mode === 'B3') {
      delete options.cards
      options.intro = '个人介绍与作品展厅'
    }
    const blockIds = d.blocks.filter((k) => options[k])
    const move = (k, title, which) =>
      `<div class="labItem" draggable="true" data-key="${k}" data-list="${which}"><span class="grab" aria-hidden="true">⠿</span><span>${esc(title)}</span>${which==='blocks'?'<button type="button" data-do="first:'+k+'" title="置顶" aria-label="置顶'+esc(title)+'">⇈</button><button type="button" data-do="last:'+k+'" title="置底" aria-label="置底'+esc(title)+'">⇊</button>':''}${['up', 'down', 'remove'].map((a, i) => `<button type="button" data-do="${a}:${k}" aria-label="${['上移', '下移', '移除'][i]}${esc(title)}">${['↑', '↓', '×'][i]}</button>`).join('')}</div>`
    $('#labActions').innerHTML =
      b('tablet','平板',tablet?'primary':'soft') + b('desktop', '电脑', !tablet&&side === 'desktop' ? 'primary' : 'soft') +
      b('mobile', '手机', side === 'mobile' ? 'primary' : 'soft') +
      b('undo', '撤销') +
      b('redo', '重做') +
      b('reload', '载入线上')
    const avail = Object.fromEntries(
      Object.entries(options).filter(([k]) => !blockIds.includes(k)),
    )
    panel.innerHTML =
      select('基础模板', 'template', d.template || '', {
        '': '跟随外观设置 · ' + modes[c[side]],
        ...modes,
      }) +
      '<div><b>首页区块</b><small>　拖动排序，或点击 ↑ ↓</small></div><div class="labList">' +
      blockIds.map((k) => move(k, d.floor?.[k]?.title||options[k], 'blocks')).join('') +
      '</div>' +
      (Object.keys(avail).length
        ? row(
            select('添加区块', 'block', Object.keys(avail)[0], avail) +
              b('addBlock', '＋ 添加'),
          )
        : '') +
      (d.blocks.includes('note')
        ? field('自定义文字', 'note', d.note, 'area', 'maxlength=1500 rows=3')
        : '') +
      (d.blocks.includes('quick')
        ? '<details class="labExtra" ' +
          (root.dataset.quick ? 'open' : '') +
          '><summary>常用功能 · ' +
          d.quick.length +
          ' 项</summary><div class="stack">' +
          select('显示样式', 'look', d.look, {
            line: '简洁图标',
            tiles: '彩色方块',
          }) +
          '<div class="labList">' +
          d.quick.map((k) => move(k, names[k], 'quick')).join('') +
          '</div>' +
          row(
            select('添加入口', 'entry', '', {
              '': '选择功能',
              ...Object.fromEntries(
                allowed
                  .filter((k) => !d.quick.includes(k))
                  .map((k) => [k, names[k]]),
              ),
            }) + b('addEntry', '＋ 加入'),
          ) +
          '<small>管理类入口仅管理员可见。</small></div></details>'
        : '')
    const details = $('details', panel)
    panel.insertAdjacentHTML('beforeend',controls(d,side,c,activeSection))
    for(const id of openIds){const el=document.getElementById(id);if(el)el.open=true}
    if (details)
      details.ontoggle = () => {
        if (details.isConnected) root.dataset.quick = details.open ? '1' : ''
      }
    $('#plans').innerHTML =
      presets
        .map((v, i) =>
          row(
            b('load:' + i, v.title, active === v.id ? 'primary' : 'soft') +
              b('delete:' + i, '删除'),
          ),
        )
        .join('') || '<small>暂无云端方案</small>'
    display()
  }
  const record = () => {
    undo.push(copy(current))
    if (undo.length > 60) undo.shift()
    redo = []
  }
  function change(fn) {
    record()
    fn()
    saveDraft()
    refresh()
  }
  const reorder = (which, k, to) => {
    const list = design()[which],
      from = list.indexOf(k)
    if (from < 0 || to < 0 || from === to || to >= list.length) return
    change(() => list.splice(to, 0, list.splice(from, 1)[0]))
  }
  // Phone users can drag the handle without blocking scrolling elsewhere.
  let touch = null
  const clearOver = () =>
    $$('.over', panel).forEach((n) => n.classList.remove('over'))
  const overItem = (e) =>
    document.elementFromPoint(e.clientX, e.clientY)?.closest('.labItem')
  panel.onpointerdown = (e) => {
    if (e.pointerType === 'mouse' || !e.target.closest('.grab')) return
    const item = e.target.closest('.labItem')
    touch = { id: e.pointerId, ...item.dataset }
    panel.setPointerCapture(e.pointerId)
  }
  panel.onpointermove = (e) => {
    if (e.pointerId !== touch?.id) return
    if (e.clientY < 60) window.scrollBy(0, -14)
    if (e.clientY > innerHeight - 85) window.scrollBy(0, 14)
    const node = overItem(e)
    clearOver()
    if (node?.dataset.list === touch.list) node.classList.add('over')
  }
  panel.onpointerup = (e) => {
    if (e.pointerId !== touch?.id) return
    const node = overItem(e)
    clearOver()
    if (node?.dataset.list === touch.list)
      reorder(
        touch.list,
        touch.key,
        design()[touch.list].indexOf(node.dataset.key),
      )
    touch = null
  }
  panel.onpointercancel = () => {
    touch = null
    clearOver()
  }
  panel.ondragstart = (e) => {
    const node = e.target.closest('.labItem')
    if (touch) {
      e.preventDefault()
      return
    }
    if (!node) return
    drag = { ...node.dataset }
    e.dataTransfer.setData('text/plain', drag.key)
    e.dataTransfer.effectAllowed = 'move'
  }
  panel.ondragover = (e) => {
    const node = e.target.closest('.labItem')
    if (node && node.dataset.list === drag?.list) {
      e.preventDefault()
      node.classList.add('over')
    }
  }
  panel.ondragleave = (e) =>
    e.target.closest('.labItem')?.classList.remove('over')
  panel.ondrop = (e) => {
    e.preventDefault()
    const node = e.target.closest('.labItem')
    if (node && node.dataset.list === drag?.list)
      reorder(
        drag.list,
        drag.key,
        design()[drag.list].indexOf(node.dataset.key),
      )
    drag = null
  }
  panel.ondragend = () => {
    drag = null
    $$('.over', panel).forEach((n) => n.classList.remove('over'))
  }
  panel.onchange = (e) => {
    const { name, value } = e.target
    if(name==='section37'){activeSection=value;refresh();return}
    if(/^(rail\.|detail\.|manual37|show37)/.test(name)){
      const el=e.target
      if(!el.checkValidity()){el.reportValidity();return}
      if(name==='detail.bg'&&value&&!/^#[0-9a-f]{6}$/i.test(value)){toast('请输入六位色值，如 #18242f');return}
      record();applyOption(design(),activeSection,el);saveDraft()
      if(name==='detail.sort'||name==='show37'||name==='detail.title')refresh()
      else display()
      return
    }
    if (['template', 'look'].includes(name))
      change(() => (design()[name] = value))
  }
  panel.oninput = (e) => {
    if (e.target.name !== 'note') return
    if (design().note !== e.target.value) {
      record()
      design().note = e.target.value
      saveDraft()
      display()
    }
  }
  const sync = async (next) => {
    const result = await api('v4/docs/layout-beta', {
      title: '首页方案',
      rev,
      value: { presets: next },
    })
    rev = result.rev
    presets.splice(0, presets.length, ...next)
    refresh()
    notify('云端方案已更新，访客首页未改变。')
  }
  bind(root, async (a, k, button) => {
    if (['desktop','mobile','tablet'].includes(a)) {
      tablet=a==='tablet';side = tablet?'desktop':a
      refresh()
      return
    }
    if (a === 'undo' || a === 'redo') {
      const from = a === 'undo' ? undo : redo
      if (from.length) {
        ;(a === 'undo' ? redo : undo).push(copy(current))
        current = from.pop()
        saveDraft()
        refresh()
      }
      return
    }
    if(a==='first'||a==='last')return reorder('blocks',k,a==='first'?0:design().blocks.length-1)
    if (['up', 'down', 'remove'].includes(a)) {
      const list = button.closest('.labItem').dataset.list
      if (list === 'quick') root.dataset.quick = '1'
      const items = design()[list]
      if (a === 'remove') return change(() => items.splice(items.indexOf(k), 1))
      const shown = $$('.labItem[data-list="' + list + '"]', panel).map(
        (n) => n.dataset.key,
      )
      return reorder(
        list,
        k,
        items.indexOf(shown[shown.indexOf(k) + (a === 'up' ? -1 : 1)]),
      )
    }
    if (a === 'addBlock') {
      const block = $('[name=block]', panel).value
      return change(() => design().blocks.push(block))
    }
    if (a === 'addEntry') {
      const value = $('[name=entry]', panel).value
      if (value) {
        root.dataset.quick = '1'
        change(() => design().quick.push(value))
      }
      return
    }
    if (a === 'resetSide') return change(() => (current[side] = baseDesign()))
    if (a === 'copySide')
      return change(
        () =>
          (current[side === 'desktop' ? 'mobile' : 'desktop'] = copy(design())),
      )
    if (a === 'reload') return change(() => (current = initial()))
    if (a === 'savePlan' || a === 'saveAs') {
      const title = $('[name=presetName]').value.trim()
      if (!title) throw Error('请填写方案名称')
      const id = a === 'savePlan' && active ? active : crypto.randomUUID()
      await sync([
        { title, id, config: copy(current) },
        ...presets.filter((v) => v.id !== id),
      ])
      active = id
      refresh()
      return
    }
    if (a === 'load') {
      const v = presets[k]
      active = v.id
      $('[name=presetName]').value = v.title
      change(() => (current = copy(v.config)))
      return
    }
    if (a === 'delete' && confirm('仅删除保存的方案，不影响已发布首页？')) {
      if (active === presets[k].id) active = ''
      await sync(presets.filter((_, idx) => idx !== +k))
      return
    }
    if (a === 'live' || a === 'old') {
      if (a === 'live')
        for (const device of ['desktop', 'mobile']) {
          const d = current[device]
          if (
            !d.blocks.some(
              (k) =>
                ['intro', 'feed', 'newest', 'directory',...Object.keys(groups)].includes(k) ||
                (k === 'quick' &&
                  d.quick.some(
                    (v) => allowed.includes(v) && !privateKeys.includes(v),
                  )) ||
                (k === 'note' && d.note.trim()),
            )
          )
            throw Error('电脑和手机端都请至少保留一个访客可见的主要区块')
        }
      if (
        !confirm(
          a === 'live'
            ? '将当前电脑和手机布局发布给访客？'
            : '全站切回原版首页？已发布的新版布局仍会保留。',
        )
      )
        return
      const next = copy(c)
      if (a === 'live') next.homeDesign = copy(current)
      next.homeVersion = a === 'live' ? 'new' : 'original'
      await storeSite(site, next)
      Object.assign(c, next)
      delete localStorage.esHomeVersion
      delete localStorage.esHome
      delete localStorage[local]
      local = 'layout-beta-' + site.rev
      notify(
        a === 'live'
          ? '新版已发布，可在首页查看。'
          : '已切换到原版。发布新版可再次启用。',
      )
      toast('首页已更新')
    }
  })
  refresh()
}
