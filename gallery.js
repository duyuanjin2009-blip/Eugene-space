import {detail as noticeDetail,describe,describeInput,fileInfo,cleanLabel} from './details40.js'
// Only public gallery derivatives are served here. Private files use a separate R2 prefix.
const pattern = /^(\d{13}-[a-f0-9-]{36})\.(webp|jpg|png)$/
const types = { webp: 'image/webp', jpg: 'image/jpeg', png: 'image/png' }
function format(buf) {
  const a = new Uint8Array(buf),
    ascii = (n, l) => String.fromCharCode(...a.subarray(n, n + l))
  if (a.length < 24) return ''
  if (
    ascii(0, 4) === 'RIFF' &&
    ascii(8, 4) === 'WEBP' &&
    ['VP8 ', 'VP8L', 'VP8X'].includes(ascii(12, 4))
  )
    return 'webp'
  if (
    a[0] === 255 &&
    a[1] === 216 &&
    a[2] === 255 &&
    a.at(-2) === 255 &&
    a.at(-1) === 217
  )
    return 'jpg'
  if (
    a[0] === 137 &&
    ascii(1, 7) === 'PNG\r\n\x1a\n' &&
    ascii(12, 4) === 'IHDR'
  )
    return 'png'
  return ''
}
export const storageUsed =
  "(SELECT COALESCE(sum(bytes),0) FROM files)+(SELECT COALESCE(sum(json_extract(data,'$.stored')),0) FROM config WHERE id GLOB 'gallery34:*')"
export async function galleryRoute({
  cap,
  req,
  path,
  post,
  q,
  accounts,
  env,
  now,
  one,
  all,
  run,
  check,
  json,
  isAdmin,
  uuid,
  inc,
  throttle,
  parse,
}) {
  const object = path.slice('gallery/'.length)
  const bucket = env.MEDIA
  const key = (id, small = false) =>
    'public-gallery/' + (small ? 'small/' : 'large/') + id
  const hidden = await one(
    "SELECT 1 AS disabled FROM config,json_each(config.data,'$.hidden') h WHERE config.id='site' AND h.value='gallery' LIMIT 1",
  )
  check(!hidden, '图床暂未开放', 404)
  if (!post && object) {
    const match = pattern.exec(object)
    check(match, '图片不存在', 404)
    const item = await bucket.get(key(object, q.has('thumb')))
    check(item, '图片已删除或不存在', 404)
    await inc('r2:get')
    return new Response(req.method === 'HEAD' ? null : item.body, {
      headers: {
        'Content-Type': types[match[2]],
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; sandbox",
        'Cross-Origin-Resource-Policy': 'cross-origin',
        'Cache-Control': 'public, max-age=0, must-revalidate',
        'Content-Disposition':
          (q.has('save') ? 'attachment' : 'inline') +
          '; filename="' +
          object +
          '"',
      },
    })
  }
  const { user } = await accounts.current(),
    admin = await isAdmin()
  const uid = user?.uid || (admin ? 'owner' : '')
  const prefix = 'gallery34:'
  if (!post) {
    const mine = q.get('mine') === '1'
    if (mine) check(uid, '请先登录', 401)
    const before = q.get('before')
    check(!before || pattern.test(before), '无效分页')
    const params = [prefix + (before || '~')]
    if (mine) params.push(uid)
    const rows = await all(
      "SELECT data FROM config WHERE id GLOB 'gallery34:*' AND id<?" +
        (mine ? " AND json_extract(data,'$.uid')=?" : '') +
        ' ORDER BY id DESC LIMIT 49',
      ...params,
    )
    const photos = rows.slice(0, 48).map((r) => {
      const { uid: author, ...v } = JSON.parse(r.data)
      return { ...v, canDelete: admin || uid === author }
    })
    return json({
      photos,
      next: rows.length > 48 ? photos.at(-1).id : '',
      canUpload: !!uid,
    })
  }
  check(uid, '登录后可上传图片', 401)
  if (object === 'remove') {
    const { id } = await parse(req, 512)
    check(pattern.test(id), '图片编号无效')
    const row = await one('SELECT data FROM config WHERE id=?', prefix + id)
    check(row, '图片不存在', 404)
    check(admin || uid === JSON.parse(row.data).uid, '只能删除自己的图片', 403)
    await Promise.all([bucket.delete(key(id)), bucket.delete(key(id, true))])
    await run('DELETE FROM config WHERE id=?', prefix + id)
    return json({ ok: true })
  }
  check(object === 'upload', '无效操作', 404)
  const len = Number(req.headers.get('content-length'))
  check(
    len > 0 && len <= 14 * 1024 * 1024,
    '单张图片处理后请控制在 12 MB 内',
    413,
  )
  await throttle('galleryUpload', 60, 600000)
  const form = await req.formData().catch(() => null)
  const large = form?.get('image'),
    small = form?.get('thumb')
  check(
    large instanceof Blob &&
      small instanceof Blob &&
      large.size <= 12 * 1024 * 1024 &&
      small.size <= 1024 * 1024,
    '图片格式或体积不符合要求',
  )
  const full = await large.arrayBuffer(),
    thumb = await small.arrayBuffer(),
    ext = format(full)
  check(ext && format(thumb) === ext, '请选择有效的静态图片')
  const id = now + '-' + uuid() + '.' + ext
  const data = {
    id,
    uid,
    at: now,
    stored: large.size + small.size,
    author: user?.nick || '站主',
    bytes: large.size,
  }
  try {
    await bucket.put(key(id), full, {
      httpMetadata: { contentType: types[ext] },
    })
    await bucket.put(key(id, true), thumb, {
      httpMetadata: { contentType: types[ext] },
    })
    const saved = await run(
      'INSERT INTO config(id,data) SELECT ?,? WHERE ' + storageUsed + '+?<=?',
      prefix + id,
      JSON.stringify(data),
      data.stored,
      cap,
    )
    check(saved.meta.changes, '图床与站内文件总量将超过 9 GB', 413)
  } catch (err) {
    await Promise.allSettled([
      bucket.delete(key(id)),
      bucket.delete(key(id, true)),
    ])
    throw err
  }
  await Promise.all([inc('r2:put'), inc('r2:put')])
  describe(req,'上传人　'+cleanLabel(data.author)+'\n'+fileInfo({name:form.get('original')||large.name||id,bytes:large.size,mime:types[ext],folder:'公共图床',access:'public'}))
  return json({ ok: true, id })
}
