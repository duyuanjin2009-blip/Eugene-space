import { letter } from './public/letter.js'
// Outbound mail is configured by a signed-in owner. No arbitrary mail endpoint is exposed to visitors.
export const templates = {
  signup: [
    '注册验证码',
    '你的注册验证码为 {{code}}，{{minutes}} 分钟内有效。请勿向他人透露。',
  ],
  signin: [
    '登录验证码',
    '本次登录验证码为 {{code}}，{{minutes}} 分钟内有效。如非本人操作，请忽略此邮件。',
  ],
  reset: ['找回密码', '重设密码的验证码为 {{code}}，{{minutes}} 分钟内有效。'],
  bind: [
    '绑定或更换邮箱',
    '验证新邮箱的验证码为 {{code}}，{{minutes}} 分钟内有效。',
  ],
  welcome: [
    '欢迎加入',
    '欢迎加入 Eugene Space！你可以在个人中心管理账户和登录设备。',
  ],
  login: [
    '新设备登录提醒',
    '你的账号刚刚在一台新设备上登录。如非本人，请及时改密并退出其他设备。',
  ],
  ban: ['账号状态变更', '账号已暂停使用。如有疑问，请联系站长。'],
  notice: ['站点通知', '你有一条新通知，请登录个人中心查看。'],
  test: ['邮件服务测试', '这是一封配置测试邮件。'],
}
export const mailValid = (s) =>
  typeof s === 'string' &&
  s.length <= 254 &&
  /^[a-z0-9_+.-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(s)
const hostOk = (h) =>
  /^[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}$/i.test(h) &&
  !/\.(internal|local|localhost|arpa|test|onion)$/i.test(h)
const base64 = (t) =>
  btoa(
    Array.from(new TextEncoder().encode(t), (b) => String.fromCharCode(b)).join(
      '',
    ),
  )
const wrap = (t) => '=?UTF-8?B?' + base64(t) + '?='
export async function channel(d, old, { check, clean, protect, env }) {
  if (!d || !d.kind || d.kind === 'off') return null
  const kind = d.kind
  check(['resend', 'smtp', 'api'].includes(kind), '未知邮件服务')
  const from = clean(d.from, 254).toLowerCase()
  check(mailValid(from), '请填写有效发件邮箱')
  let url = '',
    host = '',
    port = 465,
    login = ''
  if (kind === 'smtp') {
    host = clean(d.host, 200).toLowerCase()
    port = Number(d.port)
    login = clean(d.login, 254) || from
    check(
      hostOk(host) && [465, 587].includes(port) && !/[\r\n]/.test(login),
      '请检查 SMTP 主机及加密端口',
    )
  }
  if (kind === 'api') {
    let u
    try {
      u = new URL(d.url)
    } catch {}
    check(
      u &&
        u.protocol === 'https:' &&
        hostOk(u.hostname) &&
        !u.username &&
        !u.password &&
        !u.port &&
        !u.search &&
        !u.hash,
      '自定义接口需要无密钥参数的 HTTPS 地址',
    )
    url = u.href
  }
  const secret = host==='smtp.gmail.com' ? d.secret?.replace(/\s/g,'') : d.secret?.trim()
  if (!secret)
    check(
      old &&
        old.kind === kind &&
        old.host === host &&
        old.port === port &&
        old.login === login &&
        old.url === url &&
        old.from === from,
      '首次配置或修改通道后请重新填写密钥',
    )
  check(!secret || secret.length <= 3000, '密钥过长')
  return {
    kind,
    from,
    url,
    host,
    port,
    login,
    secret: secret ? await protect(env, secret) : old.secret,
  }
}
async function smtp(c, secret, to, name, subject, html) {
  const { connect } = await import('cloudflare:sockets')
  let socket = connect(
    { hostname: c.host, port: c.port },
    { secureTransport: c.port === 465 ? 'on' : 'starttls' },
  )
  let reader,
    writer,
    buf = ''
  const timer = setTimeout(() => socket.close().catch(() => {}), 18000)
  const start = () => {
    reader = socket.readable.getReader()
    writer = socket.writable.getWriter()
  }
  const end = () => {
    reader?.releaseLock()
    writer?.releaseLock()
  }
  const run = async (line, codes) => {
    if (line !== null)
      await writer.write(new TextEncoder().encode(line + '\r\n'))
    let result = ''
    for (;;) {
      while (!buf.includes('\n')) {
        const { value, done } = await reader.read()
        if (done || buf.length > 64000) throw Error('smtp')
        buf += new TextDecoder().decode(value)
      }
      const at = buf.indexOf('\n')
      const part = buf.slice(0, at).trimEnd()
      buf = buf.slice(at + 1)
      result += part + '\n'
      if (!codes.includes(Number(part.slice(0, 3))))
        throw Error(
          'SMTP ' + (/^\d{3}/.test(part) ? part.slice(0, 3) : '响应异常'),
        )
      if (part[3] !== '-') return result
    }
  }
  try {
    start()
    await run(null, [220])
    const hello = 'EHLO ' + c.from.split('@')[1]
    let caps = await run(hello, [250])
    if (c.port === 587) {
      if (!/STARTTLS/i.test(caps)) throw Error('TLS')
      await run('STARTTLS', [220])
      end()
      buf = ''
      socket = socket.startTls()
      start()
      caps = await run(hello, [250])
    }
    if (/AUTH[^\n]*\bPLAIN\b/i.test(caps))
      await run('AUTH PLAIN ' + base64('\0' + c.login + '\0' + secret), [235])
    else {
      await run('AUTH LOGIN', [334])
      await run(base64(c.login), [334])
      await run(base64(secret), [235])
    }
    await run('MAIL FROM:<' + c.from + '>', [250])
    await run('RCPT TO:<' + to + '>', [250, 251])
    await run('DATA', [354])
    const lines = [
      'From: ' + wrap(name) + ' <' + c.from + '>',
      'To: <' + to + '>',
      'Date: ' + new Date().toUTCString(),
      'Message-ID: <' + crypto.randomUUID() + '@' + c.from.split('@')[1] + '>',
      'Subject: ' + wrap(subject),
      'MIME-Version: 1.0',
      'Content-Type: text/html; charset=UTF-8',
      'Content-Transfer-Encoding: base64',
      '',
      ...base64(html).match(/.{1,76}/g),
      '.',
    ]
    await run(lines.join('\r\n'), [250])
    await writer.write(new TextEncoder().encode('QUIT\r\n')).catch(() => {})
  } finally {
    clearTimeout(timer)
    end()
    socket.close().catch(() => {})
  }
}
export async function sendMail(
  { env, protect, run, uuid, inc },
  cfg,
  to,
  kind,
  code = '',
  custom,
) {
  const [title, body] = custom
    ? [custom.title, custom.body]
    : cfg.templates?.[kind] || templates[kind]
  const fill = (s) =>
    s
      .replaceAll('{{code}}', code)
      .replaceAll('{{minutes}}', String(cfg.minutes))
      .replaceAll('{{site}}', 'Eugene Space')
  const subject = fill(title).replace(/[\r\n]/g, ' ')
  const html = letter(subject, fill(body), code, kind === 'notice',kind==='system')
  const name = cfg.sender || 'Eugene Space'
  let reason = '请先配置邮件服务'
  const channels = [cfg.primary, cfg.backup].filter(Boolean)
  if (!channels.length) throw Error(reason)
  for (const [i, c] of channels.entries()) {
    let ok = false,
      transient = false
    try {
      const key = await protect(env, c.secret, true)
      if (c.kind === 'smtp') await smtp(c, key, to, name, subject, html)
      else {
        const r = await fetch(
          c.kind === 'resend' ? 'https://api.resend.com/emails' : c.url,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: 'Bearer ' + key,
            },
            redirect: 'error',
            signal: AbortSignal.timeout(15000),
            body: JSON.stringify({
              from: name + ' <' + c.from + '>',
              to: [to],
              subject,
              html,
            }),
          },
        )
        await r.body?.cancel().catch(() => {})
        if (!r.ok || r.headers.get('content-type')?.includes('text/html'))
          throw Error('HTTP ' + r.status)
      }
      ok = true
    } catch (e) {
      transient = /^(SMTP 4|HTTP (429|5))/.test(e.message)
      reason = /^(HTTP|SMTP) \d{3}$/.test(e.message)
        ? '发送失败（' + e.message + '）'
        : '连接邮件服务失败，请检查主机、密钥与加密方式'
    }
    const at = Date.now(),
      record = 'delivery33:' + at + ':' + uuid()
    await run(
      'INSERT INTO config(id,data) VALUES(?,?)',
      record,
      JSON.stringify({
        at,
        record,
        kind,
        channel: c.kind,
        recipient: to[0] + '***@' + to.split('@')[1],
        ok,
        reason: ok ? '' : reason,
      }),
    ).catch(() => {})
    await inc(ok ? 'mail:sent' : 'mail:failed').catch(() => {})
    if (ok) return
    if (transient && i === 0 && channels.length === 1 && !custom)
      channels.push(c)
  }
  throw Error(reason)
}
