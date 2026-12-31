// Provision one ordinary, private account. A D1 batch and a unique slot
// prevent parallel administrators or cron retries from issuing duplicates.
import { protect } from './seal.js'
export async function issueMember(env, hash, password) {
  const db = env.DB,
    now = Date.now()
  const slot = 'qa61:member'
  const current = await db
    .prepare('SELECT data FROM config WHERE id=?')
    .bind(slot)
    .first()
  if (current) return JSON.parse(current.data)
  const uid = crypto.randomUUID(),
    name = 'visitor_' + uid.slice(0, 10),
    pass = crypto.randomUUID()
  const user = {
    name,
    uid,
    nick: '访问测试',
    created: now,
    email: '',
    role: 'member',
    epoch: 1,
    status: 'active',
    private6: true,
    newsletter: false,
    proof: await password(pass, uid + env.PEPPER),
  }
  const ref = { uid, name, created: now }
  const insert = (id, value) =>
    db
      .prepare('INSERT INTO config(id,data) VALUES(?,?)')
      .bind(id, JSON.stringify(value))
  await db.batch([
    insert(slot, ref),
    insert('chatUser:' + (await hash(name)), { uid }),
    insert('u33:' + uid, user),
    insert('qa61:delivery', {
      secret: await protect(env, pass),
      expires: now + 7 * 86400000,
    }),
    db
      .prepare("INSERT INTO events354(kind,at,body) VALUES('manage',?,?)")
      .bind(now, '分配独立普通测试用户 · ' + uid + ' · 仅普通会员权限'),
  ])
  return ref
}
export async function memberTask(env, hash, password) {
  const db = env.DB
  const task = await db
    .prepare("SELECT data FROM config WHERE id='qa61:issue'")
    .bind()
    .first()
  if (task?.data === 'true') {
    await issueMember(env, hash, password)
    await db.prepare("DELETE FROM config WHERE id='qa61:issue'").bind().run()
  }
  await db
    .prepare(
      "DELETE FROM config WHERE id='qa61:delivery' AND json_extract(data,'$.expires')<=?",
    )
    .bind(Date.now())
    .run()
}
