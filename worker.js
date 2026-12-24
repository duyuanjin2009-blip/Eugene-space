// Eugene Space — HTTPS API for a single-owner personal site.
const cap = 9_500_000_000
const shortLife = 6 * 3600
const uuid = () => crypto.randomUUID()
const enc = new TextEncoder()
const hex = (b) =>
  [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('')
const hash = async (t) =>
  hex(await crypto.subtle.digest('SHA-256', enc.encode(t)))
const json = (o, status = 200, headers = {}) =>
  Response.json(o, {
    status,
    headers: {
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      ...headers,
    },
  })
function check(ok, message = '参数有误', status = 400) {
  if (!ok) throw json({ error: message }, status)
}
const clean = (s, max = 120) =>
  String(s ?? '')
    .trim()
    .slice(0, max)
const dateKey = () => new Date(Date.now() + 28800000).toISOString().slice(0, 10)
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
async function parse(req, max = 128000) {
  check(
    req.headers.get('content-type')?.startsWith('application/json'),
    '仅支持 JSON',
    415,
  )
  const reader = req.body?.getReader()
  check(reader)
  let size = 0,
    value = ''
  const decoder = new TextDecoder()
  for (;;) {
    const { value: chunk, done } = await reader.read()
    if (done) break
    size += chunk.byteLength
    check(size <= max, '内容过大，请将媒体上传到资源库', 413)
    value += decoder.decode(chunk, { stream: true })
  }
  try {
    const d = JSON.parse(value + decoder.decode())
    if (d && typeof d === 'object' && !Array.isArray(d)) return d
  } catch {}
  throw json({ error: '请检查内容格式' }, 400)
}
const sessionCookie = (v, ttl) => ({
  'Set-Cookie': `__Host-es=${v}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${ttl}`,
})
const safeTypes = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  avif: 'image/avif',
  mp3: 'audio/mpeg',
  ogg: 'audio/ogg',
  m4a: 'audio/mp4',
  wav: 'audio/wav',
  mp4: 'video/mp4',
  webm: 'video/webm',
}
async function route(req, env, ctx) {
  const url = new URL(req.url),
    path = url.pathname.slice(5),
    q = url.searchParams
  if (url.pathname === '/admin' || url.pathname === '/admin/')
    return Response.redirect(url.origin + '/#admin', 302)
  if (!url.pathname.startsWith('/api/'))
    return new Response('Not found', { status: 404 })
  const now = Date.now(),
    post = req.method === 'POST'
  check(
    post || req.method === 'GET' || req.method === 'HEAD',
    '不支持该方法',
    405,
  )
  if (post)
    check(
      req.headers.get('Origin') === url.origin &&
        req.headers.get('X-Space') === '1',
      '请求来源无效',
      403,
    )
  const stmt = (s, ...b) => env.DB.prepare(s).bind(...b)
  const one = (s, ...b) => stmt(s, ...b).first()
  const all = async (s, ...b) => (await stmt(s, ...b).all()).results
  const run = (s, ...b) => stmt(s, ...b).run()
  const get = async (id) => {
    const r = await one('SELECT * FROM config WHERE id=?', id)
    return r ? { data: JSON.parse(r.data), rev: r.rev } : { data: null, rev: 0 }
  }
  const sid = req.headers
    .get('Cookie')
    ?.match(/(?:^|; *)__Host-es=([a-f0-9-]+)/)?.[1]
  const session = sid ? await hash(sid) : ''
  const isAdmin = async () =>
    !!(
      session &&
      (await one(
        'SELECT hash FROM sessions WHERE hash=? AND expiry>?',
        session,
        now,
      ))
    )
  const ip = req.headers.get('cf-connecting-ip') || 'local'
  const visitor = await hash(env.PEPPER + ip)
  const throttle = async (op, limit, ms = 60000) => {
    const row = await one(
      'INSERT INTO limits VALUES(?,1,?) ON CONFLICT(id) DO UPDATE SET n=CASE WHEN expiry<=? THEN 1 ELSE n+1 END,expiry=CASE WHEN expiry<=? THEN excluded.expiry ELSE expiry END RETURNING n',
      op + visitor,
      now + ms,
      now,
      now,
    )
    check(row.n <= limit, '操作频繁，请稍后再试', 429)
  }
  const inc = (item) =>
    run(
      'INSERT INTO stats VALUES(?,?,1) ON CONFLICT(day,item) DO UPDATE SET n=n+1',
      dateKey(),
      item,
    )
  async function verify(d) {
    check(
      typeof d.token === 'string' &&
        d.token.length > 0 &&
        d.token.length < 2049,
      '请先完成人机验证',
    )
    const resp = await fetch(
      'https://challenges.cloudflare.com/turnstile/v0/siteverify',
      {
        method: 'POST',
        body: new URLSearchParams({
          secret: env.TS_SECRET,
          response: d.token,
          remoteip: ip,
        }),
      },
    )
    const r = await resp.json()
    check(
      r.success && r.hostname === url.hostname,
      '验证未通过，请刷新后重试',
      403,
    )
  }
  if (!post && path === 'site') {
    if (q.has('visit')) {
      const cc = /^[A-Z]{2}$/.test(req.cf?.country || '')
        ? req.cf.country
        : 'XX'
      ctx.waitUntil(inc('visit:' + cc))
    }
    const record = await get('site')
    if (record.data)
      record.data.items = record.data.items.filter((v) => !v.draft)
    return json({ ...record, admin: await isAdmin(), key: env.TS_KEY })
  }
  if (path === 'auth' && !post)
    return json({
      admin: await isAdmin(),
      setup: !(await get('password')).data,
    })
  if (path === 'login' && post) {
    await throttle('login', 10, 600000)
    const d = await parse(req, 2000),
      record = await get('password'),
      p = String(d.password || '')
    if (!record.data) {
      check(
        same(await hash(clean(d.code)), env.SETUP_HASH),
        '初始化码无效',
        403,
      )
      check(p.length >= 12 && p.length <= 128, '请使用 12 至 128 位密码')
      const salt = uuid(),
        data = JSON.stringify({ salt, key: await password(p, salt) })
      check(
        (
          await run(
            "INSERT OR IGNORE INTO config(id,data) VALUES('password',?)",
            data,
          )
        ).meta.changes,
        '已初始化，请登录',
        409,
      )
    } else {
      check(
        !d.code && same(await password(p, record.data.salt), record.data.key),
        '密码错误或已初始化',
        403,
      )
    }
    const raw = uuid() + uuid()
    await run(
      'INSERT INTO sessions VALUES(?,?)',
      await hash(raw),
      now + shortLife * 1000,
    )
    return json({ ok: true }, 200, sessionCookie(raw, shortLife))
  }
  if (path === 'logout' && post) {
    await run('DELETE FROM sessions WHERE hash=?', session)
    return json({ ok: true }, 200, sessionCookie('', 0))
  }
  if (path === 'metrics' && post) {
    const d = await parse(req, 500)
    check(/^(page|tool|project|game|link):[a-zA-Z0-9_-]{1,50}$/.test(d.item))
    await throttle('metrics', 60)
    await inc(d.item)
    return json({ ok: true })
  }
  if (path === 'stats' && !post) {
    const stats = await all(
      "SELECT day,SUM(n) AS count FROM stats WHERE item LIKE 'visit:%' GROUP BY day ORDER BY day DESC LIMIT 30",
    )
    const total = await one(
      "SELECT SUM(n) AS total FROM stats WHERE item LIKE 'visit:%'",
    )
    return json({
      stats,
      total: total.total || 0,
      today: stats.find((x) => x.day === dateKey())?.count || 0,
    })
  }
  if (path === 'board' && !post) {
    const rows = await all(
      'SELECT id,name,body,reply,created,likes FROM board WHERE shown=1 AND section=? ORDER BY created DESC LIMIT 100',
      clean(q.get('section')),
    )
    return json(rows)
  }
  if (path === 'message' && post) {
    await throttle('guest', 5, 300000)
    const d = await parse(req, 6000)
    check(clean(d.body))
    await verify(d)
    await run(
      'INSERT INTO board(id,section,name,body,created) VALUES(?,?,?,?,?)',
      uuid(),
      clean(d.section),
      clean(d.name, 20) || '匿名',
      clean(d.body, 500),
      now,
    )
    return json({ ok: true })
  }
  if (path === 'heart' && post) {
    await throttle('heart', 30)
    const d = await parse(req, 500)
    const r = await run(
      'INSERT OR IGNORE INTO hearts SELECT id,? FROM board WHERE id=? AND shown=1',
      visitor,
      clean(d.id),
    )
    if (r.meta.changes)
      await run('UPDATE board SET likes=likes+1 WHERE id=?', d.id)
    return json({ added: !!r.meta.changes })
  }
  if (path === 'ranking') {
    if (post) {
      await throttle('ranking', 6, 600000)
      const d = await parse(req, 4000)
      check(
        Number.isInteger(d.value) &&
          d.value > 0 &&
          d.value <= 15000 &&
          clean(d.name),
      )
      await verify(d)
      await run(
        'INSERT INTO scores VALUES(?,?,?,?)',
        uuid(),
        clean(d.name, 16),
        d.value,
        now,
      )
    }
    return json(
      await all(
        'SELECT name,MAX(value) AS score FROM scores GROUP BY name ORDER BY score DESC LIMIT 30',
      ),
    )
  }
  if (path === 'event') {
    const event = (await get('site')).data?.event
    if (!event?.id) return json({ count: 0 })
    const winner = await one('SELECT name FROM winners WHERE event=?', event.id)
    if (post) {
      await throttle('event', 5)
      const d = await parse(req, 4000)
      check(
        !winner &&
          d.id === event.id &&
          clean(d.name) &&
          Date.parse(event.end) > now,
        '活动未开放',
      )
      await verify(d)
      const r = await run(
        'INSERT OR IGNORE INTO entrants SELECT ?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM winners WHERE event=?)',
        event.id,
        visitor,
        clean(d.name, 20),
        now,
        event.id,
      )
      check(r.meta.changes, '已报名、昵称重复或活动已结束')
    }
    return json({
      winner: winner?.name,
      count: (
        await one('SELECT COUNT(*) n FROM entrants WHERE event=?', event.id)
      ).n,
    })
  }
  if (path === 'files' && !post) {
    return json(
      await all(
        "SELECT id,name,folder,bytes,mime,downloads,created FROM files WHERE access='public' AND (expiry=0 OR expiry>?) ORDER BY created DESC LIMIT 500",
        now,
      ),
    )
  }
  if (!post && path.startsWith('play/')) {
    const parts = path.split('/'),
      [id, preview] = parts[1].split('~'),
      key = decodeURIComponent(parts.slice(2).join('/'))
    check(/^[0-9a-f-]{36}(?:~[0-9a-f-]{36})?$/.test(parts[1]))
    const pkg = (await get('game:' + id)).data
    const entry = pkg?.index?.find((x) => x[0] === key)
    check(entry, '游戏资源不存在', 404)
    if (!pkg.published) {
      // Author previews use a separate unguessable path, never the administrator cookie.
      check(same(pkg.preview, preview), '游戏尚未发布', 403)
    }
    const [, offset, length] = entry
    const ext = key.split('.').pop().toLowerCase()
    const type =
      {
        html: 'text/html; charset=utf-8',
        htm: 'text/html; charset=utf-8',
        js: 'text/javascript',
        mjs: 'text/javascript',
        css: 'text/css',
        json: 'application/json',
        svg: 'image/svg+xml',
        wasm: 'application/wasm',
        woff: 'font/woff',
        woff2: 'font/woff2',
        ttf: 'font/ttf',
        txt: 'text/plain',
        ico: 'image/x-icon',
        ...safeTypes,
      }[ext] || 'application/octet-stream'
    const headers = {
      'Content-Type': type,
      'Access-Control-Allow-Origin': '*',
      'Cross-Origin-Resource-Policy': 'cross-origin',
      'Content-Security-Policy':
        "sandbox allow-scripts allow-pointer-lock; default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' blob: " +
        url.origin +
        '/api/play/' +
        parts[1] +
        "/; style-src 'unsafe-inline' " +
        url.origin +
        '/api/play/' +
        parts[1] +
        '/; img-src data: blob: ' +
        url.origin +
        '/api/play/' +
        parts[1] +
        '/; media-src data: blob: ' +
        url.origin +
        '/api/play/' +
        parts[1] +
        '/; font-src data: ' +
        url.origin +
        '/api/play/' +
        parts[1] +
        '/; connect-src ' +
        url.origin +
        '/api/play/' +
        parts[1] +
        "/; base-uri 'none'; form-action 'none'; frame-ancestors " +
        url.origin,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private,no-store',
      'Referrer-Policy': 'same-origin',
    }
    if (!length) return new Response('', { headers })
    ctx.waitUntil(inc('r2:get'))
    const obj = await env.MEDIA.get(id, { range: { offset, length } })
    check(obj, '未找到资源', 404)
    return new Response(obj.body, { headers })
  }
  if (path.startsWith('file/')) {
    const id = path.slice(5)
    const f = await one('SELECT * FROM files WHERE id=?', id)
    check(
      f && f.access !== 'pending' && (!f.expiry || f.expiry > now),
      '资源不存在或已过期',
      404,
    )
    if (f.access !== 'public' && !(await isAdmin())) {
      check(f.access === 'code', '资源不存在', 404)
      await throttle('pin', 12, 600000)
      check(
        post &&
          same(
            f.pin,
            await hash(env.PEPPER + id + clean((await parse(req, 1000)).pin)),
          ),
        '请输入正确的提取码',
        403,
      )
    }
    const inline =
      f.mime !== 'application/octet-stream' && !q.has('download') && !post
    const headers = {
      'Content-Type': f.mime,
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; sandbox",
      'Cross-Origin-Resource-Policy': 'same-origin',
      'Content-Disposition':
        (inline ? 'inline' : 'attachment') +
        "; filename*=UTF-8''" +
        encodeURIComponent(f.name).replaceAll("'", '%27'),
      'Cache-Control': 'private, no-store',
      'Accept-Ranges': 'bytes',
    }
    ctx.waitUntil(inc('r2:get'))
    const file =
      req.method === 'HEAD'
        ? await env.MEDIA.head(id)
        : await env.MEDIA.get(id, { range: req.headers })
    check(file, '文件已移除', 404)
    headers['Content-Length'] = String(file.size)
    if (file.range && req.headers.get('range')) {
      const len = file.range.length,
        offset = file.range.offset
      headers['Content-Range'] =
        `bytes ${offset}-${offset + len - 1}/${file.size}`
      headers['Content-Length'] = String(len)
      return new Response(file.body, { status: 206, headers })
    }
    if (!inline && req.method !== 'HEAD')
      ctx.waitUntil(
        run('UPDATE files SET downloads=downloads+1 WHERE id=?', id),
      )
    return new Response(file.body || null, { headers })
  }
  check(path.startsWith('admin/') && (await isAdmin()), '请登录管理员账号', 401)
  const action = path.slice(6)
  if (!post && action === 'preview') {
    const pkg = await get('game:' + q.get('id'))
    check(pkg.data, '未找到该游戏包', 404)
    return json({ token: pkg.data.preview })
  }
  if (!post && action === 'dashboard') {
    const site = await get('site'),
      vault = await get('vault')
    const files = await all(
      'SELECT id,name,folder,bytes,mime,access,created,downloads,expiry FROM files ORDER BY created DESC LIMIT 1000',
    )
    const board = await all(
      'SELECT * FROM board ORDER BY created DESC LIMIT 300',
    )
    const traffic = await all(
      'SELECT item,SUM(n) AS n FROM stats GROUP BY item ORDER BY n DESC LIMIT 100',
    )
    const used = (await one('SELECT sum(bytes) n FROM files')).n || 0
    const entrants = await all(
      'SELECT name,created FROM entrants WHERE event=? ORDER BY created',
      site.data?.event?.id || '',
    )
    const scores = await all(
      'SELECT * FROM scores ORDER BY created DESC LIMIT 100',
    )
    const ops = await all(
      "SELECT item, SUM(n) AS n FROM stats WHERE day>=? AND item LIKE 'r2:%' GROUP BY item",
      dateKey().slice(0, 7) + '-01',
    )
    return json({
      site,
      vault,
      files,
      board,
      traffic,
      used,
      cap,
      entrants,
      scores,
      ops,
    })
  }
  if (!post && action === 'backup') {
    const tables = {}
    for (const name of ['board', 'stats', 'entrants', 'winners', 'scores'])
      tables[name] = await all('SELECT * FROM ' + name)
    tables.files = await all(
      'SELECT id,name,folder,bytes,mime,access,created,downloads,expiry FROM files',
    )
    return json({
      site: (await get('site')).data,
      vault: (await get('vault')).data,
      tables,
    })
  }
  check(post)
  if (action === 'upload') {
    const id = uuid(),
      bytes = Number(req.headers.get('content-length')),
      name = clean(q.get('name'), 160),
      access = q.get('access')
    check(
      name &&
        ['public', 'private', 'code'].includes(access) &&
        bytes > 0 &&
        bytes <= 95000000,
      '请选择 95 MB 以内的文件',
    )
    const code = clean(req.headers.get('x-pin'))
    check(
      access !== 'code' || /^[a-zA-Z0-9]{6,32}$/.test(code),
      '请使用 6–32 位字母或数字提取码',
    )
    const mime =
      safeTypes[name.split('.').pop().toLowerCase()] ||
      'application/octet-stream'
    const days = Number(q.get('days') || 0)
    check(Number.isInteger(days) && days >= 0 && days <= 3650)
    const r = await run(
      'INSERT INTO files(id,name,folder,mime,bytes,access,pin,expiry,created) SELECT ?,?,?,?,?,?,?,?,? WHERE (SELECT COALESCE(sum(bytes),0) FROM files)+?<=?',
      id,
      name,
      clean(q.get('folder'), 40),
      mime,
      bytes,
      'pending',
      code ? await hash(env.PEPPER + id + code) : '',
      days ? now + days * 86400000 : 0,
      now,
      bytes,
      cap,
    )
    check(r.meta.changes, '站内文件总量将超过 9.5 GB')
    try {
      await env.MEDIA.put(id, req.body)
      ctx.waitUntil(inc('r2:put'))
      await run('UPDATE files SET access=? WHERE id=?', access, id)
    } catch (e) {
      await env.MEDIA.delete(id)
      await run('DELETE FROM files WHERE id=?', id)
      throw e
    }
    return json({ id })
  }
  const d = await parse(req, 750000)
  if (action === 'package') {
    const f = await one(
      "SELECT * FROM files WHERE id=? AND access='private' AND folder='游戏包'",
      d.id,
    )
    check(
      f &&
        Array.isArray(d.index) &&
        d.index.length > 0 &&
        d.index.length <= 1200,
      '请上传有效的游戏包',
    )
    let pos = 0
    for (const row of d.index) {
      check(
        Array.isArray(row) &&
          row.length === 3 &&
          typeof row[0] === 'string' &&
          row[0].length < 450 &&
          !/(^|\/)\.\.(\/|$)|^\/|\\/.test(row[0]) &&
          row[1] === pos &&
          Number.isSafeInteger(row[2]) &&
          row[2] >= 0,
      )
      pos += row[2]
    }
    check(
      f.bytes === pos &&
        d.index.some((x) => x[0] === d.entry && /\.html?$/i.test(d.entry)),
    )
    await run(
      'INSERT INTO config(id,data) VALUES(?,?)',
      'game:' + d.id,
      JSON.stringify({ index: d.index, entry: d.entry, preview: uuid() }),
    )
    return json({ ok: true })
  }

  if (action === 'save') {
    check(
      ['site', 'vault'].includes(d.id) && d.data && typeof d.data === 'object',
    )
    if (d.id === 'site') check(validSite(d.data), '站点格式错误')
    else
      check(
        Array.isArray(d.data.notes) && typeof d.data.clip === 'string',
        '工作台格式错误',
      )
    const data = JSON.stringify(d.data)
    const r = d.rev
      ? await run(
          'UPDATE config SET data=?,rev=rev+1 WHERE id=? AND rev=?',
          data,
          d.id,
          d.rev,
        )
      : await run(
          'INSERT OR IGNORE INTO config(id,data) VALUES(?,?)',
          d.id,
          data,
        )
    check(r.meta.changes, '其他页面已更新，请刷新后重试', 409)
    if (d.id === 'site') {
      const packages = await all("SELECT id FROM config WHERE id LIKE 'game:%'")
      const live = new Set(
        d.data.items
          .filter((x) => x.type === 'games' && !x.draft)
          .map((x) => x.package),
      )
      if (packages.length)
        await run(
          "UPDATE config SET data=json_set(data,'$.published',CASE WHEN substr(id,6) IN (SELECT value FROM json_each(?)) THEN 1 ELSE 0 END) WHERE id LIKE 'game:%'",
          JSON.stringify([...live].filter(Boolean)),
        )
    }
    return json({ rev: d.rev + 1 })
  }
  if (action === 'password') {
    const a = (await get('password')).data
    check(same(await password(String(d.old), a.salt), a.key), '原密码错误')
    check(d.next?.length >= 12 && d.next.length <= 128, '密码长度 12–128 位')
    const salt = uuid()
    await env.DB.batch([
      stmt(
        "UPDATE config SET data=? WHERE id='password'",
        JSON.stringify({ salt, key: await password(d.next, salt) }),
      ),
      stmt('DELETE FROM sessions'),
    ])
    return json({ ok: true }, 200, sessionCookie('', 0))
  }
  if (action === 'deleteFile') {
    const f = await one(
      "SELECT id FROM files WHERE id=? AND access!='pending'",
      d.id,
    )
    check(f)
    await run('DELETE FROM config WHERE id=?', 'game:' + f.id)
    await env.MEDIA.delete(f.id)
    await run('DELETE FROM files WHERE id=?', f.id)
  } else if (action === 'file') {
    check(['private', 'public', 'code'].includes(d.access) && clean(d.name))
    check(
      d.access !== 'code' || /^[a-zA-Z0-9]{6,32}$/.test(d.pin),
      '请设置 6–32 位字母或数字提取码',
    )
    await run(
      'UPDATE files SET name=?,folder=?,access=?,pin=? WHERE id=?',
      clean(d.name, 160),
      clean(d.folder, 40),
      d.access,
      d.access === 'code' ? await hash(env.PEPPER + d.id + d.pin) : '',
      d.id,
    )
  } else if (action === 'moderate') {
    if (d.remove)
      await env.DB.batch([
        stmt('DELETE FROM board WHERE id=?', d.id),
        stmt('DELETE FROM hearts WHERE entry=?', d.id),
      ])
    else
      await run(
        'UPDATE board SET reply=?,shown=? WHERE id=?',
        clean(d.reply, 500),
        d.shown ? 1 : 0,
        d.id,
      )
  } else if (action === 'removeScore') {
    await run('DELETE FROM scores WHERE id=?', d.id)
  } else if (action === 'draw') {
    const event = (await get('site')).data?.event
    check(event?.id && event.id === d.id, '请先保存活动')
    await run(
      'INSERT OR IGNORE INTO winners SELECT event,name FROM entrants WHERE event=? ORDER BY random() LIMIT 1',
      d.id,
    )
    const winner = await one('SELECT name FROM winners WHERE event=?', d.id)
    check(winner, '暂无参与者')
    return json(winner)
  } else throw json({ error: '未知操作' }, 404)
  return json({ ok: true })
}
function validSite(s) {
  return (
    ['B1', 'B2', 'B3'].includes(s.desktop) &&
    ['B1', 'B2', 'B3'].includes(s.mobile) &&
    ['items', 'shortcuts', 'tools', 'hidden', 'cards'].every((k) =>
      Array.isArray(s[k]),
    ) &&
    s.items.every(
      (e) =>
        e &&
        /^[a-zA-Z0-9_-]+$/.test(e.id) &&
        typeof e.title === 'string' &&
        typeof e.type === 'string',
    ) &&
    [...s.shortcuts, ...s.tools, ...s.cards, ...s.hidden].every(
      (k) => typeof k === 'string' && /^[a-zA-Z0-9_-]+$/.test(k),
    ) &&
    s.event &&
    typeof s.name === 'string' &&
    typeof s.brand === 'string' &&
    s.name &&
    s.brand
  )
}
export default {
  async fetch(req, env, ctx) {
    try {
      return await route(req, env, ctx)
    } catch (e) {
      if (e instanceof Response) return e
      console.error(
        'request failed',
        e.name,
        new URL(req.url).pathname.slice(0, 48),
      )
      return json({ error: '请求未完成，请稍后重试' }, 500)
    }
  },
  async scheduled(event, env, ctx) {
    const now = Date.now()
    const rows = (
      await env.DB.prepare(
        "SELECT id FROM files WHERE (expiry>0 AND expiry<=?) OR (access='pending' AND created<?) LIMIT 200",
      )
        .bind(now, now - 3600000)
        .all()
    ).results
    if (rows.length) await env.MEDIA.delete(rows.map((f) => f.id))
    await env.DB.batch(
      ['sessions', 'limits']
        .map((t) =>
          env.DB.prepare('DELETE FROM ' + t + ' WHERE expiry<=?').bind(now),
        )
        .concat(
          rows.map((f) =>
            env.DB.prepare('DELETE FROM files WHERE id=?').bind(f.id),
          ),
        ),
    )
  },
}
