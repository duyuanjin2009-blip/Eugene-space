import {
  generateRegistrationOptions,
  generateAuthenticationOptions,
  verifyRegistrationResponse,
  verifyAuthenticationResponse,
  TOTP,
  Secret,
} from './authlib.js'
const encode = (b) => btoa(String.fromCharCode(...b)),
  decode = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))
export async function identity({
  accounts,
  req,
  url,
  env,
  ctx,
  now,
  get,
  one,
  all,
  run,
  session,
  ip,
  check,
  json,
  parse,
  post,
  path,
  isAdmin,
  throttle,
  password,
  same,
  hash,
  uuid,
  protect,
  cookie,
}) {
  const record = await get('identity'),
    cfg = record.data || {
      enabled: ['password'],
      preferred: 'password',
      keys: [],
      hours: 6,
      codes: [],
    }
  const rpID = url.hostname,
    origin = url.origin,
    keyTypes = ['key', 'passkey'],
    validHost = ['duyuanjin2009.site', 'localhost'].includes(rpID)
  const methods = () =>
    cfg.enabled.filter((t) => !keyTypes.includes(t) || validHost)
  const summary = () => ({
    methods: methods(),
    ownerMail: !!cfg.owner, quick: cfg.owner&&cfg.enabled.includes('password')?cfg.quick||'none':'none',
    preferred: cfg.preferred,
    recovery: !!cfg.codes.length,
    validHost,
  })
  if (path === 'auth' && !post)
    return json({
      ...summary(),
      admin: await isAdmin(),
      setup: !(await get('password')).data,
      challenge: await accounts
        .publicConfig()
        .then((c) => (c.guard.admin ? c.key : '')),
    })
  const audit = async (kind, ok, id = '') => {
    const agent = (req.headers.get('user-agent') || '').slice(0, 160)
    await run(
      'INSERT INTO config(id,data) VALUES(?,?)',
      'login:' + now + ':' + uuid(),
      JSON.stringify({ at: now, ip, agent, kind, ok, id }),
    )
    await run(
      "DELETE FROM config WHERE id IN (SELECT id FROM config WHERE id LIKE 'login:%' ORDER BY id DESC LIMIT -1 OFFSET 100)",
    )
  }
  const persist = async (revoke = false) => {
    const value = JSON.stringify(cfg)
    const r = record.rev
      ? await run(
          "UPDATE config SET data=?,rev=rev+1 WHERE id='identity' AND rev=?",
          value,
          record.rev,
        )
      : await run(
          "INSERT OR IGNORE INTO config(id,data) VALUES('identity',?)",
          value,
        )
    check(r.meta.changes, '配置已变化，请刷新重试', 409)
    if (revoke) await run('DELETE FROM sessions WHERE hash<>?', session)
  }
  const pass = async (p) => {
    const a = (await get('password')).data
    check(
      a &&
        typeof p === 'string' &&
        p.length <= 128 &&
        same(await password(p, a.salt), a.key),
      '密码错误或已初始化',
      403,
    )
  }
  const otp = async (secret, code) => {
    check(secret && /^\d{6}$/.test(code || ''), '请输入 6 位验证码', 403)
    const totp = new TOTP({
      issuer: 'Eugene Space',
      label: 'Admin',
      secret: await protect(env, secret, true),
    })
    const delta = totp.validate({
      token: String(code),
      window: 1,
      timestamp: now,
    })
    check(delta !== null, '验证码无效，请检查设备时间', 403)
    const counter = Math.floor(now / 30000) + delta
    check(counter > (cfg.last || 0), '验证码已使用，请等下一个', 403)
    cfg.last = counter
  }
  const login = path === 'login',
    setup = login && !(await get('password')).data
  if (setup) return null
  if (!login) check(await isAdmin(), '请先登录', 401)
  if (!post) {
    check(path === 'admin/security')
    const logs = (
      await all(
        "SELECT data FROM config WHERE id LIKE 'login:%' ORDER BY id DESC LIMIT 100",
      )
    ).map((x) => JSON.parse(x.data))
    const sessions = await all(
      'SELECT hash,expiry FROM sessions WHERE expiry>? ORDER BY expiry DESC',
      now,
    )
    return json({
      ...summary(),
      hours: cfg.hours,
      owner: cfg.owner
        ? {
            account: cfg.owner.account,
            email: await protect(env, cfg.owner.email, true),
          }
        : null,
      totp: !!cfg.secret,
      left: cfg.codes.length,
      keys: cfg.keys.map(({ name, kind, id, created, last, verified }) => ({
        name,
        kind,
        id,
        created,
        last,
        verified,
      })),
      logs: logs.map(({ id, ...x }) => x),
      sessions: await Promise.all(
        sessions.map(async (s) => ({
          expiry: s.expiry,
          current: session === s.hash,
          id: await hash(s.hash),
          agent: logs.find((x) => x.id === s.hash)?.agent,
        })),
      ),
    })
  }
  const d = await parse(req, 128000),
    op = d.op || 'login',
    kind = d.kind || 'password'
  const adminOp = path === 'admin/security'
  const shortcut=login&&cfg.owner&&cfg.enabled.includes('password')&&['mailOnly','passOnly'].includes(kind)&&[kind,'both'].includes(cfg.quick)
  check(shortcut||['key', 'passkey', 'password', 'totp', 'recovery'].includes(kind))
  const keys = cfg.keys.filter(
    (k) =>
      k.kind === kind &&
      (!login || k.verified) &&
      (!adminOp || !d.target || d.target === k.id),
  )
  const challenges = async (register = false) => {
    check(validHost && keyTypes.includes(kind), '请使用正式域名绑定或登录')
    const descriptors = (a) =>
      a.map((k) => ({ id: k.id, transports: k.transports }))
    const options = register
      ? await generateRegistrationOptions({
          rpID,
          rpName: 'Eugene Space',
          userName: 'Admin',
          userID: new TextEncoder().encode('eugene-admin'),
          attestationType: 'none',
          excludeCredentials: descriptors(cfg.keys),
          authenticatorSelection: {
            authenticatorAttachment:
              kind === 'key' ? 'cross-platform' : 'platform',
            residentKey: 'preferred',
            userVerification: kind === 'key' ? 'preferred' : 'required',
          },
          supportedAlgorithmIDs: [-7, -257],
        })
      : await generateAuthenticationOptions({
          rpID,
          allowCredentials: descriptors(keys),
          userVerification: kind === 'key' ? 'preferred' : 'required',
        })
    const ticket = uuid()
    await run(
      'INSERT INTO config(id,data) VALUES(?,?)',
      'challenge:' + ticket,
      JSON.stringify({
        challenge: options.challenge,
        kind,
        register,
        owner: login ? '' : session,
        expiry: now + 120000,
      }),
    )
    return json({ ticket, options })
  }
  const proof = async (register) => {
    const row = await one(
      'DELETE FROM config WHERE id=? RETURNING data',
      'challenge:' + d.ticket,
    )
    const t = row && JSON.parse(row.data)
    check(
      validHost &&
        t &&
        t.expiry > now &&
        t.kind === kind &&
        t.register === register &&
        t.owner === (login ? '' : session),
      '验证请求已过期，请重试',
      403,
    )
    const opts = {
      response: d.credential,
      expectedChallenge: t.challenge,
      expectedOrigin: origin,
      expectedRPID: rpID,
      requireUserVerification: kind !== 'key',
    }
    if (register) {
      const r = await verifyRegistrationResponse(opts).catch(() => null)
      check(
        r?.verified && r.registrationInfo && cfg.keys.length < 12,
        '绑定失败或已达 12 把上限',
        403,
      )
      const c = r.registrationInfo.credential
      check(!cfg.keys.some((x) => x.id === c.id), '该凭据已绑定')
      cfg.keys.push({
        id: c.id,
        publicKey: encode(c.publicKey),
        counter: c.counter,
        transports: c.transports,
        kind,
        name: String(d.name || kind).slice(0, 36),
        created: now,
        verified: false,
      })
    } else {
      const k = keys.find((x) => x.id === d.credential?.id)
      check(k, '未识别的凭据', 403)
      const r = await verifyAuthenticationResponse({
        ...opts,
        credential: { ...k, publicKey: decode(k.publicKey) },
      }).catch(() => null)
      check(r?.verified, '设备验证失败', 403)
      if (!r.authenticationInfo.userVerified) await pass(d.password)
      k.counter = r.authenticationInfo.newCounter
      k.last = now
      k.verified = true
    }
  }
  const ownerEmail = () => protect(env, cfg.owner.email, true)
  const normalize = (v) =>
    String(v || '')
      .normalize('NFKC')
      .trim()
      .toLowerCase()
  const ownerScope = () => cfg.owner.id + ':' + session
  const second = async () => {
    if (cfg.owner && d.securityMail) {
      await accounts.adminMail(
        await ownerEmail(),
        'verify',
        ownerScope(),
        String(d.securityMail),
      )
      return
    }
    if (d.recovery) {
      const digest = await hash(
        env.PEPPER + '|recovery|' + String(d.recovery).trim(),
      )
      check(cfg.codes.includes(digest), '恢复码无效或已使用', 403)
      cfg.codes = cfg.codes.filter((x) => x !== digest)
    } else if (d.otp && cfg.enabled.includes('totp'))
      await otp(cfg.secret, d.otp)
    else {
      const token = await one(
        'DELETE FROM config WHERE id=? RETURNING data',
        d.confirm ? 'confirm:' + d.confirm : 'confirm:recovered:' + session,
      )
      const data = token && JSON.parse(token.data)
      check(
        data && data.session === session && data.expiry > now,
        '请先通过安全密钥或动态码验证',
        403,
      )
    }
  }
  if (login) {
    await throttle('login', 10, 600000)
    if (op === 'options') {
      check(methods().includes(kind) && keys.length)
      return challenges()
    }
    const withMail = (kind === 'password'||kind==='mailOnly') && !!cfg.owner
    if (!withMail || op === 'sendOwnerCode') await accounts.guard('admin', d)
    check(
      op === 'login' || (withMail && op === 'sendOwnerCode'),
      '不支持此登录方式',
      403,
    )
    try {
      check(
        !d.code && (shortcut || kind === 'recovery' || methods().includes(kind)),
        '该登录方式未启用或已初始化',
        403,
      )
      if (keyTypes.includes(kind)) {
        await proof(false)
        await persist()
      } else {
        if (withMail) {
          const to = await ownerEmail(),
            name = normalize(d.account)
          const credentials = (await get('password')).data
          const correct = kind==='mailOnly'||
            credentials &&
            typeof d.password === 'string' &&
            d.password.length <= 128 &&
            same(await password(d.password, credentials.salt), credentials.key)
          check(
            correct &&
              name &&
              [normalize(cfg.owner.account), normalize(to)].includes(name),
            '账号或密码有误',
            403,
          )
          const scope =
            cfg.owner.id +
            ':' +
            url.hostname +
            ':' +
            (await hash(credentials.key))
          if (op === 'sendOwnerCode')
            return accounts.adminMail(to, 'login', scope)
          await accounts.adminMail(to, 'login', scope, String(d.mailOTP || ''))
        } else await pass(d.password)
        if (kind === 'totp') {
          await otp(cfg.secret, d.otp)
          await persist()
        }
        if (kind === 'recovery') {
          check(d.recovery, '请输入恢复码')
          await second()
          await persist()
        }
      }
    } catch (e) {
      await audit(kind, false)
      throw e
    }
    const raw = uuid() + uuid(),
      id = await hash(raw),
      seconds = cfg.hours * 3600
    await run('INSERT INTO sessions VALUES(?,?)', id, now + seconds * 1000)
    if (kind === 'recovery')
      await run(
        'INSERT INTO config(id,data) VALUES(?,?)',
        'confirm:recovered:' + id,
        JSON.stringify({ session: id, expiry: now + 300000 }),
      )
    await audit(kind, true, id)
    return json({ ok: true }, 200, cookie(raw, seconds))
  }
  await throttle('security', 25, 600000)
  if (adminOp && op === 'options') {
    check(keys.length)
    return challenges()
  }
  if (adminOp && op === 'prove') {
    await proof(false)
    await persist()
    const confirm = uuid()
    if (cfg.enabled.includes(kind))
      await run(
        'INSERT INTO config(id,data) VALUES(?,?)',
        'confirm:' + confirm,
        JSON.stringify({ session, expiry: now + 120000 }),
      )
    return json({ confirm })
  }
  await throttle('stepup', 10, 600000)
  await pass(d.password || d.old)
  const required = !cfg.enabled.includes('password') || !!cfg.owner
  if (adminOp && op === 'securityCode') {
    check(cfg.owner, '请先绑定管理员邮箱')
    return accounts.adminMail(await ownerEmail(), 'verify', ownerScope())
  }
  if (adminOp && op === 'startOwner') {
    const account = String(d.account || '')
      .normalize('NFKC')
      .trim()
    check(
      /^[\p{L}\p{N}_.-]{2,32}$/u.test(account),
      '管理员账号请使用 2–32 位汉字、字母、数字或 _ . -',
    )
    const email = normalize(d.email)
    if (required) {
      await second()
      await persist()
    }
    const ticket = uuid()
    const result = await accounts.adminMail(
      email,
      'bind',
      session + ':' + ticket,
    )
    await run(
      'INSERT INTO config(id,data) VALUES(?,?)',
      'enroll:' + ticket,
      JSON.stringify({
        session,
        expiry: now + 300000,
        account,
        email: await protect(env, email),
        rev: record.rev + (required ? 1 : 0),
      }),
    )
    return json({ ticket, delay: 60 })
  }
  if (adminOp && op === 'finishOwner') {
    const key = 'enroll:' + String(d.ticket || '')
    const v = (await get(key)).data
    check(
      v?.email &&
        v.session === session &&
        v.expiry > now &&
        v.rev === record.rev,
      '绑定请求已失效，请重新发送',
      403,
    )
    await accounts.adminMail(
      await protect(env, v.email, true),
      'bind',
      session + ':' + d.ticket,
      String(d.bindOTP || ''),
    )
    check(
      (await run('DELETE FROM config WHERE id=?', key)).meta.changes,
      '绑定已过期',
      403,
    )
    cfg.quick='none';cfg.owner = { id: uuid(), account: v.account, email: v.email }
    if (!cfg.enabled.includes('password')) cfg.enabled.push('password')
    cfg.preferred = 'password'
    let codes
    if (!cfg.codes.length) {
      codes = Array.from({ length: 10 }, () =>
        uuid().replaceAll('-', '').slice(0, 20),
      )
      cfg.codes = await Promise.all(
        codes.map((c) => hash(env.PEPPER + '|recovery|' + c)),
      )
    }
    await persist(true)
    return json({ ok: true, codes })
  }
  if (required && !(adminOp && ['finishKey', 'finishOTP'].includes(op)))
    await second()
  if(adminOp && op==='googleProof'){
    check(['configure','link','pause','unlink'].includes(d.intent),'操作无效')
    if(required)await persist()
    const ticket=uuid()
    await run('INSERT INTO config(id,data) VALUES(?,?)','challenge:googleProof:'+ticket,
      JSON.stringify({session,expiry:now+120000,intent:d.intent}))
    return json({ticket})
  }
  if (path === 'admin/password') {
    check(
      typeof d.next === 'string' && d.next.length >= 12 && d.next.length <= 128,
      '密码长度需为 12 至 128 位',
    )
    if (required) await persist()
    const salt = uuid(),
      key = await password(d.next, salt)
    await env.DB.batch([
      env.DB.prepare("UPDATE config SET data=? WHERE id='password'").bind(
        JSON.stringify({ salt, key }),
      ),
      env.DB.prepare('DELETE FROM sessions').bind(),
    ])
    return json({ ok: true }, 200, cookie('', 0))
  }
  check(adminOp)
  if (op === 'startKey') {
    if (required) await persist()
    return challenges(true)
  }
  if (op === 'finishKey') {
    await proof(true)
  } else if (op === 'startOTP') {
    if (required) await persist()
    const secret = new Secret({ size: 20 }),
      ticket = uuid()
    const totp = new TOTP({ issuer: 'Eugene Space', label: 'Admin', secret })
    await run(
      'INSERT INTO config(id,data) VALUES(?,?)',
      'enroll:' + ticket,
      JSON.stringify({
        session,
        expiry: now + 300000,
        secret: await protect(env, secret.base32),
        rev: record.rev + (required ? 1 : 0),
      }),
    )
    return json({ ticket, uri: totp.toString(), secret: secret.base32 })
  } else if (op === 'finishOTP') {
    const row = await one(
      'DELETE FROM config WHERE id=? RETURNING data',
      'enroll:' + d.ticket,
    )
    const data = row && JSON.parse(row.data)
    check(
      data?.secret &&
        data.session === session &&
        data.expiry > now &&
        data.rev === record.rev,
      '绑定已过期，请重新扫码',
    )
    cfg.last = 0
    await otp(data.secret, d.newOTP)
    cfg.secret = data.secret
    if (!cfg.enabled.includes('totp')) cfg.enabled.push('totp')
  } else if (op === 'codes') {
    const codes = Array.from({ length: 10 }, () =>
      uuid().replaceAll('-', '').slice(0, 20),
    )
    cfg.codes = await Promise.all(
      codes.map((c) => hash(env.PEPPER + '|recovery|' + c)),
    )
    await persist(true)
    return json({ codes })
  } else if (op === 'revoke') {
    const list = await all('SELECT hash FROM sessions WHERE hash<>?', session)
    for (const s of list)
      if (d.id === 'others' || (await hash(s.hash)) === d.id)
        await run('DELETE FROM sessions WHERE hash=?', s.hash)
  } else if (op === 'remove') {
    if (d.id === 'ownerMail') {
      check(cfg.owner && cfg.enabled.includes('password'), '请先启用账号登录')
      delete cfg.owner
    } else if (d.id === 'totp') {
      delete cfg.secret
      delete cfg.last
    } else cfg.keys = cfg.keys.filter((k) => k.id !== d.id)
  } else if (op === 'policy') {
    check(Array.isArray(d.enabled) && [1, 3, 6, 12, 24].includes(+d.hours))
    cfg.quick=cfg.owner&&['passOnly','mailOnly','both'].includes(d.quick)?d.quick:'none'
    cfg.enabled = d.enabled
    cfg.preferred = d.preferred
    cfg.hours = +d.hours
  } else if (op !== 'finishKey') check(false)
  const available = [
    'password',
    ...(cfg.secret ? ['totp'] : []),
    ...cfg.keys.filter((k) => k.verified).map((k) => k.kind),
  ]
  cfg.enabled = cfg.enabled.filter((t) => available.includes(t))
  check(cfg.enabled.length, '至少保留一种已验证的登录方式')
  check(
    cfg.enabled.includes('password') || cfg.codes.length || op === 'revoke',
    '关闭密码单独登录前，请生成并妥善保存恢复码',
  )
  if (!cfg.enabled.includes(cfg.preferred)) cfg.preferred = cfg.enabled[0]
  await persist(op !== 'revoke')
  return json({ ok: true })
}
