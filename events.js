import {detail as noticeDetail,describe,describeInput,fileInfo,cleanLabel} from './details40.js'
import {
  settings,
  labels,
  defaults,
  periodic,
  fmt,
  alertLevel,
} from './public/signals.js'
import { sendMail, mailValid } from './mail.js'
import { safe } from './public/letter.js'
import { protect } from './seal.js'
export const q = (e, s, ...a) => e.DB.prepare(s).bind(...a)
export const read = async (e, id) =>
  JSON.parse(
    (await q(e, 'SELECT data FROM config WHERE id=?', id).first())?.data ||
      '{}',
  )
export const conf = async (e) => ({
  ...settings,
  ...(await read(e, 'alert354')),
})
export const split = (t) => [
  ...new Set(
    String(t || '')
      .trim()
      .split(/[,，;；\s]+/)
      .filter(Boolean),
  ),
]
export const recipients = (c, k) => split(c.routes[k] || c.to).filter(mailValid)
export const kindMode = (c, k) => c.modes[k] ?? defaults(k)
const uuid = () => crypto.randomUUID()
export async function signal(e, k, body = '', visit = '', customJob = '') {
  if (!Object.hasOwn(labels, k)) return
  const c = await conf(e),
    now = Date.now(),
    mode = kindMode(c, k),
    to = c.enabled && mode !== 'off' ? recipients(c, k) : []
  const ms = mode === 'now' ? 0 : 60000 * Number(mode),
    offset = mode === '1440' ? 28800000 : 0,
    due = ms ? (Math.floor((now + offset) / ms) + 1) * ms - offset : now
  const job = to.length ? customJob || k + ':' + (ms ? due : uuid()) : null
  const log = q(
    e,
    'INSERT INTO events354(at,kind,body,visit,job) VALUES(?,?,?,?,?)',
    now,
    k,
    String(body).length>5000?String(body).slice(0,4970)+'…（已截取，请查看站点记录）':String(body),
    visit,
    job,
  )
  if (!job) return log.run()
  await e.DB.batch([
    log,
    ...to.map((addr) =>
      q(
        e,
        'INSERT OR IGNORE INTO queue354(job,kind,recipient,due) VALUES(?,?,?,?)',
        job,
        k,
        addr,
        due,
      ),
    ),
  ])
  if (!ms && e.PEPPER) await drain(e, job)
}
export const fire = (ctx, e, ...args) =>
  ctx.waitUntil(
    signal(e, ...args).catch(() => console.error('event queue', args[0])),
  )
export function format(c, k, text, at) {
  const template=c.templates[k] || c.template || settings.template
  const desc=[template,!template.includes('{{时间}}')?'{{时间}}':'',!template.includes('{{详情}}')?'{{详情}}':''].filter(Boolean).join('\n')
  return {
    title: '[' + alertLevel(k) + '] ' + labels[k] + ' · Eugene Space',
    body:
      safe(
        desc.replace(
          /{{(事件|时间|详情)}}/g,
          (_, v) =>
            ({ 事件: labels[k], 时间: fmt(at) + ' 北京时间', 详情: text })[v],
        ),
      ) + '\n<a href="https://duyuanjin2009.site/#events40">查看事件详情 →</a>',
  }
}
export async function deliver(e, mail, to, msg, secret = protect) {
  return sendMail(
    {
      env: e,
      uuid,
      protect: secret,
      run: (s, ...a) => q(e, s, ...a).run(),
      inc: async () => {},
    },
    mail,
    to,
    'system',
    '',
    msg,
  )
}
export async function drain(e, job = '') {
  const now = Date.now()
  const rows = (
    await q(
      e,
      "SELECT * FROM queue354 WHERE status='pending' AND due<=? " +
        (job ? 'AND job=? ' : '') +
        'ORDER BY due LIMIT 6',
      now,
      ...(job ? [job] : []),
    ).all()
  ).results
  if (!rows.length) return
  const c = await conf(e),
    cfg = await read(e, 'service33')
  for (const r of rows) {
    const set = (s, n) =>
      q(
        e,
        'UPDATE queue354 SET status=?,note=?,due=? WHERE id=?',
        s,
        n,
        now + 300000 * (r.tries + 1),
        r.id,
      ).run()
    if (
      !(
        await q(
          e,
          "UPDATE queue354 SET status='sending',tries=tries+1,due=? WHERE id=? AND status='pending'",
          now + 300000,
          r.id,
        ).run()
      ).meta.changes
    )
      continue
    if (
      !c.enabled ||
      kindMode(c, r.kind) === 'off' ||
      !recipients(c, r.kind).includes(r.recipient)
    ) {
      await set('cancelled', '通知配置已变更')
      continue
    }
    try {
      if(r.kind==='daily' && r.job.startsWith('journal:')){
        await deliver(e,cfg,r.recipient,await journal(e,c,r))
        await set('accepted','明细已受理')
        continue
      }
      const v = (
        await q(
          e,
          'SELECT a.at,a.body,v.ip,v.masked,count(*) OVER() n,min(a.at) OVER() first FROM events354 a LEFT JOIN visits354 v ON v.id=a.visit WHERE a.job=? ORDER BY a.at DESC LIMIT 20',
          r.job,
        ).all()
      ).results
      if (!v.length) {
        await set('cancelled', '记录已清理')
        continue
      }
      const detail = []
      for (const t of v) {
        const ip =
          c.raw && c.fullMail && t.ip
            ? await protect(e, JSON.parse(t.ip), true)
            : t.masked
        detail.push(fmt(t.at) + '　' + t.body + (ip ? ' · IP ' + ip : ''))
      }
      const text =
        (v[0].n > 1
          ? '共 ' +
            v[0].n +
            ' 次，首次 ' +
            fmt(v[0].first) +
            '，最近 ' +
            fmt(v[0].at) +
            '，列出最近 ' +
            v.length +
            ' 条\n'
          : '') + detail.join('\n')
      await deliver(e, cfg, r.recipient, format(c, r.kind, text, v[0].at))
      await set('accepted', '服务商已受理')
    } catch (err) {
      await set(
        r.tries >= 2 ? 'failed' : 'pending',
        '发送失败，请查看邮件服务日志',
      )
    }
  }
}
export function changes(ctx, e, old, next) {
  const map = new Map((old?.items || []).map((a) => [a.id, a])),
    batch = []
  for (const a of next.items || []) {
    const b = map.get(a.id)
    map.delete(a.id)
    const fields={title:'标题',body:'正文',cover:'封面',version:'版本',tags:'标签',type:'栏目',category:'分类',draft:'草稿状态',subtitle:'摘要',platform:'适用平台',sha:'校验值',download:'下载文件',attachments:'附件',publishAt:'发布时间',endAt:'下架时间',trash:'回收站',url:'链接',featured:'推荐状态'}
    const diff=b?Object.keys(fields).filter(k=>JSON.stringify(a[k])!==JSON.stringify(b[k])):[]
    const status=a.trash?'回收站':a.draft?'草稿':a.publishAt>Date.now()?'定时发布':a.endAt&&a.endAt<=Date.now()?'已下架':'公开'
    const describeTime=(ms)=>Number.isFinite(+ms)&&ms?new Date(+ms).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai'}):''
    const txt=[cleanLabel(a.type)+' · '+cleanLabel(a.title||a.id),status,a.version&&'版本 '+cleanLabel(a.version),a.platform&&cleanLabel(a.platform),(a.body||'').length+' 字',
      a.publishAt&&'发布 '+describeTime(a.publishAt),a.endAt&&'下架 '+describeTime(a.endAt),
      a.attachments?.length&&'附件 '+a.attachments.map(x=>cleanLabel(x?.name)).join('、'),
      diff.length&&'修改 '+diff.map(k=>fields[k]).join('、'),diff.includes('version')&&'原版本 '+cleanLabel(b.version),
      '编号 '+cleanLabel(a.id)].filter(Boolean).join(' · ')
    if(!b)batch.push(['create',txt])
    else if(diff.length||b.updated!==a.updated)batch.push(['edit',(b.title!==a.title?cleanLabel(b.title)+' → ':'')+txt])
    if ((!b && !a.draft) || (b && !!a.draft !== !!b.draft)) {
      batch.push([a.draft ? 'hide' : 'publish', txt])
      if (a.type === 'games')
        batch.push(['gameLive', txt + (a.draft ? ' · 下架' : ' · 发布')])
    }
  }
  for (const b of map.values()) batch.push(['deleteItem', [b.type,b.title,b.version,b.id].filter(Boolean).map(cleanLabel).join(' · ')])
  const diff = Object.keys(next).filter(
    (k) =>
      k !== 'items' && JSON.stringify(next[k]) !== JSON.stringify(old?.[k]),
  )
  if (diff.length)
    batch.push([
      'settings',
      diff
        .map((k) =>
          ['brand', 'name', 'status', 'desktop', 'mobile'].includes(k)
            ? k + '：' + (old?.[k] || '空') + ' → ' + next[k]
            : k==='edition'?'外观与站点设置 · '+Object.keys(next.edition||{}).filter(n=>JSON.stringify(next.edition[n])!==JSON.stringify(old?.edition?.[n])).join('、'): k + ' 已变更',
        )
        .join(' · '),
    ])
  for (const kind of new Set(batch.map((x) => x[0])))
    fire(
      ctx,
      e,
      kind,
      batch
        .filter((x) => x[0] === kind)
        .map((x) => x[1])
        .join('\n'),
    )
}
export function outcome(ctx, e, req, r) {
  const path = new URL(req.url).pathname.slice(5),
    post = req.method === 'POST'
  if (!r || !new URL(req.url).pathname.startsWith('/api/')) return
  if (r.status >= 500)
    fire(ctx, e, 'api', 'HTTP ' + r.status + ' · ' + path.split('/')[0])
  if (!r.ok) {
    if(post&&['admin/upload','account/upload','gallery/upload','admin/multipart'].includes(path))fire(ctx,e,'upload',noticeDetail(req,r,path))
    if (path === 'assist' && r.status === 429)
      fire(ctx, e, 'limit', '请求限额或频率限制')
    if (['account/login', 'account/signin', 'login'].includes(path) && post) {
      fire(ctx, e, 'denied', '登录未通过 · HTTP ' + r.status)
      if (r.status === 429) fire(ctx, e, 'brute', '登录频率达到限制')
    }
    return
  }
  const routes = {
    'account/contribute': 'contribute',
    'account/moderate': 'review',
    'account/upload': 'upload',
    'account/file': 'share',
    'account/bulletin': 'mail',
    'account/test': 'mail',
    'admin/password': 'security',
    'admin/upload': 'upload',
    'admin/package': 'game',
    'admin/web': 'web',
    'admin/ai': 'aiChange',
    'admin/deleteFile': 'deleteFile',
    'admin/trash': 'trash',
    'admin/file': 'share',
    'admin/github': 'repo',
    'admin/github-config': 'repo',
    'admin/draw': 'draw',
    'gallery/upload': 'gallery',
    'gallery/remove': 'gallery',
    'v3/report': 'feedback',
    'v3/links': 'share',
    'v3/responses': 'draw',
    'v4/rooms': 'roomAdmin',
    'v4/docs': 'web',
    event: 'event',
    ranking: 'score',
    webmaster: 'oauth',
  }
  const key = path.split('/').slice(0, 2).join('/')
  if (
    post &&
    path === 'login' &&
    r.headers.get('set-cookie')?.includes('__Host-es=')
  )
    fire(ctx, e, 'login', '管理员会话已建立\n'+noticeDetail(req,r,key))
  else if (key==='admin/multipart')return
  else if(key==='admin/part'&&new URL(req.url).searchParams.has('finish'))fire(ctx,e,'upload',noticeDetail(req,r,key))
  else if (post && routes[key]) fire(ctx, e, routes[key], noticeDetail(req,r,key))
  else if (post && key === 'v3/open')
    fire(ctx, e, 'event', noticeDetail(req,r,key))
  else if (
    post &&
    path.startsWith('admin/') &&
    !['admin/save', 'admin/part', 'admin/preview'].includes(key)
  )
    fire(ctx, e, 'settings', noticeDetail(req,r,key))
  else if (!post && key === 'admin/backup') fire(ctx, e, 'backup', '已生成备份')
  else if (!post && key === 'admin/snapshot')
    fire(ctx, e, 'restore', '已读取历史快照，是否恢复以保存记录为准')
}

// Jobs hold only immutable event ranges. Retrying a send never creates another event.
export async function dailyPages(e,c,start,end){
 if(!c.enabled)return
 const targets=recipients(c,'daily')
 if(!targets.length)return
 const tasks=targets.map(addr=>q(e,
 "INSERT OR IGNORE INTO queue354(job,kind,recipient,due) SELECT 'journal:'||?||':'||part||':'||min(id)||':'||max(id)||':'||count(*)||':'||count(*) OVER(),'daily',?,?+part FROM (SELECT id,CAST((row_number() OVER(ORDER BY id)-1)/40 AS INTEGER) part FROM events354 WHERE at>=? AND at<? AND kind NOT IN ('daily','weekly','monthly')) GROUP BY part",
 start,addr,Date.now()+50,start,end))
 await e.DB.batch(tasks)
}
async function journal(e,c,r){
 const [,start,part,lo,hi,count,pages]=r.job.split(':').map(Number)
 const day=fmt(start).split(' ')[0]
 const rows=(await q(e,"SELECT a.id,a.at,a.kind,a.body,v.masked FROM events354 a LEFT JOIN visits354 v ON a.visit=v.id WHERE a.id BETWEEN ? AND ? AND a.at>=? AND a.at<? AND a.kind NOT IN ('daily','weekly','monthly') ORDER BY a.id",lo,hi,start,start+86400000).all()).results
 const heading=day+' · 明细 '+(part+1)+'/'+pages+' · '+rows.length+' 条'
 const lines=rows.map((a,i)=>'序号 '+(part*40+i+1)+' · '+fmt(a.at)+' · '+(labels[a.kind]||a.kind)+' #'+a.id+(a.masked?' · '+a.masked:'')+'\n'+(a.body||'未记录附加信息'))
 const msg=format(c,'daily',[heading,rows.length!==count?'部分记录已清理':'北京时间 · 按写入顺序排列',...lines].join('\n\n'),start)
 msg.title+=' · '+heading
 return msg
}
