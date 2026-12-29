const { chromium } = require('playwright'),
  assert = require('node:assert/strict'),
  fs = require('node:fs')
const base = 'http://localhost:8888/'
const pass = 'fixture-test-user'
const errors = []
;(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    args: ['--no-sandbox', '--disable-gpu'],
  })
  const open = async (width) => {
    const p = await browser.newPage({ viewport: { width, height: 850 } })
    p.setDefaultTimeout(6200)
    p.on('pageerror', (e) => {
      console.log('JS', e.stack?.slice(0, 160))
      errors.push(e.message)
    })
    p.on('console', (m) => {
      if (m.type() === 'error' && !m.text().includes('Failed to load resource'))
        console.log('console', m.text().slice(0, 145))
    })
    p.on('dialog', (d) => d.accept())
    await p.addInitScript(() => {
      if (window === top) localStorage.fastIntro = '1'
    })
    await p.route('https://**', (r) => r.abort())
    await p.goto(base)
    await p.waitForSelector('.home')
    return p
  }
  const go = async (p, k, s) => {
    await p.goto(base + '#' + k)
    await p.waitForSelector(s)
  }
  async function action(p, k, d, expected = 200) {
    const s = await p.evaluate(
      async ([k, d]) =>
        (
          await fetch('/api/' + k, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-Space': '1' },
            body: JSON.stringify(d),
          })
        ).status,
      [k, d],
    )
    assert.equal(s, expected, k)
  }
  try {
    const a = await open(1376),
      p = await open(390),
      v = await open(320)
    await action(a, 'login', { code: 'localtest', password: pass })
    await go(a, 'admin/games', '[data-act=import]')
    await a.click('[data-act=import]')
    const game =
      '<!doctype html><title>Cover test</title><style>body{margin:0;background:#1675dd}canvas{width:100%;height:100%;position:absolute}h1{position:relative;color:white}</style><canvas></canvas><h1>Start Game</h1><script>const ctx=document.querySelector("canvas").getContext("2d");ctx.fillStyle="#ee2533";ctx.fillRect(0,0,300,150);document.onclick=()=>{ctx.fillStyle="#11dd44";ctx.fillRect(0,0,300,150)}</script>'
    await a.setInputFiles('[name=packageFile]', {
      name: 'sample.html',
      mimeType: 'text/html',
      buffer: Buffer.from(game),
    })
    await a.click('[data-shot=start]')
    const frame = a.frameLocator('.gameStage iframe')
    await frame.locator('h1').waitFor()
    assert.equal(
      await a.locator('.gameStage iframe').getAttribute('sandbox'),
      'allow-scripts',
    )
    const pixel = () =>
      a.evaluate(async () => {
        const img = document.querySelector('.gameShot img')
        await img.decode()
        const c = document.createElement('canvas').getContext('2d')
        c.drawImage(img, 0, 0, 1, 1)
        return [
          img.naturalWidth,
          img.naturalHeight,
          ...c.getImageData(0, 0, 1, 1).data,
        ]
      })
    await a.click('[data-shot=screen]')
    await a.waitForFunction(
      () =>
        document.querySelector('.gameShot img').src ||
        document.querySelector('[data-shot=screen]:not(:disabled)'),
    )
    console.log('screen', await a.innerText('#gameCover [role=status]'))
    let px = await pixel()
    console.log(px)
    assert(px[2] > 150 && px[3] < 100)
    await frame.locator('canvas').click({ position: { x: 50, y: 210 } })
    await a.click('[data-shot=canvas]')
    await a.waitForSelector('[data-shot=canvas]:enabled')
    px = await pixel()
    assert(px[3] > 180 && px[2] < 90)
    await a.click('[data-shot=close]')
    await a.click('[data-form=package] [type=submit]')
    await a.waitForSelector('[data-item="Cover test"]')
    assert(
      await a.evaluate(
        async () =>
          !!(
            await (await fetch('/api/admin/dashboard?section=games')).json()
          ).site.data.items.find((x) => x.title === 'Cover test' && x.draft)
            ?.cover,
      ),
    )
    console.log('PASS HTML preview, DOM and canvas captures, draft cover')
    await p.click('.accountEntry')
    await p.waitForSelector('.accountAuth')
    await p.click('[data-do="tab:register"]')
    for (const [name, val] of Object.entries({
      name: 'PhotoMember',
      pass,
      repeat: pass,
    }))
      await p.fill('.accountAuth [name=' + name + ']', val)
    await p.click('.accountAuth [type=submit]')
    await p.click('[data-do=continue]')
    await p.waitForSelector('#profile33')
    await go(p, 'home', '.accountEntry.signed')
    await p.click('.accountEntry')
    await p.click('[href="#gallery/mine"]')
    await p.waitForSelector('[data-do=pick]')
    await p.setInputFiles('#upload34 input', [
      'public/media/board.webp',
      'public/media/alpine.webp',
    ])
    await p.click('[data-do=upload]')
    await p.waitForSelector('.albumGrid button:nth-child(2)')
    assert.equal(await p.locator('.albumGrid img').count(), 2)
    if (process.env.SCREENSHOTS)
      await p.screenshot({ path: 'tmp/album-mobile.png' })
    await go(v, 'gallery', '.albumGrid img')
    await v.click('.albumGrid button:first-child')
    const url = await v.locator('.viewer34 img').getAttribute('src')
    await v.waitForFunction(
      () => document.querySelector('.viewer34 img').naturalWidth > 0,
    )
    const id = url.split('/').pop()
    assert.equal(await v.locator('[data-do=delete]').count(), 0)
    await v.click('[data-do=next]')
    assert.notEqual(url, await v.locator('.viewer34 img').getAttribute('src'))
    await action(v, 'gallery/remove', { id }, 401)
    await action(v, 'account/register', { name: 'OtherPhoto', pass })
    await action(v, 'gallery/remove', { id }, 403)
    await action(p, 'gallery/remove', { id })
    assert.equal(
      await v.evaluate(async (url) => (await fetch(url)).status, url),
      404,
    )
    await go(a, 'gallery', '.albumGrid button')
    await a.click('.albumGrid button')
    await a.click('.sheetbody [data-do=delete]')
    await a.waitForSelector('.albumEmpty')
    console.log(
      'PASS sign-up, account menu, batch posting, guest view, image links, user and admin deletion',
    )
    await go(v, 'tools', '#toolFind')
    const kits = v.locator('.toolGrid a[href^="/tools/"]')
    assert.equal(await kits.count(), 10)
    await v.fill('#toolFind', 'PDF')
    await v.locator('.toolGrid a[href="/tools/pdf"]').click()
    await v.waitForSelector('#kit4 form')
    assert.match(v.url(), /\/tools\/pdf$/)
    console.log('PASS mobile toolbox shortcuts, search and PDF form')
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
