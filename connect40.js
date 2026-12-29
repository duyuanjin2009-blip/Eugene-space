// OAuth authorization code exchange. Bind only to an already authenticated account.
export async function connect(a, admin, d, put, log) {
  const {
    req,
    env,
    accounts,
    run,
    get,
    one,
    check,
    json,
    post,
    now,
    q,
    path,
    throttle,
    uuid,
    hash,
    protect,
    session,
    cookie,
  } = a
  const { data: c, rev } = await get('google40'),
    origin = new URL(req.url).origin,
    redirect_uri = origin + '/api/next/googleCallback'
  if (path === 'next/googleConfig') {
    check(admin, '请登录管理账号', 401)
    if (!post)
      return json({
        client: c?.client,
        enabled: c?.enabled,
        configured: !!c?.secret,
        redirect_uri,
        rev,
      })
    const secret = d.secret ? await protect(env, d.secret) : c?.secret
    check(
      !d.enabled ||
        (secret && /^[\w-]+\.apps\.googleusercontent\.com$/.test(d.client)),
      '填写 Google 客户端 ID 与密钥',
    )
    check(
      d.secret || !c?.client || c.client === d.client,
      '更换客户端请重新填写密钥',
    )
    const res = await put(
      'google40',
      { client: d.client, secret, enabled: d.enabled === true },
      d.rev,
    )
    log('Google 快捷登录 · ' + (d.enabled ? '启用' : '停用'), 'security')
    return res
  }
  const owner = q.has('owner') || d.owner === true,
    { user } = await accounts.current(),
    uid = owner ? (admin ? 'owner' : '') : user?.uid
  const key = 'gBind40:' + uid
  if (path === 'next/googleStatus') {
    const bind = uid ? (await get(key)).data : null
    return json({
      enabled: c?.enabled === true,
      bound: !!bind && bind.client === c?.client,
      uid: !!uid,
    })
  }
  check(post || path === 'next/googleCallback')
  await throttle('gLogin40', 15)
  if (d.unlink) {
    check(uid)
    await run('DELETE FROM config WHERE id=?', key)
    log('解除 Google 绑定 · ' + uid.slice(0, 8), 'security')
    return json({ ok: true })
  }
  check(c?.enabled && c.client && c.secret, '暂未配置 Google 快捷登录')
  if (post) {
    check(path === 'next/googleStart')
    const state = uuid(),
      token = uuid(),
      verifier = uuid() + uuid(),
      digest = await crypto.subtle.digest(
        'SHA-256',
        new TextEncoder().encode(verifier),
      )
    const code_challenge = btoa(String.fromCharCode(...new Uint8Array(digest)))
      .replaceAll('+', '-')
      .replaceAll('/', '_')
      .replace(/=+$/, '')
    await put(
      'challenge:g40:' + state,
      {
        expiry: now + 300000,
        owner,
        uid: uid || '',
        token: await hash(token),
        session: owner && uid ? session : '',
        verifier,
        client: c.client,
      },
      0,
    )
    const url =
      'https://accounts.google.com/o/oauth2/v2/auth?' +
      new URLSearchParams({
        client_id: c.client,
        redirect_uri,
        response_type: 'code',
        scope: 'openid email',
        state,
        code_challenge,
        code_challenge_method: 'S256',
        prompt: 'select_account',
      })
    return json({ url }, 200, {
      'Set-Cookie':
        '__Host-google40=' +
        token +
        '; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=300',
    })
  }
  const id = 'challenge:g40:' + q.get('state'),
    { data: t } = await get(id)
  check(
    t &&
      t.client === c.client &&
      t.expiry > now &&
      t.token ===
        (await hash(
          req.headers
            .get('cookie')
            ?.match(/(?:^|; *)__Host-google40=([\w-]+)/)?.[1] || '',
        )) &&
      q.get('code'),
    '授权已取消或过期',
    403,
  )
  check((await run('DELETE FROM config WHERE id=?', id)).meta.changes)
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({
      code: q.get('code'),
      grant_type: 'authorization_code',
      client_id: c.client,
      client_secret: await protect(env, c.secret, true),
      redirect_uri,
      code_verifier: t.verifier,
    }),
  })
  check(r.ok, 'Google 授权未通过')
  const v = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
    headers: { Authorization: 'Bearer ' + (await r.json()).access_token },
  })
  check(v.ok, '无法获取 Google 账号')
  const info = await v.json()
  check(info.email_verified === true && info.sub, '请使用已验证邮箱', 403)
  const sub = await hash(c.client + '|' + info.sub),
    back = origin + '/#' + (t.owner ? 'admin' : 'account')
  if (t.uid) {
    if (t.owner)
      check(
        await one(
          'SELECT hash FROM sessions WHERE hash=? AND expiry>?',
          t.session,
          now,
        ),
        '原登录已失效',
      )
    await put('gBind40:' + t.uid, { client: c.client, sub, at: now }, 0)
    log('完成 Google 绑定 · ' + t.uid.slice(0, 8), 'bind')
    return Response.redirect(back, 303)
  }
  const rows = await a.all(
    "SELECT id FROM config WHERE id GLOB 'gBind40:*' AND json_extract(data,'$.sub')=?",
    sub,
  )
  const ids = rows
    .map((x) => x.id.slice(8))
    .filter((x) => (t.owner ? x === 'owner' : x !== 'owner'))
  check(ids.length === 1, '请先使用原方式登录并绑定唯一的 Google 账号', 403)
  let headers
  if (t.owner) {
    const raw = uuid() + uuid(),
      seconds = ((await get('identity')).data?.hours || 6) * 3600
    await run(
      'INSERT INTO sessions VALUES(?,?)',
      await hash(raw),
      now + seconds * 1000,
    )
    headers = cookie(raw, seconds)
    log('管理员 · Google 登录成功', 'login')
  } else {
    const response = await accounts.google(ids[0])
    headers = { 'Set-Cookie': response.headers.get('Set-Cookie') }
  }
  return new Response(null, {
    status: 303,
    headers: { ...headers, Location: back, 'Cache-Control': 'no-store' },
  })
}
