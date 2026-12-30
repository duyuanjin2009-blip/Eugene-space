import {signal,fire} from './events.js'
import { connections, bearer, bingAPI } from './webmaster.js'
import { read, put, pages, origin } from './discover.js'
import { mailValid, sendMail } from './mail.js'
import { safe } from './public/letter.js'
const fields = [
  'token',
  'refresh',
  'clientSecret',
  'bingSecret',
  'bingKey',
  'baiduToken',
]
const prop = (c) => encodeURIComponent(c.property || origin + '/')
const google = 'https://www.googleapis.com/webmasters/v3/sites/'
const inspect =
  'https://searchconsole.googleapis.com/v1/urlInspection/index:inspect'
const day = (n) =>
  new Date(Date.now() - n * 86400000).toISOString().slice(0, 10)
async function request(url, opts = {}) {
  const r = await fetch(url, {
    ...opts,
    redirect: 'manual',
    signal: AbortSignal.timeout(12000),
  })
  const raw=await r.text()
  let data
  try{if(raw.trim())data=JSON.parse(raw)}catch{}
  if(!r.ok || data?.error || data?.ErrorCode || data?.Message || (raw.trim() && data===undefined)){
    const why={400:'请求参数或站点标识不匹配',401:'授权已过期，请重新连接',403:'请检查站点权限或平台配额',404:'平台未找到该资源',429:'平台限流，请稍后重试'}
    const error=new Error('HTTP '+r.status+' · '+(why[r.status]||(r.ok?'平台未确认请求，请检查接口响应':'平台请求失败')))
    error.retry=Number(r.headers.get('retry-after'))||0
    throw error
  }
  if(!data && (!opts.method||opts.method==='GET'))throw Error('empty')
  return data || {status:r.status}
}
async function access(env, c, protect) {
  const secret = (k) => protect(env, c[k], true)
  if (c.refresh && c.clientId && c.clientSecret) {
    const v = await request('https://oauth2.googleapis.com/token', {
      method: 'POST',
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        client_id: c.clientId,
        client_secret: await secret('clientSecret'),
        refresh_token: await secret('refresh'),
      }),
    })
    if (!v.access_token) throw Error('OAuth')
    return v.access_token
  }
  if (c.token) return secret('token')
  throw Error('Google 未授权')
}
async function googleAPI(env, c, protect) {
  const auth = await bearer(env, c, 'google', protect)
  if (auth) c.property = (await read(env, 'webmaster:google')).site
  if(c.property===origin)c.property=origin+'/'
  if(![origin+'/', 'sc-domain:'+new URL(origin).hostname].includes(c.property||origin+'/'))throw Error('property')
  const token = auth || (await access(env, c, protect))
  return (url, data, method = 'POST') =>
    request(url, {
      method,
      headers: {
        Authorization: 'Bearer ' + token,
        'content-type': 'application/json',
      },
      body: data ? JSON.stringify(data) : undefined,
    })
}
const status = async (fn) => {
  try {
    return await fn()
  } catch (e) {
    return {
      error: /^HTTP \d+ · /.test(e.message) ? e.message :
        ({expired:'授权失效，请重新连接',empty:'平台未返回数据',property:'请核对 Google 资源标识',TimeoutError:'连接超时'})[e.name==='TimeoutError'?e.name:e.message] || '连接失败或授权无效',
      retry:e.retry||0,
    }
  }
}
function providersFor(c,oauth){
  return {indexNow:!!c.key,bing:!!(c.bingKey||oauth.bing.connected),google:!!(c.token||(c.refresh&&c.clientId&&c.clientSecret)||oauth.google.connected),baidu:!!c.baiduToken}
}
async function bingCredentials(env,c,oauth,protect){
  const token=oauth.bing.connected?await bearer(env,c,'bing',protect):null
  if(!token&&!c.bingKey)throw Error('expired')
  return {siteUrl:token?oauth.bing.site:origin+'/',headers:token?{Authorization:'Bearer '+token}:{},
    query:token?'':'apikey='+encodeURIComponent(await protect(env,c.bingKey,true))}
}
const sitemap=origin+'/sitemap.xml'
const sitemapAPI=c=>google+prop(c)+'/sitemaps/'+encodeURIComponent(sitemap)
export async function notifySearch(env, protect, force = false, only = '', channel = '') {
  const c = await read(env, 'seo35'),
    site = await read(env, 'site'),
    old = await read(env, 'seo35:last')
  const list=pages(site,c).filter(p=>p.index)
  const current=Object.fromEntries(list.map(p=>[p.path,JSON.stringify([p.updated,p.title,p.desc,p.settings,p.body])
    .split('').reduce((n,v)=>(Math.imul(31,n)+v.charCodeAt(0))|0,0)]))
  const mapped=Object.fromEntries(list.filter(p=>p.map).map(p=>[p.path,current[p.path]]))
  const oauth=await connections(env,c),enabled=providersFor(c,oauth)
  const accepted={...old.accepted},delta={},retryAt={...old.retryAt},skipped={},at=Date.now()
  const providers=Object.keys(enabled)
  for(const k of providers){
    if(!enabled[k]||(channel&&channel!==k))continue
    const feed=k==='google'||k==='bing',target=feed?mapped:current
    const previous=accepted[k]||(!old.accepted&&old[k]&&!old[k]?.error?old.hashes:null)||{}
    accepted[k]={...previous}
    if(feed&&only&&!Object.hasOwn(mapped,only)){skipped[k]='该页未加入地图';continue}
    if(retryAt[k]>at){skipped[k]='冷却中';continue}
    delta[k]=[...new Set([...Object.keys(target),...Object.keys(previous)])].filter(path=>
      (!only||path===only)&&(force||target[path]!==previous[path])&&(k!=='baidu'||Object.hasOwn(target,path)))
  }
  const changed=[...new Set(Object.values(delta).flat())]
  if(!changed.length)return {...old,n:0,skipped,attempted:[]}
  const report={at,n:changed.length,accepted,log:old.log||[],retryAt}
  for(const k of providers)if(old[k])report[k]=old[k]
  if(delta.indexNow?.length)
    report.indexNow = await status(async () => {
      const r = await request('https://api.indexnow.org/indexnow', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          host: new URL(origin).hostname,
          key: c.key,
          keyLocation: origin + '/' + c.key + '.txt',
          urlList: delta.indexNow.map(path=>origin+path),
        }),
      })
      return r.status===202?'HTTP 202 · 等待验证':'HTTP '+(r.status||200)+' · 已受理'
    })
  if (delta.bing?.length)
    report.bing = await status(async () => {
      const auth=await bingCredentials(env,c,oauth,protect)
      await request(bingAPI+'SubmitFeed'+(auth.query?'?'+auth.query:''),{
        method:'POST',headers:{...auth.headers,'Content-Type':'application/json'},
        body:JSON.stringify({siteUrl:auth.siteUrl,feedUrl:sitemap}),
      })
      return '已提交站点地图'
    })
  if(delta.google?.length)
    report.google=await status(async()=>{
      const g=await googleAPI(env,c,protect)
      await g(sitemapAPI(c),null,'PUT')
      return '已提交站点地图'
    })
  const active = delta.baidu || []
  if (c.baiduToken && active.length)
    report.baidu = await status(async () => {
      const v = await request(
        'https://data.zz.baidu.com/urls?site=' +
          encodeURIComponent(origin) +
          '&token=' +
          encodeURIComponent(await protect(env, c.baiduToken, true)),
        {
          method: 'POST',
          headers: { 'content-type': 'text/plain' },
          body: active.map((k) => origin + k).join('\n'),
        },
      )
      return v.success === active.length ? '受理 ' + v.success : {error:'受理 '+(v.success||0)+' / '+active.length+'，请检查网址与配额'}
    })
  for(const k of providers){
    if(!delta[k]?.length)continue
    const feed=k==='google'||k==='bing'
    if(!report[k].error){
      delete retryAt[k]
      if(feed)accepted[k]={...mapped}
      else for(const path of delta[k]){
        if(Object.hasOwn(current,path))accepted[k][path]=current[path]
        else delete accepted[k][path]
      }
    }
    if(report[k].error?.includes('429')||report[k].retry>0)
      retryAt[k]=at+1000*Math.max(3600,report[k].retry||0)
    report.log.unshift({at:report.at,k,n:feed?Object.keys(mapped).length:delta[k].length,path:feed?'/sitemap.xml':only,result:report[k].error||String(report[k]),failed:!!report[k].error})
  }
  report.receipts={...old.receipts}
  for(const k of providers){
    const rec=report.log.find(r=>r.k===k)
    if(rec)report.receipts[k]=rec
  }
  report.log=report.log.slice(0,64)
  await put(env, 'seo35:last', report)
  const attempted=providers.filter(k=>delta[k]?.length)
  await signal(env,'seo','站点提交 · '+attempted.map(k=>k+(report[k].error?' 失败':' 完成')).join(' · ')).catch(()=>{})
  return {...report,attempted,skipped}
}
function audit(list) {
  const seen = new Set(),
    errors = []
  for (const p of list.filter((p) => p.index)) {
    const issues = []
    if (seen.has(p.title)) issues.push('标题重复')
    seen.add(p.title)
    if (p.title.length > 65) issues.push('标题过长')
    if (p.desc.length < 12) issues.push('摘要过短')
    if (p.desc.length > 165) issues.push('摘要过长')
    if (p.k.startsWith('item/') && p.body.length < 40 && !p.cover)
      issues.push('正文较少')
    if (p.body.length > 80 && list.some((q) => q !== p && p.body === q.body))
      issues.push('正文重复')
    if (issues.length) errors.push([p.path, issues.join('、')])
  }
  const count = list.filter((p) => p.index).length
  return {
    score: count ? Math.round(100 * (1 - errors.length / count)) : 0,
    count,
    errors,
  }
}
async function links(env, site, list) {
  const urls = [
    ...new Set([
      ...(site.friends || []).filter((v) => !v.hidden).map((v) => v.url),
      ...(site.items||[]).filter(v=>!v.draft&&/^https:\/\//.test(v.cover)).map(v=>v.cover),
      ...list.flatMap((p) => p.body.match(/https?:\/\/[^\s<>"'）)\]]+/g) || []),
    ]),
  ]
  const log = await read(env, 'seo35:links'),
    result = {}
  const start = log.next < urls.length ? log.next : 0
  for (const u of urls) if (log.rows?.[u]) result[u] = log.rows[u]
  for (let i = start; i < Math.min(start + 24, urls.length); i += 4)
    await Promise.all(
      urls.slice(i, Math.min(i + 4, start + 24)).map(async (u) => {
        try {
          const v = new URL(u)
          if (
            !/^https?:$/.test(v.protocol) ||
            v.username ||
            v.password ||
            v.port ||
            !/^([\w-]+\.)+[a-z]{2,}$/i.test(v.hostname) ||
            /\.(local|internal|localhost)$/.test(v.hostname)
          )
            throw Error()
          let r = await fetch(v, {
            method: 'HEAD',
            redirect: 'manual',
            signal: AbortSignal.timeout(4000),
          })
          if (r.status === 405) {
            r = await fetch(v, {
              redirect: 'manual',
              signal: AbortSignal.timeout(4000),
            })
            await r.body?.cancel()
          }
          result[u] = r.status
        } catch {
          result[u] = '未确认'
        }
      }),
    )
  const data = {
    at: Date.now(),
    next: start + 24 >= urls.length ? 0 : start + 24,
    rows: result,
  }
  await put(env, 'seo35:links', data)
  return data
}
export async function maintenance(env, protect) {
  const now = new Date(Date.now() + 28800000)
  if (now.getUTCHours() !== 8) return
  const c = await read(env, 'seo35'),
    site = await read(env, 'site'),
    list = pages(site, c)
  await dbClean(env)
  const oauth = await connections(env, c)
  if (oauth.google.connected || oauth.bing.connected || c.bingKey || c.token || c.refresh) {
    const results = await traffic(env, c, protect, 30)
    await put(env, 'seo35:sync', { at: Date.now(), results })
  }
  const log = await links(env, site, list)
  if (now.getUTCDay() !== 1 || !mailValid(c.weekly)) return
  const cfg = await read(env, 'service33'),
    a = audit(list)
  if (!cfg.primary) return
  const count = Object.values(log.rows).filter((x) => x >= 400).length
  const total = await env.DB.prepare(
    "SELECT sum(n) n FROM stats WHERE day>=? AND item GLOB 'seo:ref:*'",
  )
    .bind(day(6))
    .first()
  await sendMail(
    {
      env,
      protect,
      uuid: () => crypto.randomUUID(),
      run: (s, ...v) =>
        env.DB.prepare(s)
          .bind(...v)
          .run(),
      inc: async () => {},
    },
    cfg,
    c.weekly,
    'notice',
    '',
    {
      title: 'Eugene Space · 搜索周报 ' + day(0),
      body:
        '站内评分 ' +
        a.score +
        '/100 · 允许收录 ' +
        a.count +
        ' 页 · 搜索来源访问 ' +
        (total?.n || 0) +
        ' 次 · 异常链接 ' +
        count +
        ' 条。\n' +
        safe(
          a.errors
            .slice(0, 8)
            .map((v) => v.join(' '))
            .join('\n'),
        ) +
        '\n<a href="' +
        origin +
        '/#seo">查看详情</a>',
    },
  )
}
export async function searchAdmin({
  env,
  req,
  post,
  get,
  parse,
  check,
  json,
  all,
  isAdmin,
  protect,
  ctx,
  run,
}) {
  check(await isAdmin(), '请先登录管理员账号', 401)
  const record = await get('seo35'),
    c = record.data || {},
    site = (await get('site', true)).data || {},
    list = pages(site, c)
  if (!post) {
    const settings = { ...c }
    for (const k of fields) settings[k] = !!c[k]
    const last = await read(env, 'seo35:last')
    delete last.hashes
    delete last.accepted
    return json({
      settings,
      oauth: await connections(env, c),
      sync: await read(env, 'seo35:sync'),
      rev: record.rev,
      list: list.map(({ body, ...p }) => ({ ...p, body: body.slice(0, 1300) })),
      last,
      audit: audit(list),
      links: await read(env, 'seo35:links'),
      inspection: await read(env, 'seo35:index'),
      stats: await all(
        "SELECT day,item,n FROM stats WHERE day>=? AND item GLOB 'seo:*' ORDER BY day DESC LIMIT 10000",
        day(89),
      ),
    })
  }
  const d = await parse(req, 32000)
  if(d.op==='mapStatus'){
    const result=await status(async()=>{
      const g=await googleAPI(env,c,protect)
      const v=await g(sitemapAPI(c),null,'GET')
      if(!v.path)throw Error('empty')
      return {pending:!!v.isPending,downloaded:v.lastDownloaded,submitted:v.lastSubmitted,
        errors:Number(v.errors||0),warnings:Number(v.warnings||0),urls:(v.contents||[]).reduce((n,i)=>n+Number(i.submitted||0),0)}
    })
    return json(result)
  }
  if(d.op==='submit'){
    if(d.path)check(list.some(p=>p.index&&p.path===d.path),'请先允许此页面被收录')
    const oauth = await connections(env,c)
    const enabled=providersFor(c,oauth)
    check(d.channel?Object.hasOwn(enabled,d.channel)&&enabled[d.channel]:Object.values(enabled).some(Boolean),'请先配置对应提交平台')
    const report=await notifySearch(env,protect,true,d.path||'',d.channel||'')
    return json({at:report.at,n:report.n,skipped:report.skipped,failed:report.attempted.filter(k=>report[k]?.error)})
  }
  if (d.op === 'links') return json(await links(env, site, list))
  if (d.op === 'inspect') {
    const g = await googleAPI(env, c, protect).catch(() => null)
    check(g, '请先授权 Google Search Console')
    const result = await read(env, 'seo35:index')
    if(d.path)check(list.some(p=>p.index&&p.path===d.path),'请选择允许收录的页面')
    const subset = list
      .filter((p) => p.index && (!d.path||p.path===d.path))
      .sort((a, b) => (result[a.path]?.at || 0) - (result[b.path]?.at || 0) || Number(!!b.kind)-Number(!!a.kind))
      .slice(0, 10)
    for (const p of subset) {
      const v = await status(() =>
        g(inspect, {
          inspectionUrl: origin + p.path,
          siteUrl: c.property || origin + '/',
          languageCode: 'zh-CN',
        }),
      )
      const info = v.inspectionResult?.indexStatusResult
      if(!info&&v.error)fire(ctx,env,'authFail','请检查站长授权与资源标识')
      if (!info) {
        await put(env,'seo35:index',result)
        return json({ error: v.error || '检查失败' }, 400)
      }
      if(result[p.path]?.verdict!==info.verdict)fire(ctx,env,'index',p.path+' · '+info.verdict)
      result[p.path] = {
        at: Date.now(),
        verdict: info.verdict,
        reason: info.coverageState, crawl:info.lastCrawlTime, fetch:info.pageFetchState,
        canonical:info.googleCanonical,robots:info.robotsTxtState, maps:(info.sitemap||[]).includes(sitemap),
      }
    }
    await put(env, 'seo35:index', result)
    return json({ ok: true })
  }
  if (d.op === 'traffic') {
    const n = [7, 30, 90].includes(d.n) ? d.n : 7
    return json(await traffic(env, c, protect, n))
  }
  check(d.rev === record.rev, '配置有更新，请刷新', 409)
  if (d.op === 'settings') {
    for (const k of [
      'google',
      'bing',
      'baidu',
      'profiles',
      'clientId',
      'bingId',
      'weekly',
      'property',
    ])
      c[k] = String(d[k] || '')
        .trim()
        .slice(0, 1500)
    check(!c.weekly || mailValid(c.weekly), '周报邮箱无效')
    for (const k of fields) {
      if (d['clear' + k]) delete c[k]
      else if (d[k]?.trim()) c[k] = await protect(env, d[k].trim())
    }
    c.key = d.indexNow ? c.key || crypto.randomUUID().replaceAll('-', '') : ''
  } else {
    check(d.op === 'page' && list.some((p) => p.path === d.path), '页面不存在')
    c.pages ||= {}
    const a = {}
    for (const k of [
      'title',
      'desc',
      'shareTitle',
      'shareDesc',
      'image',
      'alt',
      'words',
    ])
      a[k] = String(d[k] || '')
        .trim()
        .slice(0, k === 'image' ? 1500 : 350)
    check(!a.image || /^https:\/\//.test(a.image), '封面需要 HTTPS 地址')
    for (const k of ['index', 'map', 'ai']) a[k] = !!d[k]
    a.related = list
      .filter((p) => p.index && d.related?.includes(p.path))
      .slice(0, 6)
      .map((p) => p.path)
    c.pages[d.path] = a
  }
  const write = record.rev
    ? await run(
        "UPDATE config SET data=?,rev=rev+1 WHERE id='seo35' AND rev=?",
        JSON.stringify(c),
        record.rev,
      )
    : await run(
        "INSERT OR IGNORE INTO config(id,data) VALUES('seo35',?)",
        JSON.stringify(c),
      )
  check(write.meta.changes, '配置冲突，请刷新', 409)
  ctx.waitUntil(notifySearch(env, protect))
  return json({ ok: true })
}

async function traffic(env, c, protect, n) {
  const oauth = await connections(env, c)
  const result = {}
  if (c.token || c.refresh || oauth.google.connected)
    result.google = await status(async () => {
      const g = await googleAPI(env, c, protect)
      const query = async (dim) =>
        (
          await g(google + prop(c) + '/searchAnalytics/query', {
            startDate: day(n),
            endDate: day(1),
            dimensions: [dim],
            rowLimit: 100,
          })
        ).rows || []
      return { days: await query('date'), terms: await query('query') }
    })
  if (c.bingKey || oauth.bing.connected)
    result.bing = await status(async () => {
      const auth=await bingCredentials(env,c,oauth,protect)
      const query=async op=>{
        const response=await request(bingAPI+op+'?siteUrl='+encodeURIComponent(auth.siteUrl)+(auth.query?'&'+auth.query:''),{headers:auth.headers})
        if(!Array.isArray(response.d))throw Error('empty')
        return response.d
      }
      return {
        days: await query('GetRankAndTrafficStats'),
        terms: (await query('GetQueryStats')).slice(0, 50),
      }
    })
  return result
}
async function dbClean(env) {
  await env.DB.prepare(
    "DELETE FROM config WHERE id GLOB 'oauth35:*' AND data->>'$.expires'<=?",
  )
    .bind(Date.now())
    .run()
}

export async function firstSync(env, protect) {
  const c = await read(env, 'seo35')
  const results = await traffic(env, c, protect, 30)
  await put(env, 'seo35:sync', { at: Date.now(), results })
  await notifySearch(env, protect, true)
}
