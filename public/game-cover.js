import { $, sheet, toast } from './ui.js'

export function setupCover(el, pack, entry) {
  const file = pack.map.get(entry)
  const form = el.closest('form'),
    poster = form.elements.poster,
    entrySelect = form.elements.entry
  const status = $('[role=status]', el),
    box = $('.gameStage', el),
    show = $('.gameShot', el)
  const preview = $('img', show),
    original = pack.auto.cover
  const wide = $('[data-shot=rotate]', el)
  let landscape = pack.auto.orientation === 'landscape',
    frame,
    url,
    observer,
    pending = false
  function replace(blob) {
    if (url) URL.revokeObjectURL(url)
    url = blob ? URL.createObjectURL(blob) : ''
    if (url) preview.src = url
    else preview.removeAttribute('src')
    show.hidden = !url
  }
  function stop() {
    observer?.disconnect()
    frame?.remove()
    frame = null
    box.hidden = true
    $('.gameControls', el).hidden = true
    $('[data-shot=start]', el).hidden = false
  }
  function cleanup() {
    stop()
    replace(null)
    sheet.removeEventListener('close', cleanup)
    form.elements.packageFile.removeEventListener('change', cleanup)
    entrySelect.removeEventListener('change', cleanup)
  }
  sheet.addEventListener('close', cleanup)
  form.elements.packageFile.addEventListener('change', cleanup)
  entrySelect.addEventListener('change', cleanup)
  poster.onchange = () => {
    pack.auto.cover = original
    replace(poster.files[0])
    status.textContent = poster.files[0]
      ? '已改用手动上传的封面。'
      : '已清除封面'
  }
  const resize = () => {
    const w = landscape ? 760 : 390,
      h = landscape ? 428 : 740
    const scale = Math.min(1, box.clientWidth / w, (innerHeight * 0.59) / h)
    box.style.height = Math.floor(h * scale) + 'px'
    Object.assign(frame.style, {
      width: w + 'px',
      height: h + 'px',
      transform: 'translateX(-50%) scale(' + scale + ')',
    })
    wide.textContent = landscape ? '切换竖屏' : '切换横屏'
  }
  async function start() {
    status.textContent = '正在启动隔离预览…'
    const [source, helper] = await Promise.all([
      new Blob([file]).text(),
      fetch('/vendor/cover-frame.js').then((r) => {
        if (!r.ok) throw Error('截图组件未加载')
        return r.text()
      }),
    ])
    if (!el.isConnected || !sheet.open) return
    stop()
    frame = document.createElement('iframe')
    frame.setAttribute('sandbox', 'allow-scripts')
    frame.title = '游戏封面预览'
    frame.referrerPolicy = 'no-referrer'
    const guard = `<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; img-src data: blob:; media-src data: blob:; form-action 'none'"><script>${helper.replace(/<\/script/gi, '<\\/script')}<\/script>`
    const doc = source.replace(/^\s*<!doctype[^>]*>/i, '')
    frame.srcdoc = '<!doctype html>' + guard + doc
    box.hidden = false
    box.replaceChildren(frame)
    observer = new ResizeObserver(() => {
      if (frame) resize()
    })
    observer.observe(box)
    resize()
    $('.gameControls', el).hidden = false
    $('[data-shot=start]', el).hidden = true
    status.textContent =
      '可直接操作游戏。画面合适时点击截图，外部网络资源在预览中禁用。'
    box.scrollIntoView({ block: 'nearest' })
  }
  async function capture(canvas) {
    if (!frame) return
    const current = frame
    status.textContent = '正在生成封面…'
    const blob = await new Promise((resolve) => {
      const ch = new MessageChannel()
      const end = (b) => {
        clearTimeout(timer)
        ch.port1.close()
        resolve(b)
      }
      const timer = setTimeout(() => end(null), 6500)
      ch.port1.onmessage = (e) => end(e.data)
      frame.contentWindow.postMessage({ kind: 'cover34', canvas }, '*', [
        ch.port2,
      ])
    })
    if (frame !== current || !el.isConnected) return
    if (
      !(blob instanceof Blob) ||
      blob.type !== 'image/png' ||
      blob.size > 32 * 1024 * 1024
    )
      throw Error(
        canvas
          ? '没有可用画布，请改用整屏截图或手动选择封面。'
          : '整屏截图未成功，请尝试截取画布或手动选择封面。',
      )
    const bitmap = await createImageBitmap(blob)
    if (!bitmap.width || !bitmap.height) throw Error('截图无有效画面')
    const c = document.createElement('canvas')
    const scale = Math.min(1, 1920 / Math.max(bitmap.width, bitmap.height))
    c.width = Math.max(1, Math.round(bitmap.width * scale))
    c.height = Math.max(1, Math.round(bitmap.height * scale))
    c.getContext('2d').drawImage(bitmap, 0, 0, c.width, c.height)
    bitmap.close()
    const output = await new Promise((ok) => c.toBlob(ok, 'image/png'))
    if (!output || frame !== current) return
    poster.value = ''
    pack.auto.cover = new File([output], 'game-cover.png', {
      type: 'image/png',
    })
    replace(output)
    status.textContent =
      '当前封面 · ' +
      c.width +
      ' × ' +
      c.height +
      '。可重新截图，保存草稿时上传。'
    show.scrollIntoView({ block: 'nearest' })
  }
  el.onclick = async (e) => {
    const button = e.target.closest('[data-shot]')
    if (!button || pending) return
    pending = true
    button.disabled = true
    try {
      switch (button.dataset.shot) {
        case 'start':
        case 'restart':
          await start()
          break
        case 'rotate':
          landscape = !landscape
          resize()
          break
        case 'close':
          stop()
          status.textContent = '预览已关闭'
          break
        case 'screen':
        case 'canvas':
          await capture(button.dataset.shot === 'canvas')
          break
        case 'clear':
          poster.value = ''
          pack.auto.cover = original
          replace(null)
          status.textContent = '已清除封面'
      }
    } catch (error) {
      status.textContent = error.message
      toast(error.message)
    } finally {
      button.disabled = false
      pending = false
    }
  }
}
export function coverControls() {
  const button = (key, t, cls = 'soft') =>
    '<button type="button" class="' +
    cls +
    '" data-shot="' +
    key +
    '">' +
    t +
    '</button>'
  return (
    '<section class="stack" id="gameCover">' +
    button('start', '预览游戏并截图') +
    '<div class="gameStage" hidden></div><div class="gameControls flow" hidden>' +
    button('screen', '截图设为封面', 'primary') +
    button('canvas', '截取画布') +
    button('rotate', '切换横屏') +
    button('restart', '重新开始') +
    button('close', '关闭预览') +
    '</div><small role="status"></small><div class="gameShot" hidden><img alt="待保存的游戏封面">' +
    button('clear', '清除封面') +
    '</div></section>'
  )
}
