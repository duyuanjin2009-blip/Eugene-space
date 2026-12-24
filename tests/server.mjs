import { createServer } from 'node:http'
import { DatabaseSync } from 'node:sqlite'
import fs from 'node:fs'
import { resolve } from 'node:path'
import { createHash } from 'node:crypto'
const db = new DatabaseSync(':memory:')
db.exec(fs.readFileSync('schema.sql', 'utf8'))
const DB = {
  prepare(sql) {
    const q = db.prepare(sql)
    return {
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
global.fetch = async (url, opts) =>
  Response.json({
    success: opts?.body?.get('response') === 'test-token',
    hostname: 'localhost',
  })
const store = new Map(),
  MEDIA = {
    put: async (id, s) => store.set(id, await new Response(s).arrayBuffer()),
    delete: async (id) => store.delete(id),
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
const server = createServer(async (req, res) => {
  try {
    const u = new URL(req.url, 'http://localhost:8888')
    if (u.pathname.startsWith('/api/')) {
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
          MEDIA,
          SETUP_HASH: createHash('sha256').update('localtest').digest('hex'),
          PEPPER: 'localtest',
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
server.listen(8888, '127.0.0.1', () => console.log('ready'))
