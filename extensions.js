// Private documents are never included in the public site or AI index.
export const visible = (x, now) =>
  !x.draft &&
  (!x.publishAt || x.publishAt <= now) &&
  (!x.endAt || x.endAt > now)
const roomsDefault = [
  {
    id: 'lobby',
    title: '综合聊天大厅',
    notice: '欢迎来到 Eugene Space，请友善交流，不要发送敏感信息。',
  },
  { id: 'technology', title: '技术交流' },
  { id: 'works', title: '作品交流' },
  { id: 'feedback', title: '意见反馈' },
]
const day = 86400000
const allowedFile =
  /^(image\/(jpeg|png|webp|gif)|audio\/(webm|ogg|mp4|mpeg|wav)|video\/(mp4|webm)|application\/(pdf|zip)|text\/plain)$/
export async function extensions({
  session,
  req,
  env,
  path,
  post,
  q,
  now,
  one,
  all,
  run,
  get,
  isAdmin,
  throttle,
  check,
  json,
  parse,
  clean,
  uuid,
  verify,
  inc,
  hash,
  password,
  same,
  ctx,
}) {
  const [, op, key = '', file = ''] = path.split('/'),
    admin = await isAdmin()
  const owner = () => check(admin, '请先登录管理后台', 401)
  const put = (key, v) =>
    run(
      'INSERT INTO config(id,data) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data,rev=rev+1',
      key,
      JSON.stringify(v),
    )
  const audit = (kind, target) =>
    put('audit:' + uuid(), { kind, target, at: now })
  if (
    op === 'rooms' ||
    op === 'profile' ||
    op === 'socket' ||
    op === 'roomfile'
  ) {
    const cookie = req.headers
      .get('Cookie')
      ?.match(/(?:^|; *)__Host-room=([a-f0-9-]{36})/)?.[1]
    const member = cookie
      ? (await get('chatSession:' + (await hash(cookie)))).data
      : null
    let me = admin
      ? { uid: 'owner', nick: 'Eugene Du', admin: true }
      : member?.expires > now
        ? { uid: member.uid, nick: member.nick, guest: member.guest }
        : null
    const rooms = (await get('spaceRooms')).data || roomsDefault
    if (op === 'profile' && post && !key) {
      const d = await parse(req, 2500)
      if (d.logout) {
        if (cookie) {
          const token = await hash(cookie)
          await run('DELETE FROM config WHERE id=?', 'chatSession:' + token)
          if (env.ROOMS) await leaveRooms(env, all, run, token)
        }
        return json({ ok: true }, 200, {
          'Set-Cookie':
            '__Host-room=; Secure; Path=/; HttpOnly; SameSite=Strict; Max-Age=0',
        })
      }
      await throttle('roomLogin', 10)
      await verify(d)
      const nick = clean(d.nick, 24).normalize('NFKC')
      check(
        /^[\p{L}\p{N} _-]{1,24}$/u.test(nick) &&
          !/(管理员|站长|eugene|admin|系统|官方)/i.test(nick),
        '请换一个昵称',
      )
      let uid = uuid(),
        guest = d.mode === 'guest'
      if (!guest) {
        check(
          typeof d.pass === 'string' &&
            d.pass.length >= 12 &&
            d.pass.length <= 128,
          '密码需 12–128 个字符',
        )
        const user = 'chatUser:' + (await hash(nick.toLowerCase()))
        if (d.mode === 'register') {
          const r = await run(
            'INSERT OR IGNORE INTO config(id,data) VALUES(?,?)',
            user,
            JSON.stringify({
              uid,
              proof: await password(d.pass, uid + env.PEPPER),
            }),
          )
          check(r.meta.changes, '昵称已注册，请登录')
        } else {
          const u = (await get(user)).data
          check(
            u && same(u.proof, await password(d.pass, u.uid + env.PEPPER)),
            '昵称或密码不正确',
            403,
          )
          uid = u.uid
        }
      }
      const token = uuid()
      await put('chatSession:' + (await hash(token)), {
        uid,
        nick,
        guest,
        expires: now + 30 * day,
      })
      return json({ ok: true }, 200, {
        'Set-Cookie':
          '__Host-room=' +
          token +
          '; Secure; Path=/; HttpOnly; SameSite=Strict; Max-Age=2592000',
      })
    }
    if (op === 'rooms') {
      if (!post)
        return json({
          rooms: rooms
            .filter((r) => admin || !r.closed)
            .map(({ pin, ...r }) => ({ ...r, locked: !!pin })),
          me,
          available: !!env.ROOMS,
        })
      owner()
      const d = await parse(req, 8000),
        i = rooms.findIndex((r) => r.id === d.id),
        old = rooms[i] || {},
        id = old.id || uuid()
      check(clean(d.title), '请输入房间标题')
      const room = {
        id,
        title: clean(d.title, 48),
        notice: clean(d.notice, 1600),
        closed: !!d.closed,
        muted: !!d.muted,
        registered: !!d.registered,
        noFiles: !!d.noFiles,
        ai: !!d.ai,
        slow: Math.max(0, Math.min(86400, +d.slow || 0)),
        max: Math.max(0, Math.floor(+d.max || 0)),
        filter: clean(d.filter, 500),
        pin: d.unlock
          ? ''
          : d.pin
            ? await password(d.pin, id + env.PEPPER)
            : old.pin || '',
      }
      if (i >= 0) rooms[i] = room
      else rooms.push(room)
      await put('spaceRooms', rooms)
      if (env.ROOMS)
        await env.ROOMS.get(env.ROOMS.idFromName(id)).fetch(
          'https://room/reset',
          { method: 'POST' },
        )
      await audit('房间设置', room.title)
      return json({ id })
    }
    const room = rooms.find((x) => x.id === key)
    check(
      me && room && (!room.closed || admin) && (!me.guest || !room.registered),
      '请登录或重新选择房间',
      403,
    )
    check(env.ROOMS, '聊天室尚未连接', 503)
    const stub = env.ROOMS.get(env.ROOMS.idFromName(key))
    const role = 'member:' + room.id + ':' + me.uid
    if (op === 'profile') {
      check(post, '需要 POST 请求', 405)
      const d = await parse(req, 1000)
      await throttle('roomEntry', 20)
      if (room.pin && !admin)
        check(
          same(room.pin, await password(String(d.pin || ''), key + env.PEPPER)),
          '房间密码错误',
          403,
        )
      await put(role, { signature: await hash(room.pin || '') })
      return json({ ok: true })
    }
    if (room.pin && !admin)
      check(
        (await get(role)).data?.signature === (await hash(room.pin)),
        '请先输入房间密码',
        403,
      )
    if (op === 'socket') {
      check(
        req.headers.get('Origin') === new URL(req.url).origin &&
          req.headers.get('Upgrade')?.toLowerCase() === 'websocket',
        '连接来源无效',
        403,
      )
      ctx.waitUntil(inc('room:connect'))
      const token = admin ? session : await hash(cookie)
      const expires = admin
        ? (await one('SELECT expiry FROM sessions WHERE hash=?', token))?.expiry
        : member.expires
      check(expires > now, '登录已过期', 403)
      const { pin, notice, title, ...settings } = room
      await put('chatLink:' + token + ':' + room.id, { id: room.id, expires })
      return stub.fetch('https://room/connect', {
        headers: {
          Upgrade: 'websocket',
          'X-Identity': encodeURIComponent(
            JSON.stringify({ me, settings, token, expires }),
          ),
        },
      })
    }
    const prefix = 'chat/' + room.id + '/'
    if (post) {
      check((!room.noFiles && !room.muted) || admin, '附件已关闭')
      const ack = await stub.fetch('https://room/check', {
        method: 'POST',
        body: me.uid,
      })
      check(ack.ok, '请先连接房间', 403)
      const mime = req.headers.get('content-type')?.split(';')[0],
        bytes = +req.headers.get('content-length')
      check(
        allowedFile.test(mime) && bytes > 0,
        '请选择图片、音视频、PDF、TXT 或 ZIP',
      )
      const id = uuid()
      await env.MEDIA.put(prefix + id, req.body, {
        httpMetadata: { contentType: mime },
        customMetadata: { uid: me.uid },
      })
      await run(
        "INSERT INTO stats VALUES(?,'room:bytes',?) ON CONFLICT(day,item) DO UPDATE SET n=n+excluded.n",
        new Date(now + 28800000).toISOString().slice(0, 10),
        bytes,
      )
      await inc('r2:put')
      return json({ id, mime, bytes })
    }
    check(/^[a-f0-9-]{36}$/.test(file))
    check(
      (await stub.fetch('https://room/read', { method: 'POST', body: me.uid }))
        .ok,
      '该房间禁止访问',
      403,
    )
    const obj = await env.MEDIA.get(prefix + file)
    check(obj, '附件不存在', 404)
    const mime = obj.httpMetadata.contentType
    ctx.waitUntil(inc('r2:get'))
    return new Response(obj.body, {
      headers: {
        'Content-Type': mime,
        'X-Content-Type-Options': 'nosniff',
        'Content-Disposition': /^(audio|image|video)\//.test(mime)
          ? 'inline'
          : 'attachment',
        'Content-Security-Policy': "default-src 'none'; sandbox",
        'Cache-Control': 'private, no-store',
      },
    })
  }
  owner()
  if (op === 'docs') {
    if (!key && !post)
      return json(
        await all(
          "SELECT substr(id,6) id,rev,json_extract(data,'$.title') title,json_extract(data,'$.at') at FROM config WHERE id GLOB 'doc4:*' ORDER BY at DESC",
        ),
      )
    check(/^[a-zA-Z0-9_-]{1,100}$/.test(key))
    const id = 'doc4:' + key
    if (!post) return json(await get(id))
    const d = await parse(req, 1500000)
    if (d.delete) {
      const r = await run('DELETE FROM config WHERE id=? AND rev=?', id, d.rev)
      check(r.meta.changes, '版本已变化', 409)
      return json({ ok: true })
    }
    const data = JSON.stringify({
      title: clean(d.title),
      value: d.value,
      at: now,
    })
    const r = d.rev
      ? await run(
          'UPDATE config SET data=?,rev=rev+1 WHERE id=? AND rev=?',
          data,
          id,
          d.rev,
        )
      : await run('INSERT OR IGNORE INTO config(id,data) VALUES(?,?)', id, data)
    check(r.meta.changes, '另一设备已修改，当前内容已保留，请另存副本', 409)
    return json({ rev: (d.rev || 0) + 1 })
  }
  if (op === 'cost') {
    if (post) {
      const d = await parse(req, 2400)
      check(
        ['watch', 'warn', 'budget', 'custom'].includes(d.mode) &&
          d.rate > 0 &&
          d.budget >= 0,
        '请检查预算',
      )
      await put('budget4', {
        mode: d.mode,
        rate: +d.rate,
        budget: +d.budget,
        ai: !!d.ai,
        clone: !!d.clone,
        threshold: +d.threshold || 80,
      })
      await audit('费用策略', d.mode)
    }
    const start = new Date(now - 93 * day).toISOString().slice(0, 10)
    return json({
      policy: (await get('budget4')).data || {
        mode: 'warn',
        rate: 7,
        budget: 0,
        threshold: 80,
      },
      series: await all(
        "SELECT day,item,n FROM stats WHERE day>=? AND (item LIKE 'ai:%' OR item LIKE 'r2:%' OR item LIKE 'room:%' OR item LIKE 'capture:%' OR item LIKE 'visit:%') ORDER BY day DESC",
        start,
      ),
    })
  }
  if (op === 'capture' && post) {
    await budgetCheck(get, one, check, 'clone')
    const d = await parse(req, 5000)
    check(d.authorized === true, '请确认网站授权')
    const url = new URL(d.url)
    check(
      url.protocol === 'https:' &&
        !url.username &&
        !url.password &&
        !url.port &&
        /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(url.hostname) &&
        !/\.(internal|local|localhost|arpa|test|onion)$/i.test(url.hostname),
      '仅支持公开 HTTPS 域名',
    )
    const res = await fetch(url.href, {
      redirect: 'manual',
      signal: AbortSignal.timeout(15000),
      headers: {
        Accept: 'text/html,text/css,image/*,font/*',
        'User-Agent': 'EugeneSpace/3.1 authorized preview',
      },
    })
    check(res.ok, '页面拒绝访问或发生跳转，请使用最终公开地址', 422)
    const mime = res.headers.get('Content-Type')?.split(';')[0] || ''
    check(
      /^(text\/(html|css)|image\/(png|jpeg|webp|gif|avif)|font\/woff2?)$/i.test(
        mime,
      ),
      '仅接收网页、样式、图片和字体',
    )
    const reader = res.body.getReader(),
      chunks = []
    let bytes = 0
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      bytes += value.length
      if (bytes > 8000000) {
        await reader.cancel()
        check(false, '资源超过当前解析容量')
      }
      chunks.push(value)
    }
    ctx.waitUntil(inc('capture:resources'))
    return new Response(new Blob(chunks), {
      headers: {
        'Content-Type': 'application/octet-stream',
        'X-Media': mime,
        'Cache-Control': 'private, no-store',
        'Content-Disposition': 'attachment',
        'X-Content-Type-Options': 'nosniff',
      },
    })
  }
  check(false, '页面不存在', 404)
}
export async function budgetCheck(get, one, check, service) {
  const p = (await get('budget4')).data
  if (
    !p ||
    !['budget', 'custom'].includes(p.mode) ||
    !p.budget ||
    (p.mode === 'custom' && !p[service])
  )
    return
  const month = new Date(Date.now() + 28800000).toISOString().slice(0, 7)
  const used =
    (
      await one(
        "SELECT SUM(n) n FROM stats WHERE day>=? AND item='ai:micro'",
        month + '-01',
      )
    ).n || 0
  check(used < p.budget * 1e6, '已达到管理员设置的月度 AI 预算', 429)
}

export async function leaveRooms(env, all, run, token) {
  const mask = 'chatLink:' + token + ':*'
  const links = await all('SELECT data FROM config WHERE id GLOB ?', mask)
  await Promise.allSettled(
    links.map(({ data }) =>
      env.ROOMS.get(env.ROOMS.idFromName(JSON.parse(data).id)).fetch(
        'https://room/leave',
        { method: 'POST', body: token },
      ),
    ),
  )
  if (links.length) await run('DELETE FROM config WHERE id GLOB ?', mask)
}
