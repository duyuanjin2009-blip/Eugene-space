import {loginReward} from './six.js'
import {collections} from './collections.js'
import { fire } from './events.js'
import { cleanLabel } from './details40.js'
import { web, inspect } from './web-read.js'
import { jobs } from './transfer40.js'
import { connect } from './connect40.js'
const active = (x, now) => x.live && !(x.start > now || (x.end && x.end <= now))
// A ticket is scoped to an album and expires on any change of its PIN.
export async function albumAuth(req,x,env,now,hash,issue=false){
  if(!x.pass)return true
  const name='__Host-memo-'+x.id
  const ticket=req.headers.get('Cookie')?.split(/; */).find(v=>v.startsWith(name+'='))?.slice(name.length+1)||''
  const [expires,sig]=ticket.split('.')
  if(!issue&&!(+expires>now&&+expires<=now+3600000))return false
  const until=issue?now+3600000:expires
  const token=await hash([env.PEPPER,'memo',x.id,until,x.pass,env.PEPPER].join(':'))
  return issue?name+'='+until+'.'+token+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=3600':sig===token
}
const publishedAsset=(src,id)=>/^\/api\/file\/[a-zA-Z0-9_-]+$/.test(src)?src+'?album='+encodeURIComponent(id):src
export async function next(a) {
  const {
    env,
    req,
    ctx,
    now,
    post,
    path,
    q,
    one,
    all,
    run,
    get,
    isAdmin,
    accounts,
    check,
    json,
    parse,
    hash,
    uuid,
    throttle,
    visitor,
    protect,
  } = a
  if(path==='next/time'&&!post)return json({now:Date.now(),zone:'UTC'},200,{'Cache-Control':'private, no-store, max-age=0'})
  const admin = await isAdmin(),
    op = path.slice(5),
    d = post ? await parse(req, 1200000) : {},
    id = String(d.id || q.get('id') || '')
  const requireOwner = () => check(admin, '需要管理员权限', 401)
  const log = (msg, kind = 'settings') => fire(ctx, env, kind, msg)
  async function put(key, data, rev) {
    const s = JSON.stringify(data)
    const r = rev
      ? await run(
          'UPDATE config SET data=?,rev=rev+1 WHERE id=? AND rev=?',
          s,
          key,
          rev,
        )
      : await run('INSERT OR IGNORE INTO config(id,data) VALUES(?,?)', key, s)
    check(r.meta.changes, '该名称已使用或记录有更新，请重新打开', 409)
    return json({ ok: true, rev: (+rev || 0) + 1 })
  }
  if(op==='collection')return collections(a,admin,d,put,log)
  if(op==='checkin'){
    const {user}=await accounts.current()
    check(user?.uid&&user.status==='active','请登录后再签到',401)
    const key='daily5:'+user.uid
    const day=Math.floor((now+28800000)/86400000)
    const {data:v,rev}=await get(key)
    if(post&&v?.day!==day){
      const streak=v?.day===day-1?v.streak+1:1
      await put(key,{day,streak,total:(v?.total||0)+1,xp:(v?.xp||0)+10+Math.min(streak,7)},rev)
    }
    if(post)await loginReward(env,user,now,'checkin')
    const value=post?(await get(key)).data:v
    return json({checked:value?.day===day,total:value?.total||0,streak:value?.day>=day-1?value.streak:0,xp:value?.xp||0})
  }
  if(op==='sharedNotes'&&!post){
    const {user}=await accounts.current()
    const clause=" FROM config WHERE id GLOB 'kb5:*' AND (json_extract(data,'$.access')='public' OR (json_extract(data,'$.access')='selected' AND EXISTS (SELECT 1 FROM json_each(config.data,'$.members') AS member WHERE member.value=?)))"
    const uid=user?.uid||null
    if(!id)return json(await all("SELECT substr(id,5) id,json_extract(data,'$.title') title,json_extract(data,'$.category') category"+clause,uid))
    const v=await one("SELECT json_extract(data,'$.body') body"+clause+" AND id=?",uid,'kb5:'+id)
    check(v,'资料不存在或未授权',404)
    return json(v)
  }
  if(op==='notes'){
    requireOwner()
    const key='kb5:'+(id||uuid())
    if(!post&&!id)return json((await all("SELECT substr(id,5) id,rev,json_extract(data,'$.title') title,json_extract(data,'$.category') category,json_extract(data,'$.access') access FROM config WHERE id GLOB 'kb5:*' ORDER BY json_extract(data,'$.updated') DESC")))
    if(!post)return json((await get(key)).data)
    if(d.remove){
      const r=await run('DELETE FROM config WHERE id=? AND rev=?',key,d.rev)
      check(r.meta.changes,'资料已被修改，重新打开后再试',409)
      return json({ok:true})
    }
    if(d.changeAccess){
      const v=(await get(key)).data
      check(v&&['public','private','selected'].includes(d.access),'无效的资料或权限')
      const members=d.access==='selected'?[...new Set(String(d.members||'').trim().split(/[,，\s]+/).filter(Boolean))]:[]
      check(d.access!=='selected'||members.length>0&&members.length<=50&&members.every(x=>/^[\w-]{1,90}$/.test(x)),'请填写 1 至 50 个用户 ID')
      const res=await put(key,{...v,access:d.access,members,updated:now},d.rev)
      log('知识库权限变更 · '+v.title+' · '+d.access,'security')
      return res
    }
    check(d.category&&d.title&&typeof d.body==='string'&&d.body.length<=250000,'每份资料最多 25 万字')
    return put(key,{category:String(d.category).slice(0,50),title:String(d.title).slice(0,200),body:d.body,updated:now},d.rev)
  }
  if (op.startsWith('google')) return connect(a, admin, d, put, log)
  if (op === 'project' && !post) {
    await throttle('project40', 30)
    const g = (await get('site')).data?.items.find(
      (x) =>
        x.type === 'projects' &&
        x.id === id &&
        !x.draft && !x.trash &&
        !x.trash &&
        !(x.publishAt > now || (x.endAt && x.endAt <= now)),
    )?.github
    check(g && /^[a-z0-9_.-]+\/[a-z0-9_.-]+$/i.test(g.repo), '项目不可用', 404)
    const rel = g.releases?.[+q.get('rel')],
      file = rel?.assets?.[+q.get('asset')]
    const ref = q.get('mode') === 'branch' ? g.branch : rel?.tag
    const source =
      q.get('mode') === 'file'
        ? file?.url
        : ref
          ? 'https://codeload.github.com/' +
            g.repo +
            '/zip/refs/' +
            (q.get('mode') === 'branch' ? 'heads/' : 'tags/') +
            encodeURIComponent(ref)
          : ''
    check(
      source &&
        (source.startsWith(
          'https://github.com/' + g.repo + '/releases/download/',
        ) ||
          source.startsWith(
            'https://codeload.github.com/' + g.repo + '/zip/refs/',
          )),
      '附件不可用',
    )
    let url = source
    for (let i = 0; i < 4; i++) {
      const u = new URL(url)
      check(
        u.protocol === 'https:' &&
          !u.port &&
          !u.username &&
          !u.password &&
          [
            'github.com',
            'codeload.github.com',
            'objects.githubusercontent.com',
            'release-assets.githubusercontent.com',
            'github-releases.githubusercontent.com',
          ].includes(u.hostname),
        '无效来源',
      )
      const range = req.headers.get('range')
      const r = await fetch(url, {
        redirect: 'manual',
        headers: {
          'User-Agent': 'Eugene-Space',
          ...(range && /^bytes=\d+-\d*$/.test(range) ? { Range: range } : {}),
        },
      })
      if ([301, 302, 303, 307, 308].includes(r.status)) {
        url = r.headers.get('location')
        continue
      }
      check(
        r.ok && !/text\/html/i.test(r.headers.get('Content-Type')),
        '下载暂不可用',
        502,
      )
      const name =
        q.get('mode') === 'file'
          ? file.name
          : g.repo.split('/')[1] + '-' + ref + '.zip'
      const h = new Headers({
        'Content-Disposition':
          "attachment; filename*=UTF-8''" + encodeURIComponent(name),
        'Content-Type': 'application/octet-stream',
        'X-Content-Type-Options': 'nosniff',
      })
      for (const k of ['content-range', 'accept-ranges', 'content-length'])
        if (r.headers.has(k)) h.set(k, r.headers.get(k))
      log(
        '项目下载 · ' + cleanLabel(g.repo) + ' · ' + cleanLabel(name),
        'download',
      )
      return new Response(r.body, { status: r.status, headers: h })
    }
    check(false, '来源跳转过多')
  }
  if(op==='ota'&&!post){
    const model=q.get('model'),hardware=q.get('hardware'),channel=q.get('channel')||'stable'
    check(model&&hardware&&['stable','beta','alpha'].includes(channel),'请提供 model、hardware 和有效 channel')
    const site=(await get('site',true)).data
    const list=site?.hidden?.includes('firmware')?[]:(site?.items||[])
    const releases=list.filter(x=>x.type==='firmware'&&x.ota5===true&&!x.draft&&!x.trash&&!x.password&&!x.member&&
      (!x.publishAt||x.publishAt<=now)&&(!x.endAt||x.endAt>now)&&x.model5===model&&x.hw5===hardware&&x.channel5===channel&&
      x.version&&/^[a-f0-9]{64}$/i.test(x.sha)&&/^(https:\/\/|\/api\/file\/)/.test(x.download))
      .sort((a,b)=>(b.updated||0)-(a.updated||0))
    const x=releases[0]
    return json(x?{available:true,model,hardware,channel,version:x.version,url:new URL(x.download,a.req.url).href,sha256:x.sha,
      instructions:x.steps5,rollback:x.rollback5,notes:x.subtitle,id:x.id}:{available:false})
  }
  if (op === 'rank') {
    const rows = await all(
      "SELECT substr(item,6) id,sum(n) total,sum(case when day=date('now','+8 hours') then n else 0 end) today,sum(case when day>=date('now','+8 hours','-6 days') then n else 0 end) week FROM stats WHERE item LIKE 'game:%' GROUP BY item",
    )
    const allowed = (await get('site', true)).data?.items
      ?.filter(
        (x) =>
          x.type === 'games' &&
          !x.draft &&
          !(x.publishAt > now || (x.endAt && x.endAt <= now)),
      )
      .map((x) => x.id)
    return json(rows.filter((x) => !allowed || allowed.includes(x.id)))
  }
  if (['form', 'link', 'album'].includes(op)) {
    const prefix = 'e40:' + op + ':',
      label = { form: '表单', link: '短链接', album: '纪念册' }[op]
    if (!id && !post) {
      if (op === 'link' || q.has('manage')) requireOwner()
      const rows = await all(
        "SELECT data,rev FROM config WHERE id GLOB ? ORDER BY json_extract(data,'$.at') DESC",
        prefix + '*',
      )
      return json(
        rows.flatMap((r) => {
          const { pass, ...x } = JSON.parse(r.data)
          return admin && q.has('manage')
            ? [{ ...x, locked: !!pass, rev: r.rev }]
            : active(x, now) && !x.hidden
              ? [
                  {
                    id: x.id,
                    title: x.title,
                    intro: x.intro,
                    cover: op==='album'?x.pass||x.member?'':publishedAsset(x.cover,x.id):x.cover,
                    at: x.at,
                  },
                ]
              : []
        }),
      )
    }
    check(
      /^[A-Za-z0-9_-]{2,64}$/.test(id),
      '标识限 2–64 位字母、数字、短横线和下划线',
    )
    const key = prefix + id,
      { data: x, rev } = await get(key)
    if (post && d.save) {
      requireOwner()
      const y = d.data
      check(
        y?.title?.trim() && (!y.end || y.end > y.start),
        '检查名称与起止时间',
      )
      y.id = id
      y.at = now
      delete y.pass
      if(op==='album'){
        check(Array.isArray(y.media)&&y.media.length<=500&&(y.media.length||y.page),'请上传 1–500 项素材或填写成品地址')
        if(d.pin)y.pass=await hash(env.PEPPER+':album:'+id+':'+d.pin)
        else if(x?.pass&&!d.clear)y.pass=x.pass
      }
      if (op === 'link') {
        let u
        try {
          u = web(y.url)
        } catch {}
        check(u && u.protocol === 'https:', '仅支持公开 HTTPS 目标')
        y.hits = x?.hits || 0
        if (d.pin) y.pass = await hash(env.PEPPER + id + d.pin)
        else if (x?.pass && !d.clear) y.pass = x.pass
      }
      if (op === 'form') {
        check(
          y.fields?.length > 0 &&
            y.fields.length <= 80 &&
            y.fields.every(
              (f) =>
                f.label &&
                [
                  'text',
                  'area',
                  'number',
                  'date',
                  'email',
                  'radio',
                  'multi',
                  'rating',
                  'select',
                  'phone',
                ].includes(f.type),
            ),
          '请检查字段',
        )
        const previous=new Set()
        for(const f of y.fields){
          check(/^[a-zA-Z0-9_-]{1,80}$/.test(f.key)&&!previous.has(f.key),'问题标识无效')
          check(!f.when||(previous.has(f.when)&&typeof f.equals==='string'&&f.equals.trim()),'显示条件需要选择在前的问题并填写匹配答案')
          previous.add(f.key)
        }
        y.hits = x?.hits || 0
      }
      const res = await put(key, y, d.rev)
      log(
        label +
          ' · ' +
          cleanLabel(y.title) +
          ' · ' +
          (y.live ? '开放' : '停用') +
          ' · ' +
          id,
      )
      return res
    }
    check(x && (active(x, now) || (admin && !post)), '内容未开放或已截止', 404)
    if (op === 'link') {
      if (!post) return json({ title: x.title, locked: !!x.pass })
      await throttle('links40', 24)
      check(
        !x.pass ||
          x.pass === (await hash(env.PEPPER + id + String(d.pin || ''))),
        '口令不正确',
        403,
      )
      const hit = await run(
        "UPDATE config SET data=json_set(data,'$.hits',coalesce(json_extract(data,'$.hits'),0)+1) WHERE id=? AND rev=? AND (?=0 OR json_extract(data,'$.hits')<?)",
        key,
        rev,
        +x.cap || 0,
        +x.cap || 0,
      )
      check(hit.meta.changes, '已达到访问上限或链接已更新')
      return json({ url: x.url })
    }
    if(op==='album'){
      const {pass,...view}=x
      if(!admin&&x.member)check((await accounts.current()).user,'请登录后访问',403)
      if(!admin&&pass&&!await albumAuth(req,x,env,now,hash)){
        if(!post)return json({locked:true,title:x.title})
        await throttle('memo-unlock',10)
        check(d.pin && await hash(env.PEPPER+':album:'+id+':'+d.pin)===pass,'访问口令不正确',403)
        return json({ok:true},200,{'Set-Cookie':await albumAuth(req,x,env,now,hash,true)})
      }
      return json({...view,rev,media:(view.media||[]).map(m=>({...m,src:publishedAsset(m.src,id)})),music:publishedAsset(view.music,id),cover:publishedAsset(view.cover,id)})
    }
    if (!post) return json({ ...x, rev })
    check(op === 'form')
    await throttle('form40', 12)
    const user = (await accounts.current()).user
    check(!x.member || user, '请先登录', 403)
    const shown=new Map()
    const answers = x.fields.map((f) => {
      if(f.when&&!shown.get(f.when)?.includes(f.equals))return [f.label,'']
      const raw = d.values?.[f.key],
        v = Array.isArray(raw) ? raw.map(String) : [String(raw ?? '').trim()]
      check(
        v.length <= 100 &&
          v.every((t) => t.length <= 4000) &&
          (f.type === 'multi' || v.length === 1),
        '内容过长',
      )
      check(!f.required || v.some((t) => t.trim()), '请填写 ' + f.label)
      for (const t of v.filter(Boolean)) {
        if (['select', 'multi', 'radio'].includes(f.type))
          check(f.options.includes(t), '选项已变更')
        if (f.type === 'rating') check(/^[1-5]$/.test(t))
        if (f.type === 'email')
          check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t), '邮箱格式不正确')
        if (f.type === 'number') check(Number.isFinite(+t))
        if (f.type === 'phone')
          check(/^[+0-9 ()-]{5,25}$/.test(t), '电话格式不正确')
        if (f.type === 'date') check(Number.isFinite(Date.parse(t)))
      }
      shown.set(f.key,v.map(t=>t.trim()))
      return [f.label, v.join('、')]
    })
    const rid =
      'e40:result:' +
      id +
      ':' +
      (x.once ? await hash(id + (user?.uid || visitor)) : uuid())
    const receipt=uuid().slice(0,13).toUpperCase()
    const payload = JSON.stringify({
      at: now,receipt,
      who: user?.nick || '访客',
      answers,
    })
    check(payload.length <= 48000, '请精简回答')
    const res = await run(
      'INSERT OR IGNORE INTO config(id,data) SELECT ?,? WHERE EXISTS(SELECT 1 FROM config WHERE id=? AND rev=?) AND (?=0 OR (SELECT count(*) FROM config WHERE id GLOB ?)<?)',
      rid,
      payload,
      key,
      rev,
      +x.cap || 0,
      'e40:result:' + id + ':*',
      +x.cap || 0,
    )
    check(res.meta.changes, '已提交、名额已满或表单已变更', 409)
    await run(
      "UPDATE config SET data=json_set(data,'$.hits',coalesce(json_extract(data,'$.hits'),0)+1) WHERE id=?",
      key,
    )
    log(
      '表单　' +
        cleanLabel(x.title) +
        '\n提交人　' +
        cleanLabel(user?.nick || '访客') +
        '\n填写 ' +
        answers.filter((x) => x[1]).length +
        ' / ' +
        answers.length +
        ' 项 · 已保存 · 回执 '+receipt,
      'event',
    )
    return json({ ok: true,receipt,at:now })
  }
  if (op === 'research' && post) {
    const c = (await get('search40')).data || {}
    check(admin || c.guest, '站长暂未开放联网研究', 403)
    await throttle('web40', admin ? 45 : 6)
    if (d.url) {
      check(admin, '仅管理员可直接读取页面', 403)
      try {
        const p = await inspect(d.url, true, false)
        return json([
          { title: p.title, url: p.url, text: p.body.slice(0, 7000) },
        ])
      } catch {
        check(false, '未能读取公开正文')
      }
    }
    check(c.secret && d.query?.trim(), '请先配置搜索 API 并输入关键词')
    const secret = await protect(env, c.secret, true),
      query = d.query.slice(0, 250)
    const brave = c.provider === 'brave',
      exa = c.provider === 'exa'
    const r = await fetch(
      brave
        ? 'https://api.search.brave.com/res/v1/web/search?count=6&q=' +
            encodeURIComponent(query)
        : exa
          ? 'https://api.exa.ai/search'
          : 'https://api.tavily.com/search',
      {
        method: brave ? 'GET' : 'POST',
        headers: brave
          ? { 'X-Subscription-Token': secret }
          : {
              'Content-Type': 'application/json',
              ...(exa
                ? { 'x-api-key': secret }
                : { Authorization: 'Bearer ' + secret }),
            },
        body: brave
          ? undefined
          : JSON.stringify(
              exa
                ? {
                    query,
                    numResults: 6,
                    contents: { text: { maxCharacters: 1500 } },
                  }
                : { query, max_results: 6 },
            ),
        signal: AbortSignal.timeout(15000),
      },
    )
    check(r.ok, '搜索服务未响应，请检查权限和额度 · ' + r.status)
    const v = await r.json()
    return json(
      (brave ? v.web?.results || [] : v.results || [])
        .slice(0, 6)
        .map((t) => ({
          title: t.title,
          url: t.url,
          text: String(t.content || t.text || t.description || '').slice(
            0,
            1800,
          ),
        })),
    )
  }
  requireOwner()
  if (op === 'load') return jobs(a, d)
  if (op === 'results') {
    check(/^[a-zA-Z0-9_-]{2,64}$/.test(id))
    return json(
      (
        await all(
          "SELECT data FROM config WHERE id GLOB ? ORDER BY json_extract(data,'$.at') DESC LIMIT 500 OFFSET ?",
          'e40:result:' + id + ':*',
          +q.get('skip') || 0,
        )
      ).map((r) => JSON.parse(r.data)),
    )
  }
  if (op === 'events') {
    const skip = Math.max(0, +q.get('skip') || 0)
    if (q.has('visits'))
      return json(
        await all(
          'SELECT at,kind,path,masked,seconds,actions FROM visits354 ORDER BY at DESC LIMIT 250 OFFSET ?',
          skip,
        ),
      )
    return json(
      await all(
        'SELECT at,kind,body,visit,(SELECT group_concat(DISTINCT status) FROM queue354 q WHERE q.job=e.job) state FROM events354 e ORDER BY at DESC,id DESC LIMIT 250 OFFSET ?',
        skip,
      ),
    )
  }
  if (op === 'maintenance') {
    const key = 'gate40'
    if (!post) return json(await get(key))
    const { live, title, text, start, end } = d
    check(
      !live || (title && text && (!end || end > Math.max(start || 0, now))),
      '检查维护说明和结束时间',
    )
    const r = await put(
      key,
      { live, title, text, start, end, stamp: now },
      d.rev,
    )
    log('维护模式 · ' + (live ? '开启' : '关闭') + ' · ' + cleanLabel(title))
    return r
  }
  if (op === 'bots') {
    const { data: c, rev } = await get('search40')
    if (!post)
      return json({
        provider: c?.provider,
        guest: c?.guest,
        configured: !!c?.secret,
        rev,
      })
    const secret = d.key
      ? await protect(env, d.key)
      : d.clear
        ? null
        : c?.secret
    check(
      !secret || d.key || d.provider === c.provider,
      '更换搜索商时需要输入对应密钥',
    )
    const r = await put(
      'search40',
      { secret, provider: d.provider, guest: !!d.guest },
      d.rev,
    )
    log(
      '联网研究 · ' + d.provider + ' · ' + (d.guest ? '开放访客' : '仅管理员'),
      'aiChange',
    )
    return r
  }
  if (op === 'backup' && post) {
    const sets = {
      content:
        "id='site' OR id GLOB 'detail:*' OR id GLOB 'web:*' OR id GLOB 'game:*' OR id GLOB 'project:*'",
      prefs: "id IN ('folders','popups','alert354','gate40')",
      apps: "id GLOB 'daily5:*' OR id GLOB 'kb5:*' OR id GLOB 'collection5:*' OR id GLOB 'e40:*' OR id GLOB 'link:*' OR id GLOB 'reply:*'",
      secrets: "id IN ('service33','ai','github','search40','google40')",
      records: "id GLOB 'event33:*' OR id GLOB 'delivery33:*'",
    }
    const tables = {
      files: 'files',
      stats: 'stats',
      comments: 'board',
      events: 'events354',
      visits: 'visits354',
    }
    const rows =
      sets[d.group] && Object.hasOwn(sets, d.group)
        ? 'SELECT * FROM config WHERE ' + sets[d.group]
        : Object.hasOwn(tables, d.group)
          ? 'SELECT * FROM ' + tables[d.group]
          : null
    check(rows)
    if (!d.skip) log('导出 · ' + cleanLabel(d.group), 'backup')
    return json(
      await all(rows + ' ORDER BY rowid LIMIT 50 OFFSET ?', +d.skip || 0),
    )
  }
  check(false, '没有此操作', 404)
}
