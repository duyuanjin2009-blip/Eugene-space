const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const base = 'http://localhost:8888/'
;(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    args: ['--no-sandbox', '--disable-gpu'],
  })
  const errors = []
  async function open(width, height) {
    const p = await browser.newPage({ viewport: { width, height } })
    p.setDefaultTimeout(7800)
    p.on('pageerror', (e) => errors.push(e.message))
    await p.route('https://**', (r) => r.abort())
    await p.goto(base)
    await p.waitForSelector('#welcome')
    return p
  }
  try {
    const p = await open(390, 844)
    await p.click('.w-control')
    await p.waitForSelector('[aria-label="继续书写"]')
    await p.click('.w-control')
    await p.waitForSelector('[aria-label="重播书写"]')
    await p.click('.w-control')
    await p.waitForSelector('[aria-label="暂停书写"]')
    for (const [width, height] of [
      [320, 568],
      [390, 844],
      [844, 390],
      [768, 1024],
      [1366, 768],
      [1920, 1080],
    ]) {
      await p.setViewportSize({ width, height })
      await p.waitForFunction(
        () => document.getElementById('app').offsetTop === innerHeight,
      )
      assert.equal(
        await p.evaluate(() => document.documentElement.scrollWidth),
        width,
      )
      assert.equal(await p.evaluate(() => scrollY), 0)
    }
    console.log(
      'PASS six viewport sizes, pause, resume, replay and no forced scroll',
    )
    await p.setViewportSize({ width: 390, height: 844 })
    await p.click('.w-down')
    await p.waitForFunction(
      () =>
        scrollY >= innerHeight - 1 &&
        !document.body.classList.contains('onCover'),
    )
    await p.click('.accountEntry')
    await p.click('.accountAuth .adminAccess')
    await p.waitForSelector('[data-form=login] input[name=password]')
    assert.equal(await p.locator('#welcome').count(), 0)
    await p.click('a[href="#account"]:has-text("返回用户登录")')
    await p.waitForSelector('.accountAuth')
    console.log('PASS mobile homepage -> account -> administrator -> account')
    const a = await open(1440, 920)
    const status = await a.evaluate(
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
    await a.goto(base + '#admin/profile')
    const f = a.locator('[data-form=profile]')
    await f.waitFor()
    const save = async () => {
      const r = a.waitForResponse((r) => r.url().endsWith('/api/admin/save'))
      await f.locator('button[type=submit]').click()
      assert.equal((await r).status(), 200)
      await f.locator('button[type=submit]:enabled').waitFor()
    }
    assert.equal(await f.locator('[name=frontTheme]').inputValue(), 'auto')
    for (const [theme, color] of Object.entries({
      day: 'rgb(245, 244, 239)',
      black: 'rgb(0, 0, 0)',
      night: 'rgb(13, 16, 15)',
    })) {
      await f.locator('[name=frontTheme]').selectOption(theme)
      assert.equal(
        await f
          .locator('#wSample .welcome')
          .evaluate((el) => getComputedStyle(el).backgroundColor),
        color,
      )
    }
    console.log('PASS magazine light, dark and black preview')
    assert.equal(
      await f.locator('#wSample .w-links a[target] span:first-of-type').innerText(),
      'GitHub',
    )
    await f.locator('[name=frontInk]').selectOption('ocean')
    await f.locator('[name=mail]').fill('hello@example.org')
    await f.locator('[name=gitText]').fill('代码主页')
    await f.locator('[name=emailMode]').selectOption('full')
    assert.match(await f.locator('#wSample .w-links').innerText(), /hello@example.org/)
    await f.locator('[name=emailMode]').selectOption('hide')
    assert.equal(await f.locator('#wSample .w-links a').count(), 1)
    await f.locator('[name=emailMode]').selectOption('icon')
    await f.locator('[name=status]').fill('Test preview')
    await f
      .locator('#wSample .w-night .w-status:has-text("Test preview")')
      .waitFor()
    await save()
    await p.emulateMedia({ reducedMotion: 'reduce' })
    await p.goto(base)
    await p.reload()
    await p.waitForSelector('#welcome.w-night')
    assert.equal(await p.innerText('#welcome .w-status span'), 'Test preview')
    assert.equal(
      await p.getAttribute('#welcome a[target]', 'aria-label'),
      '代码主页',
    )
    assert.equal(await p.innerText('#welcome a.w-icon'), '')
    assert.equal(
      await p.getAttribute('#welcome a.w-icon', 'aria-label'),
      '邮箱',
    )
    assert.equal(await p.locator('.w-control').isVisible(), false)
    assert.equal(
      await p.getAttribute('#welcome .w-links a:last-child', 'href'),
      'mailto:hello@example.org',
    )
    await f.locator('[name=frontInk]').selectOption('image')
    await f.locator('[name=logoFile]').setInputFiles('public/media/board.webp')
    await f.locator('#wSample img').waitFor()
    await save()
    await p.reload()
    await p.waitForSelector('#welcome img')
    await p.waitForFunction(
      () => document.querySelector('#welcome img').naturalWidth > 0,
    )
    await f.locator('[name=frontEnabled]').selectOption('off')
    await save()
    await p.reload()
    await p.waitForSelector('.home')
    assert.equal(await p.locator('#welcome').count(), 0)
    assert.equal(
      await p.evaluate(() => document.querySelector('.home').offsetTop),
      0,
    )
    console.log(
      'PASS live preview, publish to guest, reduced motion, custom logo, revert',
    )
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
