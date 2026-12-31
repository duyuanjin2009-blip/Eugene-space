import {watch} from './watch.js'
// Independent status worker. Only scheduled runs write measurements.
const origin = 'https://duyuanjin2009.site'
const day = (t) => new Date(t + 28800000).toISOString().slice(0, 10)
const base = [
  ['home', '个人主页', '/'],
  ['api', '网站接口', '/api/site'],
  ['drive', '网盘存储', 'R2'],
  ['game', '游戏服务', '/slick/index.html'],
  ['web', '网页空间', '/api/web'],
  ['cinema', '3D 放映厅', '/orbit.html'],
  ['db', '内容数据库', 'D1'],
]
const config = async (env) => {
  const saved = JSON.parse(
    (
      await env.STATUS.prepare(
        "SELECT body FROM monitor WHERE id='settings'",
      ).first()
    )?.body || '{}',
  )
  return {
    items: [...base, ...(saved.extra || [])]
      .map(([key, name, path]) => ({
        key,
        name: saved.labels?.[key] || name,
        path,
      }))
      .filter((x) => !saved.disabled?.includes(x.key)),
    limit: saved.limit || 2000,
    notices: saved.notices || [],
  }
}
// Identify the actual application, independently of localized and branded page titles.
export function validCanvasPage(key, html) {
  if(!/<canvas\b/i.test(html)||!/\brequestAnimationFrame\s*\(/.test(html))return false
  if(key==='game')return /<canvas\b[^>]*\bid\s*=\s*["']game["']/i.test(html)&&/getContext\s*\(\s*["']2d["']/.test(html)
  return key==='cinema'&&/getContext\s*\(\s*["']webgl2?["']/.test(html)
}
async function probe(env, item, limit) {
  const start = Date.now()
  try {
    if (item.path === 'D1')
      await env.DB.prepare('SELECT id FROM config LIMIT 1').first()
    else if (item.path === 'R2') await env.MEDIA.head('status-probe')
    else {
      const uri = new URL(item.path, origin)
      if (uri.origin !== origin) throw Error()
      const res = await fetch(uri, {
        redirect: 'manual',
        signal: AbortSignal.timeout(8500),
        headers: { 'Cache-Control': 'no-cache' },
      })
      if (!res.ok) {
        await res.body?.cancel().catch(()=>{})
        return [item.key,null,2,'HTTP '+res.status]
      }
      if (item.key === 'api') {
        if (typeof (await res.json()).rev !== 'number') return [item.key,null,2,'接口响应格式异常']
      } else if(['game','cinema'].includes(item.key)){
        const content=await res.text()
        if(!validCanvasPage(item.key,content))return [item.key,null,2,'入口缺少预期的画布或渲染脚本']
      } else if (!(await res.arrayBuffer()).byteLength) throw Error()
    }
    const ms = Date.now() - start
    return [item.key, ms, ms > limit ? 1 : 0]
  } catch (err) {
    return [item.key, null, 2, err?.name==='TimeoutError'?'探测超时':'请求或响应读取失败']
  }
}
export async function measure(env, t = Date.now()) {
  const { items, limit } = await config(env)
  const readings = await Promise.all(items.map((x) => probe(env, x, limit)))
  const q = (s, ...v) => env.STATUS.prepare(s).bind(...v)
  const slot = Math.floor(t / 300000) * 300000
  await env.STATUS.batch([
    ...readings.map(([id, , state]) =>
      q(
        'INSERT INTO daily SELECT ?,?,?,1,? WHERE NOT EXISTS (SELECT 1 FROM samples WHERE stamp=?) ON CONFLICT(day,service) DO UPDATE SET total=total+1,ok=ok+excluded.ok,worst=max(worst,excluded.worst)',
        day(t),
        id,
        Number(state < 2),
        state,
        slot,
      ),
    ),
    q(
      'INSERT OR IGNORE INTO samples VALUES (?,?)',
      slot,
      JSON.stringify(readings),
    ),
    q('DELETE FROM samples WHERE stamp<?', t - 86400000),
    q('DELETE FROM daily WHERE day<?', day(t - 89 * 86400000)),
  ])
  await watch(env,items,readings,t).catch(()=>console.error('monitor delivery'))
}
const esc = (v) =>
  String(v ?? '').replace(/[<>&"']/g, (c) => '&#' + c.charCodeAt(0) + ';')
const fmt = (t) =>
  new Date(t + 28800000).toISOString().slice(0, 16).replace('T', ' ')
const tags = ['正常', '响应较慢', '异常', '待检测', '维护中']
export async function report(env) {
  const { items, notices, limit } = await config(env),
    now = Date.now()
  const history = (
    await env.STATUS.prepare(
      'SELECT * FROM samples ORDER BY stamp DESC LIMIT 48',
    ).all()
  ).results.map((r) => ({
    t: r.stamp,
    values: Object.fromEntries(
      JSON.parse(r.body).map(([k, ms, s, reason]) => [k, { ms, s, reason }]),
    ),
  }))
  const daily = (
    await env.STATUS.prepare('SELECT * FROM daily ORDER BY day').all()
  ).results
  const stamp = history[0]?.t || 0,
    fresh = now - stamp < 720000
  const services = items.map(({ key, name }) => {
    const cur = history[0]?.values[key],
      days = daily.filter((d) => d.service === key)
    const total = days.reduce((a, d) => a + d.total, 0)
    return {
      key,
      name,
      state: fresh && cur ? cur.s : 3,
      ms: fresh ? cur?.ms : null,
      reason: fresh && cur?.s===2 ? cur.reason : undefined,
      rate: total
        ? ((days.reduce((a, d) => a + d.ok, 0) * 100) / total).toFixed(2) + '%'
        : '—',
      days,
      trace: history.map((x) => x.values[key]?.ms ?? null).reverse(),
    }
  })
  const active = notices.filter(
    (n) => n.start <= now && (!n.end || now < n.end),
  )
  const state = active.some((n) => n.kind === 'issue')
    ? 2
    : active.length
      ? 4
      : services.some((s) => s.state === 2)
        ? 2
        : services.some((s) => s.state === 3)
          ? 3
          : services.some((s) => s.state === 1)
            ? 1
            : 0
  return { stamp, services, notices, state, limit, now }
}
function html({ state, services, notices, stamp, now, limit }) {
  const dates = Array.from({ length: 90 }, (_, i) =>
    day(now - (89 - i) * 86400000),
  )
  return `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="refresh" content="300"><title>服务状态 · Eugene Space</title><style>
*{box-sizing:border-box}body{background:#0a101b;color:#f2f6ff;font:15px/1.65 system-ui,sans-serif;margin:0}main{width:min(910px,92%);margin:28px auto 60px}header,section,.line,footer{display:flex;align-items:center;justify-content:space-between;gap:12px}header{margin-bottom:34px;font-size:18px}header b{letter-spacing:-.4px}a{color:#80baff;text-decoration:none;font-size:14px}article,section{background:#121c2c;border:1px solid #ffffff16;border-radius:19px;overflow:hidden}section{padding:26px;background:linear-gradient(110deg,color-mix(in srgb,var(--c) 13%,#121c2c),#131d30);border-color:color-mix(in srgb,var(--c) 28%,#172238)}h1{font-size:clamp(21px,4vw,30px);margin:0}h2{font-size:18px;margin:27px 0 12px}small,footer{color:#9fadc3;font-size:13px}strong{color:var(--c);white-space:nowrap}strong:before,h1:before{content:'';display:inline-block;height:.54em;width:.54em;border-radius:50%;background:var(--c);margin-right:9px;box-shadow:0 0 16px var(--c);vertical-align:.1em}.c0{--c:#39d7a7}.c1{--c:#f7b961}.c2{--c:#ff7982}.c3{--c:#43526c}.c4{--c:#6facff}.c3 strong{color:#c3cde1}.item{padding:21px 24px}.item+.item{border-top:1px solid #ffffff10}.days{display:flex;gap:clamp(1px,.26vw,4px);margin:13px 0 5px}.days i{flex:1;border-radius:2px;height:29px;background:var(--c)}svg{width:100px;height:25px;margin-left:auto}summary{cursor:pointer;color:#9fadc3;font-size:13px}p{white-space:pre-wrap;overflow-wrap:anywhere;margin:6px 0}footer{margin-top:20px;flex-wrap:wrap}@media(max-width:540px){.item,section{padding:16px}.line{gap:6px}.line b{max-width:45%;overflow-wrap:anywhere}svg{width:52px}.days i{height:22px}header{margin-bottom:20px}small{font-size:11px}}
</style></head><body><main><header><b>Eugene Space　/　服务状态</b><a href="${origin}">返回主站 ↗</a></header>
<section class="c${state}"><div><h1>${['所有服务运行正常', '部分服务响应较慢', '部分服务出现异常', stamp ? '检测数据暂未更新' : '等待首次检测', '正在维护'][state]}</h1><small>${stamp ? '最近采样 ' + fmt(stamp) + ' · 北京时间' : '暂无记录'}　每 5 分钟检测</small></div><a href="/">刷新</a></section>
<h2>服务可用率　<small>近 90 天 · 灰色表示尚无数据</small></h2><article>${services
    .map((s) => {
      const days = new Map(s.days.map((d) => [d.day, d])),
        top = Math.max(1, ...s.trace),
        trace = s.trace
          .map((v, i) =>
            v == null
              ? ''
              : (i && s.trace[i - 1] != null ? 'L' : 'M') +
                (100 * i) / Math.max(s.trace.length - 1, 1) +
                ',' +
                (23 - (20 * v) / top),
          )
          .join(' ')
      return `<div class="item c${s.state}"><div class="line"><b>${esc(s.name)}</b><svg viewBox="0 0 100 25" aria-label="最近 48 次采样延迟"><path d="${trace}" fill="none" stroke="#68b2ff" stroke-width="2"/></svg><small>${s.ms == null ? '—' : s.ms + ' ms'}</small><strong>${tags[s.state]}</strong></div>${s.reason?'<small>检测详情 · '+esc(s.reason)+'</small>':''}<div class="days">${dates
        .map((t) => {
          let d = days.get(t)
          return `<i title="${t} · ${d ? d.ok + '/' + d.total + ' 次可用' : '无数据'}" class="c${d?.worst ?? 3}"></i>`
        })
        .join(
          '',
        )}</div><div class="line"><small>${dates[0]}</small><small>${s.rate} 可用</small><small>今天</small></div></div>`
    })
    .join(
      '',
    )}</article><h2>维护与事件记录</h2><article>${notices.map((n) => `<div class="item"><b>${n.end && n.end <= now ? '已结束' : n.start > now ? '计划中' : n.kind === 'issue' ? '故障处理中' : '维护中'} · ${esc(n.title)}</b><p>${esc(n.body)}</p><small>${fmt(n.start)} — ${n.end ? fmt(n.end) : '待定'}</small></div>`).join('') || '<div class="item">暂无维护或故障公告</div>'}</article>
<h2>异常采样记录</h2><article>${
    services
      .flatMap((s) =>
        s.days
          .filter((d) => d.worst === 2)
          .map((d) => ({ day: d.day, name: s.name, failed: d.total - d.ok })),
      )
      .sort((a, b) => b.day.localeCompare(a.day))
      .slice(0, 30)
      .map(
        (x) =>
          '<div class="item">' +
          esc(x.day) +
          '　' +
          esc(x.name) +
          ' · ' +
          x.failed +
          ' 次失败</div>',
      )
      .join('') || '<div class="item">所采集的样本中暂无故障。</div>'
  }</article><footer>可用率按已采样的成功次数计算，含慢响应。每日显示最差状态。游戏与放映厅检查入口画布及渲染脚本，历史记录包含旧版标题匹配引起的误报。<a href="/api/status">JSON ↗</a></footer><details><summary>检测范围与说明</summary>从 Cloudflare 定时检测首页、公开接口、游戏入口、R2 元数据查询与 D1 读取。超过 ${limit} ms 标为慢响应。折线为最近 48 个采样点，缺失不计入可用率。结果不代表各地网络或所有业务操作。</details></main></body></html>`
}
export default {
  async scheduled(event, env) {
    await measure(env, event.scheduledTime)
  },
  async fetch(req, env) {
    const path = new URL(req.url).pathname
    if (!['/', '/api/status'].includes(path))
      return new Response('Not found', { status: 404 })
    try {
      const data = await report(env)
      return path === '/'
        ? new Response(html(data), {
            headers: {
              'Content-Type': 'text/html;charset=utf-8',
              'Content-Security-Policy':
                "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'",
              'Cache-Control': 'public,max-age=30',
            },
          })
        : Response.json(data, {
            headers: { 'Cache-Control': 'public,max-age=30' },
          })
    } catch {
      return new Response('状态数据暂时无法读取，请稍后刷新。', {
        status: 503,
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      })
    }
  },
}
