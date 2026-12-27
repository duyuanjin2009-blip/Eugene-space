import {
  $,
  $$,
  S,
  esc,
  api,
  link,
  field,
  select,
  toast,
  safe,
  external,
  blobDownload,
  modal,
  sheet,
} from './ui.js'
import { b, row, box, bind, form, submit, values, saveFile } from './portal.js'
import { tick } from './space4.js'
import { zipSync, strToU8 } from './zip.js'
const asData = (blob) =>
  new Promise((ok, fail) => {
    const r = new FileReader()
    r.onload = () => ok(r.result)
    r.onerror = fail
    r.readAsDataURL(blob)
  })
const stringify = (buf) => new TextDecoder().decode(buf)
async function pull(url, signal) {
  const res = await fetch('/api/v4/capture', {
    method: 'POST',
    headers: { 'X-Space': '1', 'Content-Type': 'application/json' },
    body: JSON.stringify({ url, authorized: true }),
    signal,
  })
  if (!res.ok) throw Error((await res.json()).error || '获取失败')
  return new Blob([await res.arrayBuffer()], {
    type: res.headers.get('X-Media'),
  })
}
export async function clone(root) {
  let docs = [],
    report = [],
    task
  root.innerHTML =
    box(
      '<h2>WebClone · 授权网页复刻</h2><p>提取公开 HTML、样式、图片和字体，生成可编辑静态副本。不会携带登录状态，不复制表单、跟踪脚本或服务端功能。动态页面和跨域资源可能缺失。</p>' +
        form(
          field(
            '网址 · 每行一个同站 HTTPS 页面',
            'urls',
            '',
            'area',
            'rows=3 required placeholder="https://…"',
          ) +
            row(
              tick('assets', '内嵌图片和字体', true) +
                tick('motion', '保留 CSS 动画', true) +
                tick('links', '重写已选页面之间的链接', true),
            ) +
            '<label><input type="checkbox" name="permission" required> 我拥有这些网页与资源，或已获得复制授权</label>' +
            row(
              b('discover', '查找同站页面') +
                b('cancel', '停止读取') +
                '<small id="step4"></small>',
            ) +
            '<div id="found4" hidden></div>',
          '读取网页',
        ),
    ) +
    '<section class="box stack vbox" hidden id="capture4">' +
    row(
      '<select class="entry" id="pages4"></select>' +
        b('phone', '手机') +
        b('desktop', '电脑') +
        b('wide', '自适应') +
        b('apply', '刷新预览'),
    ) +
    '<div class="previewBox4"></div><details><summary>编辑 HTML</summary><textarea class="entry" id="sourceClone" rows=14></textarea></details><details><summary>资源报告</summary><pre class="copy" id="report4"></pre></details>' +
    row(
      b('html', '单页 HTML') +
        b('zip', '源码 ZIP') +
        b('report', '导出报告') +
        b('studio', '交给创作台', 'primary') +
        b('article', '起草介绍文章'),
    ) +
    field(
      '上传原始截图，拖动滑块与预览叠加对照',
      'reference',
      '',
      'file',
      'accept="image/*"',
    ) +
    '<input aria-label="原图透明度" type=range min=0 max=100 value=50 id="alpha4"></section>'
  const preview = $('.previewBox4'),
    source = $('#sourceClone'),
    pages = $('#pages4'),
    status = $('#step4')
  const display = () => {
    const doc = docs[pages.value]
    if (!doc) return
    source.value = doc[1]
    const f = document.createElement('iframe')
    f.setAttribute('sandbox', '')
    f.referrerPolicy = 'no-referrer'
    f.title = '静态网页预览'
    f.srcdoc = doc[1]
    preview.replaceChildren(f)
    f.style.width = '100%'
    f.style.height = '640px'
    f.style.border = 0
  }
  pages.onchange = display
  source.oninput = () => (docs[+pages.value][1] = source.value)
  $('[name=reference]', root).onchange = async (e) => {
    const f = e.target.files[0]
    if (!f) return
    const img = new Image()
    img.src = await asData(f)
    img.style.cssText =
      'width:100%;position:absolute;inset:0;pointer-events:none;opacity:.5'
    $('img', preview)?.remove()
    preview.append(img)
  }
  $('#alpha4').oninput = (e) => {
    const img = $('img', preview)
    if (img) img.style.opacity = e.target.value / 100
  }
  const found = $('#found4', root)
  const addrBox = $('[name=urls]', root)
  let suggestions = []
  addrBox.addEventListener('input', () => {
    found.hidden = true
    suggestions = []
  })
  async function discover() {
    if (!$('[name=permission]', root).checked) throw Error('请先确认网页授权')
    const initial = addrBox.value
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map((v) => new URL(v).href)
    if (!initial.length || !initial[0].startsWith('https://'))
      throw Error('请填写 HTTPS 页面地址')
    const from = new URL(initial[0])
    task?.abort()
    task = new AbortController()
    status.textContent = '正在查找第一个页面的站内链接…'
    try {
      const res = await pull(from.href, task.signal)
      if (res.type !== 'text/html') throw Error('请填写 HTML 页面地址')
      const tpl = document.createElement('template')
      tpl.innerHTML = await res.text()
      const choices = new Map()
      for (const a of $$('a[href]', tpl.content)) {
        try {
          const u = new URL(a.getAttribute('href'), from)
          u.hash = ''
          if (
            u.origin !== from.origin ||
            u.username ||
            u.password ||
            u.search ||
            initial.includes(u.href) ||
            a.hasAttribute('download')
          )
            continue
          if (
            /\.(zip|png|jpe?g|webp|pdf|gif|mp4|woff2?|svg)$/i.test(u.pathname)
          )
            continue
          choices.set(u.href, a.textContent.trim().slice(0, 55))
        } catch {}
      }
      suggestions = [...choices.keys()]
      found.hidden = false
      found.innerHTML = suggestions.length
        ? '<small>勾选你有权复制的页面，再点击读取网页。</small><div class="stack" style="max-height:36dvh;overflow:auto">' +
          suggestions
            .map(
              (url, i) =>
                '<label class="tick"><input type="checkbox" value="' +
                i +
                '"> ' +
                esc(choices.get(url)) +
                ' · ' +
                esc(new URL(url).pathname) +
                '</label>',
            )
            .join('') +
          '</div>' +
          row(b('all', '全选') + b('include', '加入列表', 'primary'))
        : '没有其他可选同站页面'
    } finally {
      status.textContent = ''
    }
  }
  submit(root, async (d) => {
    task?.abort()
    found.hidden = true
    task = new AbortController()
    const signal = task.signal
    const urls = [
      ...new Set(
        d.urls
          .trim()
          .split(/\s+/)
          .map((s) => new URL(s).href),
      ),
    ]
    const base = new URL(urls[0]).origin
    if (
      !urls.every((s) => s.startsWith('https://') && new URL(s).origin === base)
    )
      throw Error('请分站点导入同源公开地址')
    docs = []
    report = []
    $('#capture4').hidden = true
    const cache = new Map()
    const name = (i) => (i ? 'page-' + i + '.html' : 'index.html')
    const asset = async (src, from, style = false) => {
      if (!src || src[0] === '#') return src
      if (
        /^data:(image\/(?:png|jpeg|webp|gif)|font\/woff2?);base64,/i.test(src)
      )
        return src
      const url = new URL(src, from)
      if (url.origin !== base || (!style && !d.assets)) {
        report.push('跳过外部或未选择的资源 ' + url.origin + url.pathname)
        return ''
      }
      if (cache.has(url.href)) return cache.get(url.href)
      cache.set(url.href, '')
      try {
        status.textContent = '正在处理第 ' + cache.size + ' 个资源'
        const file = await pull(url.href, signal)
        if (
          style ? file.type !== 'text/css' : !file.type.match(/^(image|font)\//)
        )
          throw Error('资源类型不符')
        const result = style
          ? await css(await file.text(), url.href)
          : await asData(file)
        cache.set(url.href, result)
        report.push('已导入 ' + url.pathname + ' · ' + file.size + ' B')
        return result
      } catch (err) {
        if (signal.aborted) throw err
        report.push('未导入 ' + url.pathname + ' · ' + err.message)
        return ''
      }
    }
    const css = async (text, baseUrl) => {
      const imports = []
      text = text.replace(
        /@import\s+(?:url\(\s*)?["']?([^"'\s;)]+)["']?\s*\)?([^;]*);/gi,
        (_, url, media) => {
          imports.push([url, media.trim()])
          return ''
        },
      )
      const sheets = []
      for (const [url, media] of imports) {
        const style = await asset(url, baseUrl, true)
        if (style)
          sheets.push(media ? '@media ' + media + '{' + style + '}' : style)
      }
      const parts = text.split(/url\(\s*["']?([^"')]+)["']?\s*\)/gi)
      for (let i = 1; i < parts.length; i += 2)
        parts[i] =
          'url("' +
          (await asset(parts[i], baseUrl)).replace(/["\\\n]/g, '') +
          '")'
      return (sheets.join('\n') + parts.join('')).replace(
        /<\/style/gi,
        '<\\/style',
      )
    }
    for (const [i, addr] of urls.entries()) {
      status.textContent = '页面 ' + (i + 1) + ' / ' + urls.length
      const file = await pull(addr, signal)
      if (file.type !== 'text/html') throw Error('目标不是 HTML 页面')
      const html = await file.text()
      // Parse inertly and sanitize markup before the preview is ever attached.
      const tpl = document.createElement('template')
      tpl.innerHTML = html
      const tree = tpl.content
      const styles = []
      for (const s of $$('style,link[rel=stylesheet]', tree)) {
        styles.push(
          s.tagName === 'STYLE'
            ? await css(s.textContent, addr)
            : await asset(s.getAttribute('href'), addr, true),
        )
      }
      const title = $('title', tree)?.textContent || 'Snapshot'
      for (const el of $$(
        'script,link,meta,style,title,base,iframe,object,embed,form,input,textarea,button,select,template,noscript,video,audio,source,svg foreignObject',
        tree,
      ))
        el.remove()
      for (const el of $$('*', tree)) {
        for (const attr of [...el.attributes])
          if (
            /^on|^srcset$|^action$|^ping$|^srcdoc$|^target$|^poster$|^background$|^contenteditable$|^xlink:href$/i.test(
              attr.name,
            )
          )
            el.removeAttribute(attr.name)
        if (el.hasAttribute('style'))
          el.setAttribute('style', await css(el.getAttribute('style'), addr))
        if (el.hasAttribute('src'))
          el.setAttribute('src', await asset(el.getAttribute('src'), addr))
        if (el.hasAttribute('href')) {
          const href = el.getAttribute('href')
          el.removeAttribute('href')
          if (/^#[\w-]+$/.test(href)) el.setAttribute('href', href)
          else if (d.links) {
            const n = urls.indexOf(new URL(href, addr).href)
            if (n >= 0) el.setAttribute('href', name(n))
          }
        }
      }
      const { clean } = await import('./vendor/rich.js')
      const markup = clean.sanitize(tpl.innerHTML, {
        FORBID_TAGS: [
          'script',
          'form',
          'iframe',
          'input',
          'button',
          'template',
          'object',
          'embed',
          'base',
          'meta',
          'link',
          'style',
        ],
        ALLOW_DATA_ATTR: false,
      })
      if (!d.motion)
        styles.push('*{animation:none!important;transition:none!important}')
      docs.push([
        name(i),
        `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; form-action 'none'; base-uri 'none'"><title>${esc(title)}</title><style>${styles.join('\n')}</style></head><body>${markup}</body></html>`,
      ])
    }
    pages.innerHTML = docs
      .map(([n], i) => '<option value="' + i + '">' + n + '</option>')
      .join('')
    status.textContent = docs.length + ' 页 · ' + cache.size + ' 个资源'
    $('#report4').textContent = report.join('\n') || '没有可内嵌资源'
    $('#capture4').hidden = false
    display()
  })
  bind(root, async (a) => {
    if (a === 'cancel') {
      task?.abort()
      status.textContent = '已停止'
      return
    }
    if (a === 'discover') return discover()
    if (a === 'all') {
      for (const item of $$('input', found)) item.checked = true
      return
    }
    if (a === 'include') {
      const selected = $$('input:checked', found).map(
        (n) => suggestions[+n.value],
      )
      addrBox.value = [addrBox.value.trim(), ...selected].join('\n')
      found.hidden = true
      status.textContent = '已加入 ' + selected.length + ' 个页面'
      return
    }
    if (!docs.length) return
    if (a === 'html') saveFile(source.value, docs[+pages.value][0])
    if (a === 'zip')
      blobDownload(
        new Blob([
          zipSync(
            Object.fromEntries(
              [...docs, ['report.txt', report.join('\n')]].map(([n, v]) => [
                n,
                strToU8(v),
              ]),
            ),
          ),
        ]),
        'webclone.zip',
      )
    if (a === 'report') saveFile(report.join('\n'), 'resources.txt')
    if (a === 'apply') display()
    if (['wide', 'phone', 'desktop'].includes(a))
      preview.style.width = { wide: '100%', phone: '390px', desktop: '1280px' }[
        a
      ]
    if (a === 'studio') {
      if (docs.length > 80)
        throw Error('创作台最多导入 80 个文本文件，请先导出 ZIP')
      S.capture4 = docs
      location.hash = 'studio'
    }
    if (a === 'article') {
      S.press4 =
        '# ' +
        (source.value.match(/<title>(.*?)<\/title>/i)?.[1] || '页面介绍') +
        '\n\n本次整理了 ' +
        docs.length +
        ' 个页面和 ' +
        report.length +
        ' 条资源记录。\n'
      location.hash = 'publish'
    }
  })
}
