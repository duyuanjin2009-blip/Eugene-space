import { origin, read, put } from './discover.js'
import { sendMail, mailValid } from './mail.js'
const bing = 'https://www.bing.com/webmasters/oauth/'
export const bingAPI = 'https://www.bing.com/webmaster/api.svc/json/'
const platforms = {
  google: {
    auth: 'https://accounts.google.com/o/oauth2/v2/auth',
    token: 'https://oauth2.googleapis.com/token',
    sites: 'https://www.googleapis.com/webmasters/v3/sites',
    scope: 'https://www.googleapis.com/auth/webmasters',
  },
  bing: {
    auth: bing + 'authorize',
    token: bing + 'token',
    sites: bingAPI + 'GetUserSites',
    scope: 'webmaster.manage',
  },
}
function client(c, k) {
  return k === 'google'
    ? [c.clientId, c.clientSecret]
    : [c.bingId, c.bingSecret]
}
const callback = (k) => origin + '/api/webmaster/' + k
const key = (k) => 'webmaster:' + k
const db = (env, s, ...v) => env.DB.prepare(s).bind(...v)
export async function connections(env, c) {
  const result = {}
  for (const k of Object.keys(platforms)) {
    const [id, secret] = client(c, k),
      a = await read(env, key(k))
    result[k] = {
      callback: callback(k),
      configured: !!(id && secret),
      connected: !!a.refresh && !!secret && a.client === id,
      site: a.site,
      expires: a.expires,
      issue: a.issue,
    }
  }
  return result
}
export function landing() {
  return new Response(
    `<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>站长授权</title><body><p>正在完成站长授权…</p><a href="/#seo">返回搜索管理中心</a><script>
const q=new URLSearchParams(location.search),provider=location.pathname.split('/').pop()
history.replaceState(null,'',location.pathname)
async function finish(){
 if(q.has('error')||!q.get('code'))throw Error('授权已取消，请返回重新连接。')
 const r=await fetch('/api/webmaster',{method:'POST',headers:{'Content-Type':'application/json','X-Space':'1'},body:JSON.stringify({op:'finish',provider,code:q.get('code'),state:q.get('state')})})
 const data=await r.json()
 if(!r.ok||!data.ok)throw Error(data.error||'授权失败，请重新登录管理后台。')
 location.replace('/#seo')
}
finish().catch(e=>document.querySelector('p').textContent=e.message)
</script></body></html>`,
    {
      headers: {
        'Content-Type': 'text/html;charset=utf-8',
        'Cache-Control': 'no-store',
        'Referrer-Policy': 'no-referrer',
        'X-Robots-Tag': 'noindex',
        'Content-Security-Policy':
          "default-src 'none'; connect-src 'self'; script-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'",
      },
    },
  )
}
async function exchange(env, c, k, protect, params) {
  const [client_id, secret] = client(c, k)
  const r = await fetch(platforms[k].token, {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
    body: new URLSearchParams({
      client_id,
      client_secret: await protect(env, secret, true),
      ...params,
    }),
  })
  const t = await r.json()
  if (!r.ok || !t.access_token)
    throw Error(
      ['invalid_client', 'invalid_grant'].includes(t.error)
        ? 'expired'
        : 'exchange',
    )
  return {
    client: client_id,
    access: await protect(env, t.access_token),
    refresh: t.refresh_token ? await protect(env, t.refresh_token) : null,
    expires: Date.now() + Math.max(60, Number(t.expires_in) || 3600) * 1000,
  }
}
export async function bearer(env, c, k, protect) {
  const id = key(k),
    row = await db(env, 'SELECT data,rev FROM config WHERE id=?', id).first()
  if (!row) return null
  const a = JSON.parse(row.data)
  if (a.client !== client(c, k)[0]) return null
  if (a.issue) throw Error('expired')
  if (a.expires > Date.now() + 120000) return protect(env, a.access, true)
  const save = (data) =>
    db(
      env,
      'UPDATE config SET data=?,rev=rev+1 WHERE id=? AND rev=?',
      JSON.stringify(data),
      id,
      row.rev,
    ).run()
  try {
    const t = await exchange(env, c, k, protect, {
      grant_type: 'refresh_token',
      refresh_token: await protect(env, a.refresh, true),
    })
    const result = await save({ ...a, ...t, refresh: t.refresh || a.refresh })
    if (!result.meta.changes) throw Error('changed')
    return protect(env, t.access, true)
  } catch (e) {
    if (
      e.message === 'expired' &&
      (await save({ ...a, issue: '授权失效，请重新连接' })).meta.changes &&
      mailValid(c.weekly)
    ) {
      const cfg = await read(env, 'service33')
      if (cfg.primary)
        await sendMail(
          {
            env,
            protect,
            uuid: () => crypto.randomUUID(),
            run: (s, ...v) => db(env, s, ...v).run(),
            inc: async () => {},
          },
          cfg,
          c.weekly,
          'notice',
          '',
          {
            title: '站长授权需要更新',
            body: k + ' 授权已失效，请登录 Eugene Space 搜索管理中心重新连接。',
          },
        )
    }
    throw e
  }
}
export async function webmaster({
  env,
  req,
  session,
  isAdmin,
  check,
  json,
  parse,
  protect,
  onConnected,
}) {
  check(await isAdmin(), '请先登录管理后台', 401)
  const d = await parse(req, 12000),
    k = d.provider
  check(Object.hasOwn(platforms, k), '未知平台')
  const c = await read(env, 'seo35'),
    [client_id, secret] = client(c, k),
    id = 'oauth35:' + session + ':' + k
  if (d.op === 'disconnect') {
    await db(env, 'DELETE FROM config WHERE id IN (?,?)', key(k), id).run()
    return json({ ok: true })
  }
  check(client_id && secret, '请先保存平台应用 ID 与密钥')
  const redirect_uri = callback(k)
  if (d.op === 'start') {
    const state = crypto.randomUUID() + crypto.randomUUID()
    await put(env, id, { state, client_id, expires: Date.now() + 600000 })
    const args = new URLSearchParams({
      client_id,
      redirect_uri,
      response_type: 'code',
      scope: platforms[k].scope,
      state,
    })
    if (k === 'google') {
      args.set('access_type', 'offline')
      args.set('prompt', 'consent')
    }
    return json({ url: platforms[k].auth + '?' + args })
  }
  check(
    d.op === 'finish' &&
      typeof d.state === 'string' &&
      typeof d.code === 'string',
    '回调参数不完整',
  )
  const row = await db(
    env,
    "DELETE FROM config WHERE id=? AND data->>'$.state'=? AND data->>'$.client_id'=? AND data->>'$.expires'>? RETURNING id",
    id,
    d.state,
    client_id,
    Date.now(),
  ).first()
  check(row, '本次授权已失效，请重新发起')
  let t, sites
  try {
    t = await exchange(env, c, k, protect, {
      code: d.code,
      redirect_uri,
      grant_type: 'authorization_code',
    })
    const r = await fetch(platforms[k].sites, {
      headers: {
        Authorization: 'Bearer ' + (await protect(env, t.access, true)),
      },
      redirect: 'error',
      signal: AbortSignal.timeout(12000),
    })
    if (!r.ok) throw Error()
    const v = await r.json()
    sites =
      k === 'google'
        ? (v.siteEntry || [])
            .filter((s) =>
              ['siteOwner', 'siteFullUser'].includes(s.permissionLevel),
            )
            .map((s) => s.siteUrl)
        : (v.d || []).filter((s) => s.IsVerified).map((s) => s.Url)
  } catch {
    check(
      false,
      '授权交换或站点列表读取失败，请检查应用凭据、回调地址与权限。',
      400,
    )
  }
  const site =
    sites.find((s) => s === 'sc-domain:' + new URL(origin).hostname) ||
    sites.find((s) => s === origin + '/' || s === origin)
  check(site, '账号中未找到本域名的已验证且有管理权限的站点')
  check(t.refresh, '未取得刷新令牌，请在平台取消旧授权后重新连接')
  await put(env, key(k), { ...t, site })
  onConnected()
  return json({ ok: true })
}
