import { conf, q, fire, read } from './events.js'
import { protect } from './seal.js'
import { sections } from './public/paths.js'
const trim = (v, n = 60) =>
  String(v || '')
    .replace(/[\x00-\x1f<>]/g, '')
    .slice(0, n)
const id = (v) => typeof v === 'string' && /^[a-f0-9-]{36}$/.test(v)
export function ipOf(req) {
  const raw =
    req.headers.get('cf-connecting-ipv6') ||
    req.headers.get('cf-connecting-ip') ||
    ''
  return canonical(raw)
}
export function canonical(v) {
  if (!v || !/^[a-fA-F0-9:.]+$/.test(v)) return ''
  try {
    if (v.includes(':'))
      return new URL('https://[' + v + ']/').hostname.slice(1, -1)
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(v))
      return new URL('https://' + v).hostname
  } catch {}
  return ''
}
export function masked(ip) {
  if (!ip) return '未知'
  return ip.includes(':')
    ? ip.split(':').slice(0, 2).join(':') + ':…'
    : ip.split('.').slice(0, 2).join('.') + '.*.*'
}
const botName = (req) =>
  req.headers
    .get('user-agent')
    ?.match(
      /Googlebot|Bingbot|Baiduspider|GPTBot|OAI-SearchBot|ClaudeBot|Applebot|YandexBot|Bytespider|DuckDuckBot|crawler|spider|bot\b/i,
    )?.[0]
export function client(req) {
  const ua = req.headers.get('user-agent') || ''
  const os =
    ua
      .match(
        /Android [\d.]+|(?:iPhone )?OS [\d_]+|Windows NT [\d.]+|Mac OS X [\d_]+|Linux/i,
      )?.[0]
      ?.replaceAll('_', '.') || '未知'
  const browser =
    ua.match(/(?:EdgA?|OPR|MicroMessenger|CriOS|FxiOS)\/[\d.]+/i)?.[0] ||
    ua
      .match(/(?:Chrome|Firefox|Version)\/[\d.]+/i)?.[0]
      ?.replace('Version', 'Safari') ||
    '未知'
  const device = /iPad|Tablet|Android(?!.*Mobile)/i.test(ua)
    ? '平板'
    : /Mobile|Android|iPhone/i.test(ua)
      ? '手机'
      : '电脑'
  const cf = req.cf || {},
    net = trim(cf.asOrganization, 85)
  return {
    os,
    browser,
    device,
    country: cf.country || '未知',
    region: trim(cf.region),
    city: trim(cf.city),
    zone: trim(cf.timezone),
    asn: cf.asn || 0,
    net,
    network:
      /hosting|datacenter|digitalocean|amazon|cloud|vps|proxy|vpn|ovh|hetzner/i.test(
        net,
      )
        ? '疑似机房或代理'
        : '未识别',
    lat: cf.latitude != null ? Math.round(+cf.latitude * 10) / 10 : null,
    lon: cf.longitude != null ? Math.round(+cf.longitude * 10) / 10 : null,
  }
}
export async function bot(e, req, path, ctx) {
  const name = botName(req)
  if (!name) return
  const c = await conf(e)
  if (c.track && c.bots)
    fire(
      ctx,
      e,
      'bot',
      name + ' · ' + path.slice(0, 110) + ' · ' + masked(ipOf(req)),
    )
}
export async function record({
  env: e,
  req,
  ctx,
  check,
  json,
  parse,
  hash,
  isAdmin,
  accounts,
  throttle,
}) {
  const d = await parse(req, 2600),
    c = await conf(e)
  if (
    !c.track ||
    req.headers.get('DNT') === '1' ||
    botName(req) ||
    req.headers.get('Sec-GPC') === '1' ||
    (d.consent !== true && !(d.consent === 'default' && !c.askConsent)) ||
    !id(d.id) ||
    !id(d.visitor) ||
    !id(d.sid)
  )
    return json({ skip: true })
  const visitor = (await hash(e.PEPPER + 'v' + d.visitor)).slice(0, 20),
    sid = d.sid,
    now = Date.now()
  if(d.op==='intro63'&&['complete','timeout','skipped','static','interrupted'].includes(d.result)){
    await throttle('visitact',80)
    await q(e,"UPDATE visits354 SET info=json_set(info,'$.intro63',?) WHERE id=? AND visitor=? AND sid=? AND json_extract(info,'$.intro63')='playing'",d.result,d.id,visitor,sid).run()
    return json({ok:true})
  }
  if (!['page', 'pulse', 'action', 'close'].includes(d.op))
    return json({ skip: true })
  if (d.op !== 'page') {
    if (d.op === 'action') {
      if (
        !c.trail ||
        !['contact', 'out', 'play', 'tool', 'pageError'].includes(d.action)
      )
        return json({ skip: true })
      await throttle('visitact', 80)
      const entry = { at: now, type: d.action, label: trim(d.label, 52) }
      const r = await q(
        e,
        "UPDATE visits354 SET actions=json_insert(actions,'$[#]',json(?)),last=? WHERE id=? AND visitor=? AND closed=0 AND json_array_length(actions)<60",
        JSON.stringify(entry),
        now,
        d.id,
        visitor,
      ).run()
      if (r.meta.changes)
        fire(
          ctx,
          e,
          d.action,
          'V-' + visitor.slice(0, 8) + ' · ' + entry.label,
          d.id,
        )
    } else {
      if (!Number.isFinite(d.seconds) || d.seconds < 0 || d.seconds > 86400)
        return json({ skip: true })
      const r = await q(
        e,
        'UPDATE visits354 SET last=?,seconds=max(seconds,min(?,cast((?-at)/1000 AS INTEGER)+1)),closed=? WHERE id=? AND visitor=? AND closed=0 AND (last<? OR ?=1)',
        now,
        Math.max(0, Math.min(86400, +d.seconds || 0)),
        now,
        d.op === 'close' ? 1 : 0,
        d.id,
        visitor,
        now - 15000,
        Number(d.op === 'close'),
      ).run()
      if (r.meta.changes && d.op === 'close' && d.play)
        fire(
          ctx,
          e,
          'endplay',
          'V-' +
            visitor.slice(0, 8) +
            ' · 活跃 ' +
            Math.round(+d.seconds || 0) +
            ' 秒',
          d.id,
        )
    }
    return json({ ok: true })
  }
  if (c.ignoreAdmin && (await isAdmin())) return json({ skip: true })
  await throttle('visitpage', 180)
  const [section, slug] = String(d.path || '').split('/')
  check(
    (Object.hasOwn(sections, section) ||
      ['item', 'kits', 'play', 'guest', 'gallery', 'activity'].includes(
        section,
      )) &&
      (!slug || /^[\w-]{1,80}$/.test(slug)),
    '页面无效',
  )
  const path = section + (slug ? '/' + slug : '')
  const ip = ipOf(req),
    ipkey = ip ? (await hash(e.PEPPER + 'ip354' + ip)).slice(0, 24) : ''
  const prev = await q(
    e,
    'SELECT sid FROM visits354 WHERE visitor=? ORDER BY at DESC LIMIT 1',
    visitor,
  ).first()
  const member = (await accounts.current()).user
  const info = {
    load: d.path==='home'?Math.max(0,Math.min(120000,Math.round(+d.load||0))):0,
    ...client(req),
    permission: d.consent === 'default' ? '默认允许' : '主动同意',
    user: member ? trim(member.nick || member.name) : '',
    lang: trim(d.lang, 16),
    ready63:Math.min(120000,Math.max(0,Math.round(+d.ready63||0))),
    intro63:['playing','direct','timeout','static','complete','skipped'].includes(d.intro63)?d.intro63:undefined,
    screen: trim(d.screen, 26),
    viewport: trim(d.viewport, 20),
    theme: d.dark ? '深色' : '浅色',
    source: /^[a-z0-9.-]{1,130}$/i.test(d.source) ? d.source : '直接访问',
    title: trim(d.title, 90),
    new: !prev,
  }
  const r = await q(
    e,
    'INSERT OR IGNORE INTO visits354(id,visitor,sid,ipkey,ip,masked,at,last,path,kind,info) VALUES(?,?,?,?,?,?,?,?,?,?,?)',
    d.id,
    visitor,
    sid,
    ipkey,
    c.raw && ip ? JSON.stringify(await protect(e, ip)) : null,
    masked(ip),
    now,
    now,
    path,
    !prev ? 'first' : prev.sid !== sid ? 'return' : 'page',
    JSON.stringify(info),
  ).run()
  if (!r.meta.changes) return json({ skip: true })
  const body = [
    'V-' + visitor.slice(0, 8),
    info.user || '游客',
    info.title,
    path,
    info.country,
    info.region,
    info.city,
    info.net,
    info.device,
    info.os,
    info.browser,
    info.source,
  ]
    .filter(Boolean)
    .join(' · ')
  if (!prev) fire(ctx, e, 'first', body, d.id)
  if (prev?.sid !== sid) fire(ctx, e, 'visit', body, d.id)
  fire(ctx, e, 'page', body, d.id)
  if (
    ipkey &&
    (
      await q(
        e,
        'SELECT count(*) n FROM visits354 WHERE ipkey=? AND at>?',
        ipkey,
        now - 60000,
      ).first()
    ).n === c.threshold
  )
    fire(ctx, e, 'frequent', c.threshold + ' 次/分钟 · ' + masked(ip), d.id)
  return json({ ok: true })
}
export async function closeVisits(e, c) {
  const rows = (
    await q(
      e,
      'SELECT visitor,sid,max(last) t FROM visits354 WHERE closed<2 GROUP BY visitor,sid HAVING t<? LIMIT 20',
      Date.now() - 1800000,
    ).all()
  ).results
  for (const r of rows) {
    const done = await q(
      e,
      'UPDATE visits354 SET closed=2 WHERE visitor=? AND sid=? AND closed<2',
      r.visitor,
      r.sid,
    ).run()
    if (!done.meta.changes) continue
    const v = (
      await q(
        e,
        'SELECT id,path,seconds,actions FROM visits354 WHERE visitor=? AND sid=? ORDER BY at LIMIT 100',
        r.visitor,
        r.sid,
      ).all()
    ).results
    if (v.length)
      await (
        await import('./events.js')
      ).signal(
        e,
        'leave',
        'V-' +
          r.visitor.slice(0, 8) +
          ' · ' +
          v.length +
          ' 页 · 活跃 ' +
          Math.round(v.reduce((s, x) => s + x.seconds, 0)) +
          ' 秒' +
          (c.trail
            ? '\n' +
              v
                .map(
                  (x) =>
                    x.path +
                    ' ' +
                    Math.round(x.seconds) +
                    's ' +
                    JSON.parse(x.actions)
                      .map((z) => z.label)
                      .join(' '),
                )
                .join(' → ')
            : ''),
        v[0].id,
      )
  }
}
