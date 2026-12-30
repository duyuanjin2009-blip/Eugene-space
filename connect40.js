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
  const stepUp=async intent=>{
    check(admin && session,'请先登录管理后台',401)
    const result=await one('DELETE FROM config WHERE id=? AND json_extract(data,\'$.session\')=? AND json_extract(data,\'$.intent\')=? RETURNING data',
      'challenge:googleProof:'+String(d.ticket||''),session,intent)
    check(result && JSON.parse(result.data).expiry>now,'请重新进行管理员身份复核',403)
  }
  if (path === 'next/googleConfig') {
    check(admin, '请登录管理账号', 401)
    if (!post)
      return json({
        signup: !!c?.signup,
        client: c?.client,
        enabled: c?.enabled,
        configured: !!c?.secret,
        redirect_uri,
        rev,
      })
    await stepUp('configure')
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
      {
        client: d.client,
        secret,
        signup: d.signup === true,
        enabled: d.enabled === true,
      },
      d.rev,
    )
    log('Google 快捷登录 · ' + (d.enabled ? '启用' : '停用'), 'security')
    return res
  }
  const owner = q.has('owner') || d.owner === true,
    { user, token: memberToken } = await accounts.current(),
    uid = owner ? (admin ? 'owner' : '') : user?.uid
  const key = 'gBind40:' + uid
  if (path === 'next/googleStatus') {
    const bind = uid ? (await get(key)).data : null
    const policies = await accounts.publicConfig()
    const signup = !!(
      !owner &&
      !uid &&
      c?.signup &&
      policies.register &&
      policies.byMail &&
      !policies.invite
    )
    return json({
      signup,
      key: policies.key,
      loginGuard: !uid && policies.guard[owner ? 'admin' : 'login'],
      signupGuard: signup && policies.guard.register,
      email: bind?.email, name:bind?.name, photo:bind?.photo, paused:!!bind?.paused,
      at: bind?.at,
      last: bind?.last,
      sync: bind?.sync,
      first: !owner && !!user?.googleOnly,
      stale: !!bind && bind.client !== c?.client,
      enabled: c?.enabled === true,
      bound: !!bind && bind.client === c?.client,
      uid: !!uid,
    })
  }
  check(post || path === 'next/googleCallback')
  await throttle('gLogin40', 15)
  if(post && owner && uid && path==='next/googleStart')
    await stepUp(typeof d.pause==='boolean'?'pause':d.unlink?'unlink':'link')
  if (post && path === 'next/googleStart' && d.first && !owner)
    return accounts.firstPassword(d)
  if(post && path==='next/googleStart' && typeof d.pause==='boolean'){
    check(uid,'请先登录',401)
    const item=await get(key)
    check(item.data && (owner || !user?.googleOnly),'请先配置备用登录方式')
    const result=await put(key,{...item.data,paused:d.pause},item.rev)
    log((d.pause?'暂停':'启用')+' Google 快捷登录','security')
    return result
  }
  if (post && path === 'next/googleStart' && d.unlink) {
    check(owner || !user?.googleOnly, '请先设置本站密码')
    check(uid)
    await run('DELETE FROM config WHERE id=?', key)
    log('解除 Google 绑定 · ' + uid.slice(0, 8), 'security')
    return json({ ok: true })
  }
  check(c?.enabled && c.client && c.secret, '暂未配置 Google 快捷登录')
  if (post) {
    check(path === 'next/googleStart')
    check(!d.bind || uid, '登录已过期，请重新登录', 401)
    const signup = !uid && !owner && c.signup && d.signup === true
    if (!uid)
      await accounts.guard(owner ? 'admin' : signup ? 'register' : 'login', d)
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
        session: uid ? (owner ? session : memberToken) : '',
        rev: uid ? (await get(key)).rev || 0 : 0,
        signup,
        sync: !owner && !!d.sync,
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
        scope: 'openid email profile',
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
  let target = 'account'
  try {
    const id = 'challenge:g40:' + q.get('state'),
      { data: t } = await get(id)
    if (t?.owner) target = t.uid?'auth40':'admin'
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
    const sub = await hash(c.client + '|' + info.sub)
    const binding = {
      client: c.client,
      sub,
      at: now,
      name:String(info.name||'').slice(0,80),photo:String(info.picture||'').slice(0,500),
      email: String(info.email || '').slice(0, 254),
      sync: !!t.sync,
    }
    const finish = (result, headers = {}) =>
      new Response(null, {
        status: 303,
        headers: {
          ...headers,
          Location:
            origin +
            '/?googleResult=' +
            encodeURIComponent(result) +
            '#' +
            (t.owner && t.uid ? 'auth40' : target),
          'Cache-Control': 'no-store',
        },
      })
    // An atomic INSERT/UPDATE predicate also protects against concurrent callbacks.
    const available =
      "NOT EXISTS (SELECT 1 FROM config WHERE id GLOB 'gBind40:*' AND id<>? AND json_extract(data,'$.sub')=?)"
    if (t.uid) {
      if(t.owner)check(!session||t.session===session,'请在发起授权的浏览器中重新尝试',403)
      else check(!memberToken||memberToken===t.session,'原登录会话已变更',403)
      if (t.owner)
        check(
          await one(
            'SELECT hash FROM sessions WHERE hash=? AND expiry>?',
            t.session,
            now,
          ),
          '原登录已失效',
        )
      else {
        const ss = (await get('chatSession:' + t.session)).data
        const member = (await get('u33:' + t.uid)).data
        check(
          ss &&
            ss.uid === t.uid &&
            ss.expires > now &&
            member?.status === 'active' &&
            ss.epoch === (member.epoch || 0),
          '原登录已失效',
          403,
        )
      }
      const dest = 'gBind40:' + t.uid
      {
        const res = t.rev
          ? await run(
              'UPDATE config SET data=?,rev=rev+1 WHERE id=? AND rev=? AND ' +
                available,
              JSON.stringify(binding),
              dest,
              t.rev,
              dest,
              sub,
            )
          : await run(
              'INSERT OR IGNORE INTO config(id,data) SELECT ?,? WHERE ' +
                available,
              dest,
              JSON.stringify(binding),
              dest,
              sub,
            )
        check(
          res.meta.changes,
          '此 Google 已绑定其他账号，或绑定信息刚刚更改',
          409,
        )
      }
      log('完成 Google 绑定 · ' + t.uid.slice(0, 8), 'bind')
      return finish('Google 绑定成功')
    }
    const rows = await a.all(
      "SELECT id FROM config WHERE id GLOB 'gBind40:*' AND json_extract(data,'$.sub')=?",
      sub,
    )
    const ids = rows
      .map((x) => x.id.slice(8))
      .filter((x) => (t.owner ? x === 'owner' : x !== 'owner'))
    check(!rows.length||ids.length,'此 Google 账号已绑定其他身份，请切换账号或先解除原绑定',409)
    if (!ids.length && !t.owner && c.signup && t.signup) {
      binding.last = now
      const res = await accounts.google('', info, binding, true)
      const value = res.headers.get('Set-Cookie')
      return value
        ? finish('账号已创建，请在账号页设置本站密码', { 'Set-Cookie': value })
        : finish('注册成功，等待审核')
    }
    check(!t.signup, '此 Google 账号已绑定，请选择 Google 登录', 409)
    check(
      ids.length === 1,
      t.owner
        ? '请先登录已有管理员账号，在后台绑定 Google'
        : '请先登录原账号绑定 Google，或选择 Google 注册',
      403,
    )
    const dest = 'gBind40:' + ids[0],
      record = (await get(dest)).data
    check(!record?.paused,'快捷登录已暂停，请使用原登录方式',403)
    check(record?.sub === sub, '绑定已变更，请重新登录', 403)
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
      const response = await accounts.google(ids[0], info, record)
      headers = { 'Set-Cookie': response.headers.get('Set-Cookie') }
    }
    await run(
      "UPDATE config SET data=json_set(data,'$.last',?,'$.email',?) WHERE id=? AND json_extract(data,'$.sub')=?",
      now,
      binding.email,
      dest,
      sub,
    )
    return finish('Google 登录成功', headers)
  } catch (e) {
    if (e instanceof Response)
      e = new Error((await e.json().catch(() => ({}))).error || '')
    const msg = /^[\u4e00-\u9fa5]/.test(e.message)
      ? e.message
      : 'Google 登录失败，请重新授权'
    log('Google 授权失败 · ' + msg, 'security')
    return Response.redirect(
      origin + '/?googleResult=' + encodeURIComponent(msg) + '#' + target,
      303,
    )
  }
}
