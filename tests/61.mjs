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
import { archive61 } from '../features61.js'
import { memberTask } from '../test-member.js'
import { pbkdf2Sync } from 'node:crypto'
const env = { DB, MEDIA, PEPPER: 'test' }
set('qa61:issue', true)
const issue = () =>
  memberTask(env, hash, (p, s) =>
    pbkdf2Sync(p, s, 100000, 32, 'sha256').toString('hex'),
  )
await issue()
await issue()
const claim = { op: 'testMember' }
await call('account/manage', own, claim, 401)
const { name, pass } = await call('account/manage', boss, claim)
assert(pass && name)
assert.equal((await call('account/manage', boss, claim)).pass, undefined)
const login = await worker.fetch(
  new Request('https://localhost/api/account/login', {
    method: 'POST',
    headers: {
      origin: 'https://localhost',
      'X-Space': '1',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ name, pass }),
  }),
  env,
  { waitUntil: (p) => p.catch(() => {}) },
)
assert.equal(login.status, 200)
const cookie = login.headers.get('set-cookie').split(';')[0]
assert(cookie.startsWith('__Host-room='))
const run = (op, c = own, d, status) =>
  call(
    'space61?op=' + op,
    c,
    d ? { ...d, op: op.split('&')[0] } : undefined,
    status,
  )
await run('ops', cookie, null, 403)
assert.equal((await run('garden', cookie)).private, true)
const profile = { slug: 'garden1', bio: 'test', rev: 0 }
await run('garden', own, profile)
await run('garden&slug=garden1', '', null, 404)
await run('garden', own, { ...profile, visibility: 'public', rev: 1 })
assert.equal((await run('garden&slug=garden1', '')).p.bio, 'test')
await run('garden', cookie, profile, 409)
await run('garden', own, { ...profile, visibility: 'friends', rev: 2 })
await run('garden&slug=garden1', cookie, null, 404)
const topic = 'game:slick'
await run('comment', own, { topic, text: 'test' })
const comments = () => run('comments&topic=' + topic, '')
assert.equal((await comments()).rows.length, 0)
const ops = await run('ops', boss)
const id = ops.pending[0].id
await run('review', boss, { id, accept: true })
assert.equal((await comments()).rows.length, 1)
await run('report', cookie, { topic, parent: id })
assert.equal((await comments()).rows.length, 0)
await run('desk&device=phone', own, { layout: { motion: true, cols: 9 } })
assert.equal((await run('desk&device=phone')).data.cols, 6)
assert(!(await run('desk')).data)
await run('ops', boss, {
  rev: ops.rev,
  backup: true,
  garden: 'test',
  invite: uid,
})
await run('garden', cookie, null, 403)
await run('garden', own)
await archive61(env)
const key = (await run('ops', boss)).backups[0].id
await run('archive&id=' + key, own, null, 403)
assert.equal((await run('archive&id=' + key, boss)).items[0].id, 'slick')
console.log(
  'PASS access, private profiles, moderation, devices, account delivery and encrypted backup',
)
import { format } from '../events.js'
import { detail, describeInput } from '../details40.js'
import { settings } from '../public/signals.js'
const req = new Request(
  'https://localhost/api/v6/auth/verify?code=never-include',
  {
    method: 'POST',
    headers: {
      'user-agent': 'Mozilla/5.0 (iPhone) Safari/605.1',
      'cf-ray': '01234567890abcdef-HKG',
      cookie: 'never-include',
    },
  },
)
describeInput(req, {
  pass: 'never-include',
  otp: 'never-include',
  phone: 'never-include',
  token: 'never-include',
})
const message = format(
  { ...settings, template: '{{事件}}' },
  'security',
  detail(req, { ok: false, status: 403 }, 'v6/auth/verify') + '<img src=x>',
  Date.now(),
)
for (const key of [
  'HTTP 403',
  '北京时间',
  'Safari',
  'iOS',
  'HKG',
  '处理建议',
  '事件分类',
  '&lt;img',
])
  assert(message.body.includes(key), key)
assert(
  !message.body.includes('never-include') && !message.body.includes('<img'),
)
set('61:archive:10000', 'dummy')
await run('cleanup', cookie, {}, 403)
assert.equal((await run('cleanup', boss, {})).count, 1)
assert.equal((await run('ops', boss)).backups.length, 1)
console.log(
  'PASS detailed mail formatting, credential exclusion, HTML escaping and archive retention',
)
import { avatarFields, initial } from '../public/avatar-data.js'
assert.equal(initial('  测试'), '测')
assert.equal(initial('👨‍👩‍👧‍👧Home'), '👨‍👩‍👧‍👧')
assert.equal(initial('e\u0301lan'), 'e\u0301')
const googlePhoto = 'https://lh3.googleusercontent.com/avatar-example'
const who = {
  uid,
  nick: 'Example',
  status: 'active',
  role: 'member',
  photo: googlePhoto,
}
set('u33:' + uid, who)
assert.equal(avatarFields(who).photo, '')
await call('v6/profile', own, { google: true })
assert.equal((await run('garden')).photo, googlePhoto)
assert.equal((await call('account/public?uid=' + uid)).photo, googlePhoto)
await call('account/profile', own, { nick: 'Example', avatar: '🪐' })
assert.equal((await run('garden')).photo, '')
assert.equal((await call('v6/me', own)).profile.avatar, '🪐')
await call('v6/profile', own, { body: 'update', bio: 'bio' })
assert.equal((await run('garden')).avatar, '🪐')
await call('v6/profile', own, { picture: 'preset4' })
await call('account/profile', own, { nick: 'Updated', avatar: 'keep' })
assert.equal((await run('garden')).picture, 'preset4')
await call('v6/profile', own, { picture: 'bad-image' }, 400)
await call('account/profile', own, { nick: 'Updated', avatar: '' })
assert.deepEqual(avatarFields(await run('garden')), {
  picture: '',
  avatar: '',
  photo: '',
  useGoogle: false,
})
console.log('PASS Google opt-in, Unicode initials, avatar priority and reset')
