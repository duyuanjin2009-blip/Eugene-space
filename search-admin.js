import {signal} from './events.js'
import { connections, bearer, bingAPI } from './webmaster.js'
import { read, put, pages, origin, communityPages } from './discover.js'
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
    const after=r.headers.get('retry-after')
    error.http=r.status
    error.retry=Math.max(0,Number(after)||Math.ceil((Date.parse(after)-Date.now())/1000)||0)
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
      retry:e.retry||0,http:e.http||0,
    }
  }
}
function providersFor(c,oauth){
  return {indexNow:!!c.key,bingUrls:c.bingUrls!==false&&!!(c.bingKey||oauth.bing.connected),bing:!!(c.bingKey||oauth.bing.connected),google:!!(c.token||(c.refresh&&c.clientId&&c.clientSecret)||oauth.google.connected),baidu:!!c.baiduToken}
}
async function bingCredentials(env,c,oauth,protect){
  const token=oauth.bing.connected?await bearer(env,c,'bing',protect):null
  if(!token&&!c.bingKey)throw Error('expired')
  return {siteUrl:token?oauth.bing.site:origin+'/',headers:token?{Authorization:'Bearer '+token}:{},
    query:token?'':'apikey='+encodeURIComponent(await protect(env,c.bingKey,true))}
}
const sitemap=origin+'/sitemap.xml'
const sitemapAPI=c=>google+prop(c)+'/sitemaps/'+encodeURIComponent(sitemap)
function bingDate(value) {
  const ms = /^\/Date\((-?\d+)/.exec(value)?.[1]
  const t = ms ? Number(ms) : Date.parse(value)
  return t > 0 && t <= Date.now() + 86400000 ? t : null
}
async function bingCall(auth, operation, params) {
  const post = operation.startsWith('Submit')
  const query = new URLSearchParams(auth.query)
  const fields = {siteUrl: auth.siteUrl, ...params}
  if (!post) for (const [k, v] of Object.entries(fields)) query.set(k, v)
  const res = await request(bingAPI + operation + (query.size ? '?' + query : ''), {
    method: post ? 'POST' : 'GET',
    headers: {...auth.headers, ...(post ? {'Content-Type':'application/json; charset=utf-8'} : {})},
    body: post ? JSON.stringify(fields) : undefined,
  })
  if (post) {
    if (res.d !== null && res.d !== true && ![200,204].includes(res.status)) throw Error('empty')
    return
  }
  if (!Object.hasOwn(res, 'd')) throw Error('empty')
  return res.d
}
async function quotaFor(auth) {
  const q = await bingCall(auth, 'GetUrlSubmissionQuota')
  const daily = q?.DailyQuota, monthly = q?.MonthlyQuota
  if (!Number.isSafeInteger(daily) || daily < 0 || (monthly != null && (!Number.isSafeInteger(monthly) || monthly < 0))) throw Error('empty')
  return {daily, monthly:monthly??null, available:Math.min(daily, monthly??daily), at:Date.now()}
}
async function bingMap(auth) {
  const feeds = await bingCall(auth, 'GetFeeds')
  if (!Array.isArray(feeds)) throw Error('empty')
  const v = feeds.find(f=>f.Url===sitemap)
  return v ? {found:true,state:String(v.Status||''),count:v.UrlCount,read:bingDate(v.LastCrawled),sent:bingDate(v.Submitted)} : {found:false}
}
const hour=3600000
function backoff(e, failures){
  if(e.retry || e.http===429) return Math.max(e.retry*1000||0,Math.min(24,2**Math.min(5,failures))*hour)
  if([400,401,403,404,422].includes(e.http)) return 12*hour
  return 0
}
const scorePath = path => /^\/(blog|games|community)\//.test(path)?3:['/','/games','/blog'].includes(path)?2:path.split('/').length>2?1:0
function rankPaths(paths, list) {
  const times = new Map(list.map(p=>[p.path,Date.parse(p.modified)||0]))
  return paths.sort((a,b)=>scorePath(b)-scorePath(a)||(times.get(b)||0)-(times.get(a)||0)||a.localeCompare(b))
}
// Serialize admin clicks, changes and scheduled runs. A stale lease expires automatically.
export async function notifySearch(env,protect,force=false,only='',channel=''){
  const tag=JSON.stringify({expires:Date.now()+150000,nonce:crypto.randomUUID()})
  const lock=await env.DB.prepare("INSERT INTO config(id,data) VALUES('seo35:lock',?) ON CONFLICT(id) DO UPDATE SET data=excluded.data WHERE json_extract(config.data,'$.expires')<=?").bind(tag,Date.now()).run()
  if(!lock.meta.changes)return {n:0,attempted:[],skipped:{queue:'正在提交，请稍后刷新'}}
  try {
    return await processSearch(env,protect,force,only,channel)
  } finally {
    await env.DB.prepare("DELETE FROM config WHERE id='seo35:lock' AND data=?").bind(tag).run()
  }
}
async function bingProbe(auth,path) {
  const v=await bingCall(auth,'GetUrlInfo',{url:origin+path})
  return {discovered:bingDate(v?.DiscoveryDate),crawl:bingDate(v?.LastCrawledDate),http:Number(v?.HttpStatus)||null}
}
// The audit never submits URLs or alters the last submission receipt.
const beijing = at => at ? new Date(at).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai'})+' 北京时间' : '暂无'
const notify = (env,kind,text) => signal(env,kind,text).catch(()=>console.error('搜索提醒写入失败',kind))
async function googleMap(g,c) {
  const v=await g(sitemapAPI(c),null,'GET')
  if(!v.path)throw Error('empty')
  return {pending:!!v.isPending,downloaded:v.lastDownloaded,submitted:v.lastSubmitted,
    errors:Number(v.errors||0),warnings:Number(v.warnings||0),urls:(v.contents||[]).reduce((n,i)=>n+Number(i.submitted||0),0)}
}
// Manual and scheduled checks share the same lease, timestamps and previous verdicts.
export async function checkGoogle(env,protect,manual=false,path='') {
  const now=Date.now(), key='seo35:googleAudit'
  const last=await read(env,key)
  if(!manual&&last.next>now)return
  if(last.retryAt>now)return {error:'Google 检查冷却至 '+beijing(last.retryAt)}
  const lock=JSON.stringify({expires:now+180000,id:crypto.randomUUID()})
  const claim=await env.DB.prepare("INSERT INTO config(id,data) VALUES('seo35:probeLock',?) ON CONFLICT(id) DO UPDATE SET data=excluded.data WHERE json_extract(config.data,'$.expires')<=?").bind(lock,now).run()
  if(!claim.meta.changes)return {error:'已有一批网址正在检查'}
  try{
    const c=await read(env,'seo35')
    if(!manual&&c.autoInspect===false)return
    const oauth=await connections(env,c)
    if(!providersFor(c,oauth).google)return {error:'请先授权 Google Search Console'}
    const site=await read(env,'site')
    const result=await read(env,'seo35:index')
    const list=pages(site,c,await communityPages(env)).filter(p=>p.index)
    const eligible=list.filter(p=>path?p.path===path:manual||!result[p.path]?.at||now-result[p.path].at>=86400000)
    const batch=eligible.sort((a,b)=>(result[a.path]?.at||0)-(result[b.path]?.at||0)||scorePath(b.path)-scorePath(a.path)).slice(0,manual?10:4)
    if(!batch.length&&manual)return {error:'没有可检查的公开页面'}
    const changes=[]
    let checked=0,gained=0,lost=0,map=last.map
    const outcome=await status(async()=>{
      const g=await googleAPI(env,c,protect)
      if(!manual&&(!map?.at||now-map.at>=12*hour)){
        map={at:now,...await status(()=>googleMap(g,c))}
        if(map.http===429||map.http===401) return map
      }
      for(const p of batch){
        const v=await g(inspect,{inspectionUrl:origin+p.path,siteUrl:c.property||origin+'/',languageCode:'zh-CN'})
        const info=v.inspectionResult?.indexStatusResult
        if(!info?.verdict)throw Error('empty')
        const prior=result[p.path]
        const item=result[p.path]={at:Date.now(),verdict:info.verdict,reason:info.coverageState,
          crawl:info.lastCrawlTime,fetch:info.pageFetchState,canonical:info.googleCanonical,
          robots:info.robotsTxtState,maps:(info.sitemap||[]).includes(sitemap)}
        checked++
        if(item.verdict==='PASS'&&prior?.verdict!=='PASS')gained++
        if(item.verdict!=='PASS'&&prior?.verdict==='PASS')lost++
        if((prior&&(prior.verdict!==item.verdict||prior.reason!==item.reason))||(!prior&&['PASS','FAIL'].includes(item.verdict))){
          changes.push([p.title,origin+p.path,(prior?.reason||prior?.verdict||'首次检查')+' → '+(item.reason||item.verdict),
            '结果 '+item.verdict+' · 取页 '+(item.fetch||'未知')+' · robots '+(item.robots||'未知'),
            '最近抓取 '+beijing(item.crawl)+' · 站点地图关联 '+(item.maps?'有':'暂未报告'),
            'Google 规范网址 '+(item.canonical||'暂无')].join('\n'))
        }
      }
      return {ok:true}
    })
    if(checked){
      await put(env,'seo35:index',result)
      const history=await read(env,'63:trend')
      const date=new Date(now+28800000).toISOString().slice(0,10)
      history[date]={total:list.length,checked:list.filter(p=>result[p.path]).length,
        indexed:list.filter(p=>result[p.path]?.verdict==='PASS').length,
        gained:(history[date]?.gained||0)+gained,lost:(history[date]?.lost||0)+lost}
      await put(env,'63:trend',Object.fromEntries(Object.entries(history).slice(-90)))
    }
    if(last.error&&!outcome.error&&checked)await notify(env,'seo','Google 巡检已恢复 · '+beijing(now)+' · 成功检查 '+checked+' 页')
    const failures=outcome.error?(last.failures||0)+1:0
    const retryAt=failures?now+Math.max(hour,backoff(outcome,failures)):0
    const next=retryAt||(manual?last.next||now:now+hour)
    await put(env,key,{at:now,next,checked,map,failures,retryAt,error:outcome.error})
    if(changes.length)await notify(env,'index','Google Search Console · '+changes.length+' 个网址状态变化\n检查时间 '+beijing(now)+'\n'+changes.join('\n\n')+'\n'+origin+'/#seo')
    if(outcome.error&&last.error!==outcome.error)await notify(env,[401,403].includes(outcome.http)?'authFail':'seo',
      'Google 网址检查未完成 · '+outcome.error+'\n本批完成 '+checked+' / '+batch.length+'，保留上次成功结果。\n下次检查 '+beijing(retryAt))
    const issue=m=>m?.error||m?.errors||m?.warnings
    if(issue(map)&&issue(map)!==issue(last.map)&&!outcome.error)await notify(env,'seo','Google 站点地图异常 · '+sitemap+'\n'+(map.error||map.errors+' 个错误，'+map.warnings+' 个警告'))
    return {...outcome,checked}
  }finally{
    await env.DB.prepare("DELETE FROM config WHERE id='seo35:probeLock' AND data=?").bind(lock).run()
  }
}

async function pollBing(env,protect){
  const last=await read(env,'seo35:bingAudit')
  const now=Date.now()
  if(last.next>now)return
  const c=await read(env,'seo35'),oauth=await connections(env,c)
  if(!(c.bingKey||oauth.bing.connected)||oauth.bing.issue)return
  const auth=await status(()=>bingCredentials(env,c,oauth,protect))
  const site=await read(env,'site')
  const list=pages(site,c,await communityPages(env)).filter(v=>v.index&&v.map)
  const info={},paths=rankPaths(list.map(v=>v.path),list)
  for(const k of paths)if(last.info?.[k])info[k]=last.info[k]
  const map=auth.error?auth:await status(()=>bingMap(auth))
  let delay=Math.max(hour,backoff(map,1))
  const changes=[]
  const issue=map.error||(/fail|error/i.test(map.state)?map.state:'')
  if(issue&&issue!==last.issue)changes.push('Bing 地图异常 · '+sitemap+' · '+issue)
  if(!map.error){
    const batch=paths.filter(k=>!info[k]||info[k].error||info[k].at<=now-86400000)
      .sort((a,b)=>(info[a]?.at||0)-(info[b]?.at||0)).slice(0,4)
    for(const k of batch){
      const result=await status(()=>bingProbe(auth,k))
      const prev=info[k]
      info[k]=result.error?{...prev,at:now,...result}:{at:now,...result}
      if(result.error&&prev?.error!==result.error)changes.push(origin+k+' · '+result.error)
      else if(result.http>=400&&prev?.http!==result.http)changes.push(origin+k+' · HTTP '+result.http+' · 抓取 '+beijing(result.crawl))
      else if(!prev?.crawl&&result.crawl)changes.push(origin+k+' · 首次观测到抓取 '+beijing(result.crawl))
      if(result.error){
        delay=Math.max(delay,backoff(result,1))
        break
      }
    }
  }
  await put(env,'seo35:bingAudit',{at:now,next:now+delay,map,info,issue})
  if(!issue&&last.issue)changes.push('Bing 站点地图已恢复')
  if(changes.length)await notify(env,'seo','Bing 抓取与地图变化 · '+beijing(now)+'\n'+changes.join('\n')+'\n下次检查 '+beijing(now+delay)+'。抓取记录不代表已收录。')
}
export async function drainSearch(env,protect){
  const next=await read(env,'seo35:next')
  const gate=await read(env,'gate40')
  if(gate.live&&(!gate.start||gate.start<=Date.now())&&(!gate.end||gate.end>Date.now()))return
  if((await read(env,'site')).maintenance)return
  // Complete any OAuth token refresh before launching the two independent audits.
  if(!next.at || next.at<=Date.now())await notifySearch(env,protect)
  await Promise.all([pollBing(env,protect),checkGoogle(env,protect)])
}
async function processSearch(env, protect, force = false, only = '', channel = '') {
  const c = await read(env, 'seo35'),
    site = await read(env, 'site'),
    old = await read(env, 'seo35:last')
  const gate=await read(env,'gate40')
  if(site.maintenance||(gate.live&&(!gate.start||gate.start<=Date.now())&&(!gate.end||gate.end>Date.now())))return {n:0,attempted:[],skipped:{queue:'维护中，暂停提交'}}
  const list=pages(site,c,await communityPages(env)).filter(p=>p.index)
  const current=Object.fromEntries(list.map(p=>[p.path,JSON.stringify([p.updated,p.title,p.desc,p.settings,p.body,p.help])
    .split('').reduce((n,v)=>(Math.imul(31,n)+v.charCodeAt(0))|0,0)]))
  const mapped=Object.fromEntries(list.filter(p=>p.map).map(p=>[p.path,current[p.path]]))
  const oauth=await connections(env,c),enabled=providersFor(c,oauth)
  const accepted={...old.accepted},delta={},retryAt={...old.retryAt},skipped={},at=Date.now()
  const providers=Object.keys(enabled)
  const direct=Object.fromEntries(list.filter(p=>p.map && scorePath(p.path)>0).map(p=>[p.path,current[p.path]]))
  const failures={...old.failures}, pending={...old.pending}
  const targets={google:mapped,bing:mapped,indexNow:current,baidu:current,bingUrls:direct}
  let bingAuth
  const bing=()=>bingAuth??=bingCredentials(env,c,oauth,protect)
  const countPending=(k)=>Object.keys(targets[k]).filter(path=>targets[k][path]!==accepted[k]?.[path]).length+
    (k==='indexNow'?Object.keys(accepted[k]||{}).filter(path=>!(path in current)).length:0)
  for(const k of providers){
    if(!enabled[k]||(channel&&channel!==k))continue
    if(oauth[k==='bingUrls'?'bing':k]?.issue){skipped[k]='请重新授权';continue}
    const target=targets[k], feed=k==='google'||k==='bing'
    const previous=accepted[k]||(!old.accepted&&old[k]&&!old[k]?.error?old.hashes:null)||{}
    accepted[k]={...previous}
    if(k==='bingUrls'||k==='baidu')for(const path in previous)if(!(path in target))delete accepted[k][path]
    if(only&&!Object.hasOwn(target,only)){skipped[k]='未列入该渠道';continue}
    if(retryAt[k]>at&&!(force&&old[k]?.http&&[400,401,403,404,422].includes(old[k].http))){skipped[k]='冷却中';continue}
    const resend=force&&(feed||!!only)
    const paths=[...new Set([...Object.keys(target),...Object.keys(accepted[k])])].filter(path=>
      (!only||path===only)&&(resend||target[path]!==previous[path]))
    if(!paths.length&&force)skipped[k]='没有新变更'
    delta[k]=rankPaths(paths,list)
    if(k==='indexNow') {
      const streak=failures[k]??(old.receipts?.[k]?.result?.includes('429')?1:0)
      delta[k]=delta[k].slice(0,streak>=2?1:streak?3:32)
    }
  }
  const changed=[...new Set(Object.values(delta).flat())]
  if(!changed.length){
    const future=providers.filter(k=>enabled[k]&&retryAt[k]>at).map(k=>retryAt[k])
    if(!channel&&!only)await put(env,'seo35:next',{at:Math.min(at+hour,...future)})
    return {...old,n:0,skipped,attempted:[]}
  }
  const report={at,n:changed.length,accepted,log:old.log||[],retryAt,failures,pending,quota:old.quota}
  for(const k of providers)if(old[k])report[k]=old[k]
  if(delta.bingUrls?.length){
    report.bingUrls=await status(async()=>{
      const auth=await bing()
      const quota=report.quota=await quotaFor(auth)
      if(!quota.available){
        const err=new Error('HTTP 429 · Bing 网址提交配额已用完')
        err.retry=6*3600
        throw err
      }
      delta.bingUrls=delta.bingUrls.slice(0,Math.min(failures.bingUrls?5:10,quota.available))
      await bingCall(auth,'SubmitUrlBatch',{urlList:delta.bingUrls.map(path=>origin+path)})
      return '已提交 '+delta.bingUrls.length+' 个网址'
    })
  }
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
      await bingCall(await bing(),'SubmitFeed',{feedUrl:sitemap})
      return '已提交站点地图'
    })
  if(delta.google?.length)
    report.google=await status(async()=>{
      const g=await googleAPI(env,c,protect)
      await g(sitemapAPI(c),null,'PUT')
      return '已提交站点地图'
    })
  if(delta.bing?.length&&!report.bing.error)
    report.mapBing={at,...await status(async()=>bingMap(await bing()))}
  else if(old.mapBing)report.mapBing=old.mapBing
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
      failures[k]=0
      if(feed)accepted[k]={...mapped}
      else for(const path of delta[k]){
        if(Object.hasOwn(current,path))accepted[k][path]=current[path]
        else delete accepted[k][path]
      }
    }
    if(report[k].error){
      failures[k]=(failures[k]??(old.receipts?.[k]?.result?.includes('429')?1:0))+1
      const delay=k==='indexNow'&&report[k].http===429&&failures[k]>=5
        ?Math.max(48*hour,backoff(report[k],failures[k])):backoff(report[k],failures[k])
      if(delay)retryAt[k]=at+delay
      else if(k!=='baidu')retryAt[k]=at+Math.min(hour,15*60000*failures[k])
    }
    pending[k]=countPending(k)
    if(pending[k]&&!report[k].error&&!only&&!feed)retryAt[k]=at+15*60000
    report.log.unshift({at:report.at,k,n:feed?Object.keys(mapped).length:delta[k].length,path:feed?'/sitemap.xml':only,result:report[k].error||String(report[k]),failed:!!report[k].error})
  }
  report.receipts={...old.receipts}
  for(const k of providers){
    const rec=report.log.find(r=>r.k===k)
    if(rec)report.receipts[k]=rec
  }
  report.log=report.log.slice(0,64)
  report.n=new Set(Object.values(delta).flat()).size
  await put(env, 'seo35:last', report)
  const due=providers.filter(k=>enabled[k]&&pending[k]>0).map(k=>Math.max(at+15*60000,retryAt[k]||0))
  await put(env,'seo35:next',{at:Math.min(at+hour,...due)})
  const attempted=providers.filter(k=>delta[k]?.length)
  const updates=attempted.filter(k=>!report[k].error||report[k].error!==old[k]?.error||failures[k]===5)
  if(updates.length)await notify(env,'seo','搜索提交回执 · '+beijing(at)+'\n'+updates.map(k=>{
    const receipt=report.receipts[k]
    return k+(old[k]?.error&&!receipt.failed?' 已恢复':'')+' · '+receipt.result+' · 本批 '+receipt.n+' 页 · 待处理 '+pending[k]+' 页'+
      (retryAt[k]?' · 预计重试 '+beijing(retryAt[k]):'')+'\n'+(receipt.path||delta[k].slice(0,10).join('、'))
  }).join('\n')+'\n'+origin+'/#seo')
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
    if (p.k.startsWith('item/') && p.body.length+p.help.length < 40 && !p.cover)
      issues.push('正文较少')
    if (p.body.length > 80 && list.some((q) => q !== p && p.body === q.body))
      issues.push('正文重复')
    if(p.k.startsWith('item/')&&!p.cover)issues.push('可补充作品封面')
    if(p.k.startsWith('item/')&&p.body.length<80)issues.push('建议补充实测步骤或作品说明')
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
    list = pages(site, c, await communityPages(env))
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
    list = pages(site, c, await communityPages(env))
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
      trend:await read(env,'63:trend'),
      bots:await all("SELECT substr(id,8) name,json_extract(data,'$.at') at FROM config WHERE id GLOB '63:bot:*' ORDER BY at DESC LIMIT 1200"),
      googleAudit:await read(env,'seo35:googleAudit'),
      bingAudit:await read(env,'seo35:bingAudit'),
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
  if(d.op==='bingStatus'||d.op==='bingProbe'){
    const oauth=await connections(env,c)
    check(oauth.bing.connected||c.bingKey,'请先连接 Bing 站长账号')
    if(d.op==='bingProbe')check(list.some(p=>p.index&&p.path===d.path),'仅可检查本站公开网址')
    return json(await status(async()=>{
      const auth=await bingCredentials(env,c,oauth,protect)
      if(d.op==='bingStatus'){
        const [map,quota]=await Promise.all([status(()=>bingMap(auth)),status(()=>quotaFor(auth))])
        return {map,quota}
      }
      return bingProbe(auth,d.path)
    }))
  }
  if(d.op==='mapStatus')return json(await status(async()=>googleMap(await googleAPI(env,c,protect),c)))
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
    if(d.path)check(list.some(p=>p.index&&p.path===d.path),'请选择允许收录的页面')
    const outcome=await checkGoogle(env,protect,true,d.path)
    return json(outcome,outcome.error?400:200)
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
    if('autoInspect' in d)c.autoInspect=!!d.autoInspect
    c.bingUrls = !!d.bingUrls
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
  await notifySearch(env, protect)
}
