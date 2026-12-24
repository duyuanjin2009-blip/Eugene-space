import { excludedPath } from './package-rules.js'
// Local-only scan. HTML from an upload is never run in the administrator document.
const utf8Fatal = new TextDecoder('utf-8', { fatal: true })
const utf8Loose = new TextDecoder('utf-8')
let gbkDecoder
const decode = (b) => {
  if (!b) return ''
  try {
    return utf8Fatal.decode(b)
  } catch {
    try {
      gbkDecoder ||= new TextDecoder('gb18030')
      return gbkDecoder.decode(b)
    } catch {
      return utf8Loose.decode(b)
    }
  }
}
const extension = (n) => n.split('.').pop().toLowerCase()
const stripQuery = (ref) =>
  String(ref || '')
    .split('#')[0]
    .split('?')[0]
const boilerplateTitle = (t) =>
  /^(document|untitled|index|game|html5|vite app|react app|webpack app|new page)$/i.test(
    String(t || '').trim(),
  )
export function resolveFile(page, ref) {
  const clean = stripQuery(ref).trim()
  if (!clean || /^(?:[a-z]+:|\/\/|#)/i.test(clean)) return ''
  try {
    return decodeURIComponent(
      new URL(clean, 'https://upload.invalid/' + page).pathname.slice(1),
    )
  } catch {
    return ''
  }
}
const entryScore = (k) => {
  const depth = k.split('/').length
  const base = k.split('/').pop().toLowerCase()
  let score = depth
  if (base === 'index.html') score -= 1500
  else if (base === 'index.htm') score -= 1200
  else if (/^(main|game|app|play)\.html?$/i.test(base)) score -= 600
  if (
    /(^|\/)(demo|demos|doc|docs|example|examples|test|tests|sample)\//i.test(k)
  )
    score += 3000
  return score
}
const extractReadme = (text) => {
  if (!text) return ''
  const lines = text
    .replace(/```[\s\S]*?```/g, '')
    .split(/\r?\n/)
    .map((l) =>
      l
        .replace(/^#+\s*/, '')
        .replace(/\*\*|__|`/g, '')
        .trim(),
    )
    .filter((l) => l && !/^[-=]{3,}$/.test(l) && !/^\[!\[/.test(l))
  return lines.slice(0, 6).join('\n').slice(0, 500)
}
export async function scan(file, onProgress) {
  if (!file || !/\.(html?|zip)$/i.test(file.name))
    throw Error('请选择 HTML 或 ZIP')
  if (file.size > 95000000) throw Error('文件超过 95 MB')
  onProgress?.('正在读取文件…')
  let map = new Map(),
    sum = 0,
    n = 0,
    skippedCount = 0
  const skipped = []
  if (extension(file.name) === 'zip') {
    onProgress?.('正在解压并过滤冗余文件…')
    const { unzipSync } = await import('./zip.js')
    const files = unzipSync(new Uint8Array(await file.arrayBuffer()), {
      filter: (f) => {
        if (
          /\\|(^|\/)\.\.\/|^\/|[\u0000-\u001f]/.test(f.name) ||
          f.name.length > 400
        )
          throw Error('压缩包路径不安全')
        if (excludedPath(f.name)) {
          if (!f.name.endsWith('/')) {
            skippedCount++
            if (skipped.length < 12) skipped.push(f.name)
          }
          return false
        }
        sum += f.originalSize
        if (++n > 1200 || sum > 95000000)
          throw Error('解压后最多 95 MB、1200 个文件')
        return true
      },
    })
    map = new Map(Object.entries(files))
  } else {
    if (excludedPath(file.name)) throw Error('入口文件名不可使用隐藏或保留路径')
    map = new Map([[file.name, new Uint8Array(await file.arrayBuffer())]])
  }
  onProgress?.('正在分析入口与资源…')
  const keys = [...map.keys()]
  const lowerMap = new Map(keys.map((k) => [k.toLowerCase(), k]))
  const matchKey = (path) =>
    map.has(path) ? path : lowerMap.get(String(path || '').toLowerCase()) || ''
  const entries = keys
    .filter((k) => /\.html?$/i.test(k))
    .sort((a, b) => entryScore(a) - entryScore(b) || a.localeCompare(b))
  const entry = entries[0]
  if (!entry) throw Error('压缩包里没有找到 index.html 或其他 HTML 入口')
  const jsonFile = keys
    .filter((k) => /(^|\/)(game|manifest|package)\.json$/i.test(k))
    .sort((a, b) => a.split('/').length - b.split('/').length)[0]
  let info = {}
  try {
    if (jsonFile) info = JSON.parse(decode(map.get(jsonFile))) || {}
  } catch {}
  const readmeFile = keys
    .filter((k) => /(^|\/)readme(\.md|\.txt)?$/i.test(k))
    .sort((a, b) => a.split('/').length - b.split('/').length)[0]
  const readmeText = readmeFile
    ? extractReadme(decode(map.get(readmeFile)))
    : ''
  const fileStats = {
    html: keys.filter((p) => /\.html?$/i.test(p)).length,
    js: keys.filter((p) => /\.m?js$/i.test(p)).length,
    css: keys.filter((p) => /\.css$/i.test(p)).length,
    img: keys.filter((p) => /\.(png|jpe?g|webp|avif|gif|ktx2|hdr)$/i.test(p))
      .length,
    audio: keys.filter((p) => /\.(mp3|ogg|wav|m4a|flac|webm)$/i.test(p)).length,
    model: keys.filter((p) => /\.(gltf|glb|obj|fbx|stl|ply)$/i.test(p)).length,
  }
  const index = [],
    parts = []
  let offset = 0
  for (const [k, v] of map) {
    index.push([k, offset, v.length])
    parts.push(v)
    offset += v.length
  }
  function inspect(page) {
    const html = decode(map.get(page))
    const doc = new DOMParser().parseFromString(html, 'text/html')
    const meta = (k) =>
      doc
        .querySelector(`meta[name="${k}"],meta[property="${k}"]`)
        ?.content?.trim() || ''
    const iconHref =
      doc
        .querySelector('link[rel~="icon"],link[rel="apple-touch-icon"]')
        ?.getAttribute('href') || ''
    const coverRank = (k) => {
      if (!/\.(jpe?g|webp|png|avif)$/i.test(k)) return -1
      const sz = map.get(k)?.length || 0
      if (sz < 2500) return -1
      let r = 0
      if (
        /(^|[\/_-])(poster|cover|thumbnail|thumb|banner|splash|keyart)\./i.test(
          k,
        )
      )
        r += 100
      else if (/(^|[\/_-])(screenshot|screen|preview|hero|title)\d*\./i.test(k))
        r += 60
      else if (/(^|[\/_-])(icon|logo)\./i.test(k)) r += 25
      if (/(^|\/)cover\./i.test(k)) r += 30
      if (/(^|\/)(patch|vendor|third[_-]?party|sdk)\//i.test(k)) r -= 80
      if (k.split('/').length <= 2) r += 15
      r += Math.min(20, Math.round(sz / 30000))
      return r
    }
    const preferred = [
      resolveFile(page, meta('og:image') || meta('twitter:image')),
      resolveFile(
        jsonFile || page,
        info.cover || info.poster || info.icons?.[0]?.src,
      ),
    ]
      .map(matchKey)
      .filter(Boolean)
    const ranked = keys
      .map((k) => [k, coverRank(k)])
      .filter(([, r]) => r >= 0)
      .sort((a, b) => b[1] - a[1])
      .map(([k]) => k)
    const iconKey = matchKey(resolveFile(page, iconHref))
    const coverKeys = [
      ...new Set(
        [...preferred, ...ranked, iconKey].filter(
          (k) => k && /\.(jpe?g|webp|png|avif|gif)$/i.test(k),
        ),
      ),
    ].slice(0, 6)
    const cover = coverKeys[0] || ''
    const missing = [],
      external = [],
      caseMismatch = []
    const checkLocal = (base, raw) => {
      if (!raw) return
      const trimmed = raw.trim()
      if (!trimmed || /^(data:|blob:|mailto:|tel:|#)/i.test(trimmed)) return
      if (/^https?:|^\/\//i.test(trimmed)) {
        external.push(trimmed)
        return
      }
      if (trimmed.startsWith('/')) {
        missing.push('请改成相对路径 ' + stripQuery(trimmed))
        return
      }
      const key = resolveFile(base, trimmed)
      if (!key) return
      if (!map.has(key)) {
        const hit = lowerMap.get(key.toLowerCase())
        if (hit) caseMismatch.push(`${key} → ${hit}`)
        else missing.push(key)
      }
    }
    for (const e of doc.querySelectorAll(
      'script[src],link[rel=stylesheet][href],img[src],audio[src],video[src],source[src]',
    )) {
      checkLocal(page, e.getAttribute('src') || e.getAttribute('href'))
    }
    const linkedCss = new Set(
      [...doc.querySelectorAll('link[rel=stylesheet][href]')]
        .map((e) => matchKey(resolveFile(page, e.getAttribute('href'))))
        .filter(Boolean),
    )
    for (const key of keys.filter((k) => k.toLowerCase().endsWith('.css'))) {
      if (
        /(^|\/)(patch|vendor|third[_-]?party|sdk)\//i.test(key) &&
        !linkedCss.has(key)
      )
        continue
      const css = decode(map.get(key)).replace(/\/\*[\s\S]*?\*\//g, '')
      for (const m of css.matchAll(/url\(\s*['"]?([^'")\s]+)['"]?\s*\)/gi)) {
        checkLocal(key, m[1])
      }
    }
    for (const key of keys.filter((k) => /\.m?js$/i.test(k))) {
      const js = decode(map.get(key))
      if (js.length > 400000) continue
      for (const m of js.matchAll(
        /\b(?:import|export)\s+(?:[^'"]*?from\s*)?['"](\.\.?\/[^'"]+)['"]/g,
      )) {
        checkLocal(key, m[1])
      }
    }
    for (const name of keys.filter((path) => /\.gltf$/i.test(path))) {
      try {
        const model = JSON.parse(decode(map.get(name)))
        for (const resource of [
          ...(model.buffers || []),
          ...(model.images || []),
        ]) {
          checkLocal(name, resource.uri)
        }
      } catch {
        missing.push(name + ' 不是有效的 glTF 文件')
      }
    }
    const rawDocTitle = doc.title.trim()
    const title =
      (!boilerplateTitle(rawDocTitle) ? rawDocTitle : '') ||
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
      readmeText ||
      subtitle
    const version =
      info.version ||
      meta('version') ||
      file.name.match(/v\d+(\.\d+)+/i)?.[0] ||
      ''
    const toFile = (k) =>
      new File([map.get(k)], k.split('/').pop(), {
        type: 'image/' + extension(k).replace(/^jpg$/, 'jpeg'),
      })
    return {
      title: String(title),
      subtitle: String(subtitle),
      version: String(version),
      body: String(body),
      orientation: orient,
      sdk: [
        ...new Set(
          [...doc.querySelectorAll('script[src]')]
            .map((e) => e.getAttribute('src'))
            .filter((x) =>
              /sdk|analytics|hm\.baidu|51\.la|gamepix|poki/i.test(x),
            )
            .map((x) => stripQuery(x).split('/').pop()),
        ),
      ],
      wasm: keys.some((k) => /\.wasm$/i.test(k)),
      missing: [...new Set(missing)],
      caseMismatch: [...new Set(caseMismatch)],
      external: [...new Set(external)],
      cover: cover ? toFile(cover) : null,
      covers: coverKeys.map((k) => ({ key: k, file: toFile(k) })),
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
    skippedCount,
    skipped,
    fileStats,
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
      parts = null
    if (id) {
      try {
        parts = await api('admin/resume?id=' + id)
      } catch {
        // An offline client cannot decide that the upload has expired.
        throw Error('无法查询续传进度，已保留任务。网络恢复后请重试')
      }
      if (parts === null) {
        delete localStorage[key]
        id = ''
      } else if (!Array.isArray(parts)) throw Error('续传进度异常，已保留任务')
    }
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
            const chunk = await file.slice(start, end).arrayBuffer()
            await api('admin/part?id=' + id + '&part=' + n, undefined, {
              method: 'POST',
              headers: { 'X-Space': '1' },
              body: chunk,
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
