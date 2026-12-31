// Exercise the deployed two-Worker topology with disposable D1, R2 and a Turnstile fixture.
const { Miniflare } = require('miniflare')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const { buildSync } = require('esbuild')
const common = {
  modules: true,
  compatibilityDate: '2026-04-01',
  r2Buckets: { MEDIA: 'test-bucket' },
}
const mf = new Miniflare({
  workers: [
    {
      ...common,
      name: 'main',
      script: buildSync({
        entryPoints: ['worker.js'],
        bundle: true,external:['cloudflare:sockets'],
        format: 'esm',
        write: false,
      }).outputFiles[0].text,
      bindings: { PEPPER: 'test-local-only', TS_SECRET: 'test-only' },
      d1Databases: ['DB'],
      durableObjects: {
        ROOMS: { className: 'OrbitRoom', scriptName: 'rooms', useSQLite: true },
      },
      outboundService: async (r) => {
        assert.equal(new URL(r.url).hostname, 'challenges.cloudflare.com')
        return Response.json({ hostname: 'example.org', success: true })
      },
    },
    {
      ...common,
      name: 'rooms',
      script: buildSync({entryPoints:['rooms.js'],bundle:true,format:'esm',external:['cloudflare:sockets'],write:false}).outputFiles[0].text,
      durableObjects: { ROOMS: { className: 'OrbitRoom', useSQLite: true } },
    },
  ],
})
const origin = 'https://example.org'
const rpc = (cookie, path, data, headers = {}) =>
  mf.dispatchFetch(origin + '/api/v4/' + path, {
    method: data ? 'POST' : 'GET',
    headers: {
      origin,
      cookie,
      'X-Space': '1',
      'Content-Type': 'application/json',
      ...headers,
    },
    body: data
      ? typeof data === 'string'
        ? data
        : JSON.stringify(data)
      : undefined,
  })
;(async () => {
  const db = await mf.getD1Database('DB', 'main')
  await db.exec(fs.readFileSync('schema.sql', 'utf8').trim())
  const login = await rpc('', 'profile', {
    token: 'local-test',
    mode: 'guest',
    nick: '游客测试',
  })
  assert.equal(login.status, 200, await login.text())
  const cookie = login.headers.get('Set-Cookie').split(';')[0]
  assert.equal((await (await rpc(cookie, 'rooms')).json()).me.nick, '游客测试')
  assert.equal((await rpc(cookie, 'profile/lobby', { pin: '' })).status, 200)
  const open = await rpc(cookie, 'socket/lobby', null, { Upgrade: 'websocket' })
  assert.equal(open.status, 101, open.status === 101 ? '' : await open.text())
  const ws = open.webSocket
  const received = new Promise((resolve) =>
    ws.addEventListener('message', (e) => {
      const item = JSON.parse(e.data)
      if (item.msg) resolve(item.msg)
    }),
  )
  ws.accept()
  ws.send(JSON.stringify({ op: 'send', text: '本地测试' }))
  assert.equal(
    (
      await Promise.race([
        received,
        new Promise((resolve) => setTimeout(resolve, 3500)),
      ])
    )?.text,
    '本地测试',
  )
  const file = await rpc(cookie, 'roomfile/lobby', 'hello', {
    'Content-Type': 'text/plain',
    'Content-Length': '5',
  })
  assert.equal(file.status, 200, file.status === 200 ? '' : await file.text())
  const { id } = await file.json()
  assert.equal(
    await (await rpc(cookie, 'roomfile/lobby/' + id)).text(),
    'hello',
  )
  assert.equal((await rpc('', 'roomfile/lobby/' + id)).status, 403)
  const closed = new Promise((resolve) =>
    ws.addEventListener('close', (ev) => resolve(ev.code)),
  )
  assert.equal((await rpc(cookie, 'profile', { logout: true })).status, 200)
  assert.equal(
    await Promise.race([
      closed,
      new Promise((resolve) => setTimeout(resolve, 2000)),
    ]),
    4002,
  )
  assert.equal(
    (await rpc(cookie, 'socket/lobby', null, { Upgrade: 'websocket' })).status,
    403,
  )
  console.log(
    'PASS chat identity, gateway, WebSocket, private attachment, logout',
  )
})()
  .catch((e) => {
    console.error(e)
    process.exitCode = 1
  })
  .finally(() => mf.dispose())
