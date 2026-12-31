const { chromium } = require('playwright')
const { zipSync, strToU8 } = require('fflate')
const assert = require('node:assert/strict')
const base = 'http://localhost:8888'
function check(ok, label) {
  assert.ok(ok, label)
  console.log('PASS', label)
}
;(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    args: ['--no-sandbox', '--disable-gpu', '--disable-webgl'],
  })
  try {
    const p = await b.newPage()
    p.setDefaultTimeout(6000)
    const errors = [],
      metrics = [],
      scores = []
    p.on('pageerror', (e) => errors.push(e.message))
    let data = {
      skin: 'magazine',
      accent: '#ff3366',
      hidden: ['works', 'about'],
      background: '/media/board.webp',
    }
    await p.route('**/api/site?*', (r) =>
      r.fulfill({ json: { data, admin: false } }),
    )
    await p.route('**/api/metrics', (r) => {
      metrics.push(r.request().postDataJSON().item)
      return r.fulfill({ json: { ok: true } })
    })
    await p.route('**/api/ranking', (r) => {
      if (r.request().method() === 'POST')
        scores.push(r.request().postDataJSON())
      return r.fulfill({ json: [] })
    })
    await p.goto(base)
    await p.waitForSelector('.mag-audio')
    check(
      await p.evaluate(async () => {
        const { merge } = await import('/ui.js')
        const old = merge({ skin: 'magazine' }),
          saved = merge({ ...old, desktop: 'B3', mobile: 'B2' })
        return (
          old.desktop === 'M' &&
          old.mobile === 'M' &&
          saved.desktop === 'B3' &&
          saved.mobile === 'B2' &&
          merge({ desktop: 'B2' }).desktop === 'B2'
        )
      }),
      'magazine migration and independent layout settings',
    )
    check(
      !(await p.locator('.M a[href="#works"],.M a[href="#about"]').count()),
      'hidden magazine links',
    )
    check(
      await p.evaluate(
        () =>
          getComputedStyle(document.body)
            .getPropertyValue('--accent')
            .trim() === '#ff3366',
      ),
      'custom accent',
    )
    await p.click('.mag-audio [data-act=next]')
    await p.waitForFunction(
      () =>
        document.querySelector('.mag-audio .mag-card-title').textContent ===
        '深蓝时刻',
    )
    check(
      await p.evaluate(() =>
        document.querySelector('#music').src.endsWith('/night.mp3'),
      ),
      'next track sync',
    )
    for (const width of [600, 700, 760]) {
      await p.setViewportSize({ width, height: 800 })
      await p.waitForTimeout(250)
      await p.evaluate(() =>
        window.scrollTo({
          top: document.body.scrollHeight,
          behavior: 'instant',
        }),
      )
      check(
        await p.evaluate(() =>
          [
            ...document.querySelectorAll(
              '.mag-foot-links a,.mag-foot-links button',
            ),
          ].every((el) => {
            const r = el.getBoundingClientRect()
            return el.contains(
              document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2),
            )
          }),
        ),
        'footer hit targets at ' + width,
      )
    }
    const input = zipSync(
      Object.fromEntries(
        Object.entries({
          'about.html': 'About',
          'examples/index.html': 'Demo',
          'dist/3d/index.html':
            '<title>Test</title><script src="sdk.js"></script><img src="logo.png">',
          'dist/3d/sdk.js': '',
          'dist/3d/Logo.png': 'image',
          'dist/3d/main.wasm': 'module',
          '.env': 'ignored',
          'dist/.config/settings': 'ignored',
          'dev/server.key': 'ignored',
        }).map(([name, v]) => [name, strToU8(v)]),
      ),
    )
    const scan = await p.evaluate(
      async (bytes) => {
        const pack = await (
          await import('/importer.js')
        ).scan(new File([new Uint8Array(bytes)], 'example.zip'))
        const { sdk, wasm, caseMismatch } = pack.inspect(pack.entry)
        return {
          entry: pack.entry,
          skipped: pack.skippedCount,
          count: pack.count,
          sdk,
          wasm,
          caseMismatch,
        }
      },
      [...input],
    )
    check(scan.entry === 'dist/3d/index.html', 'nested production index first')
    check(
      scan.skipped === 3 && scan.count === 6,
      'hidden files and private key filtered',
    )
    check(
      scan.sdk.includes('sdk.js') &&
        scan.wasm &&
        scan.caseMismatch.length === 1,
      'SDK, wasm and case warnings',
    )
    const transfer = await p.evaluate(async () => {
      const { upload } = await import('/importer.js')
      const f = new File([new Uint8Array(16777217)], 'resume.bin', {
        lastModified: 1,
      })
      const native = window.fetch
      let starts = 0,
        retries = 0,
        first = 0
      window.fetch = async (url, opts) => {
        if (!url.startsWith('/api/admin/')) return native(url, opts)
        const u = new URL(url, location.href)
        if (u.pathname.endsWith('/multipart'))
          return Response.json({ id: 'part-' + ++starts })
        if (u.pathname.endsWith('/resume'))
          return ++retries === 1
            ? Response.json({ error: 'offline' }, { status: 503 })
            : Response.json(['1'])
        if (u.searchParams.get('part') === '1') first++
        if (!retries && u.searchParams.get('part') === '2')
          return Response.json({ error: 'offline' }, { status: 503 })
        return Response.json({ ok: true })
      }
      try {
        const fail = () =>
          upload(f).then(
            () => false,
            () => true,
          )
        const interrupted = (await fail()) && (await fail())
        return {
          starts,
          interrupted,
          id: await upload(f),
          first,
          final: starts,
        }
      } finally {
        window.fetch = native
      }
    })
    check(
      transfer.interrupted &&
        transfer.final === 1 &&
        transfer.id === 'part-1' &&
        transfer.first === 1,
      '503 retains multipart ID and skips completed chunk',
    )
    await p.goto(base + '/#desk')
    await p.waitForSelector('.os.has-wall')
    check(
      await p.evaluate(() =>
        getComputedStyle(
          document.querySelector('.os'),
        ).backgroundImage.includes('board.webp'),
      ),
      'retro desktop wallpaper',
    )
    await p.goto(base + '/play.html?id=slick')
    const frame = p.frameLocator('#game-frame')
    await frame.locator('body').waitFor({ state: 'attached' })
    await p.waitForFunction(() => localStorage.lastGame === 'slick')
    await p.evaluate(() =>
      window.postMessage({ game: 'slick', score: 120 }, '*'),
    )
    await p.waitForTimeout(50)
    check(
      !(await p.locator('#rank').isVisible()),
      'reject unrelated score messages',
    )
    await frame
      .locator('body')
      .evaluate(() => parent.postMessage({ game: 'slick', score: 111 }, '*'))
    await p.fill('#rank input[name=name]', 'Player')
    await p.click('#rank button[type=submit]')
    await p.waitForURL('**/#ranking')
    await p.waitForSelector('.container.ready')
    check(
      scores.length === 1 &&
        scores[0].value === 111 &&
        scores[0].name === 'Player',
      'standalone score form submission',
    )
    check(
      metrics.filter((x) => x === 'game:slick').length === 1,
      'standalone game counted once',
    )
    await p.goto(base + '/#play/slick')
    await p.waitForSelector('iframe.gameframe')
    check(
      await p.locator('.gameframe').evaluate(frame=>{
        const url = new URL(frame.src)
        return url.origin===location.origin && url.pathname==='/slick/' && !url.search && url.hash.startsWith('#esSave5=')
      }),
      'legacy play route',
    )
    const { gameDocument } = await import('../public/package-rules.js')
    const doc = await gameDocument(
      new Response(
        '<!doctype html><body><script>document.cookie="probe=1";document.body.textContent=document.cookie</script></body>',
      ),
    )
    data = {
      items: [
        {
          id: 'probe',
          type: 'games',
          title: 'Probe',
          package: 'local',
          entry: 'dist/index.html',
        },
      ],
    }
    await p.route('**/api/play/local/dist/index.html', async (r) =>
      r.fulfill({ body: await doc.text(), contentType: 'text/html' }),
    )
    await p.goto(base + '/play.html?id=probe')
    await p.waitForFunction(() => localStorage.lastGame === 'probe')
    check(
      (await frame.locator('body').textContent()) === 'probe=1' &&
        !(await p.context().cookies()).some((c) => c.name === 'probe'),
      'sandbox cookie probe stays in memory',
    )
    const pending = await gameDocument(
      new Response(
        '<!doctype html><body><progress value="0.81"></progress><canvas></canvas><script>window.dispatchEvent(new ErrorEvent("error",{message:"SecurityError: blocked a frame"}))</script></body>',
      ),
    )
    data.items[0].id = 'pending'
    data.items[0].entry = 'dist/pending.html'
    await p.route('**/api/play/local/dist/pending.html', async (r) =>
      r.fulfill({ body: await pending.text(), contentType: 'text/html' }),
    )
    await p.goto(base + '/play.html?id=pending')
    await frame.locator('progress').waitFor()
    await p.waitForTimeout(200)
    check(
      (await p.locator('#state-box').isHidden()) &&
        !metrics.includes('game:pending'),
      'sandbox warning does not block a loading game or count an early play',
    )
    await frame.locator('progress').evaluate((el) => (el.hidden = true))
    await p.waitForFunction(() => localStorage.lastGame === 'pending')
    check(
      await p.locator('#state-box').isHidden(),
      'ready after nonfatal frame warning',
    )
    const noGL = await gameDocument(
      new Response(
        '<!doctype html><body><canvas></canvas><script>document.querySelector("canvas").getContext("webgl")</script></body>',
      ),
    )
    data.items[0].id = 'graphics'
    data.items[0].entry = 'dist/graphics.html'
    await p.route('**/api/play/local/dist/graphics.html', async (r) =>
      r.fulfill({ body: await noGL.text(), contentType: 'text/html' }),
    )
    await p.goto(base + '/play.html?id=graphics')
    await p.locator('#state-msg').filter({ hasText: 'WebGL' }).waitFor()
    check(
      (await p.locator('#retry').isVisible()) &&
        (await p.evaluate(() => localStorage.lastGame === 'pending')) &&
        !metrics.includes('game:graphics'),
      'WebGL unavailable shows retry without recording a play',
    )
    check(!errors.length, 'no uncaught browser errors ' + errors.join(' '))
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
