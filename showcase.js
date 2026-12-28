import { excludedPath, gameDocument } from './public/package-rules.js'
// Separate Worker. Never accepts the main site's session or routes to its APIs.
const enc = new TextEncoder()
const hex = (b) =>
  Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, '0')).join('')
async function password(p, salt) {
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(p),
    'PBKDF2',
    false,
    ['deriveBits'],
  )
  return hex(
    await crypto.subtle.deriveBits(
      {
        name: 'PBKDF2',
        hash: 'SHA-256',
        iterations: 100000,
        salt: enc.encode(salt),
      },
      key,
      256,
    ),
  )
}
function same(a, b) {
  if (!a || !b || a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

const types = {
  html: 'text/html; charset=utf-8',
  htm: 'text/html; charset=utf-8',
  css: 'text/css',
  js: 'text/javascript',
  mjs: 'text/javascript',
  json: 'application/json',
  webmanifest: 'application/manifest+json',
  svg: 'image/svg+xml',
  wasm: 'application/wasm',
  glb: 'model/gltf-binary',
  gltf: 'model/gltf+json',
  ktx2: 'image/ktx2',
  woff: 'font/woff',
  woff2: 'font/woff2',
  ttf: 'font/ttf',
  otf: 'font/otf',
  txt: 'text/plain',
  ico: 'image/x-icon',
  mp4: 'video/mp4',
  webm: 'video/webm',
  mp3: 'audio/mpeg',
  ogg: 'audio/ogg',
  wav: 'audio/wav',
  m4a: 'audio/mp4',
  png: 'image/png',
  webp: 'image/webp',
  avif: 'image/avif',
  gif: 'image/gif',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  xml: 'application/xml',
  pdf: 'application/pdf',
}
const escapePath = (s) => s.split('/').map(encodeURIComponent).join('/')
const digest = async (s) =>
  Array.from(
    new Uint8Array(
      await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)),
    ),
    (x) => x.toString(16).padStart(2, '0'),
  ).join('')
const nope = (msg = '页面未发布或链接已失效', status = 404) =>
  new Response(msg, {
    status,
    headers: {
      'Cache-Control': 'no-store',
      'Content-Type': 'text/plain;charset=utf-8',
    },
  })
export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url),
      host = url.hostname.split('.')[0]
    if (
      !['3d', 'games', 'pages'].includes(host) ||
      url.hostname !== host + '.duyuanjin2009.site'
    )
      return nope()
    if (url.pathname === '/')
      return Response.redirect(
        'https://duyuanjin2009.site/#' +
          { pages: 'web', '3d': 'cinema', games: 'games' }[host],
        302,
      )
    const [_, prefix, ...rest] = url.pathname.split('/'),
      [slug, token] = prefix.split('~')
    if (
      !/^[a-z0-9-]{1,70}$/.test(slug) ||
      !/^(GET|HEAD|POST)$/.test(req.method)
    )
      return nope()
    const db = (sql, ...args) => env.DB.prepare(sql).bind(...args)
    const read = async (id) =>
      JSON.parse(
        (await db('SELECT data FROM config WHERE id=?', id).first())?.data ||
          'null',
      )
    let id = slug,
      doc,
      entry,
      path
    try {
      path = decodeURIComponent(rest.join('/'))
    } catch {
      return nope()
    }
    const now = Date.now(),
      day = new Date(now + 28800000).toISOString().slice(0, 10)
    if (host === 'pages' && !slug.startsWith('preview-')) {
      doc = await read('web:' + slug)
      if (!doc) return nope()
      const preview = token && doc.preview === token
      if (!preview) {
        if (
          doc.mode === 'private' ||
          doc.start > now ||
          (doc.end && now >= doc.end)
        )
          return nope()
        if (doc.mode === 'password') {
          // Short-lived capability is scoped to this slug and this version. No third-party cookies required.
          const sign = async (until) =>
            String(until) +
            '-' +
            (await digest(
              doc.secret + '|' + slug + '|' + doc.pkg + '|' + until,
            ))
          if (req.method === 'POST') {
            if (
              req.headers.get('origin') !== url.origin ||
              Number(req.headers.get('content-length') || Infinity) > 1024
            )
              return nope()
            const key =
              'gate:' +
              slug +
              ':' +
              (await digest(req.headers.get('cf-connecting-ip') || 'test'))
            const rate = await db(
              'INSERT INTO limits VALUES(?,1,?) ON CONFLICT(id) DO UPDATE SET n=CASE WHEN expiry<=? THEN 1 ELSE n+1 END,expiry=CASE WHEN expiry<=? THEN excluded.expiry ELSE expiry END RETURNING n',
              key,
              now + 600000,
              now,
              now,
            ).first()
            if (rate.n > 10) return nope('尝试次数过多，请稍后再试', 429)
            const p = new URLSearchParams(await req.text()).get('password')
            if (p && same(await password(p, doc.salt), doc.pass))
              return Response.redirect(
                url.origin +
                  '/' +
                  slug +
                  '~' +
                  (await sign(now + 3600000)) +
                  '/',
                303,
              )
            return nope('密码不正确，请返回重试', 403)
          }
          const until = Number(token?.split('-')[0])
          if (!token || until <= now || token !== (await sign(until))) {
            if (path) return nope()
            return new Response(
              '<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>访问受保护的网页</title><body style="background:#101928;color:white;display:grid;place-items:center;height:90vh;font:16px system-ui"><form method=post><small>EUGENE SPACE</small><h2>此页面需要密码</h2><input style="font-size:16px;padding:12px" name=password type=password required autofocus><button style="padding:13px">进入</button></form>',
              {
                headers: {
                  'Content-Type': 'text/html;charset=utf-8',
                  'Cache-Control': 'no-store',
                  'Content-Security-Policy':
                    "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'",
                },
              },
            )
          }
        } else if (token) return nope()
      }
      id = doc.pkg
      entry = doc.entry
    }
    if (host === 'pages' && !doc) id = slug.slice(8)
    if (!['GET', 'HEAD'].includes(req.method)) return nope()
    const pkg = await read('game:' + id)
    if (!pkg) return nope()
    if (!pkg.kind) {
      const f = await db('SELECT folder FROM files WHERE id=?', id).first()
      pkg.kind = f?.folder === '放映厅' ? 'cinema' : 'games'
    }
    if (!doc && host === 'pages') {
      const f = await db(
        'SELECT expiry,access FROM files WHERE id=?',
        id,
      ).first()
      if (!f || f.access !== 'private' || !f.expiry || f.expiry <= now)
        return nope()
    }
    if (
      !doc &&
      ((pkg.kind || 'games') !==
        (host === '3d' ? 'cinema' : host === 'pages' ? 'web' : 'games') ||
        (!pkg.published && (!token || token !== pkg.preview)))
    )
      return nope()
    entry ||= pkg.entry
    if (!rest.length)
      return Response.redirect(url.origin + '/' + prefix + '/', 302)
    if (!path && entry.includes('/'))
      return Response.redirect(
        url.origin + '/' + prefix + '/' + escapePath(entry) + url.search,
        302,
      )
    const key = path ? (path.endsWith('/') ? path + 'index.html' : path) : entry
    const row = pkg.index.find((r) => r[0] === key)
    if (excludedPath(key) || !row) return nope('找不到此资源')
    let [, offset, length] = row
    const ext = key.split('.').pop().toLowerCase(),
      base = url.origin + '/' + prefix + '/'
    const headers = {
      'Content-Type': Object.hasOwn(types, ext)
        ? types[ext]
        : 'application/octet-stream',
      'Cache-Control': 'private,no-store',
      'Access-Control-Allow-Origin': '*',
      'Referrer-Policy': 'no-referrer',
      'X-Content-Type-Options': 'nosniff',
      'Accept-Ranges': 'bytes',
      'Content-Security-Policy':
        "sandbox allow-scripts allow-pointer-lock allow-downloads; default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' blob: " +
        base +
        "; style-src 'unsafe-inline' " +
        base +
        '; img-src data: blob: ' +
        base +
        '; media-src data: blob: ' +
        base +
        '; font-src data: ' +
        base +
        '; connect-src data: blob: ' +
        base +
        "; worker-src blob:; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
    }
    const gameHtml = host === 'games' && /^(html|htm)$/.test(ext)
    if (host === 'games' && pkg.published && !token && !gameHtml && !doc)
      headers['Cache-Control'] = 'private,max-age=300'
    if (host === 'games')
      headers['Content-Security-Policy'] = headers[
        'Content-Security-Policy'
      ].replace(
        "frame-ancestors 'none'",
        'frame-ancestors https://duyuanjin2009.site https://eugene-space.duyuanjin2009.workers.dev',
      )
    const range = !gameHtml && req.headers.get('Range')
    if (range) {
      const m = /^bytes=(\d*)-(\d*)$/.exec(range)
      const from = m?.[1] ? Number(m[1]) : Math.max(0, length - Number(m?.[2])),
        to = m?.[1] && m[2] ? Math.min(length - 1, Number(m[2])) : length - 1
      if (!Number.isSafeInteger(from) || from > to)
        return new Response(null, {
          status: 416,
          headers: { 'Content-Range': 'bytes */' + length },
        })
      headers['Content-Range'] = 'bytes ' + from + '-' + to + '/' + length
      offset += from
      length = to - from + 1
    }
    if (gameHtml) delete headers['Accept-Ranges']
    else headers['Content-Length'] = String(length)
    if (req.method === 'HEAD' || !length) return new Response(null, { headers })
    const obj = await env.MEDIA.get(id, { range: { offset, length } })
    if (!obj) return nope()
    ctx.waitUntil(
      db(
        "INSERT INTO stats VALUES(?,'r2:get',1) ON CONFLICT(day,item) DO UPDATE SET n=n+1",
        day,
      ).run(),
    )
    if (doc && key === entry && token !== doc.preview)
      ctx.waitUntil(
        db(
          'INSERT INTO stats VALUES(?,?,1) ON CONFLICT(day,item) DO UPDATE SET n=n+1',
          day,
          'web:' + slug,
        ).run(),
      )
    const response = new Response(obj.body, {
      headers,
      status: range ? 206 : 200,
    })
    if(!gameHtml)return response
    // Resolve absolute file references only if the target is in this package.
    const paths=new Set(pkg.index.map(row=>row[0]))
    const folder=entry.slice(0,entry.lastIndexOf('/')+1)
    const html=new HTMLRewriter()
    for(const attr of ['src','href','poster']){
      html.on('['+attr+']',{element(el){
        const source=el.getAttribute(attr)
        if(!source||!/^\/[^/]/.test(source))return
        try{
          const target=new URL(source,url)
          const name=decodeURIComponent(target.pathname.slice(1))
          const actual=paths.has(name)?name:folder+name
          if(paths.has(actual)&&!excludedPath(actual))
            el.setAttribute(attr,base+escapePath(actual)+target.search+target.hash)
        }catch{}
      }})
    }
    return gameDocument(html.transform(response))
  },
}
