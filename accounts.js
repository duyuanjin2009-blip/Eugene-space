import { avatarFields, avatarIcons } from './public/avatar-data.js'
import {issueMember} from './test-member.js'
import {loginReward} from './six.js'
import {queueReview} from './review5.js'
import {detail as noticeDetail,describe,describeInput,fileInfo,cleanLabel} from './details40.js'
import { fire, conf } from './events.js'
import { mirror } from './watch.js'
import { center } from './bulletin.js'
import { memberTools } from './account-tools.js'
import { channel, sendMail, mailValid, templates } from './mail.js'
import { leaveRooms } from './extensions.js'
const day = 86400000
// Keep room in the existing JSON request budget for the other sign-in fields.
const mailFits = length => Number.isSafeInteger(length) && length > 0 && length + 9000 <= 128000
import {rememberFace} from './features63.js'
export function mailCode(c) {
  const mixed=c.codeStyle==='mixed'
  const alphabet=mixed?'23456789ABCDEFGHJKLMNPQRSTUVWXYZ':'0123456789'
  const size=Number(c.digits)
  if(!mailFits(size)||(mixed&&size<2))throw Error('请检查邮件验证码配置')
  const range=256-256%alphabet.length
  const bytes=new Uint8Array(Math.min(4096,size+8))
  let code
  do {
    code=''
    while(code.length<size){
      crypto.getRandomValues(bytes)
      for(const n of bytes){
        if(n<range)code+=alphabet[n%alphabet.length]
        if(code.length===size)break
      }
    }
  }while(mixed&&(!/[A-Z]/.test(code)||!/[0-9]/.test(code)))
  return code
}
const defaults = {
  codeStyle:'digits',
  register: true,
  byName: true,
  byMail: true,
  review: false,
  invite: '',
  sender: 'Eugene Space',
  digits: 6,
  minutes: 5,
  delay: 60,
  price: 0,
  alerts: false,
  welcome: false,
  templates,
  primary: null,
  backup: null,
  guard: {},
}
const actions = [
  'register',
  'login',
  'send',
  'mailLogin',
  'reset',
  'bind',
  'admin',
]
const roles = ['member', 'editor', 'moderator']
const normalize = (v) =>
  String(v || '')
    .normalize('NFKC')
    .trim()
const handle = (v) => normalize(v).toLowerCase()
const email = (v) =>
  String(v || '')
    .trim()
    .toLowerCase()
const accountKey = (uid) => 'u33:' + uid
const idOk = (id) => /^[a-f0-9-]{36}$/.test(id)
const mask = (c) =>
  c ? { ...c, secret: undefined, configured: !!c.secret } : null
const profile = (u) => ({
  uid: u.uid,
  name: u.name,
  nick: u.nick,
  newsletter: u.newsletter !== false,
  email: u.email || '',
  ...avatarFields(u),
  bio: u.bio || '',
  role: u.role,
  created: u.created,
  last: u.last,
  status: u.status,
})
const challengeRules = (cfg, env) =>
  Object.fromEntries(
    actions.map((a) => [
      a,
      cfg.guard?.[a] !== false &&
        !!(cfg.tsKey || env.TS_KEY) &&
        !!(cfg.tsSecret || env.TS_SECRET),
    ]),
  )
export async function userSession({ req, hash, get, now }) {
  const raw = req.headers
    .get('Cookie')
    ?.match(/(?:^|; *)__Host-room=([a-f0-9-]{36})/)?.[1]
  if (!raw) return {}
  const token = await hash(raw)
  const s = (await get('chatSession:' + token)).data
  if (!s || s.guest || s.expires <= now) return {}
  const u = await get(accountKey(s.uid))
  if (!u.data || u.data.status !== 'active' || s.epoch !== (u.data.epoch || 0))
    return {}
  return { token, user: u.data, rev: u.rev }
}
export function accountService(x) {
  const {
    req,
    env,
    path,
    post,
    ctx,
    now,
    one,
    all,
    run,
    get,
    stmt,
    isAdmin,
    throttle,
    check,
    json,
    parse,
    clean,
    uuid,
    visitor,
    ip,
    inc,
    hash,
    password,
    same,
    protect,
  } = x
  let configPromise
  const config = () =>
    (configPromise ??= get('service33').then((r) => ({
      ...defaults,
      ...r.data,
      templates: { ...templates, ...r.data?.templates },
    })))
  const put = (id, data) =>
    run(
      'INSERT INTO config(id,data) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data,rev=rev+1',
      id,
      JSON.stringify(data),
    )
  const insert = (id, data) =>
    stmt('INSERT INTO config(id,data) VALUES(?,?)', id, JSON.stringify(data))
  const change = async (id, data, rev) => {
    const r = await run(
      'UPDATE config SET data=?,rev=rev+1 WHERE id=? AND rev=?',
      JSON.stringify(data),
      id,
      rev,
    )
    check(r.meta.changes, '信息已变动，请刷新后重试', 409)
  }
  const track = async (kind, uid = '', extra='') => {
    const k =
      { 登录: 'signin', 注册: 'signup', 密码找回: 'reset', 注销: 'deleteUser' }[
        kind
      ] ||
      (/人机/.test(kind)
        ? 'challenge'
        : /管理/.test(kind)
          ? 'manage'
          : /邮箱|mail|bind/.test(kind)
            ? 'bind'
            : /配置/.test(kind)
              ? 'security'
              : 'profile')
    fire(ctx, env, k, cleanLabel(kind)+(uid?' · 用户 '+cleanLabel(uid):'')+extra+'\n'+noticeDetail(req,{ok:true,status:200},'account/'+k))
    return put('event33:' + now + ':' + uuid(), { kind, uid, at: now })
  }
  const current = () => userSession(x)
  const guard = async (action, d, candidate) => {
    const c = await config()
    if (!candidate && !challengeRules(c, env)[action]) return
    const token = d?.token || d?.['cf-turnstile-response']
    check(
      typeof token === 'string' && token.length > 0 && token.length < 2049,
      '请先完成人机验证',
      403,
    )
    const secret =
      candidate?.secret ||
      (candidate
        ? env.TS_SECRET
        : c.tsSecret
          ? await protect(env, c.tsSecret, true)
          : env.TS_SECRET)
    let ok = false
    try {
      const r = await fetch(
        'https://challenges.cloudflare.com/turnstile/v0/siteverify',
        {
          method: 'POST',
          body: new URLSearchParams({ secret, response: token, remoteip: ip }),
          signal: AbortSignal.timeout(12000),
        },
      )
      const result = await r.json()
      ok =
        r.ok &&
        result.success &&
        result.hostname === new URL(req.url).hostname &&
        result.action === 'es_' + action
    } catch {
      check(false, '验证服务暂不可用，请刷新后重试', 503)
    }
    await inc('guard:' + action + ':' + (ok ? 'ok' : 'blocked'))
    if (!ok) await track('人机验证拦截 · ' + action)
    check(ok, '人机验证未通过或已过期，请重新验证', 403)
  }
  async function publicConfig() {
    const c = await config()
    return {
      register: c.register,
      byName: c.byName,
      byMail: c.byMail,
      mail: !!c.primary,
      review: c.review,
      invite: !!c.invite,
      delay: c.delay,
      minutes: c.minutes,
      digits: c.digits,
      codeStyle:c.codeStyle,
      key: c.tsKey || env.TS_KEY || '',
      guard: challengeRules(c, env),
    }
  }
  const username = async (n) => 'chatUser:' + (await hash(handle(n)))
  const emailKey = async (e) => 'mail33:' + (await hash(e))
  const validateName = (n) =>
    check(
      /^[\p{L}\p{N} _-]{1,24}$/u.test(n) &&
        !/(管理员|站长|eugene|admin|系统|官方)/i.test(n),
      '请使用 1–24 位汉字、字母、数字、空格、下划线或短横线，避开站点保留名称',
    )
  const validatePassword = (p) =>
    check(
      typeof p === 'string' && p.length >= 12 && p.length <= 128,
      '密码需 12–128 个字符',
    )
  const proof = async (p, uid) => password(p, uid + env.PEPPER)
  const verifyPassword = async (u, p) => {
    check(
      typeof p === 'string' &&
        p.length <= 128 &&
        same(u.proof, await proof(p, u.uid)),
      '账号或密码不正确',
      403,
    )
  }
  const sessionCookie = (v, ttl) => ({
    'Set-Cookie':
      '__Host-room=' +
      v +
      '; Secure; HttpOnly; Path=/; SameSite=Strict; Max-Age=' +
      ttl,
  })
  async function devices(uid) {
    return all(
      "SELECT id,data FROM config WHERE id GLOB 'chatSession:*' AND json_extract(data,'$.uid')=? AND json_extract(data,'$.expires')>?",
      uid,
      now,
    )
  }
  async function revoke(uid, keep = '', sid = '') {
    for (const r of await devices(uid)) {
      const tok = r.id.slice('chatSession:'.length)
      if (tok === keep || (sid && JSON.parse(r.data).sid !== sid)) continue
      await run('DELETE FROM config WHERE id=?', r.id)
      if (env.ROOMS) await leaveRooms(env, all, run, tok)
    }
  }
  const dispatch = async (c, to, kind, code) => {
    try {
      await sendMail(x, c, to, kind, code)
    } catch (e) {
      check(false, e.message, 502)
    }
  }
  const otpKey = async (to, purpose, uid) =>
    'otp33:' +
    (await hash([to, purpose, purpose === 'bind' ? uid : ''].join('|')))
  const digest = (key, nonce, v) =>
    hash(env.PEPPER + '|' + key + '|' + nonce + '|' + v)
  async function sendCode(c, d, u) {
    const to = email(d.email),
      purpose = d.purpose
    check(c.primary, '发信服务尚未开启，可使用用户名登录或联系站长', 503)
    check(
      mailValid(to) && ['signup', 'signin', 'reset', 'bind'].includes(purpose),
      '请检查邮箱地址与用途',
    )
    if (purpose === 'bind') check(u, '请先登录', 401)
    if (purpose === 'signup')
      check(c.register && c.byMail, '邮箱注册未开放', 403)
    await guard('send', d)
    await throttle('mail33', 12, 600000)
    const alias = await emailKey(to)
    const entry = (await get(alias)).data
    const allowed = ['signup', 'bind'].includes(purpose) ? !entry : !!entry
    if (!allowed) {
      await put('delivery33:' + now + ':' + uuid(), {
        kind: purpose,
        at: now,
        recipient: to[0] + '***@' + to.split('@')[1],
        channel: '站内',
        ok: false,
        reason: '未发送 · 账号绑定状态与用途不符',
      })
      check(
        false,
        '未发送，请核对邮箱和用途。已绑定邮箱请选择登录或找回密码，首次使用请选择注册。',
        400,
      )
    }
    const wait = await one(
      'INSERT INTO limits VALUES(?,1,?) ON CONFLICT(id) DO UPDATE SET expiry=excluded.expiry WHERE expiry<=? RETURNING expiry',
      'cool33:' + alias,
      now + c.delay * 1000,
      now,
    )
    check(wait, '该邮箱刚刚申请过验证码，请稍后再试', 429)
    const flow=uuid()
    if (allowed) {
      const key = await otpKey(to, purpose, u?.uid)
      const code = mailCode(c)
      const nonce = uuid()
      await put(key, {
        nonce,
        guarded: challengeRules(c,env).send?await hash(flow):'',
        proof: await digest(key, nonce, code),
        tries: 0,
        expires: now + c.minutes * 60000,
      })
      try {
        await dispatch(c, to, purpose, code)
      } catch (e) {
        await run(
          "DELETE FROM config WHERE id=? AND json_extract(data,'$.nonce')=?",
          key,
          nonce,
        )
        await run(
          'DELETE FROM limits WHERE id=? AND expiry=?',
          'cool33:' + alias,
          now + c.delay * 1000,
        )
        throw e
      }
    }
    return json({ ok: true, flow, delay: c.delay })
  }
  // The email code must still be consumed atomically. Only the same challenged
  // delivery, recipient and purpose can satisfy the second bot check.
  async function mailGuard(c,action,d,to,purpose,uid='') {
    if(to && challengeRules(c,env).send && challengeRules(c,env)[action]) {
      const record=(await get(await otpKey(to,purpose,uid))).data
      if(record?.guarded && typeof d.flow==='string' && record.guarded===await hash(d.flow) && record.expires>now && record.tries<5) return record.nonce
    }
    await guard(action,d)
  }
  async function consume(to, purpose, code, uid = '', challengeNonce) {
    const key = await otpKey(to, purpose, uid)
    const invalid = '验证码无效、已用完或已过期，请重新申请'
    code=typeof code==='string'?code.trim().toUpperCase():''
    check(mailValid(to) && /^[0-9A-Z]+$/.test(code), invalid, 403)
    const r = await one(
      "UPDATE config SET data=json_set(data,'$.tries',json_extract(data,'$.tries')+1),rev=rev+1 WHERE id=? AND json_extract(data,'$.expires')>? AND json_extract(data,'$.tries')<5 RETURNING data,rev",
      key,
      now,
    )
    check(r, invalid, 403)
    const v = JSON.parse(r.data)
    check(!challengeNonce || challengeNonce===v.nonce,invalid,403)
    check(same(v.proof, await digest(key, v.nonce, code)), invalid, 403)
    check(
      (await run('DELETE FROM config WHERE id=? AND rev=?', key, r.rev)).meta
        .changes,
      invalid,
      403,
    )
  }
  async function createSession(c, u, remember, recovery,method='密码') {
    if (u.status === 'pending') return json({ pending: true, recovery })
    check(u.status === 'active', '账号已停用，请联系站长', 403)
    const raw = uuid(),
      seconds = remember ? 2592000 : 86400
    const country=/^[A-Z]{2}$/.test(req.cf?.country)&&req.cf.country!=='XX'?req.cf.country:''
    const previous=u.country63
    const changed=!!(country&&previous&&country!==previous)
    const agent = clean(req.headers.get('User-Agent'), 150)
    const seen = (await devices(u.uid)).some(
      (r) => JSON.parse(r.data).agent === agent,
    )
    const t = await hash(raw)
    await put('chatSession:' + t, {
      uid: u.uid,
      nick: u.nick,
      sid: uuid(),
      agent,country,
      epoch: u.epoch || 0,
      created: now,
      expires: now + seconds * 1000,
    })
    await run(
      "UPDATE config SET data=json_set(data,'$.last',?,'$.country63',?) WHERE id=?",
      now,country||previous||'',
      accountKey(u.uid),
    )
    await track('登录', u.uid,'\n显示名 '+cleanLabel(u.nick)+' · 身份 '+u.role+' · 方式 '+method+' · '+(seen?'常用设备':'首次使用此设备')+'\n客户端 '+cleanLabel(agent)+' · 会话 '+(remember?'30 天':'24 小时'))
    ctx.waitUntil(loginReward(env,u,now).catch(()=>console.warn('login reward pending')))
    if (!seen) fire(ctx, env, 'device', '新设备登录 · '+cleanLabel(u.nick)+' · '+cleanLabel(agent))
    if(changed){
      const text='登录地区变化 · '+previous+' → '+country+' · '+new Date(now).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai'})+' 北京时间。地区由网络估算，漫游或代理也可能触发。若非本人操作，请退出其他设备并修改密码。'
      fire(ctx,env,'security',text+' · '+cleanLabel(u.nick))
      await put('six:note:'+u.uid+':'+uuid(),{at:now,text,ref:''})
      if(!recovery&&c.alerts&&u.email)ctx.waitUntil(sendMail(x,c,u.email,'notice','',{title:'Eugene Space · 登录地区变化',body:text+'<br><a href="https://duyuanjin2009.site/#account">查看登录设备</a>'}).catch(()=>{}))
    }else if (!seen && !recovery && c.alerts && u.email)
      ctx.waitUntil(sendMail(x, c, u.email, 'login').catch(() => {}))
    return json({ ok: true, recovery }, 200, sessionCookie(raw, seconds))
  }
  async function register(c, d, identity) {
    const name = normalize(d.name || d.nick),
      to = email(d.email)
    check(c.register && (to ? c.byMail : c.byName), '暂未开放该注册方式', 403)
    const verified=await mailGuard(c,'register',d,to,'signup')
    check(
      !c.invite ||
        same(await hash(env.PEPPER + String(d.invite || '')), c.invite),
      '邀请码不正确',
      403,
    )
    validateName(name)
    validatePassword(d.pass)
    const key = await username(name)
    check(!(await get(key)).data, '该用户名已使用，请选择其他名称', 409)
    if (to) {
      check(c.primary, '邮箱服务未开启', 403)
      await consume(to, 'signup', d.otp,'',verified)
    }
    const uid = uuid(),
      recovery = uuid()
    const u = {
      uid,
      name,
      nick: name,
      email: to,
      created: now,
      role: 'member',
      status: c.review ? 'pending' : 'active',
      epoch: 1,
      proof: await proof(d.pass, uid),
      recovery: await hash(env.PEPPER + recovery),
    }
    const rows = [insert(key, { uid }), insert(accountKey(uid), u)]
    if(identity)rows.push(insert(identity.key,{uid,provider:identity.provider,created:now}))
    if (to) rows.push(insert(await emailKey(to), { uid }))
    try {
      await env.DB.batch(rows)
    } catch {
      check(false, '用户名或邮箱未能登记，请刷新后重试', 409)
    }
    if(u.status==='pending')queueReview(ctx,env,accountKey(uid),u.nick)
    await track('注册',uid,' · '+cleanLabel(u.nick)+' · '+(identity?.provider||(to?'邮箱':'用户名')))
    if (to && c.welcome)
      ctx.waitUntil(sendMail(x, c, to, 'welcome').catch(() => {}))
    return createSession(c,u,d.remember,recovery,identity?.provider||'注册后登录')
  }
  async function login(c, d, byCode) {
    const verified=byCode?await mailGuard(c,'mailLogin',d,email(normalize(d.name||d.nick||d.email)),'signin'):await guard('login',d)
    const n = normalize(d.name || d.nick || d.email)
    const key = n.includes('@') ? await emailKey(email(n)) : await username(n)
    if (byCode) {
      check(c.primary, '邮箱服务未开启', 403)
      await consume(email(n), 'signin', d.otp,'',verified)
    }
    const info = (await get(key)).data
    let u = info?.uid ? (await get(accountKey(info.uid))).data : null
    if (!u && info?.proof && !byCode) {
      await verifyPassword(info, d.pass)
      u = {
        uid: info.uid,
        name: n,
        nick: n,
        created: now,
        email: '',
        proof: info.proof,
        role: 'member',
        status: 'active',
        epoch: 1,
      }
      try {
        await env.DB.batch([
          insert(accountKey(u.uid), u),
          stmt(
            'UPDATE config SET data=? WHERE id=?',
            JSON.stringify({ uid: u.uid }),
            key,
          ),
        ])
      } catch {
        check(false, '账号迁移中，请重试', 409)
      }
    } else {
      check(
        u && (!n.includes('@') || u.email === email(n)),
        '账号或密码不正确',
        403,
      )
      if (!byCode) await verifyPassword(u, d.pass)
    }
    return createSession(c,u,d.remember,undefined,byCode?'邮箱验证码':'密码')
  }

  async function settings(c, d) {
    const n = (v, min, max, def) => {
      const r = Number(v ?? def)
      check(Number.isInteger(r) && r >= min && r <= max, '配置数字超出范围')
      return r
    }
    if (d.part === 'guard') {
      c.guard = Object.fromEntries(actions.map((a) => [a, !!d.guard?.[a]]))
      if (d.resetKeys) {
        check(env.TS_KEY && env.TS_SECRET, '没有可恢复的站点密钥')
        delete c.tsKey
        delete c.tsSecret
      } else if (d.secret || (d.key && d.key !== c.tsKey)) {
        check(
          /^[\w-]{10,120}$/.test(d.key) && d.secret && d.secret.length <= 256,
          '请同时填写两项密钥并完成验证',
        )
        await guard('keytest', d, { secret: d.secret })
        c.tsKey = d.key
        c.tsSecret = await protect(env, d.secret)
      }
    } else if (d.part === 'mail') {
      c.primary = await channel(d.primary, c.primary, x)
      c.backup = await channel(d.backup, c.backup, x)
      check(
        c.primary || !c.register || c.byName,
        '请先开启用户名注册或暂停注册，再关闭邮件服务',
      )
      c.sender = clean(d.sender, 48) || 'Eugene Space'
      check(!/[\r\n<>]/.test(c.sender), '请检查发件名称')
      c.minutes = n(d.minutes, 1, 30, 5)
      c.digits = Number(d.digits ?? c.digits)
      c.codeStyle = (d.codeStyle ?? c.codeStyle)==='mixed'?'mixed':'digits'
      check(mailFits(c.digits),'请填写正整数，验证码与登录信息须能通过接口传输')
      check(c.codeStyle!=='mixed'||c.digits>=2,'字母和数字混合至少需要两个字符')
      c.delay = n(d.delay, 30, 600, 60)
      c.price = Math.min(100, Math.max(0, +d.price || 0))
      c.welcome = !!d.welcome
      c.alerts = !!d.alerts
    } else if (d.part === 'template') {
      check(Object.hasOwn(templates, d.kind), '模板不存在')
      const body = clean(d.body, 6000),
        title = clean(d.title, 100)
      check(body && title && !/[\r\n]/.test(title), '请检查标题和正文')
      if (['signup', 'signin', 'reset', 'bind'].includes(d.kind))
        check(body.includes('{{code}}'), '验证码模板必须包含 {{code}}')
      c.templates[d.kind] = [title, body]
    } else {
      check(d.part === 'register', '未知操作')
      for (const k of ['register', 'byName', 'byMail', 'review', 'uploads'])
        c[k] = !!d[k]
      if (d.clearInvite) c.invite = ''
      else if (d.invite) c.invite = await hash(env.PEPPER + String(d.invite))
      check(
        !c.register || c.byName || (c.byMail && c.primary),
        '至少启用一种可用的注册方式',
      )
    }
    if (d.rev) await change('service33', c, d.rev)
    else
      check(
        (
          await run(
            'INSERT OR IGNORE INTO config(id,data) VALUES(?,?)',
            'service33',
            JSON.stringify(c),
          )
        ).meta.changes,
        '设置已变化，请刷新',
        409,
      )
    await track('配置 · ' + d.part)
    ctx.waitUntil(conf(env).then((v) => mirror(env, v)))
    return json({ ok: true })
  }
  async function admin(action, c) {
    check(await isAdmin(), '请先登录管理后台', 401)
    if (!post) {
      const read = async (prefix, n) =>
        (
          await all(
            'SELECT data FROM config WHERE id GLOB ? ORDER BY id DESC LIMIT ?',
            prefix + '*',
            n,
          )
        ).map((r) => JSON.parse(r.data))
      const users = (
        await all(
          "SELECT data,(SELECT sum(n) FROM stats WHERE item='memberAI:'||json_extract(config.data,'$.uid') AND day>=?) calls FROM config WHERE id GLOB 'u33:*' ORDER BY json_extract(data,'$.created') DESC,id LIMIT 100 OFFSET ?",
          new Date(now + 28800000).toISOString().slice(0, 7) + '-01',
          Math.max(0, Number(new URL(req.url).searchParams.get('offset')) || 0),
        )
      ).map((r) => ({ ...profile(JSON.parse(r.data)), calls: r.calls || 0 }))
      const totals = await one(
        "SELECT count(*) n,sum(json_extract(data,'$.status')='pending') waiting,sum(json_extract(data,'$.created')>=?) joined FROM config WHERE id GLOB 'u33:*'",
        now - 7 * day,
      )
      const stats = await all(
        "SELECT item,sum(n) n FROM stats WHERE day>=? AND (item GLOB 'guard:*' OR item GLOB 'mail:*') GROUP BY item",
        new Date(now + 28800000).toISOString().slice(0, 7) + '-01',
      )
      return json({
        users,
        totals,
        stats,
        deliveries: await read('delivery33:', 60),
        events: await read('event33:', 80),
        cfg: {
          ...c,
          invite: !!c.invite,
          primary: mask(c.primary),
          backup: mask(c.backup),
          tsSecret: undefined,
          tsCustom: !!c.tsSecret,
          guard: challengeRules(c, env),
        },
        rev: (await get('service33')).rev,
      })
    }
    const d = await parse(req, 32000)
    if(action==='manage'&&d.op==='testMember'){
      await throttle('issueMember',5)
      const ref=await issueMember(env,hash,password)
      const user=(await get(accountKey(ref.uid))).data
      check(user?.role==='member'&&user.status==='active','测试用户已变更，请在用户管理中核对',409)
      const ticket=await get('qa61:delivery')
      if(!ticket.data||ticket.data.expires<=now||user.epoch!==1)return json({name:ref.name})
      const pass=await protect(env,ticket.data.secret,true)
      const r=await run("DELETE FROM config WHERE id='qa61:delivery' AND rev=?",ticket.rev)
      if(!r.meta.changes)return json({name:ref.name})
      await track('管理 · 领取测试账号',ref.uid)
      return json({name:ref.name,pass})
    }
    if (action === 'settings') return settings(c, d)
    if (action === 'test') {
      check(c.primary, '请先保存发信配置')
      check(mailValid(email(d.email)), '请输入收件邮箱')
      await throttle('testMail', 5)
      await dispatch(c, email(d.email), 'test')
      return json({ ok: true })
    }
    check(action === 'manage' && idOk(d.uid), '请选择用户')
    const uid = d.uid,
      r = await get(accountKey(uid)),
      u = r.data
    check(u, '用户不存在', 404)
    if (d.op === 'notice') {
      check(u.email && c.primary, '该用户没有绑定邮箱或发信服务未开启')
      await dispatch(c, u.email, 'notice')
    } else if (d.op === 'revoke') await revoke(uid)
    else {
      if (d.op === 'edit') {
        validateName(normalize(d.nick))
        check(roles.includes(d.role), '请选择有效角色')
        u.nick = normalize(d.nick)
        u.role = d.role
        u.bio = clean(d.bio, 200)
      } else if (d.op === 'activate' || d.op === 'ban') {
        u.status = d.op === 'ban' ? 'banned' : 'active'
        u.epoch++
      } else if (d.op === 'reset') {
        validatePassword(d.pass)
        u.googleOnly=false
        u.proof = await proof(d.pass, uid)
        u.epoch++
        delete u.recovery
      } else check(false, '未知操作')
      await change(accountKey(uid), u, r.rev)
      if (['ban', 'reset', 'edit'].includes(d.op)) await revoke(uid)
      if (d.op === 'ban' && u.email && c.alerts)
        ctx.waitUntil(sendMail(x, c, u.email, 'ban').catch(() => {}))
    }
    await track('管理 · ' + d.op, uid)
    return json({ ok: true })
  }
  async function route(action, provided) {
    const c = await config()
    if (action === 'bulletin') {
      check(await isAdmin(), '请先登录管理后台', 401)
      return center(x, c, post ? await parse(req, 96000) : null)
    }
    if (['admin', 'settings', 'test', 'manage'].includes(action))
      return admin(action, c)
    const { user: u, rev, token } = await current()
    if (
      [
        'moderate',
        'file',
        'upload',
        'download',
        'extras',
        'contribute',
      ].includes(action)
    )
      return memberTools(x, action, u, c, { put, change, track })
    if (!post && action === 'me') {
      const sessions = u
        ? (await devices(u.uid)).map(({ id, data }) => {
            const v = JSON.parse(data)
            return {
              sid: v.sid,
              current: id === 'chatSession:' + token,
              agent: v.agent,country:v.country,
              created: v.created,
              expires: v.expires,
            }
          })
        : []
      return json({
        options: await publicConfig(),
        user: u ? profile(u) : null,
        sessions,
      })
    }
    if (!post && action === 'public') {
      const uid = new URL(req.url).searchParams.get('uid')
      check(idOk(uid), '无效地址')
      const v = (await get(accountKey(uid))).data
      check(v?.status === 'active'&&(!v.private6||u?.uid===uid), '此用户不存在', 404)
      return json({
        nick: v.nick,
        bio: v.bio,
        ...avatarFields(v),
        uid,
        created: v.created,
      })
    }
    if (!post && action === 'sync') {
      check(u, '请先登录', 401)
      return json(await get('cloud33:' + u.uid))
    }
    check(post, '请使用 POST', 405)
    const d = provided || (await parse(req, action === 'sync' ? 1450000 : 128000))
    if (action === 'subscription') {
      check(u, '请登录', 401)
      await change(
        accountKey(u.uid),
        { ...u, newsletter: d.enabled === true },
        rev,
      )
      return json({ ok: true })
    }
    const to = email(d.email)
    if (['register', 'login', 'signin', 'reset', 'send'].includes(action))
      await throttle('account33:' + action, action === 'send' ? 12 : 18, 300000)
    if (action === 'send') return sendCode(c, d, u)
    if (action === 'register') return register(c, d)
    if (action === 'login' || action === 'signin')
      return login(c, d, action === 'signin')
    if (action === 'reset') {
      const verified=await mailGuard(c,'reset',d,to,'reset')
      validatePassword(d.pass)
      const lookup = to ? await emailKey(to) : await username(d.name)
      if (to) await consume(to, 'reset', d.otp,'',verified)
      const a = (await get(lookup)).data
      const record = a?.uid ? await get(accountKey(a.uid)) : {}
      const user = record.data
      check(
        user &&
          (to
            ? to === user.email
            : same(
                user.recovery,
                await hash(env.PEPPER + String(d.recovery || '')),
              )),
        '账号或恢复码无效',
        403,
      )
      const recovery = uuid()
      user.googleOnly=false
      user.proof = await proof(d.pass, user.uid)
      user.epoch++
      user.recovery = await hash(env.PEPPER + recovery)
      await change(accountKey(user.uid), user, record.rev)
      await revoke(user.uid)
      await track('密码找回', user.uid)
      return json({ ok: true, recovery })
    }
    if (action === 'logout') {
      if (u)
        await revoke(u.uid, '', (await get('chatSession:' + token)).data?.sid)
      return json({ ok: true }, 200, sessionCookie('', 0))
    }
    check(u, '请先登录', 401)
    const uid = u.uid
    if (action === 'revoke') {
      check(!d.sid || idOk(d.sid), '无效设备')
      await revoke(uid, token, d.sid)
    } else if (action === 'profile') {
      validateName(normalize(d.nick))
      u.nick = normalize(d.nick)
      u.bio = clean(d.bio, 200)
      if ('avatar' in d && d.avatar !== 'keep') {
        check(avatarIcons.includes(d.avatar), '请选择头像')
        await rememberFace(env,u,{avatar:d.avatar,picture:'',useGoogle:false})
        u.avatar = d.avatar
        u.picture = ''
        u.useGoogle = false
      }
      await change(accountKey(uid), u, rev)
    } else if (action === 'sync') {
      check(d.value && typeof d.value === 'object', '同步内容无效')
      const key = 'cloud33:' + uid,
        record = { value: d.value, at: now }
      if (d.rev) await change(key, record, d.rev)
      else
        check(
          (
            await run(
              'INSERT OR IGNORE INTO config(id,data) VALUES(?,?)',
              key,
              JSON.stringify(record),
            )
          ).meta.changes,
          '已有云端记录，请先下载或确认覆盖',
          409,
        )
      return json({ rev: (d.rev || 0) + 1 })
    } else {
      check(
        ['password', 'delete', 'bind', 'recovery'].includes(action),
        '操作不存在',
        404,
      )
      await throttle('sensitive33', 8, 600000)
      await verifyPassword(u, d.current)
      if (action === 'delete') {
        await revoke(uid)
        for (const f of await all(
          "SELECT data FROM config WHERE id GLOB 'file33:*' AND json_extract(data,'$.uid')=?",
          uid,
        ))
          await env.MEDIA.delete('members/' + uid + '/' + JSON.parse(f.data).id)
        for (const pic of await all(
          "SELECT data FROM config WHERE id GLOB 'gallery34:*' AND json_extract(data,'$.uid')=?",
          uid,
        )) {
          const key = JSON.parse(pic.data).id
          await Promise.all(
            ['large', 'small'].map((folder) =>
              env.MEDIA.delete('public-gallery/' + folder + '/' + key),
            ),
          )
        }
        await run(
          "DELETE FROM config WHERE (id GLOB 'gallery34:*' OR id GLOB 'file33:*' OR id GLOB 'submit33:*' OR id GLOB 'comment33:*') AND json_extract(data,'$.uid')=?",
          uid,
        )
        await run("DELETE FROM config WHERE id GLOB ?",'gameSave5:'+uid+':*')
        for(const row of await all("SELECT data FROM config WHERE id GLOB ?",'six:photo:'+uid+':*')){
          const key='private6/'+uid+'/'+JSON.parse(row.data).id
          await env.MEDIA.delete([key,key+'-view'])
        }
        await run("DELETE FROM config WHERE id GLOB 'six:*' AND (id GLOB ? OR id GLOB ? OR id=? OR json_extract(data,'$.uid')=?)",'six:*:'+uid+':*','six:*:'+uid,'six:address:'+uid,uid)
        // Remove member-owned 6.1 data and release the profile address on account deletion.
        await run("DELETE FROM config WHERE id GLOB '61:*' AND (id GLOB ? OR id GLOB ? OR ((id GLOB '61:comment:*' OR id GLOB '61:slug:*') AND json_extract(data,'$.uid')=?))",'61:*:'+uid+':*','61:*:'+uid,uid)
        if ((await get('qa61:member')).data?.uid===uid)
          await run("DELETE FROM config WHERE id IN ('qa61:member','qa61:delivery')")
        const remove = [
          accountKey(uid),
          await username(u.name),
          'gBind40:' + uid,
          'cloud33:' + uid,
        ]
        if (u.email) remove.push(await emailKey(u.email))
        await env.DB.batch(
          remove.map((k) => stmt('DELETE FROM config WHERE id=?', k)),
        )
        await track('注销', uid)
        return json({ ok: true }, 200, sessionCookie('', 0))
      }
      if (action === 'bind') {
        const verified=await mailGuard(c,'bind',d,to,'bind',uid)
        await consume(to, 'bind', d.otp, uid,verified)
        const old = u.email
        u.email = to
        const entries = [
          stmt(
            'INSERT INTO config(id,data) VALUES (?,CASE WHEN EXISTS (SELECT 1 FROM config WHERE id=? AND rev=?) THEN ? ELSE NULL END)',
            await emailKey(to),
            accountKey(uid),
            rev,
            JSON.stringify({ uid }),
          ),
          stmt(
            'UPDATE config SET data=?,rev=rev+1 WHERE id=? AND rev=?',
            JSON.stringify(u),
            accountKey(uid),
            rev,
          ),
        ]
        if (old)
          entries.push(
            stmt(
              "DELETE FROM config WHERE id=? AND json_extract(data,'$.uid')=?",
              await emailKey(old),
              uid,
            ),
          )
        try {
          await env.DB.batch(entries)
        } catch {
          check(false, '邮箱已被使用或账号已改变，请刷新重试', 409)
        }
      } else if (action === 'recovery') {
        const recovery = uuid()
        u.recovery = await hash(env.PEPPER + recovery)
        await change(accountKey(uid), u, rev)
        return json({ recovery })
      } else {
        validatePassword(d.pass)
        u.googleOnly=false
        u.proof = await proof(d.pass, uid)
        u.epoch++
        await change(accountKey(uid), u, rev)
        await revoke(uid)
        return json({ ok: true }, 200, sessionCookie('', 0))
      }
    }
    await track('个人设置 · ' + action, uid)
    return json({ ok: true })
  }
  async function adminMail(to, purpose, scope, verifyCode = null) {
    const target = email(to)
    check(mailValid(target), '请填写有效的管理员邮箱')
    const tag = 'owner-' + purpose + '-' + (await hash(scope))
    if (verifyCode !== null) return consume(target, tag, verifyCode)
    const c = await config()
    check(c.primary, '请先配置邮件服务', 503)
    const key = await otpKey(target, tag)
    const cooldown = 'ownerMail:' + purpose + ':' + (await hash(target))
    const lock = await one(
      'INSERT INTO limits VALUES(?,1,?) ON CONFLICT(id) DO UPDATE SET expiry=excluded.expiry WHERE expiry<=? RETURNING expiry',
      cooldown,
      now + 60000,
      now,
    )
    check(lock, '请在 60 秒后重新发送', 429)
    const nonce = uuid()
    const code = mailCode(c)
    await put(key, {
      nonce,
      proof: await digest(key, nonce, code),
      tries: 0,
      expires: now + 300000,
    })
    const action = {
      login: '登录管理后台',
      bind: '绑定管理员邮箱',
      verify: '确认安全设置',
    }[purpose]
    try {
      await sendMail(x, { ...c, minutes: 5 }, target, 'signin', code, {
        title: '管理员验证 · ' + action,
        body:
          '你正在' +
          action +
          '，验证码为 {{code}}，5 分钟内有效。请勿转发。如非本人操作，请立即检查管理员账号。',
      })
    } catch (err) {
      await run(
        "DELETE FROM config WHERE id=? AND json_extract(data,'$.nonce')=?",
        key,
        nonce,
      )
      await run(
        'DELETE FROM limits WHERE id=? AND expiry=?',
        cooldown,
        now + 60000,
      )
      check(false, '邮件未发出，请检查发信服务', 502)
    }
    return json({ ok: true, delay: 60 })
  }

  // Only create a member after the registration challenge. Do not link by email.
  async function google(uid, info, binding, signup) {
    const c=await config()
    function syncProfile(u) {
      const nick=normalize(info.name||'')
      try{ validateName(nick); u.nick=nick }catch{}
      if(/^https:\/\/[a-z0-9.-]+\.googleusercontent\.com\//i.test(info.picture||''))u.photo=info.picture.slice(0,512)
    }
    if(!uid){
      const to=email(info.email)
      check(signup&&c.register&&c.byMail&&!c.invite&&mailValid(to),'请先注册本站账号，再绑定 Google',403)
      const key=await emailKey(to)
      check(!(await get(key)).data,'此邮箱已有账号，请先用原方式登录并绑定 Google',409)
      uid=uuid()
      const name='G_'+uid.slice(0,12)
      const u={uid,name,nick:name,email:to,created:now,role:'member',status:c.review?'pending':'active',epoch:1,googleOnly:true,proof:await proof(uuid()+uuid(),uid),recovery:await hash(env.PEPPER+uuid())}
      if(binding.sync){syncProfile(u);u.useGoogle=!!u.photo}
      try{await env.DB.batch([insert(await username(name),{uid}),insert(key,{uid}),insert(accountKey(uid),u),stmt("INSERT INTO config(id,data) SELECT CASE WHEN EXISTS(SELECT 1 FROM config WHERE id GLOB 'gBind40:*' AND id<>'gBind40:owner' AND json_extract(data,'$.sub')=?) THEN ? ELSE ? END,?",binding.sub,accountKey(uid),'gBind40:'+uid,JSON.stringify(binding))])}
      catch{check(false,'注册信息已变动，请重新登录',409)}
      if(u.status==='pending')queueReview(ctx,env,accountKey(uid),u.nick)
      await track('注册',uid)
      if(c.welcome)ctx.waitUntil(sendMail(x,c,to,'welcome').catch(()=>{}))
      return createSession(c,u,false,undefined,undefined,'Google')
    }
    const {data:u,rev}=await get(accountKey(uid))
    check(u?.status==='active',u?.status==='pending'?'账号待审核':'账号不可用',403)
    if(binding.sync){
      syncProfile(u)
      if(u.photo && u.useGoogle==null && !u.avatar && !u.picture)u.useGoogle=true
      await change(accountKey(uid),u,rev)
    }
    return createSession(c,u,false,undefined,undefined,'Google')
  }
  async function firstPassword(d){
    const {user:u,rev}=await current()
    check(u?.googleOnly,'账号已有密码')
    validatePassword(d.pass)
    u.proof=await proof(d.pass,u.uid)
    u.googleOnly=false
    u.epoch++
    await change(accountKey(u.uid),u,rev)
    await revoke(u.uid)
    await track('设置首次登录密码',u.uid)
    return json({ok:true},200,sessionCookie('',0))
  }
  const external=async(uid,method)=>{const u=(await get(accountKey(uid))).data
    check(u?.status==='active','账号未激活或已停用',403)
    return createSession(await config(),u,false,undefined,method)}
  return {external,enroll:async (d,key)=>register(await config(),d,key),route, guard, publicConfig, current, adminMail, google,firstPassword }
}
