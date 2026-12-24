// Isolated Worker tests. No connection to a production database or paid provider.
const assert = require('node:assert/strict')
;(async () => {
  process.env.IN_MEMORY_ONLY = '1'
  const { db, DB, MEDIA } = await import('./server.mjs')
  const worker = (await import('../worker.js')).default
  const env = {
    DB,
    MEDIA,
    PEPPER: 'test',
    SETUP_HASH: require('crypto')
      .createHash('sha256')
      .update('localtest')
      .digest('hex'),
  }
  let cookie = ''
  const origin = 'https://local.example',
    tasks = []
  const api = (path, body, admin = true, extra = {}) => {
    const headers = {
      Origin: origin,
      'X-Space': '1',
      Cookie: admin ? cookie : '',
      'Content-Type': 'application/json',
      ...extra,
    }
    const data =
      body === undefined
        ? undefined
        : Buffer.isBuffer(body)
          ? body
          : JSON.stringify(body)
    if (data) headers['Content-Length'] = String(data.length)
    const req = new Request(origin + '/api/' + path, {
      headers,
      method: data ? 'POST' : 'GET',
      body: data,
    })
    return worker.fetch(req, env, {
      waitUntil(p) {
        tasks.push(p)
      },
    })
  }
  const ok = (title, cond) => {
    assert(cond, title)
    console.log('PASS', title)
  }
  const login = await api('login', {
    code: 'localtest',
    password: 'another-pass-123',
  })
  cookie = login.headers.get('Set-Cookie').split(';')[0]
  const put = db.prepare(
    'INSERT INTO files(id,name,folder,bytes,access,created,expiry) VALUES(?,?,?,1,?,?,0)',
  )
  for (let i = 0; i < 1051; i++)
    put.run('f' + i, 'paper-' + i, 'test', i === 7 ? 'private' : 'public', i)
  const files = await Promise.all(
    [0, 500, 1000].map(async (i) =>
      (await api('files?offset=' + i, undefined, false)).json(),
    ),
  )
  ok(
    'public listing beyond 1000, no duplicates or private rows',
    new Set(files.flat().map((x) => x.id)).size === 1050 &&
      !files.flat().some((x) => x.id === 'f7'),
  )
  ok(
    'admin page beyond 1000',
    (await (await api('admin/morefiles?offset=1000')).json()).length === 51,
  )
  ok(
    'search oldest file',
    (await (await api('files?q=paper-0')).json())[0].id === 'f0',
  )
  ok(
    'no key uses search',
    (
      await (await api('assist', { question: '文件' }, false)).json()
    ).message.includes('API Key'),
  )
  const cfg = {
    guest: true,
    owner: true,
    vision: true,
    limit: 50,
    perVisitor: 1,
    omit: [],
    providers: ['failure', 'valid'].map((model) => ({
      base: 'https://provider.example/v1',
      model,
      key: 'test-only-secret-key',
      price: 3,
      output: 6,
    })),
  }
  ok('save multiple providers', (await api('admin/ai', cfg)).ok)
  ok(
    'D1 contains no plaintext credentials',
    !db
      .prepare("SELECT data FROM config WHERE id='ai'")
      .get()
      .data.includes('test-only-secret-key'),
  )
  const seen = []
  global.fetch = async (url, opts) => {
    const d = JSON.parse(opts.body)
    seen.push(d.model)
    if (d.model === 'failure') return new Response(null, { status: 503 })
    assert.equal(opts.headers.Authorization, 'Bearer test-only-secret-key')
    assert.equal(opts.redirect, 'error')
    return new Response(
      'data: {"choices":[{"delta":{"content":"hello"}}]}\n\ndata: {"usage":{"prompt_tokens":12,"completion_tokens":3}}\n\ndata: [DONE]\n\n',
      { headers: { 'Content-Type': 'text/event-stream' } },
    )
  }
  const r = await api('assist', { question: '文件' }, false)
  const reply = await r.text()
  await Promise.all(tasks)
  ok(
    'compatible SSE and failover',
    reply.includes('hello') && seen.join(',') === 'failure,valid',
  )
  const counts = (await (await api('admin/ai')).json()).counts
  ok(
    'actual token and cost calculation',
    counts.input === 12 && counts.output === 3 && counts.micro === 54,
  )
  ok(
    'per visitor request limit',
    (await api('assist', { question: '文件' }, false)).status === 429,
  )
  ok(
    'guest vision denied',
    (
      await api(
        'assist',
        { question: 'image', image: 'data:image/jpeg;base64,MA==' },
        false,
      )
    ).status === 400,
  )
  const part = 8388608
  const meta = await (
    await api(
      'admin/multipart?bytes=' + (part + 8) + '&name=sample.bin&access=public',
      {},
    )
  ).json()
  const path = 'admin/part?id=' + meta.id
  ok('first segment', (await api(path + '&part=1', Buffer.alloc(part, 7))).ok)
  ok(
    'interrupted transfer hidden',
    (await api('file/' + meta.id, undefined, false)).status === 404,
  )
  ok(
    'incomplete upload rejected',
    (await api(path + '&finish=1', {})).status === 400,
  )
  ok(
    'resume recovers completed parts',
    (await (await api('admin/resume?id=' + meta.id)).json()).join(',') === '1',
  )
  await api(path + '&part=2', Buffer.alloc(8, 9))
  ok('resume completion', (await api(path + '&finish=1', {})).ok)
  const end = await api('file/' + meta.id, undefined, false, {
    Range: 'bytes=-9',
  })
  ok(
    'range integrity across parts',
    end.status === 206 &&
      Buffer.from(await end.arrayBuffer()).equals(
        Buffer.from([7, ...Array(8).fill(9)]),
      ),
  )
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
