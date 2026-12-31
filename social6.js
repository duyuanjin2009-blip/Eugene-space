import { sendOrVerify, normalizePhone } from './sms6.js'
import { protect } from './seal.js'
const targets = {
  github: [
    'https://github.com/login/oauth/authorize',
    'https://github.com/login/oauth/access_token',
    'read:user',
  ],
  qq: [
    'https://graph.qq.com/oauth2.0/authorize',
    'https://graph.qq.com/oauth2.0/token',
    'get_user_info',
  ],
  wechat: [
    'https://open.weixin.qq.com/connect/qrconnect',
    'https://api.weixin.qq.com/sns/oauth2/access_token',
    'snsapi_login',
  ],
}
export async function connect6(x) {
  const {
    req,
    accounts,
    uid,
    post,
    d,
    c,
    action,
    check,
    json,
    get,
    put,
    run,
    all,
    one,
    now,
    hash,
    env,
    uuid,
    log,
    allow,
    throttle,
    clean,
    q,
  } = x
  const origin = new URL(req.url).origin,
    redirect = origin + '/api/v6/auth/return'
  const cookie = '__Host-identity6',
    token =
      req.headers
        .get('Cookie')
        ?.match(/(?:^|; *)__Host-identity6=([a-f0-9-]{36})/)?.[1] || ''
  const headers = (raw) => ({
    'Set-Cookie':
      cookie +
      '=' +
      raw +
      '; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=600',
  })
  const index = (raw) => 'six:proof:' + raw
  const current = token ? (await get(index(token))).data : null
  const valid = current && current.until > now
  if (action === 'links') {
    const bound = uid
      ? (
          await all(
            "SELECT json_extract(data,'$.provider') provider FROM config WHERE id GLOB 'six:identity:*' AND json_extract(data,'$.uid')=?",
            uid,
          )
        ).map((v) => v.provider)
      : []
    return json({
      bound,
      ready: !!(valid && current.key && !current.uid),
      options: await accounts.publicConfig(),
    })
  }
  if (action === 'return' && !post) {
    const success =
      valid &&
      current.state &&
      current.state === q.get('state') &&
      q.get('code')
    if (success)
      await run(
        "UPDATE config SET data=json_set(data,'$.code',?) WHERE id=? AND json_extract(data,'$.code') IS NULL",
        clean(q.get('code'), 1024),
        index(token),
      )
    return new Response(null, {
      status: 303,
      headers: {
        Location: origin + '/#six/' + (success ? 'finish' : 'cancel'),
        'Referrer-Policy': 'no-referrer',
        'Cache-Control': 'no-store',
      },
    })
  }
  check(post, '请求不正确', 405)
  await throttle('sixAuth', 12)
  const provider = ['finish', 'join'].includes(action)
    ? current?.provider
    : d.provider
  check(
    ['github', 'qq', 'wechat', 'sms'].includes(provider),
    '授权已过期，请重新开始',
  )
  if (action === 'unlink') {
    check(uid, '请先登录', 401)
    await run(
      "DELETE FROM config WHERE id GLOB 'six:identity:*' AND json_extract(data,'$.uid')=? AND json_extract(data,'$.provider')=?",
      uid,
      provider,
    )
    log('解除绑定 ' + provider, 'bind')
    return json({ ok: true })
  }
  const cfg = c[provider]
  check(cfg?.enabled && allow('social'), '服务未开放', 403)
  const issue = async (data) => {
    const raw = uuid()
    await put(index(raw), {
      until: now + 600000,
      provider,
      uid: uid || '',
      ...data,
    })
    return headers(raw)
  }
  const consume = async () => {
    check(
      valid &&
        current.uid === (uid || '') &&
        (await run('DELETE FROM config WHERE id=?', index(token))).meta.changes,
      '授权失效或当前账号已切换，请重试',
      403,
    )
  }
  if (action === 'join') {
    check(valid && current.key && !uid, '请重新授权', 403)
    await consume()
    return accounts.enroll(
      { ...d, name: d.name || '会员' + uuid().slice(0, 10) },
      current,
    )
  }
  if (action === 'start') {
    check(provider !== 'sms', '请选择授权方式')
    if (!uid) await accounts.guard('login', d)
    const state = uuid().replaceAll('-', ''),
      [url, , scope] = targets[provider]
    const params = new URLSearchParams({
      [provider === 'wechat' ? 'appid' : 'client_id']: cfg.app,
      scope,
      state,
      redirect_uri: redirect,
      response_type: 'code',
    })
    return json(
      {
        url:
          url +
          '?' +
          params +
          (provider === 'wechat' ? '#wechat_redirect' : ''),
      },
      200,
      await issue({ state }),
    )
  }
  const secret =
    provider === 'sms' ? null : await protect(env, cfg.secret, true)
  const call = async (url, opts = {}) => {
    const response = await fetch(url, {
      redirect: 'error',
      signal: AbortSignal.timeout(12000),
      ...opts,
    })
    check(response.ok, '服务暂不可用或验证码错误，请检查服务设置', 400)
    return response.json()
  }
  let sub
  if (provider === 'sms') {
    const phone = normalizePhone(d.phone, d.country, check)
    check(
      /^\+[1-9]\d{6,14}$/.test(phone) &&
        ((cfg.gateway && cfg.gateway !== 'twilio') ||
          /^VA[a-z0-9]+$/i.test(cfg.service)),
      '请输入带国家区号的手机号并检查 Verify 服务',
    )
    const send = action === 'send',
      number = await hash(env.PEPPER + phone)
    check(send || action === 'verify', '验证码请求无效')
    const code = String(d.otp || '').trim()
    const uni = cfg.gateway === 'unimatrix'
    const intent = uid ? 'bind' : 'login'
    if (send) {
      check(
        !uni || !phone.startsWith('+86') || cfg.unimatrix.signature,
        '站点尚未设置中国大陆短信签名',
      )
      await accounts.guard('send', d)
      await throttle('sms6', 3, 900000)
      const today = Math.floor((now + 28800000) / 86400000)
      for (const [k, cap] of [
        ['sms6:' + today, c.smsQuota],
        ['sms6:' + number + today, 4],
      ]) {
        check(
          cap &&
            (await one(
              'INSERT INTO limits VALUES(?,1,?) ON CONFLICT(id) DO UPDATE SET n=n+1 WHERE n<? RETURNING n',
              k,
              now + 172800000,
              cap,
            )),
          '短信额度已用完',
          429,
        )
      }
    } else
      check(
        valid &&
          current.provider === 'sms' &&
          current.number === number &&
          current.uid === (uid || '') &&
          current.gatewayRev === cfg.changed,
        '请先获取验证码',
      )
    if (!send) {
      check(
        uni
          ? /^\d{4,8}$/.test(code) && code.length === cfg.unimatrix.digits
          : /^[a-zA-Z0-9]{4,10}$/.test(code),
        '请检查验证码位数',
      )
      await throttle('verify6:' + token, 5, 600000)
    }
    const requestId = await sendOrVerify(
      x,
      cfg,
      phone,
      send,
      code,
      intent,
      current?.requestId,
    )
    if (send)
      return json(
        { sent: true, phone, digits: uni ? cfg.unimatrix.digits : undefined },
        200,
        await issue({
          number,
          requestId,
          gatewayRev: cfg.changed,
          until: now + (uni ? 300000 : 600000),
        }),
      )
    await consume()
    sub = number
  } else {
    check(action === 'finish' && valid && current.code, '请重新授权')
    await consume()
    const [, url] = targets[provider],
      wechat = provider === 'wechat'
    const params = new URLSearchParams({
      [wechat ? 'appid' : 'client_id']: cfg.app,
      [wechat ? 'secret' : 'client_secret']: secret,
      code: current.code,
      grant_type: 'authorization_code',
      redirect_uri: redirect,
    })
    if (provider === 'qq') params.set('fmt', 'json')
    const a =
      provider === 'github'
        ? await call(url, {
            method: 'POST',
            headers: { Accept: 'application/json' },
            body: params,
          })
        : await call(url + '?' + params)
    check(a.access_token, '平台授权未成功，请重试')
    if (provider === 'github')
      sub = (
        await call('https://api.github.com/user', {
          headers: {
            Authorization: 'Bearer ' + a.access_token,
            'User-Agent': 'Eugene-Space',
          },
        })
      ).id
    else if (wechat) sub = a.openid
    else {
      const result = await call(
        'https://graph.qq.com/oauth2.0/me?fmt=json&access_token=' +
          encodeURIComponent(a.access_token),
      )
      check(String(result.client_id) === cfg.app, '应用不匹配')
      sub = result.openid
    }
  }
  check(sub, '无法确认平台身份')
  const key =
      'six:identity:' +
      provider +
      ':' +
      (await hash(env.PEPPER + provider + sub)),
    old = (await get(key)).data
  if (uid) {
    check(!old || old.uid === uid, '已绑定其他账号', 409)
    if (!old) await put(key, { uid, provider, created: now })
    log('绑定 ' + provider, 'bind')
    return json({ linked: true })
  }
  if (old) return accounts.external(old.uid, provider)
  return json({ join: true }, 200, await issue({ key }))
}
