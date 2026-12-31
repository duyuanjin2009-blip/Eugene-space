const { Miniflare } = require('miniflare')
const assert = require('node:assert/strict')
const mf = new Miniflare({
  workers: [
    {
      name: 'demo',
      modules: true,
      script: require('esbuild').buildSync({bundle:true,format:'esm',external:['cloudflare:sockets'],write:false,stdin:{resolveDir:process.cwd(),contents:
        require('fs')
          .readFileSync('rooms.js', 'utf8')
          .split('export default')[0] +
        "export default {fetch(r,e){return e.ROOMS.get(e.ROOMS.idFromName('demo')).fetch(r)}}"}}).outputFiles[0].text,
      durableObjects: { ROOMS: { className: 'OrbitRoom', useSQLite: true } },
      r2Buckets: ['MEDIA'],
      compatibilityDate: '2026-04-01',
    },
  ],
})
async function connect(me) {
  const res = await mf.dispatchFetch('http://local/connect', {
    headers: {
      Upgrade: 'websocket',
      'X-Identity': encodeURIComponent(
        JSON.stringify({
          me,
          token: me.uid,
          expires: Date.now() + 60000,
          settings: { id: 'demo', filter: '敏'.repeat(500) },
        }),
      ),
    },
  })
  const ws = res.webSocket,
    rows = []
  ws.addEventListener('message', (e) => rows.push(JSON.parse(e.data)))
  ws.accept()
  return { ws, rows, send: (d) => ws.send(JSON.stringify(d)) }
}
const until = async (predicate) => {
  for (let i = 0; i < 100; i++) {
    const v = predicate()
    if (v) return v
    await new Promise((r) => setTimeout(r, 25))
  }
  throw Error('timeout')
}
;(async () => {
  const owner = await connect({ uid: 'owner', admin: true, nick: 'Eugene' }),
    guest = { uid: '2fbe1585-f1e2-4c50-a8ee-f718abdeb513', nick: '用户' }
  const b = await connect(guest)
  await until(() => owner.rows.some((x) => x.users?.length === 2))
  b.send({ op: 'send', text: '你好', poll: ['A', 'B'] })
  const msg = (
    await until(() => owner.rows.find((x) => x.msg?.text === '你好'))
  ).msg
  console.log('PASS 2 members, message')
  owner.send({ op: 'vote', id: msg.id, index: 0 })
  await until(() => b.rows.some((x) => x.msg?.counts?.[0] === 1))
  owner.send({ op: 'moderate', uid: guest.uid, action: 'mute', minutes: 5 })
  await until(() => owner.rows.some((x) => x.info))
  b.send({ op: 'send', text: 'must fail' })
  await until(() => b.rows.some((x) => x.error))
  console.log('PASS poll and moderation')
  b.ws.close(1000)
  const c = await connect(guest)
  await until(() => c.rows.some((x) => x.history?.[0]?.text === '你好'))
  console.log('PASS reconnect')
  owner.send({ op: 'remove', id: msg.id })
  await until(() => c.rows.some((x) => x.msg?.deleted))
  console.log('PASS remove')
  await mf.dispatchFetch('http://local/leave', {
    method: 'POST',
    body: guest.uid,
  })
  await until(() =>
    owner.rows.some(
      (x) =>
        x.users?.length === 1 &&
        x.users[0].uid === 'owner' &&
        x === owner.rows.at(-1),
    ),
  )
  console.log('PASS session revoked')
  owner.ws.close(1000)
})()
  .catch((e) => {
    console.error(e)
    process.exitCode = 1
  })
  .finally(() => mf.dispose())
