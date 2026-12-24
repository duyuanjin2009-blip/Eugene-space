// Local-only scan. HTML from an upload is never run in the administrator document.
const decode = (b) => new TextDecoder().decode(b)
const extension = (n) => n.split('.').pop().toLowerCase()
export function resolveFile(page, ref) {
  if (!ref || /^(?:[a-z]+:|\/\/|#)/i.test(ref)) return ''
  try {
    return decodeURIComponent(
      new URL(ref, 'https://upload.invalid/' + page).pathname.slice(1),
    )
  } catch {
    return ''
  }
}
export async function scan(file) {
  if (!file || !/\.(html?|zip)$/i.test(file.name))
    throw Error('请选择 HTML 或 ZIP')
  if (file.size > 95000000) throw Error('文件超过 95 MB')
  let map = {},
    sum = 0,
    n = 0
  if (extension(file.name) === 'zip') {
    const { unzipSync } = await import('./zip.js')
    const files = unzipSync(new Uint8Array(await file.arrayBuffer()), {
      filter: (f) => {
        if (/(^|\/)(__MACOSX|\.|node_modules)|\/$/i.test(f.name)) return false
        if (
          /\\|(^|\/)\.\.\/|^\/|[\u0000-\u001f]/.test(f.name) ||
          f.name.length > 400
        )
          throw Error('压缩包路径不安全')
        sum += f.originalSize
        if (++n > 1200 || sum > 95000000)
          throw Error('解压后最多 95 MB、1200 个文件')
        return true
      },
    })
    map = new Map(Object.entries(files))
  } else map = new Map([[file.name, new Uint8Array(await file.arrayBuffer())]])
  const keys = [...map.keys()]
  const entries = keys
    .filter((k) => /\.html?$/i.test(k))
    .sort((a, b) => a.split('/').length - b.split('/').length)
  const entry =
    entries.find((k) => /(^|\/)index\.html$/i.test(k)) ||
    entries.find((k) => /(^|\/)index\.htm$/i.test(k)) ||
    entries[0]
  if (!entry) throw Error('压缩包里没有找到 index.html 或其他 HTML 入口')
  const jsonFile = keys.find((k) =>
    /(^|\/)(game|manifest|package)\.json$/i.test(k),
  )
  let info = {}
  try {
    if (jsonFile) info = JSON.parse(decode(map.get(jsonFile))) || {}
  } catch {}
  const index = [],
    parts = []
  let offset = 0
  for (const [k, v] of map) {
    index.push([k, offset, v.length])
    parts.push(v)
    offset += v.length
  }
  function inspect(page) {
    const doc = new DOMParser().parseFromString(
      decode(map.get(page)),
      'text/html',
    )
    const meta = (k) =>
      doc.querySelector(`meta[name="${k}"],meta[property="${k}"]`)?.content
    const img =
      resolveFile(page, meta('og:image') || meta('twitter:image')) ||
      resolveFile(
        jsonFile || page,
        info.cover || info.poster || info.icons?.[0]?.src,
      )
    const cover =
      keys.find((x) => x === img) ||
      keys.find((x) =>
        /(^|[\/_-])(poster|cover|thumbnail|banner)\.(jpg|jpeg|webp|png|avif)$/i.test(
          x,
        ),
      )
    const missing = [],
      external = []
    for (const e of doc.querySelectorAll(
      'script[src],link[rel=stylesheet][href],img[src],audio[src],video[src],source[src]',
    )) {
      const src = e.getAttribute('src') || e.getAttribute('href'),
        key = resolveFile(page, src)
      if (/^https?:|^\/\//.test(src)) external.push(src)
      if (key && !map.has(key)) missing.push(key)
      if (src?.startsWith('/')) missing.push('请改成相对路径 ' + src)
    }
    for (const key of keys.filter((k) => k.toLowerCase().endsWith('.css'))) {
      const css = decode(map.get(key))
      for (const m of css.matchAll(/url\(\s*['"]?([^'")\s]+)['"]?\s*\)/gi)) {
        const path = resolveFile(key, m[1])
        if (path && !map.has(path)) missing.push(path)
        if (/^https?:|^\/\//.test(m[1])) external.push(m[1])
      }
    }
    for (const name of keys.filter((path) => /\.gltf$/i.test(path))) {
      try {
        const model = JSON.parse(decode(map.get(name)))
        for (const resource of [
          ...(model.buffers || []),
          ...(model.images || []),
        ]) {
          const src = resource.uri
          if (!src || src.startsWith('data:')) continue
          if (/^https?:|^\/\//i.test(src)) {
            external.push(src)
            continue
          }
          const target = resolveFile(name, src)
          if (target && !map.has(target)) missing.push(target)
          if (src.startsWith('/')) missing.push('请改成相对路径 ' + src)
        }
      } catch {
        missing.push(name + ' 不是有效的 glTF 文件')
      }
    }
    const title =
      doc.title.trim() ||
      meta('og:title') ||
      info.title ||
      info.name ||
      file.name.replace(/\.(html?|zip)$/i, '').replace(/-hm$/i, '')
    const subtitle =
      meta('description') || meta('og:description') || info.description || ''
    const canvas = doc.querySelector('canvas[width][height]')
    const orient =
      info.orientation ||
      meta('screen-orientation') ||
      (canvas
        ? Number(canvas.height) >= Number(canvas.width)
          ? 'portrait'
          : 'landscape'
        : '')
    const body =
      info.instructions ||
      info.howToPlay ||
      doc
        .querySelector('[data-instructions],.instructions,#instructions')
        ?.textContent?.trim() ||
      subtitle
    const version =
      info.version ||
      meta('version') ||
      file.name.match(/v\d+(\.\d+)+/i)?.[0] ||
      ''
    return {
      title: String(title),
      subtitle: String(subtitle),
      version: String(version),
      body: String(body),
      orientation: orient,
      missing: [...new Set(missing)],
      external,
      cover: cover
        ? new File([map.get(cover)], cover.split('/').pop(), {
            type: 'image/' + extension(cover).replace(/^jpg$/, 'jpeg'),
          })
        : null,
    }
  }
  return {
    map,
    entries,
    entry,
    index,
    inspect,
    blob: new Blob(parts),
    count: map.size,
  }
}
export async function compress(file, max, quality, format) {
  if (!file || !file.type.startsWith('image/')) throw Error('请选择图片文件')
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height))
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(bitmap.width * scale))
  c.height = Math.max(1, Math.round(bitmap.height * scale))
  const ctx = c.getContext('2d')
  if (format === 'jpeg') {
    ctx.fillStyle = 'white'
    ctx.fillRect(0, 0, c.width, c.height)
  }
  ctx.drawImage(bitmap, 0, 0, c.width, c.height)
  bitmap.close()
  const f = await new Promise((ok) => c.toBlob(ok, 'image/' + format, quality))
  if (!f) throw Error('当前浏览器无法处理此图片')
  return new File(
    [f],
    file.name.replace(/\.[^.]+$/, '') + '.' + f.type.slice(6),
    { type: f.type },
  )
}
async function transfer(
  file,
  {
    folder = '',
    access = 'private',
    days = 0,
    pin = '',
    name = file.name,
  } = {},
  update = () => {},
) {
  if (!file?.size || file.size > 2000000000)
    throw Error('文件需大于 0 且不超过 2 GB')
  if (access === 'code' && !/^[a-zA-Z0-9]{6,32}$/.test(pin))
    throw Error('请使用 6–32 位英文或数字提取码')
  if (file.size > 16777216) {
    const { api } = await import('./ui.js')
    const qs = new URLSearchParams({
      folder,
      access,
      name,
      days,
      bytes: file.size,
    })
    const stamp = [qs.toString(), file.lastModified, pin].join('|')
    const key =
      'parts:' +
      Array.from(
        new Uint8Array(
          await crypto.subtle.digest(
            'SHA-256',
            new TextEncoder().encode(stamp),
          ),
        ),
      ).join('.')
    let id = localStorage[key],
      parts = id ? await api('admin/resume?id=' + id) : null
    if (!parts) {
      id = (
        await api('admin/multipart?' + qs, undefined, {
          method: 'POST',
          headers: { 'X-Space': '1', 'X-Pin': pin },
        })
      ).id
      if (file.lastModified) localStorage[key] = id
      parts = []
    }
    for (let start = 0, n = 1; start < file.size; start += 8388608, n++) {
      const end = Math.min(file.size, start + 8388608)
      if (!parts.includes(String(n)))
        for (let attempt = 0; attempt < 3; attempt++) {
          try {
            await api('admin/part?id=' + id + '&part=' + n, undefined, {
              method: 'POST',
              headers: { 'X-Space': '1' },
              body: file.slice(start, end),
            })
            break
          } catch (e) {
            if (attempt === 2) throw e
            await new Promise((r) => setTimeout(r, 500 * (attempt + 1)))
          }
        }
      update(Math.floor((end * 99) / file.size))
    }
    await api('admin/part?id=' + id + '&finish=1', {})
    delete localStorage[key]
    update(100)
    return id
  }
  return new Promise((ok, fail) => {
    const xhr = new XMLHttpRequest()
    xhr.open(
      'POST',
      '/api/admin/upload?' +
        new URLSearchParams({ folder, access, name, days }),
    )
    xhr.setRequestHeader('X-Space', '1')
    xhr.setRequestHeader('X-Pin', access === 'code' ? pin : '')
    xhr.responseType = 'json'
    xhr.upload.onprogress = (e) =>
      update(e.lengthComputable ? Math.floor((100 * e.loaded) / e.total) : 0)
    xhr.onload = () =>
      xhr.response?.id
        ? ok(xhr.response.id)
        : fail(Error(xhr.response?.error || '上传未完成'))
    xhr.onerror = () => fail(Error('网络错误，请重试'))
    xhr.send(file)
  })
}

export const transfers = []
export async function upload(file, opts = {}, update = () => {}) {
  const job = { name: opts.name || file.name, pct: 0, status: '上传中' }
  transfers.unshift(job)
  if (transfers.length > 100) transfers.pop()
  const signal = () => window.dispatchEvent(new Event('transferchange'))
  signal()
  try {
    const id = await transfer(file, opts, (n) => {
      job.pct = n
      update(n)
      signal()
    })
    job.status = '已完成'
    job.pct = 100
    return id
  } catch (e) {
    job.status = '失败 · ' + e.message
    job.retry = () => upload(file, opts)
    throw e
  } finally {
    signal()
  }
}
