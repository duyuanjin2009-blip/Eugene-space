import { createHash, randomUUID } from 'node:crypto'
import assert from 'node:assert/strict'
import worker from '../worker.js'
process.env.IN_MEMORY_ONLY = '1'
const { DB, db, MEDIA } = await import('../tests/server.mjs')
const set = (id, value) =>
  db
    .prepare('INSERT OR REPLACE INTO config(id,data) VALUES(?,?)')
    .run(id, JSON.stringify(value))
const admin = randomUUID(),
  pkg = randomUUID(),
  uid = randomUUID(),
  sess = randomUUID()
const hash = (k) => createHash('sha256').update(k).digest('hex')
db.prepare('INSERT INTO sessions VALUES(?,?)').run(
  hash(admin),
  Date.now() + 60000,
)
set('chatSession:' + hash(sess), { uid, epoch: 0, expires: Date.now() + 60000 })
set('u33:' + uid, { uid, nick: 'Example', role: 'member', status: 'active' })
set('site', {
  items: [
    { id: 'slick', type: 'games', draft: false },
    { id: 'p', type: 'games', draft: true, package: pkg },
  ],
})
set('game:' + pkg, {
  kind: 'games',
  published: false,
  preview: randomUUID(),
  entry: 'a/index.html',
})
const own = '__Host-room=' + sess
async function call(path, cookie = '', data, status = 200) {
  const r = await worker.fetch(
    new Request('https://localhost/api/' + path, {
      headers: {
        cookie,
        origin: 'https://localhost',
        'X-Space': '1',
        'Content-Type': 'application/json',
      },
      method: data ? 'POST' : 'GET',
      body: JSON.stringify(data),
    }),
    { DB, MEDIA, PEPPER: 'test' },
    { waitUntil: (p) => p.catch(() => {}) },
  )
  if (r.status !== status)
    console.log(
      path.split('?')[0],
      r.status,
      status,
      (await r.clone().text()).slice(0, 90),
    )
  assert.equal(r.status, status)
  return r.json()
}
const boss = '__Host-es=' + admin
const v = (p, d, c = own, status = 200) => call('v6/' + p, c, d, status)
console.log((await v('info')).flags)
await v('admin/review', undefined, own, 403)
await v('profile', { picture: 'preset5', bio: 'bio' })
await v('profile', { picture: 'preset2', bio: 'x' })
assert.equal((await v('me')).totals.balance, 10)
await v('address', { name: 'demo', phone: 'test', address: 'example' })
assert.equal((await v('me')).address.length, 1)
await v('settings', { rev: 0, shop: 'all', lottery: 'all' }, boss)
await v(
  'admin/catalog',
  { title: 'item', cost: 6, stock: 1, type: 'frame', live: true },
  boss,
)
const product = (await v('me')).goods[0]
await v('buy', { ...product, nonce: randomUUID() })
await v('buy', { ...product, nonce: randomUUID() }, own, 409)
assert.equal((await v('me')).totals.balance, 4)
await v(
  'admin/catalog',
  {
    title: 'draw',
    cost: 0,
    stock: 10,
    type: 'draw',
    limit: 1,
    live: true,
    prizes: 'x|1|5\ny|1|0',
  },
  boss,
)
const draw = (await v('draws'))[0]
await v('spin', { ...draw, nonce: randomUUID() })
await v('spin', { ...draw, nonce: randomUUID() }, own, 409)
await v('rank', { id: 'slick', score: 450 })
assert.equal((await v('rank?id=slick'))[0].score, 450)
const post = await v('post', { title: 'demo', body: 'text', submit: true })
await v('article?id=' + post.id, undefined, '', 404)
const p = (await v('admin/review', undefined, boss)).posts[0]
await v('admin/decide', { ...p, accept: true }, boss)
assert.equal((await v('community', undefined, ''))[0].title, 'demo')
assert.equal((await v('me')).totals.balance, 34)
const { dailyPages } = await import('../events.js')
const start = Date.now() - 86400000
db.prepare('DELETE FROM events354').run()
for (let i = 0; i < 87; i++)
  db.prepare('INSERT INTO events354(at,kind,body) VALUES(?,?,?)').run(
    start + i,
    i % 2 ? 'signin' : 'upload',
    'test-event-' + i + '-end',
  )
await dailyPages(
  { DB },
  { enabled: true, routes: {}, to: 'demo@example.com' },
  start,
  start + 86400000,
)
await dailyPages(
  { DB },
  { enabled: true, routes: {}, to: 'demo@example.com' },
  start,
  start + 86400000,
)
const jobs = db
  .prepare("select job from queue354 where job like 'journal:%' order by id")
  .all()
assert.deepEqual(
  jobs.map((v) => +v.job.split(':')[5]),
  [40, 40, 7],
)
console.log(
  'PASS profile, permissions, address, stock, points, lottery, ranks, drafts, review, 87 events / 3 mail parts',
)

const { drain } = await import('../events.js')
const { protect } = await import('../seal.js')
const env = { DB, PEPPER: 'local-test' }
set('alert354', { enabled: true, to: 'demo@example.com' })
set('service33', {
  primary: {
    kind: 'resend',
    from: 'sender@example.org',
    secret: await protect(env, 'example'),
  },
})
const sent = []
global.fetch = async (url, opts) => {
  assert.equal(url, 'https://api.resend.com/emails')
  sent.push(JSON.parse(opts.body))
  return Response.json({ id: 'stub' })
}
await new Promise((done) => setTimeout(done, 150))
await drain(env)
assert.equal(sent.length, 3)
const html = sent.map((v) => v.html).join('')
for (let i = 0; i < 87; i++)
  assert.equal(html.split('test-event-' + i + '-end').length, 2)
console.log('PASS all 87 details in simulated outbound HTML delivery')
