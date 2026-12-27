const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const base = 'http://localhost:8888/'
;(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    args: ['--no-sandbox', '--disable-gpu'],
  })
  const errors = []
  try {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 890 },
    })
    const guest = await browser.newPage({
      viewport: { width: 390, height: 844 },
    })
    for (const p of [page, guest]) {
      p.setDefaultTimeout(10000)
      p.on('dialog', (d) => d.accept())
      p.on('pageerror', (e) => {
        errors.push(e.message)
        console.log(e.stack)
      })
      await p.route('https://**', (r) => r.abort())
      await p.addInitScript(() => (localStorage.fastIntro = '1'))
      await p.goto(base)
      await p.waitForSelector('.homeQuick')
    }
    const go = async (k, s, p = page) => {
      await p.goto(base + '#' + k)
      await p.waitForSelector(s)
    }
    const click = async (k) =>
      page
        .locator('[data-do="' + k + '"]:visible')
        .first()
        .click()
    for (const [p, width] of [
      [page, 1440],
      [guest, 390],
    ]) {
      await p.evaluate(async () => {
        const u = await import('/ui.js')
        u.S.c.visitor = true
        localStorage.esTheme = 'dark'
        u.S.apply()
        ;(await import('/home.js')).home('M')
      })
      await p.waitForSelector('.mag-ai')
      await p.waitForTimeout(360)
      await p.screenshot({ path: 'tmp/mag' + width + '.png' })
      await p.click('.mag-ai')
      await p.waitForSelector('.aichat')
      await p.keyboard.press('Escape')
      await go('desk', '.osbar', p)
      await p.waitForTimeout(350)
      await p.screenshot({ path: 'tmp/desk' + width + '.png' })
      const bg = () =>
        p.locator('.osbar').evaluate((e) => getComputedStyle(e).backgroundColor)
      const dark = await bg()
      await p.click('.osbar [data-act=theme]')
      assert.notEqual(await bg(), dark)
      assert((await p.locator('.osicons button').count()) > 36)
      assert.equal(
        await p.locator('.osicons .osicon:not(:has(svg))').count(),
        0,
      )
      assert(await p.locator('[data-os="open:rooms"]').count())
      assert(await p.locator('[data-os="open:messages"]').count())
      await p.click('.osbar [data-act=theme]')
      await go('home', '.homeQuick', p)
    }
    console.log(
      'PASS desktop themes and icons, magazine AI, phone and computer',
    )
    await go('layout', 'a.primary[href="#admin"]', guest)
    await page.evaluate(async () => {
      const { api } = await import('/ui.js')
      const auth = await api('auth')
      await api('login', {
        code: auth.setup ? 'localtest' : undefined,
        password: 'another-pass-123',
      })
    })
    await page.reload()
    await page.waitForSelector('.homeQuick')
    await go('layout', '#labPanel')
    const preview = page.frameLocator('#labPreview')
    await page.selectOption('[name=template]', 'M')
    await preview.locator('.mag-hero').waitFor()
    await page.waitForTimeout(300)
    await page.screenshot({ path: 'tmp/beta1440.png' })
    const items = page.locator('.labItem[data-list=blocks]')
    await items.first().dragTo(items.nth(1))
    await page.waitForFunction(
      () => document.querySelector('.labItem').dataset.key === 'intro',
    )
    await click('undo')
    await click('remove:cards')
    await preview.locator('.mag-grid').waitFor({ state: 'detached' })
    await page.selectOption('[name=block]', 'note')
    await click('addBlock')
    await page.fill('[name=note]', '测试布局草稿')
    await preview.locator('.homeNote').getByText('测试布局草稿').waitFor()
    await page.click('#labPanel details summary')
    await page.selectOption('[name=entry]', 'qr')
    await click('addEntry')
    await preview.locator('.homeQuick a[href="#qr"]').waitFor()
    await page.click('.labOptions>details summary')
    await page.fill('[name=presetName]', '第一套')
    await click('savePlan')
    await page.waitForSelector('#plans button')
    assert(
      !JSON.stringify(
        await guest.evaluate(
          async () => await (await fetch('/api/site')).json(),
        ),
      ).includes('测试布局草稿'),
    )
    console.log(
      'PASS private presets, drag, undo, remove, add and live preview',
    )
    await click('copySide')
    await click('mobile')
    await page.setViewportSize({ width: 360, height: 844 })
    await click('up:note')
    await page
      .locator('.labList')
      .first()
      .evaluate((e) => e.scrollIntoView({ block: 'center' }))
    const touch = await page.context().newCDPSession(page)
    await touch.send('Emulation.setTouchEmulationEnabled', {
      enabled: true,
      maxTouchPoints: 1,
    })
    const coords = await page
      .locator('[data-list=blocks] .grab')
      .evaluateAll((nodes) =>
        nodes.slice(0, 2).map((n) => {
          const r = n.getBoundingClientRect()
          return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
        }),
      )
    await touch.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [coords[0]],
    })
    await touch.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [coords[1]],
    })
    await touch.send('Input.dispatchTouchEvent', {
      type: 'touchEnd',
      touchPoints: [],
    })
    await page.waitForFunction(
      () => document.querySelector('.labItem').dataset.key === 'intro',
    )
    await touch.detach()
    console.log('PASS touch drag on 360px')
    await click('undo')
    await page.waitForTimeout(380)
    await page.evaluate(() => scrollTo(0, 0))
    await page.screenshot({ path: 'tmp/beta360.png' })
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    )
    await click('live')
    await page.waitForFunction(() =>
      document.querySelector('#layoutHint').textContent.includes('新版已发布'),
    )
    await guest.goto(base)
    await guest.reload()
    await guest.waitForSelector('.homeNote')
    assert.equal(await guest.locator('.mag-grid').count(), 0)
    await go('preferences', '[name=homeVersion]', guest)
    await guest.selectOption('[name=homeVersion]', 'original')
    await Promise.all([
      guest.waitForEvent('load'),
      guest.click('#portal button[type=submit]'),
    ])
    await go('home', '.home', guest)
    assert.equal(await guest.locator('.homeQuick').count(), 0)
    await go('preferences', '[name=homeVersion]', guest)
    await guest.selectOption('[name=homeVersion]', 'new')
    await Promise.all([
      guest.waitForEvent('load'),
      guest.click('#portal button[type=submit]'),
    ])
    await go('home', '.homeNote', guest)
    await click('old')
    await page.waitForFunction(() =>
      document.querySelector('#layoutHint').textContent.includes('已切换'),
    )
    await guest.evaluate(() => localStorage.removeItem('esHomeVersion'))
    await guest.reload()
    await guest.waitForSelector('.home')
    assert.equal(await guest.locator('.homeQuick').count(), 0)
    console.log(
      'PASS phone editing, publish and per-device and site-wide rollback',
    )
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
