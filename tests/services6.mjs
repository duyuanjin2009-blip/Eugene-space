import { strict as assert } from 'node:assert'
import { createHash, createHmac, randomUUID } from 'node:crypto'
import { getCountries } from 'libphonenumber-js/min'
import { normalizePhone } from '../sms6.js'
import worker from '../worker.js'
import { protect } from '../seal.js'
process.env.IN_MEMORY_ONLY = '1'
const { DB, db, MEDIA } = await import('./server.mjs')
const env = { DB, MEDIA, PEPPER: 'isolated-test' }
const token = randomUUID()
const admin = '__Host-es=' + token
db.prepare('INSERT INTO sessions VALUES(?,?)').run(
  createHash('sha256').update(token).digest('hex'),
  Date.now() + 120000,
)
const set = (id, data) =>
  db
    .prepare('INSERT OR REPLACE INTO config(id,data) VALUES(?,?)')
    .run(id, JSON.stringify(data))
const jobs = []
async function api(path, d, cookie = '', status = 200) {
  const req = new Request('https://localhost/api/v6/' + path, {
    headers: {
      cookie,
      Origin: 'https://localhost',
      'X-Space': '1',
      'Content-Type': 'application/json',
    },
    method: d ? 'POST' : 'GET',
    body: d ? JSON.stringify(d) : undefined,
  })
  const r = await worker.fetch(req, env, { waitUntil: (p) => jobs.push(p) })
  const data = await r.json()
  assert.equal(r.status, status, JSON.stringify(data).slice(0, 120))
  return { ...data, cookie: r.headers.get('Set-Cookie')?.split(';')[0] }
}
const check = (ok) => assert.ok(ok)
assert(getCountries().length > 230)
assert.equal(normalizePhone('07911 123456', 'GB', check), '+447911123456')
assert.equal(normalizePhone('138 0013 8000', 'CN', check), '+8613800138000')
assert.equal(normalizePhone('0081 90 1234 5678', 'US', check), '+819012345678')
assert.throws(() => normalizePhone('555', 'US', check))
const secret = 'dummy-only'
const aiKey = await protect(env, secret)
set('ai', {
  owner: true,
  providers: [{ model: 'stub', base: 'https://local.example', key: aiKey }],
})
set('site', {
  items: [
    { title: '公开内容示例', type: 'blog', id: 'public' },
    { title: '内部资料内容', type: 'blog', draft: true, id: 'secret' },
  ],
})
let models = 0,
  sms = 0
global.fetch = async (url, o) => {
  const u = new URL(url)
  if (u.hostname === 'local.example') {
    models++
    const items = JSON.parse(JSON.parse(o.body).messages.at(-1).content)
    assert.deepEqual(items, ['公开内容示例'])
    return Response.json({
      choices: [{ message: { content: '["Public example"]' } }],
    })
  }
  sms++
  const data =
    o.body instanceof URLSearchParams
      ? Object.fromEntries(o.body)
      : JSON.parse(o.body)
  if (u.hostname === 'api-cn.unimtx.com') {
    const p = u.searchParams
    const sig = p.get('signature')
    p.delete('signature')
    assert.equal(
      sig,
      createHmac('sha256', secret).update(p.toString()).digest('base64'),
    )
    if (p.get('action') === 'otp.send') {
      assert.equal(data.signature, '测试签名')
      assert.equal(data.digits, 6)
      return Response.json({ code: '0', data: { to: data.to, id: 'test' } })
    }
    return Response.json({
      code: '0',
      data: { valid: data.code === '123456', to: data.to },
    })
  }
  if (u.hostname === 'verify.twilio.com')
    return Response.json({ status: data.Code ? 'approved' : 'pending' })
  if (u.hostname === 'api.nexmo.com')
    return Response.json(
      data.code ? { status: 'completed' } : { request_id: 'test-1' },
    )
  if (u.hostname === 'example.workers.dev')
    return Response.json({
      ok: true,
      valid: data.action === 'verify',
      requestId: 'test-1',
    })
  throw Error('unexpected gateway')
}
const settings = async (d) =>
  api(
    'settings',
    { ...d, rev: (await api('settings', null, admin)).rev },
    admin,
  )
await settings({ siteTranslate: 'all', social: 'all' })
const batch = {
  lang: 'en',
  texts: ['公开内容示例', '内部资料内容', '无关私信示例'],
}
for (let i = 0; i < 2; i++)
  assert.deepEqual((await api('translate', batch)).words, {
    公开内容示例: 'Public example',
  })
assert.equal(models, 1)
console.log(
  'PASS UI translation gate, private content rejection, cached response',
)
for (const gateway of ['unimatrix', 'twilio', 'relay', 'vonage']) {
  db.exec('DELETE FROM limits')
  await settings({
    vendor: 'sms',
    gateway,
    enabled: true,
    app: 'ACsample',
    secret,
    service: 'VAtest',
    accessId: 'test-account',
    accessSecret: secret,
    signature: '测试签名',
    auth: 'hmac',
    vonageApp: 'example',
    vonageKey: secret,
    brand: 'Test',
    endpoint: 'https://example.workers.dev',
    relayKey: secret,
  })
  const s = await api('settings', null, admin)
  assert(!JSON.stringify(s.settings.sms).includes(secret))
  const data = { provider: 'sms', country: 'CN', phone: '13800138000' }
  const sent = await api('auth/send', data)
  assert(sent.cookie)
  if (gateway === 'unimatrix')
    await api('auth/verify', { ...data, otp: '334455' }, sent.cookie, 400)
  assert.equal(
    (await api('auth/verify', { ...data, otp: '123456' }, sent.cookie)).join,
    true,
  )
  await api('auth/verify', { ...data, otp: '123456' }, sent.cookie, 400)
  console.log('PASS', gateway, 'send, verify and prevent replay')
}
assert.equal(sms, 9)
await Promise.all(jobs)
console.log('PASS calling regions', getCountries().length)
