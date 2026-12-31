import { parsePhoneNumberFromString } from 'libphonenumber-js/min'
import { protect } from './seal.js'

// Old records have only the three Twilio fields. Each provider retains its own keys.
export function normalizePhone(value, country, check) {
  const text = String(value || '')
    .normalize('NFKC')
    .trim()
    .replace(/^00/, '+')
  check(text.length <= 60 && /^\+?[0-9 ().-]+$/.test(text), '请检查手机号格式')
  const p = parsePhoneNumberFromString(text, {
    defaultCountry: country,
    extract: false,
  })
  check(
    p?.isPossible() && /^\+[1-9]\d{6,14}$/.test(p.number),
    '请检查国家或地区与手机号',
  )
  return p.number
}
export function smsStatus(c = {}) {
  const { id, key, ...options } = c.unimatrix || {}
  return {
    app: c.app,
    service: c.service,
    secret: !!c.secret,
    enabled: !!c.enabled,
    gateway: c.gateway || 'twilio',
    vonage: {
      app: c.vonage?.app,
      brand: c.vonage?.brand,
      hasKey: !!c.vonage?.key,
    },
    relay: { endpoint: c.relay?.endpoint, hasKey: !!c.relay?.key },
    unimatrix: { ...options, hasId: !!id, hasKey: !!key },
  }
}
export async function saveSMS(x, previous = {}, d) {
  const { check, clean, env, uuid } = x
  const gateway = d.gateway || previous.gateway || 'twilio'
  check(
    ['twilio', 'unimatrix', 'vonage', 'relay'].includes(gateway),
    '请选择短信服务',
  )
  const next = { ...previous, gateway, enabled: !!d.enabled, changed: uuid() }
  if (gateway === 'twilio') {
    next.app = clean(d.app ?? previous.app, 160)
    next.service = clean(d.service ?? previous.service, 80)
    if (d.secret) next.secret = await protect(env, clean(d.secret, 500))
    check(
      !next.enabled ||
        (next.app && next.secret && /^VA[a-z0-9]+$/i.test(next.service)),
      '请填写完整的 Twilio Verify 配置',
    )
  } else if (gateway === 'vonage') {
    const v = {
      ...previous.vonage,
      app: clean(d.vonageApp, 100),
      brand: clean(d.brand, 18),
    }
    if (d.vonageKey) v.key = await protect(env, clean(d.vonageKey, 500))
    check(
      !next.enabled || (v.app && v.key && v.brand),
      '请填写 Vonage API Key、Secret 和品牌名',
    )
    next.vonage = v
  } else if (gateway === 'relay') {
    const endpoint = String(d.endpoint || '').trim()
    const v = { ...previous.relay, endpoint }
    if (endpoint !== previous.relay?.endpoint) delete v.key
    if (endpoint) {
      let url
      try {
        url = new URL(endpoint)
      } catch {}
      const hosts = String(env.SMS_GATEWAY_HOSTS || '')
        .split(',')
        .map((v) => v.trim().toLowerCase())
      check(
        url &&
          url.protocol === 'https:' &&
          !url.username &&
          !url.password &&
          !url.port &&
          !url.search &&
          !url.hash &&
          (url.hostname.endsWith('.workers.dev') ||
            hosts.includes(url.hostname)),
        '请使用自己的 HTTPS workers.dev 网关，或将域名列入 SMS_GATEWAY_HOSTS',
      )
    }
    if (d.relayKey) v.key = await protect(env, clean(d.relayKey, 500))
    check(
      !next.enabled || (endpoint && v.key),
      '请配置网关和独立令牌，更改地址后需重新填写令牌',
    )
    next.relay = v
  } else {
    const u = { ...previous.unimatrix }
    if (d.accessId?.trim()) {
      const id = d.accessId.trim()
      check(/^[a-zA-Z0-9_-]{6,160}$/.test(id), 'AccessKey ID 格式不正确')
      u.id = await protect(env, id)
      delete u.key
    }
    if (d.accessSecret?.trim())
      u.key = await protect(env, clean(d.accessSecret, 500))
    u.signed = d.auth === 'hmac'
    u.region = d.region === 'global' ? 'global' : 'cn'
    u.digits = Number(d.digits || 6)
    u.signature = clean(d.signature || '', 64)
    check(
      !u.signature ||
        (Array.from(u.signature).length >= 2 &&
          Array.from(u.signature).length <= 16),
      '短信签名需为 2 至 16 个字符',
    )
    check(
      Number.isInteger(u.digits) && u.digits >= 4 && u.digits <= 8,
      '验证码位数为 4 至 8',
    )
    check(
      !next.enabled || (u.id && (!u.signed || u.key)),
      '请填写 AccessKey ID，HMAC 模式还需对应的 Secret',
    )
    next.unimatrix = u
  }
  return next
}
export async function sendOrVerify(
  x,
  cfg,
  phone,
  send,
  code,
  intent,
  requestId,
) {
  const { check, env, uuid } = x
  let result
  const uni = cfg.gateway === 'unimatrix'
  if (cfg.gateway === 'vonage' || cfg.gateway === 'relay') {
    const vonage = cfg.gateway === 'vonage'
    const settings = cfg[cfg.gateway]
    const key = await protect(env, settings.key, true)
    const ref = /^[a-zA-Z0-9_-]{1,128}$/
    if (!send) check(ref.test(requestId || ''), '请重新获取验证码')
    if (vonage) {
      const url = 'https://api.nexmo.com/v2/verify/' + (send ? '' : requestId)
      result = await post(url, {
        headers: {
          Authorization: 'Basic ' + btoa(settings.app + ':' + key),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(
          send
            ? {
                brand: settings.brand,
                code_length: 6,
                workflow: [{ channel: 'sms', to: phone.slice(1) }],
              }
            : { code },
        ),
      })
      check(
        send
          ? ref.test(result?.request_id || '')
          : result?.status === 'completed',
        'Vonage 短信发送或验证失败',
      )
      return result.request_id
    }
    result = await post(settings.endpoint, {
      headers: {
        Authorization: 'Bearer ' + key,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        action: send ? 'send' : 'verify',
        to: phone,
        intent,
        ...(send ? {} : { requestId, code }),
      }),
    })
    check(
      result?.ok === true &&
        (send
          ? ref.test(result.requestId || '')
          : result.valid === true && result.requestId === requestId),
      '短信网关未确认，请检查验证码或网关设置',
    )
    return result.requestId
  }
  if (uni) {
    const u = cfg.unimatrix
    const params = new URLSearchParams({
      accessKeyId: await protect(env, u.id, true),
      action: send ? 'otp.send' : 'otp.verify',
    })
    if (u.signed) {
      params.set('algorithm', 'hmac-sha256')
      params.set('nonce', uuid().replaceAll('-', ''))
      params.set('timestamp', String(Date.now()))
      params.sort()
      const enc = new TextEncoder()
      const key = await crypto.subtle.importKey(
        'raw',
        enc.encode(await protect(env, u.key, true)),
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['sign'],
      )
      const mac = await crypto.subtle.sign(
        'HMAC',
        key,
        enc.encode(params.toString()),
      )
      params.set('signature', btoa(String.fromCharCode(...new Uint8Array(mac))))
    }
    const payload = {
      to: phone,
      intent,
      ...(send ? { digits: u.digits, channel: 'sms' } : { code, ttl: 300 }),
    }
    if (send && u.signature) payload.signature = u.signature
    const origin =
      u.region === 'global'
        ? 'https://api.unimtx.com'
        : 'https://api-cn.unimtx.com'
    result = await post(origin + '/?' + params, {
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    check(
      result?.code === '0' &&
        result.data?.to === phone &&
        (send ? !!result.data.id : result.data.valid === true),
      send ? '短信发送失败，请检查签名、凭证和服务额度' : '验证码错误或已失效',
    )
  } else {
    const token = await protect(env, cfg.secret, true)
    result = await post(
      'https://verify.twilio.com/v2/Services/' +
        cfg.service +
        (send ? '/Verifications' : '/VerificationCheck'),
      {
        headers: { Authorization: 'Basic ' + btoa(cfg.app + ':' + token) },
        body: new URLSearchParams({
          To: phone,
          ...(send ? { Channel: 'sms' } : { Code: code }),
        }),
      },
    )
    check(
      result?.status === (send ? 'pending' : 'approved'),
      send ? '请检查 Twilio 配置与额度' : '验证码错误或已失效',
    )
  }
  async function post(url, opts) {
    try {
      const res = await fetch(url, {
        ...opts,
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(12000),
      })
      if (res.ok) return await res.json()
      await res.body?.cancel()
    } catch {}
    // Never copy the provider URL, response body or phone number to diagnostics.
    return null
  }
}
