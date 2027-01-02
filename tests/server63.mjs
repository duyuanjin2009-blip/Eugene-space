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
const run = (op, c = own, d, status) =>
  call(
    'space61?op=' + op,
    c,
    d ? { ...d, op: op.split('&')[0] } : undefined,
    status,
  )
import { discover, origin } from '../discover.js'
const photo = (id, opts = {}) => ({
  id,
  type: 'photos',
  cover: '/api/file/' + id,
  title: id,
  ...opts,
})
set('site', {
  items: [
    photo('public'),
    photo('attached'),
    photo('signed', { cover: '/api/file/signed?token=example' }),
    photo('locked'),
    photo('draft', { draft: true }),
    photo('expired'),
    photo('hidden', { private: true }),
  ],
})
for (const id of [
  'public',
  'attached',
  'unused',
  'signed',
  'locked',
  'draft',
  'expired',
  'hidden',
])
  db.prepare(
    'INSERT INTO files(id,name,mime,access,expiry) VALUES(?,?,?,?,?)',
  ).run(
    id,
    id,
    'image/jpeg',
    id === 'locked' ? 'private' : id === 'public' ? 'public' : 'attached',
    id === 'expired' ? 1 : 0,
  )
for (const path of ['/images.xml', '/robots.txt']) {
  const r = await discover(
    new Request(origin + path),
    { DB },
    { waitUntil() {} },
  )
  const text = await r.text()
  assert.match(text, /\/api\/file\/public/)
  assert.match(text, /\/api\/file\/attached/)
  assert.doesNotMatch(
    text,
    /\/api\/file\/(locked|draft|expired|hidden|unused|signed)/,
  )
  if (path.endsWith('txt')) assert.match(text, /Sitemap: .*images.xml/)
}
await run('summary63', own, null, 403)
const info = await run('summary63', boss)
assert.equal(info.samples, 0)
await run('prefs63', '', null, 401)
await run('puppy63', '', null, 401)
assert.equal(
  (
    await run('puppy63', own, {
      rev: 0,
      value: {
        name: '小雪',
        xp: 6,
        accessory: 'bow',
        skin: 'daily',
        invalid: 'secret',
      },
    })
  ).rev,
  1,
)
const dog = await run('puppy63')
assert.equal(dog.data.value.name, '小雪')
assert.equal(dog.data.value.invalid, undefined)
await run('puppy63', own, { rev: 0, value: { xp: 7 } }, 409)
await run('prefs63', own, {
  rev: 0,
  value: { prefs: { bottom: ['games', 'tools'] } },
})
assert.deepEqual((await run('prefs63')).data.value.prefs.bottom, [
  'games',
  'tools',
])
await run('garden', own, {
  slug: 'mytest63',
  layout: 'split',
  badge: '⭐',
  bg: 'ink',
  visibility: 'public',
  rev: 0,
})
assert.equal((await run('garden&slug=mytest63', '')).p.layout, 'split')
await call('v6/profile', own, { picture: 'preset4' })
await call('account/profile', own, { avatar: '🐳', nick: '昵称' })
assert.equal((await run('faces'))[0].picture, 'preset4')
await run('faces', '', null, 401)
await run('faces', own, { clear: true })
assert.equal((await run('faces')).length, 0)
console.log(
  'PASS image visibility, profile templates, overview authorization, avatar history, pet and layout sync conflicts',
)
