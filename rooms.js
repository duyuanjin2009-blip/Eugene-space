import {detail as noticeDetail,describe,describeInput,fileInfo,cleanLabel} from './details40.js'
import {screen} from './review5.js'
import { fire } from './events.js'
// Only reachable over the main Worker's private Durable Object binding.
export class OrbitRoom {
  constructor(ctx, env) {
    this.ctx = ctx
    this.storage = ctx.storage
    this.env = env
  }
  sockets() {
    return this.ctx.getWebSockets().filter((s) => s.readyState === 1)
  }
  send(ws, x) {
    try {
      ws.send(JSON.stringify(x))
    } catch {}
  }
  broadcast(x) {
    const data = JSON.stringify(x)
    for (const s of this.sockets())
      try {
        s.send(data)
      } catch {}
  }
  users() {
    return [
      ...new Map(
        this.sockets().map((s) => {
          const { me } = s.deserializeAttachment()
          return [me.uid, me]
        }),
      ).values(),
    ]
  }
  presence() {
    this.broadcast({ users: this.users() })
  }
  async fetch(request) {
    const path = new URL(request.url).pathname
    if (path === '/reset') {
      for (const s of this.sockets()) s.close(4001, '房间设置已修改')
      return Response.json({ ok: true })
    }
    if (path === '/leave') {
      const token = await request.text()
      for (const s of this.sockets())
        if (s.deserializeAttachment().token === token)
          s.close(4002, '已退出登录')
      return Response.json({ ok: true })
    }
    if (path === '/read')
      return new Response(null, {
        status: (await this.storage.get('ban:' + (await request.text())))
          ? 403
          : 200,
      })
    if (path === '/check') {
      const uid = await request.text()
      return new Response(null, {
        status:
          this.users().some((x) => x.uid === uid) &&
          !((await this.storage.get('mute:' + uid)) > Date.now())
            ? 200
            : 403,
      })
    }
    if (path !== '/connect' || !request.headers.get('X-Identity'))
      return new Response(null, { status: 403 })
    const { me, settings, token, expires } = JSON.parse(
      decodeURIComponent(request.headers.get('X-Identity')),
    )
    if (
      !me.admin &&
      ((await this.storage.get('ban:' + me.uid)) ||
        (settings.max && this.users().length >= settings.max))
    )
      return new Response(null, { status: 403 })
    const [client, ws] = Object.values(new WebSocketPair())
    this.ctx.acceptWebSocket(ws)
    const { filter = '', ...prefs } = settings
    if ((await this.storage.get('filter')) !== filter)
      await this.storage.put('filter', filter)
    ws.serializeAttachment({ me, settings: prefs, token, expires, last: 0 })
    await this.history(ws)
    this.presence()
    return new Response(null, { status: 101, webSocket: client })
  }
  async history(ws, before) {
    const rows = await this.storage.list({
      prefix: 'm:',
      reverse: true,
      limit: 50,
      ...(before ? { end: 'm:' + before } : {}),
    })
    this.send(ws, {
      history: [...rows.values()].reverse(),
      more: rows.size === 50,
      older: !!before,
      pinned: (await this.storage.get('pinned')) || '',
    })
  }
  async mentions(text, tags, prior = []) {
    if (!text.includes('@')) return []
    const online = this.users(),
      known = new Map(online.map((m) => [m.uid, m]))
    const out = []
    for (const t of (Array.isArray(tags) ? tags : []).slice(0, 20)) {
      if (!Number.isInteger(t?.at) || t.at < 0 || typeof t.uid !== 'string')
        continue
      let m = known.get(t.uid) || prior.find((x) => x.uid === t.uid)
      if (
        !m &&
        typeof t.source === 'string' &&
        /^[0-9]{13}-[a-f0-9-]{36}$/.test(t.source)
      )
        m = await this.storage.get('m:' + t.source)
      if (
        !m ||
        m.deleted ||
        m.uid !== t.uid ||
        !text.startsWith('@' + m.nick, t.at)
      )
        continue
      out.push({ at: t.at, uid: m.uid, nick: m.nick })
    }
    for (const match of text.matchAll(/@/g)) {
      if (out.length >= 20) break
      const at = match.index
      if (
        (at && /[a-zA-Z0-9_.+-]/.test(text[at - 1])) ||
        out.some((x) => x.at === at)
      )
        continue
      const hits = online.filter(
        (m) =>
          text.startsWith(m.nick, at + 1) &&
          (!text[at + m.nick.length + 1] ||
            /[\s，。！？、：；,.!?]/u.test(text[at + m.nick.length + 1])),
      )
      if (hits.length === 1)
        out.push({ at, uid: hits[0].uid, nick: hits[0].nick })
    }
    let end = 0
    return out
      .sort((a, b) => a.at - b.at)
      .filter((x) => {
        if (x.at < end) return false
        end = x.at + x.nick.length + 1
        return true
      })
  }
  async webSocketMessage(ws, raw) {
    const state = ws.deserializeAttachment(),
      { me, settings, last, expires } = state
    if (expires && expires <= Date.now()) return ws.close(4002, '登录已过期')
    const now = Date.now(),
      notify = (error) => this.send(ws, { error })
    if (typeof raw !== 'string' || raw.length > 16000) return notify('消息过长')
    let d
    try {
      d = JSON.parse(raw)
    } catch {
      return
    }
    if (!d?.op) return
    const admin =
      me.admin || me.moderator || (await this.storage.get('mod:' + me.uid))
    if (d.op === 'history' && /^[0-9a-f-]+$/.test(d.id))
      return this.history(ws, d.id)
    if (d.op === 'moderate' && admin && /^[0-9a-f-]{36}$/.test(d.uid)) {
      if (!me.admin && (await this.storage.get('mod:' + d.uid)))
        return notify('权限不足')
      if (d.action === 'mod' && me.admin)
        await this.storage.put(
          'mod:' + d.uid,
          !(await this.storage.get('mod:' + d.uid)),
        )
      if (d.action === 'mute')
        await this.storage.put(
          'mute:' + d.uid,
          now + 60000 * Math.min(525600, Math.max(0, +d.minutes || 0)),
        )
      if (d.action === 'ban' || d.action === 'allow')
        await this.storage.put('ban:' + d.uid, d.action === 'ban')
      if (['ban', 'kick'].includes(d.action))
        for (const s of this.sockets())
          if (s.deserializeAttachment().me.uid === d.uid)
            s.close(4003, '已被移出')
      return this.send(ws, { info: '成员设置已更新' })
    }
    const key = 'm:' + d.id
    if (d.op === 'report' && typeof d.id === 'string') {
      const msg = await this.storage.get(key)
      if (msg)
        await this.storage.put('report:' + msg.id, {
          id: msg.id,
          text: msg.text,
          uid: msg.uid,
          nick: msg.nick,
        })
      if(msg&&msg.text)this.ctx.waitUntil((async()=>{
        const result=await screen(this.env,'room:'+msg.id,msg.text)
        const current=await this.storage.get('report:'+msg.id)
        if(current&&current.text===msg.text)await this.storage.put('report:'+msg.id,{...current,review:{verdict:result.verdict,reason:result.reason}})
      })())
      if (msg) fire(this.ctx, this.env, 'report', '消息举报 · '+cleanLabel(msg.id)+' · '+cleanLabel(me.nick))
      return this.send(ws, { info: '已提交给管理员' })
    }
    if (d.op === 'reports' && admin)
      return this.send(ws, {
        reports: [
          ...(
            await this.storage.list({ prefix: 'report:', limit: 80 })
          ).values(),
        ],
      })
    if (d.op === 'resolve' && admin) {
      await this.storage.delete('report:' + d.id)
      return this.send(ws, { info: '已处理' })
    }
    if (
      !admin &&
      (settings.muted || (await this.storage.get('mute:' + me.uid)) > now)
    )
      return notify('当前处于禁言状态')
    if (d.op === 'typing') {
      if (now - (ws.deserializeAttachment().typing || 0) > 3000) {
        ws.serializeAttachment({ ...ws.deserializeAttachment(), typing: now })
        this.broadcast({ typing: me.nick })
      }
      return
    }
    const text = String(d.text || '')
      .trim()
      .slice(0, 4000)
    if (
      !admin &&
      ((await this.storage.get('filter')) || '')
        .split(/[,，\n]/)
        .some(
          (w) =>
            w.trim() && text.toLowerCase().includes(w.trim().toLowerCase()),
        )
    )
      return notify('内容包含房间屏蔽词')
    if (d.op === 'send') {
      if (!admin && now - last < settings.slow * 1000)
        return notify('请稍后再发')
      const msg = {
        id: now + '-' + crypto.randomUUID(),
        at: now,
        ...me,
        mod: !!admin,
        text,
      }
      msg.mentions = await this.mentions(text, d.mentions)
      if (d.file && !settings.noFiles && /^[a-f0-9-]{36}$/.test(d.file.id)) {
        const obj = await this.env.MEDIA.head(
          'chat/' + settings.id + '/' + d.file.id,
        )
        if (obj?.customMetadata.uid === me.uid)
          msg.file = {
            id: d.file.id,
            mime: obj.httpMetadata.contentType,
            name: String(d.file.name).slice(0, 100),
          }
      }
      if (!msg.text && !msg.file) return
      if (d.quote) {
        const m = await this.storage.get('m:' + d.quote)
        if (m && !m.deleted) msg.quote = { nick: m.nick, id: m.id }
      }
      if (Array.isArray(d.poll) && d.poll.length >= 2)
        msg.poll = d.poll.slice(0, 10).map((s) => String(s).slice(0, 70))
      ws.serializeAttachment({ ...state, last: now })
      await this.storage.put('m:' + msg.id, msg)
      fire(this.ctx, this.env, 'chat', '房间 '+cleanLabel(settings.name||settings.id)+' · '+cleanLabel(me.nick)+' · '+text.length+' 字'+(msg.file?' · 附件 '+cleanLabel(msg.file.name):''))
      this.broadcast({ msg })
      return
    }
    const msg = await this.storage.get(key)
    if (!msg || msg.deleted) return
    if (d.op === 'pin' && admin) {
      const pinned = (await this.storage.get('pinned')) === msg.id ? '' : msg.id
      await this.storage.put('pinned', pinned)
      this.broadcast({ pinned })
      return
    }
    if (d.op === 'remove' && (admin || msg.uid === me.uid)) {
      if (msg.file)
        await this.env.MEDIA.delete('chat/' + settings.id + '/' + msg.file.id)
      for (const k of ['poll', 'counts', 'file', 'quote', 'text', 'mentions'])
        delete msg[k]
      msg.deleted = true
    } else if (d.op === 'edit' && msg.uid === me.uid && text && !msg.poll) {
      msg.mentions = await this.mentions(text, d.mentions, msg.mentions)
      msg.text = text
      msg.edited = true
    } else if (
      d.op === 'vote' &&
      Number.isInteger(d.index) &&
      msg.poll?.[d.index]
    ) {
      const ballot = 'vote:' + msg.id + ':' + me.uid
      if ((await this.storage.get(ballot)) !== undefined)
        return notify('已投票')
      msg.counts ||= msg.poll.map(() => 0)
      msg.counts[d.index]++
      await this.storage.put({ [ballot]: d.index, [key]: msg })
      return this.broadcast({ msg })
    } else if (d.op === 'like') {
      const star = 'like:' + msg.id + ':' + me.uid,
        liked = !!(await this.storage.get(star))
      msg.likes = Math.max(0, (msg.likes || 0) + (liked ? -1 : 1))
      await this.storage.put({ [star]: !liked, [key]: msg })
      return this.broadcast({ msg })
    } else return
    await this.storage.put(key, msg)
    this.broadcast({ msg })
  }
  webSocketClose(ws, code) {
    try {
      ws.close(code === 1000 ? 1000 : 1001)
    } catch {}
    this.presence()
  }
  webSocketError(ws) {
    try {
      ws.close(1011)
    } catch {}
    this.presence()
  }
}
export default {
  fetch() {
    return new Response(null, { status: 404 })
  },
}
