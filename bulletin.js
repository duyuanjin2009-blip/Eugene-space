import { sendMail, mailValid } from './mail.js'
import { markdown, safe } from './public/letter.js'
const query = (db, sql, ...v) => db.prepare(sql).bind(...v)
const audience =
  "SELECT id, data->>'$.nick' nick,data->>'$.name' name,data->>'$.role' role FROM config WHERE id GLOB 'u33:*' AND data->>'$.status'='active' AND length(data->>'$.email')>0 AND coalesce(data->>'$.newsletter',1)=1"
const format = (job, user) => ({
  title: job.title.replaceAll('{{name}}', () => user),
  body: markdown(job.body).replaceAll('{{name}}', () => safe(user)),
})
export async function center(x, c, d) {
  const { env, all, check, json, uuid, ctx, throttle } = x,
    db = env.DB
  if (!d) {
    const users = await all(audience)
    const jobs = await all(
      "SELECT id,data->>'$.title' title,data->>'$.state' state,data->>'$.due' due FROM config WHERE id GLOB 'news:*' ORDER BY id DESC LIMIT 60",
    )
    const counts = await all(
      "SELECT data->>'$.job' job,data->>'$.state' state,count(*) n FROM config WHERE id GLOB 'out:*' GROUP BY 1,2",
    )
    return json({ users, jobs, counts })
  }
  const { op, id } = d
  if (op === 'bounce') {
    check(/^delivery33:\d+:[a-f0-9-]+$/.test(id), '记录无效')
    await query(
      db,
      "UPDATE config SET data=json_set(data,'$.bounce',1) WHERE id=?",
      id,
    ).run()
    return json({ ok: true })
  }
  if (op === 'create' || op === 'sample') {
    check(c.primary, '请先配置发信服务')
    check(
      typeof d.title === 'string' &&
        d.title.trim() &&
        d.title.length <= 90 &&
        !/[\r\n]/.test(d.title) &&
        typeof d.body === 'string' &&
        d.body.trim() &&
        d.body.length <= 12000,
      '请检查标题和正文',
    )
    if (op === 'sample') {
      check(mailValid(d.email), '请输入测试邮箱')
      await throttle('testMail', 5)
      await sendMail(x, c, d.email, 'notice', '', format(d, '预览用户'))
      return json({ ok: true })
    }
    const due = Math.max(Date.now(), Number(d.due || 0))
    check(Number.isSafeInteger(due), '时间无效')
    const job = 'news:' + Date.now() + ':' + uuid()
    const targets = (await all(audience)).filter(
      (u) =>
        d.group === 'all' ||
        (d.group === 'pick' ? d.ids?.includes(u.id) : u.role === d.group),
    )
    check(targets.length, '没有符合条件的用户')
    const add = (key, v) =>
      query(
        db,
        'INSERT INTO config(id,data) VALUES(?,?)',
        key,
        JSON.stringify(v),
      )
    await db.batch([
      add(job, { title: d.title, body: d.body, due, state: 'running' }),
      ...targets.map((u) =>
        add('out:' + job + ':' + u.id, {
          job,
          user: u.id,
          state: 'waiting',
          tries: 0,
          next: due,
        }),
      ),
    ])
  } else {
    check(/^news:\d+:[a-f0-9-]+$/.test(id), '任务无效')
    if (op === 'retry') {
      await query(
        db,
        "UPDATE config SET data=json_set(data,'$.state','waiting','$.tries',0,'$.next',0) WHERE id GLOB ? AND data->>'$.state'='failed' AND EXISTS(SELECT 1 FROM config WHERE id=? AND data->>'$.state'='running')",
        'out:' + id + ':*',
        id,
      ).run()
    } else {
      check(['paused', 'running', 'cancelled'].includes(op), '操作无效')
      await query(
        db,
        "UPDATE config SET data=json_set(data,'$.state',?) WHERE id=? AND data->>'$.state'!='cancelled'",
        op,
        id,
      ).run()
    }
  }
  ctx.waitUntil(pump(env, x.protect))
  return json({ ok: true })
}
export async function pump(env, protect) {
  const db = env.DB,
    now = Date.now()
  const read = async (id) =>
    JSON.parse(
      (await query(db, 'SELECT data FROM config WHERE id=?', id).first())
        ?.data || 'null',
    )
  const rows = (
    await query(
      db,
      `SELECT o.id,o.data FROM config o JOIN config j ON j.id=(o.data->>'$.job')
 WHERE o.id GLOB 'out:*' AND j.data->>'$.state'='running' AND o.data->>'$.state'='waiting' AND o.data->>'$.next'<=? ORDER BY o.id LIMIT 5`,
      now,
    ).all()
  ).results
  if (!rows.length) return
  const cfg = await read('service33')
  if (!cfg?.primary) return
  for (const row of rows) {
    const t = JSON.parse(row.data),
      j = await read(t.job)
    if (j?.state !== 'running') continue
    const u = await read(t.user)
    const save = async (data) =>
      query(
        db,
        'UPDATE config SET data=? WHERE id=? AND data=?',
        JSON.stringify(data),
        row.id,
        row.data,
      ).run()
    if (!u?.email || u.status !== 'active' || u.newsletter === false) {
      await save({ ...t, state: 'skipped' })
      continue
    }
    t.state = 'sending'
    t.tries++
    if (!(await save(t)).meta.changes) continue
    row.data = JSON.stringify(t)
    try {
      await sendMail(
        {
          env,
          protect,
          uuid: () => crypto.randomUUID(),
          inc: async () => {},
          run: (s, ...v) => query(db, s, ...v).run(),
        },
        cfg,
        u.email,
        'notice',
        '',
        format(j, u.nick || u.name),
      )
      t.state = 'accepted'
    } catch {
      t.state = t.tries >= 3 ? 'failed' : 'waiting'
      t.next = Date.now() + 300000 * t.tries
    }
    await save(t)
  }
}
