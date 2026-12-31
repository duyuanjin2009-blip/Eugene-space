import {
  settings,
  labels,
  defaults,
  modes,
  fmt,
  periodic,
} from './public/signals.js'
import {
  q,
  read,
  conf,
  dailyPages,drain,
  deliver,
  fire,
  signal,
  split,
  recipients,
  kindMode,
  format,
} from './events.js'
import { protect } from './seal.js'
import { closeVisits, canonical, ipOf, masked } from './visits.js'
import { mailValid } from './mail.js'
import { mirror } from './watch.js'
const day = 86400000,
  atDay = (t) => Math.floor((t + 28800000) / day) * day - 28800000
const time = (t) => fmt(t).slice(0, 10)
const text = (v, l = 180) =>
  String(v || '')
    .trim()
    .slice(0, l)
const query = async (e, s, ...v) => (await q(e, s, ...v).all()).results
const sum = async (e, from, to) =>
  q(
    e,
    "SELECT count(*) pv,count(distinct visitor) uv,count(distinct nullif(ipkey,'')) ips,round(coalesce(sum(seconds),0)) duration,count(distinct sid) sessions,count(distinct case when kind='first' then visitor end) fresh FROM visits354 WHERE at>=? AND at<?",
    from,
    to,
  ).first()
async function grouped(e, from, to, field, n = 12) {
  return query(
    e,
    'SELECT ' +
      field +
      ' label,count(*) n FROM visits354 WHERE at>=? AND at<? GROUP BY 1 ORDER BY n DESC LIMIT ?',
    from,
    to,
    n,
  )
}
export async function summary(e, from, to) {
  const agg = await sum(e, from, to)
  const fields = {
    pages: 'path',
    country: "info->>'$.country'",
    province: "info->>'$.region'",
    city: "info->>'$.city'",
    net: "info->>'$.net'",
    device: "info->>'$.device'",
    browser: "info->>'$.browser'",
    os: "info->>'$.os'",
    source: "info->>'$.source'",
    network: "info->>'$.network'",
    hours: "strftime('%H',at/1000,'unixepoch','+8 hours')",
  }
  const out = { agg }
  for (const [k, v] of Object.entries(fields))
    out[k] = await grouped(e, from, to, v, k === 'hours' ? 24 : 12)
  out.online = (
    await q(
      e,
      'SELECT count(distinct visitor) n FROM visits354 WHERE last>? AND closed=0',
      Date.now() - 100000,
    ).first()
  ).n
  out.dots = await query(
    e,
    "SELECT info->>'$.country' country,info->>'$.city' city,info->>'$.lat' lat,info->>'$.lon' lon,count(*) n FROM visits354 WHERE at>=? AND at<? AND info->>'$.lat' IS NOT NULL GROUP BY 1,2,3,4 ORDER BY n DESC LIMIT 1500",
    from,
    to,
  )
  out.ips = await query(
    e,
    "SELECT ipkey,masked,count(*) n,count(distinct visitor) uv,max(at) last FROM visits354 WHERE at>=? AND at<? AND ipkey!='' GROUP BY ipkey ORDER BY n DESC LIMIT 30",
    from,
    to,
  )
  out.trend = await query(
    e,
    'SELECT day,pv,uv,ips FROM totals354 WHERE day>=? AND day<=? ORDER BY day',
    time(from),
    time(to - 1),
  )
  const recent = await query(
    e,
    "SELECT strftime('%Y-%m-%d',at/1000,'unixepoch','+8 hours') day,count(*) pv,count(distinct visitor) uv,count(distinct nullif(ipkey,'')) ips FROM visits354 WHERE at>=? AND at<? GROUP BY 1 ORDER BY 1",
    from,
    to,
  )
  out.trend = [
    ...new Map([...out.trend, ...recent].map((x) => [x.day, x])).values(),
  ].sort((a, b) => a.day.localeCompare(b.day))
  out.agg.pv = out.trend.reduce((n, x) => n + x.pv, 0)
  out.types = await query(
    e,
    'SELECT kind,count(*) n FROM events354 WHERE at>=? AND at<? GROUP BY kind ORDER BY n DESC',
    from,
    to,
  )
  return out
}
async function page(e, d, from, to, c, hash) {
  const args = [Math.max(from, Date.now() - c.days * day), to]
  let cond = 'at>=? AND at<?'
  for (const k of ['visitor', 'ipkey', 'sid'])
    if (d[k]) {
      cond += ' AND ' + k + '=?'
      args.push(text(d[k], 48))
    }
  if (d.search) {
    const addr = canonical(d.search)
    if (addr) {
      cond += ' AND ipkey=?'
      args.push((await hash(e.PEPPER + 'ip354' + addr)).slice(0, 24))
    } else {
      cond +=
        ' AND (instr(visitor,?) OR instr(masked,?) OR instr(info,?) OR instr(path,?))'
      args.push(...Array(4).fill(text(d.search, 110)))
    }
  }
  const rows = await query(
    e,
    'SELECT * FROM visits354 WHERE ' +
      cond +
      ' ORDER BY at DESC,id DESC LIMIT 150 OFFSET ?',
    ...args,
    Math.max(0, Math.floor(+d.offset || 0)),
  )
  for (const r of rows) {
    r.info = JSON.parse(r.info)
    r.actions = c.trail ? JSON.parse(r.actions) : []
    r.ip =
      c.raw && r.ip && r.at > Date.now() - 30 * day
        ? await protect(e, JSON.parse(r.ip), true)
        : r.masked
  }
  return rows
}
async function prune(e, c) {
  const cut = Date.now() - c.days * day
  await e.DB.batch([
    q(
      e,
      'UPDATE visits354 SET ip=NULL WHERE ip IS NOT NULL AND at<?',
      Date.now() - 30 * day,
    ),
    q(e, "DELETE FROM config WHERE id GLOB 'six:auto:*' AND json_extract(data,'$.until')<=?", Date.now()),
    q(e, "DELETE FROM config WHERE id GLOB 'six:proof:*' AND json_extract(data,'$.until')<=?", Date.now()),
    q(e, 'DELETE FROM visits354 WHERE at<?', cut),
    q(e, 'DELETE FROM events354 WHERE at<?', cut),
    q(e, 'DELETE FROM queue354 WHERE due<?', cut),
    q(e, 'DELETE FROM totals354 WHERE day<?', time(Date.now() - 366 * day)),
    q(
      e,
      "UPDATE queue354 SET status='failed', note='投递中断，核对后可手动重试' WHERE status='sending' AND due<?",
      Date.now() - 300000,
    ),
    q(
      e,
      "DELETE FROM config WHERE id GLOB 'hook354:*' AND data->>'$.at'<?",
      Date.now() - day * 2,
    ),
  ])
}
export async function pulse({
  env: e,
  req,
  post,
  parse,
  check,
  json,
  isAdmin,
  hash,
  ctx,
}) {
  check(await isAdmin(), '请先登录管理后台', 401)
  const c = await conf(e)
  if (!post) {
    const { gh, cf, ...info } = c
    return json({
      config: info,
      gh: !!gh,
      cf: !!cf,
      mail: !!(await read(e, 'service33')).primary,
      ip: ipOf(req),
    })
  }
  const d = await parse(req, 110000),
    now = Date.now(),
    from = Math.max(+d.from || atDay(now), atDay(now) - 365 * day),
    to = Math.min(+d.to || now + 1, now + 1)
  if (d.op === 'summary') return json(await summary(e, from, to))
  if (d.op === 'visits') return json(await page(e, d, from, to, c, hash))
  if (d.op === 'events')
    return json(
      await query(
        e,
        "SELECT * FROM events354 WHERE at>=? AND at<? AND (?='' OR kind=?) ORDER BY id DESC LIMIT 100 OFFSET ?",
        from,
        to,
        d.kind || '',
        d.kind || '',
        +d.offset || 0,
      ),
    )
  if (d.op === 'queue')
    return json(
      await query(e, 'SELECT * FROM queue354 ORDER BY id DESC LIMIT 150'),
    )
  if (d.op === 'retry') {
    await q(
      e,
      "UPDATE queue354 SET tries=0,status='pending',due=? WHERE id=? AND status='failed'",
      now,
      d.id,
    ).run()
    ctx.waitUntil(drain(e))
    return json({ ok: true })
  }
  if (d.op === 'test') {
    const addresses = split(c.to)
    check(addresses.length, '请先填写并保存默认邮箱')
    const hit = await q(
      e,
      "INSERT INTO limits VALUES('test354',1,?) ON CONFLICT(id) DO UPDATE SET expiry=excluded.expiry WHERE expiry<?",
      now + 60000,
      now,
    ).run()
    check(hit.meta.changes, '请等待一分钟再测试', 429)
    for (const addr of addresses)
      await deliver(e, await read(e, 'service33'), addr, {
        title: '通知中心测试 · Eugene Space',
        body: '已连接站点通知中心。此邮件由管理员手动触发。',
      }).catch(() => check(false, '测试发送失败，请检查邮件服务日志', 502))
    return json({ ok: true })
  }
  if (d.op === 'save') {
    const n = { ...settings, version: now }
    check((d.version || 0) === (c.version || 0), '其他窗口已更新，请刷新', 409)
    for (const k of [
      'raw',
      'fullMail',
      'ignoreAdmin',
      'bots',
      'enabled',
      'track',
      'askConsent',
      'trail',
      'insights',
    ])
      n[k] = !!d[k]
    n.fullMail = false
    n.days = [7, 30, 90, 180].includes(+d.days) ? +d.days : 30
    for (const [k, min, max] of [
      ['threshold', 5, 180],
      ['hour', 0, 23],
      ['storage', 1, 100],
    ])
      n[k] = Math.min(max, Math.max(min, Math.floor(+d[k] || 0)))
    for (const k of ['allow', 'deny']) {
      const list = split(d[k]).map(canonical)
      check(
        list.length <= 200 && list.every(Boolean),
        '请输入有效 IPv4 或 IPv6，最多 200 条',
      )
      n[k] = list.join('\n')
    }
    check(
      !split(n.deny).includes(ipOf(req)) || split(n.allow).includes(ipOf(req)),
      '请勿封禁当前管理 IP',
    )
    const valid = (s) => {
      const a = split(s)
      check(a.length <= 6 && a.every(mailValid), '每项最多 6 个有效邮箱')
      return a.join(',')
    }
    n.to = valid(d.to)
    check(!n.enabled || n.to, '请填写默认收件邮箱')
    if (n.enabled)
      check(
        (await read(e, 'service33')).primary,
        '请先在邮件服务中心配置发信渠道',
      )
    n.template = text(d.template, 850) || settings.template
    n.modes = {}
    n.routes = {}
    n.templates = {}
    for (const k of Object.keys(labels)) {
      n.modes[k] = Object.hasOwn(modes, d.modes?.[k]) ? d.modes[k] : defaults(k)
      if (d.routes?.[k]) n.routes[k] = valid(d.routes[k])
      if (d.templates?.[k]) n.templates[k] = text(d.templates[k], 700)
    }
    for (const k of ['gh', 'cf']) {
      if (d[k]) {
        check(d[k].trim().length >= 20, 'Webhook 密钥至少 20 位')
        n[k] = await protect(e, text(d[k], 200))
      } else if (c[k] && !d['clear' + k]) n[k] = c[k]
    }
    const result = await q(
      e,
      "INSERT INTO config(id,data) VALUES('alert354',?) ON CONFLICT(id) DO UPDATE SET data=excluded.data,rev=rev+1 WHERE coalesce(data->>'$.version',0)=?",
      JSON.stringify(n),
      c.version || 0,
    ).run()
    check(result.meta.changes, '其他窗口已更新，请刷新', 409)
    if (!n.raw)
      await q(e, 'UPDATE visits354 SET ip=NULL WHERE ip IS NOT NULL').run()
    if (!n.trail)
      await q(e, "UPDATE visits354 SET actions='[]' WHERE actions!='[]'").run()
    await prune(e, n)
    await mirror(e, n)
    fire(
      ctx,
      e,
      'settings',
      '通知和隐私规则已更新 · ' +
        Object.keys(n)
          .filter(
            (k) =>
              !['version', 'gh', 'cf'].includes(k) &&
              JSON.stringify(n[k]) !== JSON.stringify(c[k]),
          )
          .join('、'),
    )
    return json({ ok: true })
  }
  check(false, '操作不存在')
}
export async function denied(e, req, ctx) {
  const c = await conf(e),
    ip = ipOf(req)
  if (ip && !split(c.allow).includes(ip) && split(c.deny).includes(ip)) {
    const now = Date.now()
    const hit = await q(
      e,
      'INSERT INTO limits VALUES(?,1,?) ON CONFLICT(id) DO UPDATE SET expiry=excluded.expiry WHERE expiry<?',
      'deny354:' + masked(ip),
      now + 300000,
      now,
    ).run()
    if (hit.meta.changes) fire(ctx, e, 'blocked', masked(ip) + ' · 已拦截')
    return true
  }
  return false
}
export async function hook(e, req, ctx, k, check, json, same) {
  const c = await conf(e)
  check(['gh', 'cf'].includes(k) && c[k], '未启用', 404)
  check(+req.headers.get('content-length') < 500000, '通知过大', 413)
  const secret = await protect(e, c[k], true),
    raw = await req.text()
  check(raw.length < 500000, '通知过大', 413)
  if (k === 'gh') {
    const enc = new TextEncoder(),
      key = await crypto.subtle.importKey(
        'raw',
        enc.encode(secret),
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['verify'],
      )
    const sig = req.headers.get('x-hub-signature-256') || ''
    check(
      /^sha256=[0-9a-f]{64}$/.test(sig) &&
        (await crypto.subtle.verify(
          'HMAC',
          key,
          Uint8Array.from(sig.slice(7).match(/../g), (v) => parseInt(v, 16)),
          enc.encode(raw),
        )),
      '签名无效',
      403,
    )
  } else
    check(same(req.headers.get('cf-webhook-auth'), secret), '密钥无效', 403)
  const v = JSON.parse(raw)
  let id = req.headers.get('x-github-delivery') || v.alert_id || v.id
  if (
    id &&
    !(
      await q(
        e,
        'INSERT OR IGNORE INTO config(id,data) VALUES(?,?)',
        'hook354:' + k + ':' + text(id, 100),
        JSON.stringify({ at: Date.now() }),
      ).run()
    ).meta.changes
  )
    return json({ ok: true })
  if (k === 'gh') {
    const event = text(req.headers.get('x-github-event'), 40)
    const state =
      v.workflow_run?.conclusion || v.deployment_status?.state || v.action || ''
    fire(
      ctx,
      e,
      ['error', 'failure', 'failed'].includes(state)
        ? 'deployFail'
        : event === 'push'
          ? 'push'
          : 'repo',
      [event, v.repository?.full_name, v.ref, v.after?.slice(0, 9), state]
        .filter(Boolean)
        .join(' · '),
    )
  } else {
    const kind = text(
      v.alert_type || v.policy_name || v.type || 'Cloudflare',
      120,
    )
    fire(
      ctx,
      e,
      /rollback/i.test(kind)
        ? 'rollback'
        : /fail|error/i.test(kind)
          ? 'deployFail'
          : /dns|domain|route/i.test(kind)
            ? 'domain'
            : 'cloud',
      kind + ' · ' + text(v.name || v.data?.status || v.policy_name, 120),
    )
  }
  return json({ ok: true })
}
export async function tick(e, hourly, ask) {
  const c = await conf(e),
    now = Date.now(),
    end = atDay(now),
    dt = new Date(end + 28800000)
  if (!hourly) {
    if (
      e.RELEASE_SHA &&
      (
        await q(
          e,
          "INSERT INTO config(id,data) VALUES('release354',?) ON CONFLICT(id) DO UPDATE SET data=excluded.data WHERE data<>excluded.data",
          JSON.stringify(e.RELEASE_SHA),
        ).run()
      ).meta.changes
    )
      await signal(e, 'deploy', 'Cloudflare · ' + e.RELEASE_SHA.slice(0, 12))
    await drain(e)
    await closeVisits(e, c)
    return
  }
  const a = await sum(e, end - day, end)
  await q(
    e,
    'INSERT OR REPLACE INTO totals354 VALUES(?,?,?,?)',
    time(end - day),
    a.pv,
    a.uv,
    a.ips,
  ).run()
  await prune(e, c)
  if (Math.floor((now - end) / 3600000) !== c.hour) return
  const bytes = (
    await q(e, 'SELECT coalesce(sum(bytes),0) n FROM files').first()
  ).n
  if (bytes >= (1e10 * c.storage) / 100)
    await signal(
      e,
      'storage',
      '文件清单已达到 ' + (bytes / 1e9).toFixed(2) + ' GB · 按 10 GB 参考线',
    )
  for (const k of periodic) {
    if (
      (k === 'weekly' && dt.getUTCDay() !== 1) ||
      (k === 'monthly' && dt.getUTCDate() !== 1) ||
      kindMode(c, k) === 'off'
    )
      continue
    const month = (n) =>
      Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth() - n, 1) - 28800000
    const start =
      k === 'monthly' ? month(1) : end - (k === 'weekly' ? 7 : 1) * day
    const prev = k === 'monthly' ? month(2) : start - (end - start)
    const v = await sum(e, start, end),
      last = await sum(e, prev, start)
    const list = await query(
      e,
      'SELECT kind,count(*) n FROM events354 WHERE at>=? AND at<? GROUP BY kind ORDER BY n DESC',
      start,
      end,
    )
    const tokens = await q(
      e,
      "SELECT sum(n) n FROM stats WHERE item IN ('ai:input','ai:output') AND day>=? AND day<?",
      time(start),
      time(end),
    ).first()
    const top = await grouped(e, start, end, 'path', 6)
    const counts =
      'PV ' +
      v.pv +
      ' / UV ' +
      v.uv +
      ' / IP ' +
      v.ips +
      ' · 新访客 ' +
      v.fresh +
      ' · 上期 ' +
      last.pv +
      ' / ' +
      last.uv +
      ' / ' +
      last.ips +
      '\n' +
      list.map((x) => labels[x.kind] + ' ' + x.n).join(' · ') +
      '\nAI tokens ' +
      (tokens.n || 0) +
      ' · 文件清单 ' +
      (bytes / 1e9).toFixed(2) +
      ' GB'
    let body =
      time(start) +
      ' 至 ' +
      time(end - 1) +
      '\n' +
      counts +
      '\n热门页面 ' +
      top.map((x) => x.label + ' × ' + x.n).join(' · ') +
      (prev < now - c.days * day
        ? '\n明细保留期不足，部分数据可能不完整。'
        : '')
    if (c.insights) {
      const ai = await read(e, 'ai'),
        p = ai.providers?.[0]
      if (ai.owner && p)
        try {
          await signal(e, 'model', '运营报告')
          const r = await ask(e, p, {
            messages: [
              {
                role: 'user',
                content:
                  '仅根据以下聚合计数给出两条简短中文运营建议，不推测原因。' +
                  counts,
              },
            ],
          })
          body +=
            '\nAI 建议 · ' +
            (await r.json()).choices[0].message.content.slice(0, 400)
        } catch {
          await signal(e, 'failure', '报告生成失败，已保留统计结果')
        }
    }
    if(k==='daily'){
      const n=list.filter(x=>!periodic.includes(x.kind)).reduce((a,x)=>a+x.n,0)
      const logins=list.find(a=>a.kind==='signin')?.n||0
      const users=await q(e,"SELECT count(*) n FROM config WHERE id GLOB 'u33:*' AND json_extract(data,'$.status')='active'").first()
      body+='\n活跃状态账号 '+users.n+' · 用户登录 '+logins+' 次 · 新注册 '+(list.find(a=>a.kind==='signup')?.n||0)+' · 管理员登录 '+(list.find(a=>a.kind==='login')?.n||0)+' 次'
      body+='\n会话 '+v.sessions+' · 访问时长 '+v.duration+' 秒 · 搜索爬虫 '+(list.find(a=>a.kind==='bot')?.n||0)+' 次'
      body+='\n逐条事件 '+n+' 条'+(n?' · 明细分 '+Math.ceil(n/40)+' 封发送，含登录与业务记录':'')
      await dailyPages(e,c,start,end)
    }
    await signal(e, k, body, '', k + ':' + time(end))
  }
}
