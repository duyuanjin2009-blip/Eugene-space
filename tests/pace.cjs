const { chromium } = require('playwright'),
  assert = require('node:assert/strict')
const base = 'http://localhost:8888/'
;(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    args: ['--no-sandbox', '--disable-gpu'],
  })
  try {
    const p = await browser.newPage({ viewport: { width: 390, height: 844 } })
    const errors = []
    p.setDefaultTimeout(7000)
    p.on('pageerror', (e) => errors.push(e.message))
    await p.addInitScript(() => {
      if (window === top) localStorage.fastIntro = '1'
    })
    await p.route('https://**', (r) => r.abort())
    const { gameDocument } = await import('../public/package-rules.js')
    const id = '00000000-0000-0000-0000-000000000001'
    const data = {
      mail: 'test@example.org',
      theme: 'dark',
      items: [
        {
          id: 'test',
          type: 'games',
          title: 'T',
          package: id,
          entry: 'index.html',
        },
        { id: 'slick', title: 'Slick', type: 'games' },
      ],
    }
    await p.route('**/api/site*', (r) => r.fulfill({ json: { data } }))
    const source = await (
      await gameDocument(
        new Response(`<!doctype html><body><output></output><script>
 let count=0,twice=0
 const elem=document.querySelector('output')
 function loop(t){count++;elem.textContent=count;requestAnimationFrame(loop)}
 function other(t){twice++;if(twice!==count)throw Error('order');requestAnimationFrame(other)}
 requestAnimationFrame(loop);requestAnimationFrame(other)
 let bad=requestAnimationFrame(()=>{throw Error('cancel')});cancelAnimationFrame(bad)
 </script></body>`),
      )
    ).text()
    await p.route('**/api/play/**', (r) =>
      r.fulfill({ body: source, contentType: 'text/html' }),
    )
    await p.goto(base + 'play.html?id=test')
    const toggle = p.locator('.paceToggle')
    await toggle.click()
    await p.waitForSelector('[data-pace="30"]:enabled')
    const game = p.frameLocator('#game-frame').locator('output')
    async function check(limit) {
      await p.click('[data-pace="' + limit + '"]')
      const a = Number(await game.textContent()),
        t = Date.now()
      await p.waitForTimeout(1500)
      const hz =
        ((Number(await game.textContent()) - a) * 1000) / (Date.now() - t)
      console.log(
        'FPS',
        limit,
        hz.toFixed(2),
        await p.innerText('.paceHead output'),
      )
      assert.ok(
        hz >= (limit ? limit * 0.65 : 32) && hz <= (limit ? limit + 2 : 300),
      )
    }
    await check(30)
    if (process.env.SCREENSHOTS) await p.screenshot({ path: 'tmp/pace390.png' })
    await check(20)
    await p.reload()
    await toggle.click()
    await p.waitForSelector('[data-pace="20"][aria-pressed=true]:enabled')
    for (const [width, height] of [
      [320, 568],
      [844, 390],
      [1366, 768],
    ]) {
      await p.setViewportSize({ width, height })
      const rect = await p.locator('.paceSheet').boundingBox()
      assert.ok(
        rect.x >= 0 &&
          rect.x + rect.width <= width &&
          rect.y >= 0 &&
          rect.y + rect.height <= height,
      )
    }
    await check(0)
    await p.click('.paceMin')
    assert.equal(await p.locator('.paceSheet').isVisible(), false)
    await p.goto(base + 'play.html?id=slick')
    await toggle.click()
    await p.waitForSelector('[data-pace="0"]:enabled')
    await p.click('[data-pace="20"]')
    await p.waitForFunction(() =>
      /\d+ FPS/.test(document.querySelector('.paceHead output').textContent),
    )
    await p.goto(base + '#play/slick')
    await p.waitForSelector('.gamebox .paceDock')
    await toggle.click()
    await p.waitForSelector('[data-pace="20"][aria-pressed=true]:enabled')
    await p.click('.paceFoot a')
    await p.waitForSelector('.paceDock', { state: 'detached' })
    await p.goto(base + '#play/test')
    await toggle.click()
    await p.waitForSelector('[data-pace="0"][aria-pressed=true]:enabled')
    assert.deepEqual(errors, [])
    console.log(
      'PASS caps, restore, cancellation, multiple loops, isolation and embedded & standalone interfaces',
    )
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
