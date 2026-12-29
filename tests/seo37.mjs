import assert from 'node:assert/strict'
process.env.IN_MEMORY_ONLY = '1'
const { DB } = await import('./server.mjs')
const { put } = await import('../discover.js')
const { notifySearch } = await import('../search-admin.js')
const env = { DB }
const log = []
let fail = true
globalThis.fetch = async (url, options) => {
  const provider = new URL(url).hostname
  log.push(provider)
  if (provider === 'api.indexnow.org')
    return new Response(null, { status: 202 })
  assert.equal(provider, 'data.zz.baidu.com')
  return fail
    ? new Response(null, { status: 503 })
    : Response.json({ success: options.body.split('\n').length })
}
await put(env, 'seo35', { key: 'sample', baiduToken: 'example' })
await put(env, 'site', { name: 'test', items: [] })
const send = (...args) => notifySearch(env, (_, x) => x, ...args)
const first = await send()
assert.ok(first.baidu.error)
assert.ok(first.indexNow)
fail = false
log.length = 0
const retry = await send()
assert.ok(!retry.baidu.error)
assert.deepEqual(log, ['data.zz.baidu.com'])
log.length = 0
await send()
assert.equal(log.length, 0)
const single = await send(true, '/')
assert.equal(single.n, 1)
assert.equal(log.length, 2)
console.log(
  'PASS independent retries, no duplicates and single-page submission',
)
