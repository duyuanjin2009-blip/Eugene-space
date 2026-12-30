import { web } from './web-read.js'
import { storageUsed } from './gallery.js'
import { signal } from './events.js'
import { fileInfo, cleanLabel } from './details40.js'
const chunk = 8388608,
  max = 2000000000,
  limit = 9000000000
const stmt = (e, s, ...p) => e.DB.prepare(s).bind(...p)
async function remote(url, offset = 0, size = chunk, tag) {
  for (let i = 0; i < 5; i++) {
    const u = web(url)
    if (u.protocol !== 'https:') throw Error('需要 HTTPS 地址')
    const r = await fetch(u.href, {
      redirect: 'manual',
      signal: AbortSignal.timeout(24000),
      headers: {
        Range: 'bytes=' + offset + '-' + (offset + size - 1),
        'Accept-Encoding': 'identity',
        ...(tag ? { 'If-Range': tag } : {}),
      },
    })
    if ([301, 302, 303, 307, 308].includes(r.status)) {
      await r.body?.cancel()
      url = web(r.headers.get('location'), u).href
      continue
    }
    if (!r.ok || !r.body) throw Error('来源响应 HTTP ' + r.status)
    if (/text\/html/i.test(r.headers.get('content-type')))
      throw Error('来源返回了网页，请填写文件直链')
    const range = r.headers
      .get('content-range')
      ?.match(/^bytes (\d+)-(\d+)\/(\d+)$/)
    if (
      (r.status === 206 && (!range || +range[1] !== offset)) ||
      (r.status !== 206 && offset)
    )
      throw Error('来源不支持续传或已更新')
    const total = range ? +range[3] : Number(r.headers.get('content-length'))
    if (total > max || (!range && total > size))
      throw Error('文件过大或来源不支持分片')
    const reader = r.body.getReader(),
      parts = []
    let n = 0
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      n += value.length
      if (n > size) {
        await reader.cancel()
        throw Error('来源不支持分片或文件超出限制')
      }
      parts.push(value)
    }
    if (!n || (total && n !== Math.min(size, total - offset)))
      throw Error('文件长度不一致')
    return {
      bytes: new Uint8Array(await new Blob(parts).arrayBuffer()),
      total: total || n,
      tag: r.headers.get('etag') || r.headers.get('last-modified'),
    }
  }
  throw Error('重定向次数过多')
}
const mime = (n) =>
  ({
    png: 'image/png',
    gif: 'image/gif',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    webp: 'image/webp',
    mp4: 'video/mp4',
    mp3: 'audio/mpeg',
    webm: 'video/webm',
  })[n.toLowerCase().split('.').pop()] || 'application/octet-stream'
async function reserve(e, j) {
  const res = await stmt(
    e,
    "INSERT OR IGNORE INTO files(id,name,folder,mime,bytes,access,pin,expiry,created) SELECT ?,?,?,?,?,'pending','',0,? WHERE " +
      storageUsed +
      '+?<=?',
    j.id,
    j.name,
    j.folder,
    j.mime,
    j.bytes,
    Date.now(),
    j.bytes,
    limit,
  ).run()
  if (!res.meta.changes) throw Error('容量不足或任务已存在')
}
export async function mirror(e, url) {
  const key =
    'cover40:' +
    Array.from(
      new Uint8Array(
        await crypto.subtle.digest('SHA-256', new TextEncoder().encode(url)),
      ),
      (b) => b.toString(16).padStart(2, '0'),
    ).join('')
  const x = await stmt(
    e,
    "SELECT f.id FROM files f JOIN config c ON f.id=json_extract(c.data,'$.id') WHERE c.id=? AND f.access='public'",
    key,
  ).first()
  if (x) return '/api/file/' + x.id
  const v = await remote(url, 0, 12 * 1024 * 1024),
    p = v.bytes
  const ext =
    p[0] === 255 && p[1] === 216 && p[2] === 255
      ? 'jpg'
      : p[0] === 137 && p[1] === 80 && p[2] === 78 && p[3] === 71
        ? 'png'
        : String.fromCharCode(...p.slice(0, 4)) === 'GIF8'
          ? 'gif'
          : String.fromCharCode(...p.slice(8, 12)) === 'WEBP'
            ? 'webp'
            : ''
  if (!ext || v.total !== p.length)
    throw Error('请使用不超过 12 MB 的 JPG、PNG、GIF 或 WebP 图片')
  const id = crypto.randomUUID(),
    f = {
      id,
      name: '封面-' + id.slice(0, 8) + '.' + ext,
      bytes: p.length,
      folder: '外链封面',
      mime: mime('x.' + ext),
      access: 'public',
    }
  await reserve(e, f)
  try {
    await e.MEDIA.put(id, p)
    await e.DB.batch([
      stmt(e, "UPDATE files SET access='public' WHERE id=?", id),
      stmt(
        e,
        'INSERT OR REPLACE INTO config(id,data) VALUES(?,?)',
        key,
        JSON.stringify({ id }),
      ),
    ])
  } catch (err) {
    await stmt(e, "DELETE FROM files WHERE id=? AND access='pending'", id).run()
    throw err
  }
  await signal(
    e,
    'upload',
    '外链封面转存 · ' + web(url).hostname + '\n' + fileInfo(f),
  ).catch(() => {})
  return '/api/file/' + id
}
async function release(e, j) {
  if (j.upload)
    await e.MEDIA.resumeMultipartUpload(j.id, j.upload)
      .abort()
      .catch(() => {})
  await stmt(e, "DELETE FROM files WHERE id=? AND access='pending'", j.id).run()
  delete j.upload
  j.parts = []
  j.offset = 0
}
export async function pump40(e) {
  const t = Date.now(),
    r = await stmt(
      e,
      "SELECT * FROM config WHERE id GLOB 'load40:*' AND json_extract(data,'$.state')='queue' AND max(coalesce(json_extract(data,'$.start5'),0),coalesce(json_extract(data,'$.lease'),0),coalesce(json_extract(data,'$.retryAt'),0))<? ORDER BY json_extract(data,'$.touch') LIMIT 1",
      t,
    ).first()
  if (!r) return
  const j = JSON.parse(r.data)
  const update = async () =>
    (
      await stmt(
        e,
        'UPDATE config SET data=?,rev=rev+1 WHERE id=? AND rev=?',
        JSON.stringify(j),
        r.id,
        r.rev++,
      ).run()
    ).meta.changes
  j.lease = t + 75000
  j.touch = t
  if (!(await update())) return
  try {
    const p = await remote(j.url, j.offset, chunk, j.tag)
    j.retryAt=0;j.retries=0;j.note=''
    if (!j.offset) {
      j.bytes = p.total
      j.tag = p.tag
      await reserve(e, j)
      if (j.bytes > chunk) {
        j.upload = (await e.MEDIA.createMultipartUpload(j.id)).uploadId
        await update()
      }
    }
    if (p.total !== j.bytes || p.tag !== j.tag) throw Error('来源版本已变化')
    if (j.upload) {
      const mp = e.MEDIA.resumeMultipartUpload(j.id, j.upload)
      j.parts.push(await mp.uploadPart(j.parts.length + 1, p.bytes))
      if (j.offset + p.bytes.length === j.bytes) await mp.complete(j.parts)
    } else await e.MEDIA.put(j.id, p.bytes)
    j.speed=Math.round(p.bytes.length*1000/Math.max(1,Date.now()-t))
    j.speeds=[...(j.speeds||[]).slice(-29),j.speed]
    j.offset += p.bytes.length
    if (j.offset === j.bytes) {
      await stmt(
        e,
        "UPDATE files SET access=? WHERE id=? AND access='pending'",
        j.access,
        j.id,
      ).run()
      j.state = 'done'
      delete j.upload
      delete j.parts
      await signal(
        e,
        'upload',
        '离线下载完成 · ' + web(j.url).hostname + '\n' + fileInfo(j),
      ).catch(() => {})
    }
  } catch (err) {
    if((j.retries||0)<2&&(/HTTP (408|429|5\d\d)/.test(err.message)||['TimeoutError','AbortError','TypeError'].includes(err.name))&&!j.parts?.length&&!j.upload){
      await release(e,j)
      j.retries=(j.retries||0)+1
      j.retryAt=Date.now()+j.retries*15000
      j.note='来源暂时不可用，等待第 '+j.retries+' 次重试'
      j.lease=0;await update();return
    }
    await release(e, j)
    j.state = 'failed'
    j.note = /^[\u4e00-\u9fa5]/.test(err.message)
      ? cleanLabel(err.message)
      : '未能完成传输，请检查链接或稍后重试'
    await signal(
      e,
      'upload',
      '离线下载未完成 · ' + j.note + '\n' + fileInfo(j),
    ).catch(() => {})
  }
  j.lease = 0
  await update()
}
export async function jobs(a, d) {
  const { env: e, ctx, all, check, post, now, json, uuid, run, clean, get } = a
  if (!post)
    return json(
      (
        await all(
          "SELECT data FROM config WHERE id GLOB 'load40:*' ORDER BY json_extract(data,'$.at') DESC LIMIT 150",
        )
      ).map((r) => {
        const { parts, upload, ...x } = JSON.parse(r.data)
        return x
      }),
    )
  if (d.op === 'mirror') {
    try {
      return json({ path: await mirror(e, d.url) })
    } catch (err) {
      check(false, '封面转存失败，请检查图片直链和大小（上限 12 MB）')
    }
  }
  if (d.op === 'add') {
    const urls = String(d.url)
      .split('\n')
      .map((x) => x.trim())
      .filter(Boolean)
    check(urls.length && urls.length <= 25, '一次最多 25 项')
    const batch = [...new Set(urls)].map((url) => {
      let u
      try {
        u = web(url)
      } catch {}
      check(u?.protocol === 'https:', '仅支持公开 HTTPS 直链')
      let name =
        clean(
          urls.length === 1 && d.name ? d.name : u.pathname.split('/').pop(),
          160,
        ) || 'download'
      try {
        name = decodeURIComponent(name)
      } catch {}
      name = name.replace(/[\\/\x00-\x1F]/g, '_')
      const id = uuid(),
        j = {
          id,
          url: u.href,
          name,
          mime: mime(name),
          access: d.access === 'public' ? 'public' : 'private',
          folder: clean(d.folder) || '离线下载',
          at: now,
          touch: now,
          start5: Number(d.start5)||0,
          state: 'queue',
          offset: 0,
          parts: [],
        }
      return stmt(
        e,
        'INSERT INTO config(id,data) VALUES(?,?)',
        'load40:' + id,
        JSON.stringify(j),
      )
    })
    await e.DB.batch(batch)
  } else if (d.op === 'pump') {
    await pump40(e)
    return json({ ok: true })
  } else {
    const key = 'load40:' + d.id,
      { data: j, rev } = await get(key)
    check(j && !(j.lease > now) && j.state !== 'done', '任务处理中或已完成')
    check(['pause','resume','cancel'].includes(d.op),'不支持的操作')
    j.speed=0;j.retries=0;j.retryAt=0
    j.state =
      d.op === 'pause' ? 'paused' : d.op === 'cancel' ? 'cancelled' : 'queue'
    j.note = ''
    if (j.state === 'cancelled') await release(e, j)
    check(
      (
        await run(
          'UPDATE config SET data=?,rev=rev+1 WHERE id=? AND rev=?',
          JSON.stringify(j),
          key,
          rev,
        )
      ).meta.changes,
      '状态已变更',
    )
  }
  ctx.waitUntil(pump40(e))
  return json({ ok: true })
}
