import { createServer } from 'node:http'
import { DatabaseSync } from 'node:sqlite'
import fs from 'node:fs'
import { resolve } from 'node:path'
import { createHash } from 'node:crypto'
const db = new DatabaseSync(':memory:')
db.exec(
  fs.readFileSync('schema.sql', 'utf8') + fs.readFileSync('status.sql', 'utf8') + fs.readFileSync('pulse.sql','utf8'),
)
const DB = {
  prepare(sql) {
    const q = db.prepare(sql)
    return {
      first: async () => q.get(),
      bind(...args) {
        return {
          first: async () => q.get(...args),
          all: async () => ({ results: q.all(...args) }),
          run: async () => ({ meta: q.run(...args) }),
        }
      },
    }
  },
  batch: (batch) => Promise.all(batch.map((b) => b.run())),
}
const AI = {
  async run(model, { messages }) {
    const prompt = messages.at(-1).content
    if (prompt.includes('模拟中断')) throw Error('unavailable')
    if (prompt.includes('PRIVATE-CANARY')) throw Error('leaked')
    const stream =
      'data: ' +
      JSON.stringify({ response: '本地测试' }) +
      '\n\ndata: ' +
      JSON.stringify({ response: '回答' }) +
      '\n\ndata: [DONE]\n\n'
    return new Response(stream).body
  },
}
global.fetch = async (url, opts) => {
  if (url.startsWith('https://mock.example.org/v1/')) {
    if (url.endsWith('/models'))
      return Response.json({ data: [{ id: 'mock' }] })
    const body = JSON.parse(opts.body)
    if(body.messages.at(-1).content.includes('上游限速'))return new Response('',{status:429,headers:{'retry-after':'12'}})
    if(body.messages.at(-1).content.includes('上游网页'))return new Response('<!DOCTYPE html>',{headers:{'Content-Type':'text/html'}})
    if (!body.stream)
      return Response.json({ choices: [{ message: { content: 'ok' } }] })
    return new Response(await AI.run('', body), {
      headers: { 'Content-Type': 'text/event-stream' },
    })
  }
  if (url === 'https://api.github.com/rate_limit') {
    return opts.headers.Authorization?.includes('invalid')
      ? new Response('', { status: 401 })
      : Response.json({ resources: { core: { limit: 5000, remaining: 4500 } } })
  }
  if (url.startsWith('https://api.github.com/repos/')) {
    const path = url.split('/').slice(4).join('/')
    if (path === 'sample/Empty')
      return Response.json({
        full_name: 'sample/Empty',
        default_branch: 'main',
        topics: [],
      })
    if (!path.startsWith('sample/App')) return new Response('', { status: 404 })
    const rel = {
      tag_name: 'v2.0',
      published_at: '2026-08-10',
      body: 'Update',
      assets: ['Setup-x64.exe', 'Mobile.apk', 'Board.bin'].map((name) => ({
        name,
        browser_download_url:
          'https://github.com/sample/App/releases/download/v2.0/' + name,
        size: 2097152,
      })),
    }
    return Response.json(
      path.endsWith('readme')
        ? {
            content: btoa('Test app <script>alert(1)</script>'),
            encoding: 'base64',
          }
        : path.endsWith('/contents')
          ? [{ name: 'app.sln' }]
          : path.includes('releases?')
            ? [{ ...rel, prerelease: true, tag_name: 'beta' }, rel]
            : {
                full_name: 'sample/App',
                language: 'C#',
                topics: ['desktop'],
                description: 'Test desktop and mobile software',
                default_branch: 'main',
              },
    )
  }
  return Response.json({
    success: opts?.body?.get('response') === 'test-token',
    hostname: 'localhost',
  })
}
const uploads = new Map()
const store = new Map(),
  MEDIA = {
    async createMultipartUpload(id) {
      uploads.set(id, [])
      return { uploadId: id }
    },
    resumeMultipartUpload(id) {
      return {
        async uploadPart(n, body) {
          uploads.get(id)[n - 1] = Buffer.from(
            await new Response(body).arrayBuffer(),
          )
          return { partNumber: n, etag: String(n) }
        },
        async complete() {
          store.set(id, Buffer.concat(uploads.get(id)))
          uploads.delete(id)
        },
        async abort() {
          uploads.delete(id)
        },
      }
    },
    put: async (id, s) => store.set(id, await new Response(s).arrayBuffer()),
    delete: async (id) => store.delete(id),
    head: async (id) =>
      store.has(id) ? { size: store.get(id).byteLength } : null,
    get: async (id, opts) => {
      let v = store.get(id)
      if (!v) return null
      const range = opts?.range
      if (range?.length)
        return {
          body: v.slice(range.offset, range.offset + range.length),
          size: range.length,
        }
      return { body: v, size: v.byteLength }
    },
  }
const port=Number(process.env.TEST_PORT)||(process.env.ACCOUNT_TEST?8899:8888)
const server = createServer(async (req, res) => {
  try {
    const u = new URL(req.url, 'http://localhost:'+port)
    if (u.pathname.startsWith('/__preview/')) {
      const mod = await import('../showcase.js')
      const r = await mod.default.fetch(
        new Request(
          'https://pages.duyuanjin2009.site/' + u.pathname.slice(11),
          {
            method: req.method,
            headers: req.headers,
            body: req.method === 'POST' ? req : undefined,
            duplex: 'half',
          },
        ),
        { DB, MEDIA },
        { waitUntil: (p) => p.catch(console.error) },
      )
      res.writeHead(r.status, Object.fromEntries(r.headers))
      res.end(Buffer.from(await r.arrayBuffer()))
      return
    }
    if (u.pathname.startsWith('/api/') || u.pathname.startsWith('/social/') || (/^\/[a-z]+(\/[^./]+)?$/.test(u.pathname) && !fs.existsSync('public'+u.pathname))) {
      const mod = await import(
        '../worker.js?' + fs.statSync('worker.js').mtimeMs
      )
      const r = await mod.default.fetch(
        new Request(u, {
          method: req.method,
          headers: req.headers,
          body: req.method === 'POST' ? req : undefined,
          duplex: 'half',
        }),
        {
          DB,
          STATUS: DB,
          AI,
          MEDIA,
          SETUP_HASH: createHash('sha256').update('localtest').digest('hex'),
          PEPPER: 'localtest',
          ...(process.env.ACCOUNT_TEST?{TS_SECRET:'fixture'}:{}),
          TS_KEY: '1x00000000000000000000AA',
        },
        { waitUntil: (p) => p.catch(console.error) },
      )
      res.writeHead(r.status, Object.fromEntries(r.headers))
      res.end(Buffer.from(await r.arrayBuffer()))
      return
    }
    const file = resolve(
      'public',
      '.' + u.pathname + (u.pathname.endsWith('/') ? 'index.html' : ''),
    )
    if (!file.startsWith(resolve('public') + '/') || !fs.existsSync(file)) {
      res.writeHead(404)
      res.end()
      return
    }
    res.setHeader(
      'Content-Type',
      {
        js: 'text/javascript',
        woff2:'font/woff2',png:'image/png',webmanifest:'application/manifest+json',
        html: 'text/html',
        css: 'text/css',
        svg: 'image/svg+xml',
        mp3: 'audio/mpeg',
        webp: 'image/webp',
      }[file.split('.').at(-1)] || 'text/plain',
    )
    res.setHeader(
      'Content-Security-Policy',
      fs
        .readFileSync('public/_headers', 'utf8')
        .match(/Content-Security-Policy: (.+)/)[1],
    )
    res.end(fs.readFileSync(file))
  } catch (e) {
    console.error(e)
    res.writeHead(500)
    res.end('error')
  }
})
export { DB, db, MEDIA }
if (process.env.IN_MEMORY_ONLY !== '1')
  server.listen(port, '127.0.0.1', () => console.log('ready'))
