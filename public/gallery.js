import {
  $,
  esc,
  link,
  icon,
  api,
  modal,
  sheet,
  copy,
  toast,
  size,
  on,
} from './ui.js'
import { b, bind, row } from './portal.js'
const src = (id) => location.origin + '/api/gallery/' + id
const date = (t) =>
  new Date(t).toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
async function send(file) {
  const img = new Image()
  img.src = URL.createObjectURL(file)
  try {
    await img.decode()
    const render = async (max, quality) => {
      const c = document.createElement('canvas'),
        scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight))
      c.width = Math.max(1, Math.round(img.naturalWidth * scale))
      c.height = Math.max(1, Math.round(img.naturalHeight * scale))
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
      const {S}=await import('./ui.js');if(S.c.edition?.watermark?.enabled)await(await import('./art40.js')).watermark(c,S.c.edition.watermark)
      const blob = await new Promise((ok) =>
        c.toBlob(ok, 'image/webp', quality),
      )
      c.width = c.height = 1
      if (!blob) throw Error('图片处理失败，请换一张图片')
      return blob
    }
    const data = new FormData()
    data.append('original',file.name)
    data.append('image', await render(4096, 0.94), 'image')
    data.append('thumb', await render(480, 0.82), 'thumb')
    return await api('gallery/upload', undefined, {
      method: 'POST',
      headers: { 'X-Space': '1' },
      body: data,
    })
  } finally {
    URL.revokeObjectURL(img.src)
  }
}
export async function gallery(root, id) {
  const mine = id === 'mine'
  let items = [],
    next = '',
    busy = false
  root.classList.add('album34')
  root.innerHTML =
    '<div class="spread albumBar">' +
    row(
      link('gallery', '全部照片', mine ? 'soft' : 'primary') +
        link('gallery/mine', '我的上传', mine ? 'primary' : 'soft'),
    ) +
    row(b('density', '密集排列') + '<span id="upload34"></span>') +
    '</div><div id="staging34" hidden></div><div id="album34" aria-live="polite">正在加载照片…</div><div id="after34"></div>'
  const grid = $('#album34', root),
    stage = $('#staging34', root)
  function draw() {
    let groups = new Map()
    for (const f of items) {
      const key = date(f.at)
      if (!groups.has(key)) groups.set(key, [])
      groups.get(key).push(f)
    }
    let i = 0
    grid.innerHTML =
      [...groups]
        .map(
          ([day, list]) =>
            '<section><h2>' +
            day +
            ' <small>' +
            list.length +
            ' 张</small></h2><div class="albumGrid">' +
            list
              .map(
                (f) =>
                  '<button data-do="view:' +
                  i++ +
                  '" aria-label="查看 ' +
                  esc(f.author) +
                  ' 的照片"><img loading="lazy" decoding="async" src="' +
                  src(f.id) +
                  '?thumb" alt=""></button>',
              )
              .join('') +
            '</div></section>',
        )
        .join('') ||
      '<div class="albumEmpty"><div>' +
        icon('gallery') +
        '</div><h2>' +
        (mine ? '你还没有上传照片' : '还没有公开照片') +
        '</h2><p>照片按上传日期排列，点开可查看大图、保存或复制直链。</p>' +
        (on('photos') ? link('photos', '浏览站主相册', 'soft') : '') +
        '</div>'
    $('#after34', root).innerHTML = next ? b('morePhotos', '加载更多照片') : ''
  }
  async function load(reset) {
    const data = await api(
      'gallery?mine=' + (mine ? 1 : 0) + '&before=' + (reset ? '' : next),
    )
    items = reset ? data.photos : items.concat(data.photos)
    next = data.next
    $('#upload34', root).innerHTML = data.canUpload
      ? b('pick', '＋ 上传照片', 'primary') +
        '<input type="file" multiple hidden accept="image/jpeg,image/png,image/webp,image/avif,image/heic">'
      : link('account/gallery', '登录后上传', 'primary')
    if (data.canUpload)
      $('input[type=file]', root).onchange = (e) => prepare([...e.target.files])
    draw()
  }
  let prepared = []
  function clear() {
    for (const x of prepared) URL.revokeObjectURL(x.url)
    prepared = []
    stage.hidden = true
    stage.replaceChildren()
  }
  function prepare(files) {
    if (busy) return
    clear()
    prepared = files
      .filter((f) => /^image\/(png|jpeg|webp|avif|heic|heif)$/i.test(f.type))
      .map((file) => ({ file, url: URL.createObjectURL(file) }))
    if (!prepared.length) {
      toast('请选择手机或浏览器能打开的照片')
      return
    }
    preview()
  }
  function preview() {
    stage.hidden = false
    stage.innerHTML =
      '<div class="film34">' +
      prepared
        .map(
          ({ url }, i) =>
            '<button type="button" data-do="remove:' +
            i +
            '" aria-label="移除第 ' +
            (i + 1) +
            ' 张"><img src="' +
            url +
            '" alt=""><i>×</i></button>',
        )
        .join('') +
      '</div><p>发布后所有人都能看到照片和昵称，也可以转发直链。请勿上传隐私内容。静态图片长边最多保留 4096 像素。</p>' +
      row(
        b('upload', '公开发布 ' + prepared.length + ' 张', 'primary') +
          b('cancel', '取消'),
      ) +
      '<small role="status"></small>'
  }
  addEventListener('hashchange', clear, { once: true })
  function view(index) {
    let start = 0
    const f = items[index]
    if (!f) return
    const url = src(f.id)
    modal(
      index + 1 + ' / ' + items.length,
      '<div class="viewer34"><img src="' +
        url +
        '" alt="照片">' +
        (index ? b('prev', '‹', 'photoPrev') : '') +
        (index < items.length - 1 ? b('next', '›', 'photoNext') : '') +
        '</div><p>' +
        esc(f.author) +
        ' · ' +
        date(f.at) +
        ' · ' +
        size(f.bytes) +
        '</p>' +
        row(
          b('url', '复制直链', 'primary') +
            b('md', '复制 Markdown') +
            '<a href="' +
            url +
            '?save" download class="soft">保存图片</a>' +
            (f.canDelete ? b('delete', '删除') : ''),
        ),
      'albumDialog wide',
    )
    const dlg = $('.sheetbody', sheet),
      box = $('.viewer34', dlg)
    box.ontouchstart = (e) => {
      start = e.touches.length === 1 ? e.touches[0] : null
    }
    box.ontouchmove = (e) => {
      if (e.touches.length > 1) start = null
    }
    box.ontouchend = (e) => {
      if (!start) return
      const d = e.changedTouches[0].clientX - start.clientX
      if (
        Math.abs(d) > 55 &&
        Math.abs(d) >
          Math.abs(e.changedTouches[0].clientY - start.clientY) * 1.4
      )
        view(index + (d > 0 ? -1 : 1))
    }
    dlg.tabIndex = -1
    dlg.focus()
    dlg.onkeydown = (e) => {
      if (e.key === 'ArrowRight') view(index + 1)
      if (e.key === 'ArrowLeft') view(index - 1)
    }
    bind(dlg, async (a) => {
      if (a === 'prev' || a === 'next')
        return view(index + (a === 'next' ? 1 : -1))
      if (a === 'url' || a === 'md')
        return copy(a === 'url' ? url : '![图片](' + url + ')')
      if (a === 'delete' && confirm('永久删除这张照片？已分享的直链将失效。')) {
        await api('gallery/remove', { id: f.id })
        items.splice(index, 1)
        sheet.close()
        draw()
        toast('已删除照片')
      }
    })
  }
  bind(root, async (a, i, button) => {
    if (a === 'density') {
      button.textContent = root.classList.toggle('dense')
        ? '大图排列'
        : '密集排列'
      return
    }
    if (a === 'view') return view(+i)
    if (busy) return
    if (a === 'morePhotos') return load(false)
    if (a === 'pick') {
      $('input[type=file]', root).value = ''
      $('input[type=file]', root).click()
    }
    if (a === 'cancel') clear()
    if (a === 'remove') {
      URL.revokeObjectURL(prepared.splice(+i, 1)[0].url)
      prepared.length ? preview() : clear()
    }
    if (a === 'upload') {
      busy = true
      const n = prepared.length
      try {
        while (prepared.length && root.isConnected) {
          $('[role=status]', stage).textContent =
            '正在发布 ' + (n - prepared.length + 1) + ' / ' + n
          await send(prepared[0].file)
          if (prepared.length) URL.revokeObjectURL(prepared.shift().url)
        }
        if (root.isConnected) toast('照片已发布')
      } finally {
        busy = false
        if (root.isConnected) {
          prepared.length ? preview() : clear()
          await load(true)
        }
      }
    }
  })
  try {
    await load(true)
  } catch (e) {
    grid.innerHTML =
      '<div class="box">' +
      esc(e.message) +
      ' ' +
      (mine ? link('account/gallery', '登录 / 注册', 'primary') : '') +
      '</div>'
  }
}
