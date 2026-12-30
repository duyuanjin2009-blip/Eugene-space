import {queueReview} from './review5.js'
import { inspect, imageData, web } from './web-read.js'
import { fire, signal, read, q, conf } from './events.js'
const img = '/api/friend/image/'
const local = (s) => /^\/api\/friend\/image\/[a-f0-9]{64}$/.test(s)
const day = (i) =>
  new Date(Date.now() + 28800000 - i * 86400000).toISOString().slice(0, 10)
const validUrl = (value, check) => {
  try {
    return web(value).href
  } catch {
    check(false, '请使用公开的 HTTP 或 HTTPS 网址')
  }
}
async function cache(env, s) {
  const { bytes, type, id } = await imageData(s)
  await env.MEDIA.put('friend/' + id, bytes, {
    httpMetadata: { contentType: type },
  })
  return img + id
}
export async function friends({
  req,
  env,
  path,
  post,
  now,
  all,
  run,
  get,
  isAdmin,
  throttle,
  check,
  json,
  parse,
  clean,
  verify,
  inc,
  hash,
  ctx,
}) {
  if (!post && local('/api/' + path)) {
    const o = await env.MEDIA.get('friend/' + path.split('/').pop())
    check(o, '图片不存在', 404)
    return new Response(o.body, {
      headers: {
        'Content-Type': o.httpMetadata.contentType,
        'Cache-Control': 'public,max-age=31536000,immutable',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; sandbox",
      },
    })
  }
  check(post && path === 'friend', '请求无效', 404)
  const admin = await isAdmin(),
    d = await parse(req, admin ? 1500000 : 6000)
  if (d.op === 'article' || d.op === 'image' || d.op === 'extract') {
    check(admin, '请以管理员身份登录', 403)
    await throttle('friendRead', 32)
    try {
      if (d.op === 'image') return json({ path: await cache(env, d.url) })
      return json(
        await inspect(
          validUrl(d.url, check),
          d.op === 'article',
          d.images === true,
        ),
      )
    } catch (e) {
      if (e instanceof Response) throw e
      check(
        false,
        /^(原站|文件|跳转|没有读到|文章过长|请使用)/.test(e.message)
          ? e.message
          : '读取失败，请检查网址或稍后重试',
      )
    }
  }
  const { data: site, rev } = await get('site', true),
    list = site?.friends || [],
    options = site?.friendOptions || {}
  if (d.op === 'click') {
    const c = await conf(env)
    if (
      !c.track ||
      (admin && c.ignoreAdmin) ||
      req.headers.get('DNT') === '1' ||
      req.headers.get('Sec-GPC') === '1' ||
      !(d.consent === true || (!c.askConsent && d.consent === 'default'))
    )
      return json({ skip: true })
    await throttle('flClick', 30)
    const url = validUrl(d.url, check)
    if (list.some((x) => !x.hidden && x.url === url))
      await inc('fl:' + (await hash(url)))
    return json({ ok: true })
  }
  if (d.op === 'apply') {
    check(options.applications, '暂未开放申请', 403)
    await throttle('friendApply', 4, 3600000)
    await verify(d)
    const url = validUrl(d.url, check),
      contact = clean(d.contact, 120),
      reason = clean(d.reason, 350)
    check(
      contact && reason && url.length <= 500,
      '请填写联系方式和申请理由，网址最多 500 字符',
    )
    check(!list.some((x) => x.url === url), '该网址已登记')
    const id = 'friendReq:' + (await hash(url))
    const info = await inspect(url).catch(() => ({
      name: new URL(url).hostname,
    }))
    const r = await run(
      'INSERT OR IGNORE INTO config(id,data) VALUES(?,?)',
      id,
      JSON.stringify({ ...info, url, contact, reason, at: now }),
    )
    check(r.meta.changes, '该网址已提交，请等待审核')
    queueReview(ctx,env,id,reason)
    fire(ctx, env, 'friendApply', new URL(url).hostname)
    return json({ ok: true, name: info.name })
  }
  check(admin, '请以管理员身份登录', 403)
  const requestId = /^friendReq:[a-f0-9]{64}$/.test(d.requestId)
    ? d.requestId
    : ''
  if (d.op === 'reject' && requestId) {
    await run('DELETE FROM config WHERE id=?', requestId)
    return json({ ok: true })
  }
  if (d.op === 'panel') {
    const [requests, health, stats, incoming] = await Promise.all([
      all(
        "SELECT * FROM config WHERE id GLOB 'friendReq:*' ORDER BY data->>'$.at' DESC LIMIT 100",
      ),
      read(env, 'friendHealth'),
      all(
        "SELECT day,item,n FROM stats WHERE item GLOB 'fl:*' AND day>=? UNION ALL SELECT '',item,sum(n) FROM stats WHERE item GLOB 'fl:*' GROUP BY item",
        day(29),
      ),
      all(
        "SELECT strftime('%Y-%m-%d',at/1000,'unixepoch','+8 hours') day, info->>'$.source' host,count(distinct sid) n FROM visits354 WHERE at>=? AND info->>'$.source' IN (SELECT value FROM json_each(?)) GROUP BY 1,2",
        Date.parse(day(29) + 'T00:00:00+08:00'),
        JSON.stringify(
          list.map((x) => {
            try {
              return new URL(x.url).hostname
            } catch {
              return ''
            }
          }),
        ),
      ),
    ])
    const metrics = {}
    for (const x of list) {
      const key = 'fl:' + (await hash(x.url))
      metrics[x.url] = Object.fromEntries(
        stats.filter((r) => r.item === key).map((r) => [r.day, r.n]),
      )
    }
    return json({
      list,
      options,
      rev,
      health,
      metrics,
      incoming,
      requests: requests.map((r) => ({
        ...JSON.parse(r.data),
        requestId: r.id,
      })),
    })
  }
  check(
    d.op === 'save' && Array.isArray(d.list) && d.list.length <= 100,
    '最多可添加 100 条友链',
  )
  check(rev && rev === d.rev, '站点有更新，请刷新后重试', 409)
  const seen = new Set()
  const entries = d.list.map((x) => {
    const url = validUrl(x.url, check),
      name = clean(x.name, 60)
    const key = url.replace(/^https?:\/\//, '').replace(/\/$/, '')
    check(url.length <= 500 && name, '请填写站点名称，网址最多 500 字符')
    check(!seen.has(key), '存在重复链接 · ' + name)
    seen.add(key)
    for (const k of ['icon', 'cover'])
      check(!x[k] || local(x[k]), '请先缓存图片')
    return {
      url,
      name,
      description: clean(x.description, 240),
      category: clean(x.category, 32),
      color: /^#[\da-f]{6}$/i.test(x.color) ? x.color : '',
      icon: x.icon || '',
      cover: x.cover || '',
      pinned: !!x.pinned,
      hidden: !!x.hidden,
      auto: !!x.hidden && !!x.auto && !!list.find((v) => v.url === url)?.auto,
      nofollow: !!x.nofollow,
    }
  })
  const o = d.options || {},
    mode = (v, f) => (['mini', 'card', 'cover'].includes(v) ? v : f)
  const settings = {
    footer: mode(o.footer, 'mini'),
    page: mode(o.page, 'card'),
    applications: !!o.applications,
    monitor: !!o.monitor,
    autoHide: !!o.autoHide,
  }
  check(
    new TextEncoder().encode(
      JSON.stringify({ ...site, friends: entries, friendOptions: settings }),
    ).length < 1650000,
    '站点配置容量不足',
  )
  const r = await run(
    "UPDATE config SET data=json_set(data,'$.friends',json(?),'$.friendOptions',json(?)),rev=rev+1 WHERE id='site' AND rev=?",
    JSON.stringify(entries),
    JSON.stringify(settings),
    rev,
  )
  check(r.meta.changes, '站点有更新，请刷新后重试', 409)
  if (requestId) await run('DELETE FROM config WHERE id=?', requestId)
  return json({ rev: rev + 1, list: entries, options: settings })
}
export async function checkFriends(env) {
  await q(
    env,
    "DELETE FROM config WHERE id GLOB 'friendReq:*' AND data->>'$.at'<?",
    Date.now() - 30 * 86400000,
  ).run()
  const record = await q(
    env,
    'SELECT data,rev FROM config WHERE id=?',
    'site',
  ).first()
  if (!record) return
  const site = JSON.parse(record.data),
    o = site.friendOptions
  if (!o?.monitor) return
  const list = site.friends || [],
    old = await read(env, 'friendHealth'),
    health = {},
    events = []
  let changed = false
  for (const v of list) if (old[v.url]) health[v.url] = old[v.url]
  const batch = list
    .filter((v) => !v.hidden || v.auto)
    .sort((a, b) => (health[a.url]?.at || 0) - (health[b.url]?.at || 0))
    .slice(0, 3)
  for (const v of batch) {
    const p = health[v.url] || {},
      info = await inspect(v.url).catch(() => null)
    const notice = (k) =>
      events.push([k, v.name + ' · ' + new URL(v.url).hostname])
    const h = (health[v.url] = {
      ...p,
      at: Date.now(),
      fails: info ? 0 : (p.fails || 0) + 1,
    })
    if (!info) {
      if (h.fails === 2) notice('friendDown')
      if (o.autoHide && h.fails >= 3 && !v.hidden) {
        changed = v.auto = v.hidden = true
        notice('friendHide')
      }
      continue
    }
    if (p.fails >= 2 || v.auto) notice('friendBack')
    if (v.auto) {
      changed = true
      v.hidden = v.auto = false
    }
    const icon = await imageData(info.icon)
      .then((x) => x.id)
      .catch(() => info.icon)
    if (p.name && (p.name !== info.name || p.icon !== icon))
      notice('friendChanged')
    if (p.reciprocal !== info.reciprocal && (p.name || !info.reciprocal))
      notice('friendReciprocal')
    Object.assign(h, { name: info.name, icon, reciprocal: info.reciprocal })
  }
  if (changed) {
    const result = await q(
      env,
      "UPDATE config SET data=json_set(data,'$.friends',json(?)),rev=rev+1 WHERE id='site' AND rev=?",
      JSON.stringify(list),
      record.rev,
    ).run()
    if (!result.meta.changes) return
  }
  await q(
    env,
    "INSERT INTO config(id,data) VALUES('friendHealth',?) ON CONFLICT(id) DO UPDATE SET data=excluded.data",
    JSON.stringify(health),
  ).run()
  for (const [k, body] of events) await signal(env, k, body)
}
