import {overview,dogState} from './features63.js'
import { avatarFields } from './public/avatar-data.js'
import { fire } from './events.js'
import { detail } from './details40.js'
import { protect } from './seal.js'
const features = [
  'puppy',
  'maker',
  'garden',
  'years',
  'club',
  'games61',
  'plus',
  'copilot',
  'desktop',
]
const color = (x, f) => (/^#[\da-f]{6}$/i.test(x) ? x : f)
const day = 86400000
export async function features61(x) {
  const {
    get,
    one,
    run,
    all,
    parse,
    post,
    accounts,
    env,
    req,
    json,
    check,
    now,
    q,
    isAdmin,
    clean,
    throttle,
    uuid,
    ctx,
  } = x
  const { user } = await accounts.current(),
    uid = user?.uid,
    admin = await isAdmin()
  const d = post ? await parse(req, 180000) : {},
    op = post ? d.op : q.get('op')
  const conf = await get('61:flags'),
    flags = conf.data || {}
  const enabled = (k) =>
    admin ||
    (flags[k] !== 'off' &&
      (flags[k] !== 'test' || (!!uid && flags.invite?.includes(uid))))
  const access = Object.fromEntries(features.map((k) => [k, enabled(k)]))
  const auth = () => check(uid, '请先登录普通会员账号', 401)
  const allow = (k) => check(enabled(k), '这个功能暂未对当前身份开放', 403)
  const log = (text, kind = 'manage') =>
    fire(
      ctx,
      env,
      kind,
      text +
        '\n操作者　' +
        (admin ? '站长' : uid || '访客') +
        '\n' +
        detail(req, { ok: true, status: 200 }, 'space/' + op),
    )
  const set = async (key, value, rev) => {
    const data = JSON.stringify(value)
    const r = rev
      ? await run(
          'UPDATE config SET data=?,rev=rev+1 WHERE id=? AND rev=?',
          data,
          key,
          rev,
        )
      : await run(
          'INSERT OR IGNORE INTO config(id,data) VALUES(?,?)',
          key,
          data,
        )
    check(r.meta.changes, '内容已变动，请刷新后重试', 409)
  }
  if (op === 'access' && !post) return json({ access, admin })
  if(op==='summary63'&&!post){
    check(admin,'仅管理员可用',403)
    return json(await overview(x))
  }
  if(op==='faces'){
    auth()
    const key='61:faces:'+uid
    if(post){
      check(d.clear===true,'请确认清除')
      await run('DELETE FROM config WHERE id=?',key)
      return json({ok:true})
    }
    return json(((await get(key)).data?.items||[]).filter(a=>!a.useGoogle||user.photo)
      .map(a=>({...avatarFields({...a,photo:user.photo}),at:a.at})))
  }
  if(op==='puppy63'||op==='prefs63'){
    auth()
    if(op==='puppy63')allow('puppy')
    const key='61:'+op+':'+uid
    if(!post)return json(await get(key))
    await throttle('member63',60)
    check(d.value&&typeof d.value==='object'&&JSON.stringify(d.value).length<40000,'同步数据无效或过大')
    const value=op==='puppy63'?dogState(d.value,clean):d.value
    await set(key,{value,at:now},Number(d.rev)||0)
    return json({rev:(Number(d.rev)||0)+1})
  }
  if (op === 'ops') {
    check(admin, '仅管理员可用', 403)
    if (post) {
      const next = {
        invite: String(d.invite || '')
          .split(/[ ,，\n]+/)
          .filter((v) => /^[a-f0-9-]{36}$/.test(v))
          .slice(0, 200),
        backup: !!d.backup,
      }
      for (const k of features)
        next[k] = ['off', 'test'].includes(d[k]) ? d[k] : 'on'
      await set('61:flags', next, +d.rev)
      log(
        '功能开放范围变更\n' +
          features
            .map((k) => k + ' ' + (flags[k] || 'on') + ' → ' + next[k])
            .join('\n') +
          '\n内测成员 ' +
          next.invite.length +
          ' 人 · 配置备份 ' +
          (next.backup ? '开' : '关'),
      )
      return json({ ok: true })
    }
    return json({
      flags,
      rev: conf.rev,
      versions: await all(
        "SELECT rev,id,json_extract(data,'$.time') at FROM config WHERE id GLOB 'history:*' ORDER BY at DESC LIMIT 15",
      ),
      counts: await all(
        'SELECT status,count(*) n,min(due) due FROM queue354 GROUP BY status',
      ),
      visits: await all(
        'SELECT day,pv,uv FROM totals354 ORDER BY day DESC LIMIT 14',
      ),
      events: await all(
        'SELECT at,kind,substr(body,1,260) body FROM events354 ORDER BY id DESC LIMIT 20',
      ),
      backups: await all(
        "SELECT id FROM config WHERE id GLOB '61:archive:*' ORDER BY id DESC",
      ),
      duplicates: await all(
        'SELECT name,bytes,count(*) n FROM files GROUP BY name,bytes HAVING count(*)>1 LIMIT 25',
      ),
      expired: await one(
        "SELECT count(*) n FROM config WHERE id GLOB '61:archive:*' AND id<?",
        '61:archive:' + (Math.floor((now + 28800000) / day) - 6),
      ),
      pending: (
        await all(
          "SELECT id,data FROM config WHERE id GLOB '61:comment:*' AND json_extract(data,'$.state') IN ('pending','reported') ORDER BY json_extract(data,'$.at') LIMIT 50",
        )
      ).map((x) => JSON.parse(x.data)),
    })
  }
  if (op === 'cleanup' && post) {
    check(admin, '仅管理员可用', 403)
    const r = await run(
      "DELETE FROM config WHERE id GLOB '61:archive:*' AND id<?",
      '61:archive:' + (Math.floor((now + 28800000) / day) - 6),
    )
    log('清理过期配置备份 · ' + r.meta.changes + ' 份')
    return json({ count: r.meta.changes })
  }
  if (op === 'archive' && !post) {
    check(admin, '仅管理员可用', 403)
    const key = q.get('id')
    check(/^61:archive:\d+$/.test(key), '请选择备份')
    const record = (await get(key)).data
    check(record, '备份不存在', 404)
    log('下载自动配置备份 · ' + key, 'backup')
    return json(JSON.parse(await protect(env, record, true)))
  }
  if (op === 'review' && post) {
    check(admin, '请登录管理后台', 403)
    const key = '61:comment:' + clean(d.id, 130),
      r = await get(key)
    check(r.data, '评论不存在', 404)
    await set(
      key,
      { ...r.data, state: d.accept ? 'published' : 'removed' },
      r.rev,
    )
    log(
      '评论审核 ' + r.data.id + ' · ' + (d.accept ? '公开' : '移除'),
      'review',
    )
    return json({ ok: true })
  }
  if (op === 'desk') {
    auth()
    allow('desktop')
    const key =
      '61:desktop:' + uid + ':' + (q.get('device') === 'phone' ? 'phone' : 'pc')
    if (!post) return json(await get(key))
    const keys = (v) =>
      Array.isArray(v)
        ? v
            .filter(
              (k) => typeof k === 'string' && /^[a-z0-9_/-]{1,42}$/i.test(k),
            )
            .slice(0, 120)
        : []
    const pref = d.layout || {}
    const groups = Object.fromEntries(
      Object.entries(pref.groups || {})
        .slice(0, 40)
        .filter(
          ([k]) => /^[\p{L}\d _-]{1,24}$/u.test(k) && !(k in Object.prototype),
        )
        .map(([k, v]) => [k, keys(v)]),
    )
    await set(
      key,
      {
        order: keys(pref.order),
        pins: keys(pref.pins),
        hidden: keys(pref.hidden),
        groups,
        cols: Math.min(6, Math.max(3, +pref.cols || 4)),
        wall: /^https:\/\/[^"'\\\s]+$/.test(pref.wall)
          ? clean(pref.wall, 500)
          : '',
        idle: !!pref.idle,
        motion: !!pref.motion,
        sound: !!pref.sound,
      },
      +d.rev,
    )
    return json({ ok: true })
  }
  if (op === 'reports' && !post) {
    auth()
    return json(
      await all(
        "SELECT c.id,CASE json_extract(c.data,'$.state') WHEN 'reported' THEN '复核中' WHEN 'removed' THEN '已移除' ELSE '复核后保留' END status FROM config r JOIN config c ON c.id=json_extract(r.data,'$.id') WHERE r.id GLOB ? LIMIT 100",
        '61:report:' + uid + ':*',
      ),
    )
  }
  if (op === 'versions' && !post) {
    auth()
    allow('club')
    const id = q.get('id')
    check(/^[a-f0-9-]{36}$/.test(id), '文章编号无效')
    check((await get('six:post:' + id)).data?.uid === uid, '仅作者可见', 403)
    return json(
      (
        await all(
          "SELECT data FROM config WHERE id GLOB ? ORDER BY json_extract(data,'$.at') DESC",
          '61:revision:' + uid + ':' + id + ':*',
        )
      ).map((x) => JSON.parse(x.data)),
    )
  }
  if (op === 'garden') {
    allow('garden')
    const slug = (q.get('slug') || '').toLowerCase()
    if (!slug || post) auth()
    const owner = post || !slug ? uid : (await get('61:slug:' + slug)).data?.uid
    check(owner, '暂无公开主页', 404)
    const key = '61:profile:' + owner,
      record = await get(key),
      p = record.data || {}
    if (post) {
      await throttle('garden61', 12)
      const alias = clean(d.slug, 32).toLowerCase()
      check(
        /^[a-z0-9_-]{3,32}$/.test(alias) &&
          !['admin', 'official', 'system', 'eugene'].includes(alias),
        '地址用 3–32 位字母、数字、短横线或下划线',
      )
      check(!p.slug || p.slug === alias, '已发布的专属地址不可更换')
      check(record.rev === +d.rev, '资料已更新，请刷新', 409)
      const item = {
        slug: alias,
        bio: clean(d.bio, 200),
        nameColor: color(d.nameColor, '#215f60'),
        layout: ['center','split','compact'].includes(d.layout)?d.layout:'center',
        badge: ['auto','🌱','⭐','☕','🌙','🎧'].includes(d.badge)?d.badge:'auto',
        frame: color(d.frame, '#ffca79'),
        bg: ['forest', 'sea', 'sunset', 'ink'].includes(d.bg) ? d.bg : 'sea',
        friends: !!d.friends,
        badges: !!d.badges,
        posts: !!d.posts,
        visibility: ['public', 'friends'].includes(d.visibility)
          ? d.visibility
          : 'private',
        works: Array.isArray(d.works)
          ? d.works.map((k) => clean(k, 70)).slice(0, 8)
          : [],
      }
      if (!p.slug) {
        const insert = (id, obj) =>
          env.DB.prepare('INSERT INTO config(id,data) VALUES(?,?)').bind(
            id,
            JSON.stringify(obj),
          )
        try {
          await env.DB.batch([
            insert('61:slug:' + alias, { uid }),
            insert(key, item),
          ])
        } catch {
          check(false, '该地址已被使用，请换一个', 409)
        }
      } else await set(key, item, record.rev)
      log(
        '保存个性主页 · ' +
          item.visibility +
          ' · 作品 ' +
          item.works.length +
          ' 件',
        'profile',
      )
      return json({ ok: true })
    }
    const u = owner === uid ? user : (await get('u33:' + owner)).data
    const mine = owner === uid
    check(
      u?.status === 'active' &&
        (mine ||
          (!u.private6 &&
            p.slug === slug &&
            (p.visibility === 'public' ||
              (p.visibility === 'friends' &&
                uid &&
                (await get('six:peer:' + owner + ':' + uid)).data?.state ===
                  'friend')))),
      '暂无公开主页',
      404,
    )
    const stats =
      mine || p.badges
        ? await one(
            "SELECT coalesce(sum(max(0,json_extract(data,'$.amount'))),0) xp,count(*) tasks FROM config WHERE id GLOB ?",
            'six:ledger:' + owner + ':*',
          )
        : {}
    const articles =
      p.posts || mine
        ? await all(
            "SELECT json_extract(data,'$.id') id,json_extract(data,'$.title') title FROM config WHERE id GLOB 'six:post:*' AND json_extract(data,'$.uid')=? AND json_extract(data,'$.status')='published' ORDER BY json_extract(data,'$.at') DESC LIMIT 20",
            owner,
          )
        : []
    const friends = p.friends
      ? await all(
          "SELECT json_extract(u.data,'$.nick') nick FROM config f JOIN config u ON u.id='u33:'||substr(f.id,?) WHERE f.id GLOB ? AND json_extract(f.data,'$.state')='friend' AND NOT coalesce(json_extract(u.data,'$.private6'),0) AND json_extract(u.data,'$.status')='active' LIMIT 32",
          ('six:peer:' + owner + ':').length + 1,
          'six:peer:' + owner + ':*',
        )
      : []
    return json({
      mine,
      p,
      rev: record.rev,
      private: !!u.private6,
      nick: u.nick,
      ...avatarFields(u),
      stats,
      articles,
      friends,
    })
  }
  if (['comment', 'comments', 'report', 'vote'].includes(op)) {
    const topic = clean(post ? d.topic : q.get('topic'), 80)
    check(/^(game|post):[a-z0-9_-]{1,64}$/i.test(topic), '请指定对象')
    const game = topic.startsWith('game:'),
      id = topic.slice(5)
    allow(game ? 'games61' : 'club')
    if (game) {
      const site = (await get('site', true)).data
      check(
        !site?.hidden?.includes('games') &&
          site?.items?.some(
            (a) =>
              a.id === id &&
              a.type === 'games' &&
              !a.trash &&
              !a.draft &&
              !a.password &&
              !a.member &&
              (!a.publishAt || a.publishAt <= now) &&
              (!a.endAt || a.endAt > now),
          ),
        '游戏未公开',
        404,
      )
    } else {
      const article = (await get('six:post:' + id)).data
      check(
        article?.status === 'published' &&
          (await get('u33:' + article.uid)).data?.status === 'active',
        '文章未公开',
        404,
      )
    }
    const prefix = '61:comment:' + topic + ':'
    if (op === 'comments' && !post) {
      const rows = await all(
        "SELECT c.data FROM config c JOIN config u ON u.id='u33:'||json_extract(c.data,'$.uid') WHERE c.id GLOB ? AND json_extract(u.data,'$.status')='active' AND json_extract(c.data,'$.state')='published' ORDER BY json_extract(c.data,'$.at') LIMIT 150",
        prefix + '*',
      )
      return json({
        rows: rows.map(({ data }) => {
          const { uid, state, ...rest } = JSON.parse(data)
          return rest
        }),
        votes: await all(
          "SELECT json_extract(data,'$.choice') choice,count(*) n FROM config WHERE id GLOB ? GROUP BY choice",
          '61:vote:' + topic + ':*',
        ),
      })
    }
    auth()
    check(post)
    await throttle('comment61', 12)
    if (op === 'vote') {
      check(['yes', 'no'].includes(d.choice))
      await set('61:vote:' + topic + ':' + uid, { choice: d.choice }, 0)
      return json({ ok: true })
    }
    const parent = clean(d.parent, 130)
    const r =
      parent && parent.startsWith(topic + ':')
        ? await get('61:comment:' + parent)
        : null
    check(!parent || r?.data?.state === 'published', '回复目标已变化')
    if (op === 'report') {
      check(r?.data)
      await set('61:comment:' + parent, { ...r.data, state: 'reported' }, r.rev)
      await run(
        'INSERT OR REPLACE INTO config(id,data) VALUES(?,?)',
        '61:report:' + uid + ':' + parent,
        JSON.stringify({ id: '61:comment:' + parent }),
      )
      log('评论举报 · ' + parent, 'report')
    } else {
      const text = clean(d.text, 1200),
        cid = topic + ':' + uuid()
      check(text, '请输入内容')
      await set(
        '61:comment:' + cid,
        {
          id: cid,
          uid,
          nick: user.nick,
          at: now,
          text,
          parent,
          state: 'pending',
          score: game ? Math.max(1, Math.min(5, Math.round(+d.score || 5))) : 0,
        },
        0,
      )
      log('评论待审 · ' + cid + ' · ' + text.length + ' 字', 'comment')
    }
    return json({ ok: true })
  }
  check(false, '功能不存在', 404)
}
export async function archive61(env) {
  const { DB } = env
  const read = async (id) =>
    JSON.parse(
      (await DB.prepare('SELECT data FROM config WHERE id=?').bind(id).first())
        ?.data || 'null',
    )
  if (!(await read('61:flags'))?.backup) return
  const n = Math.floor((Date.now() + 28800000) / 86400000),
    site = await read('site')
  if (!site) return
  const data = JSON.stringify(site)
  if (new TextEncoder().encode(data).length > 1200000)
    throw Error('configuration size limit')
  const sealed = await protect(env, data)
  await DB.batch([
    DB.prepare('INSERT OR IGNORE INTO config(id,data) VALUES(?,?)').bind(
      '61:archive:' + n,
      JSON.stringify(sealed),
    ),
    DB.prepare("DELETE FROM config WHERE id GLOB '61:archive:*' AND id<?").bind(
      '61:archive:' + (n - 6),
    ),
  ])
}
