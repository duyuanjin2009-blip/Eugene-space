const { chromium } = require('playwright')
require('node:fs').mkdirSync('tmp', { recursive: true })
const assert = require('node:assert/strict')
const { spawn } = require('node:child_process')
const s = spawn(process.execPath, ['tests/server.mjs'], {
  env: { ...process.env, TEST_PORT: '8870' },
})
s.stderr.pipe(process.stderr)
const base = 'http://localhost:8870/'
s.stdout.once('data', async () => {
  let b
  try {
    b = await chromium.launch({
      executablePath: process.env.CHROMIUM_PATH,
      args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
    })
    const p = await b.newPage({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    })
    const errors = [],
      requests = []
    p.on('pageerror', (e) => {
      console.log('JS', e.message)
      errors.push(e.message)
    })
    p.on('request', (r) => requests.push(new URL(r.url()).pathname))
    p.on('response', (r) => {
      if (r.status() >= 400) console.log(r.status(), r.url().split('?')[0])
    })
    await p.route('**/*', (r) =>
      r.request().url().startsWith(base) ? r.continue() : r.abort(),
    )
    p.setDefaultTimeout(14000)
    await p.addInitScript(() => {
      localStorage.introMode = 'off'
      localStorage.dogRenderer63 = 'high'
    })
    await p.goto(base)
    await p.waitForSelector('#welcome')
    for (const x of ['drive', 'desktop', 'assistant', 'importer'])
      assert.ok(!requests.includes('/' + x + '.js'), x + ' eagerly loaded')
    console.log('PASS on-demand modules')
    const open = async (k, sel) => {
      await p.goto(base + '#' + k)
      await p.waitForSelector(sel)
    }
    await open('personal63', '[data-pos="0"]')
    await p.selectOption('[data-pos="0"]', 'games')
    await p.click('[data-op="block:0:1"]')
    await p.click('[data-op="save"]')
    await open('preferences', '[name=light]')
    await p.waitForSelector('nav.bottom a[href="/games"]')
    console.log('PASS order and navigation')
    await open('puppy', '.room61')
    await p.waitForSelector('.dog61 canvas')
    await p.waitForTimeout(900)
    await p.locator('.room61').screenshot({ path: 'tmp/puppy63.png' })
    for (const k of ['roll', 'cuddle', 'food', 'bath', 'touch', 'wear'])
      await p.click('[data-pick=' + k + ']')
    await p.selectOption('[name=den]', 'mint')
    await p.selectOption('[name=accessory]', 'bow')
    await p.click('[data-pick=apply]')
    await p.waitForSelector('.mint63 canvas')
    await p.click('[data-pick=settings]')
    await p.selectOption('[name=quality]', 'low')
    await p.click('[data-pick=save]')
    await p.waitForSelector('.dog61 img:visible')
    console.log('PASS WebGL, actions, decoration, fallback')
    const status = await p.evaluate(
      async () =>
        (
          await fetch('/api/login', {
            method: 'POST',
            headers: { 'X-Space': '1', 'Content-Type': 'application/json' },
            body: JSON.stringify({
              code: 'localtest',
              password: 'sample-admin-341',
            }),
          })
        ).status,
    )
    assert.equal(status, 200)
    await p.goto(base + '#summary63')
    await p.reload()
    await p.waitForSelector('.head63')
    await p.waitForSelector('#launch', { state: 'detached' })
    await p.waitForTimeout(450)
    assert.ok(
      await p
        .locator('.tiles63 strong')
        .first()
        .evaluate((el) => parseFloat(getComputedStyle(el).fontSize) >= 16),
    )
    await p.screenshot({ path: 'tmp/overview63.png' })
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    )
    await open('seo', '.trend63, .search62')
    await open('assistant', 'main.ready')
    assert.ok(requests.includes('/assistant.js'))
    assert.deepEqual(errors, [])
    console.log('PASS admin and lazy assistant')
  } catch (e) {
    console.error(e)
    process.exitCode = 1
  } finally {
    await b?.close()
    s.kill()
  }
})
