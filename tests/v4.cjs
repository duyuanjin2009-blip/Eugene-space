const { chromium } = require('playwright')
const assert = require('node:assert/strict')

;(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    args: ['--no-sandbox', '--disable-gpu'],
  })
  try {
    const page = await browser.newPage()
    page.setDefaultTimeout(6500)
    const errors = []
    page.on('pageerror', (error) => errors.push(error.message))
    for (const width of [320, 390, 768, 1280, 1440]) {
      await page.setViewportSize({ width, height: 800 })
      await page.goto('http://localhost:8888/', { waitUntil: 'networkidle' })
      await page.waitForSelector('.v4-header-menu')
      assert.equal(await page.locator('#welcome .front-clock37').count(), 1)
      assert.equal(await page.locator('#welcome .analog-clock37').count(), 1)
      assert.equal(await page.locator('#welcome .clock-hand37').count(), 3)
      assert.equal(
        await page.locator('.v4-welcome-menu').evaluate((el) => getComputedStyle(el).position),
        'fixed',
      )
      const menuRect = await page.locator('.v4-welcome-menu').evaluate((el) => el.getBoundingClientRect().toJSON())
      assert(menuRect.left < 20 && menuRect.top < 20, `welcome menu is not top-left at ${width}px`)
      const noOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
      )
      assert(noOverflow, `v4 shell horizontal overflow at ${width}px`)
      await page.click('.v4-header-menu')
      assert.equal(await page.locator('.v4-drawer[data-open="true"]').count(), 1)
      assert.equal(await page.locator('.v4-quick-item').count() >= 3, true)
      assert.equal(await page.locator('.v4-drawer').evaluate((el) => el.getBoundingClientRect().width < 300), true)
      await page.keyboard.press('Escape')
      assert.equal(await page.locator('.v4-drawer[data-open="true"]').count(), 0)
      await page.keyboard.press('Control+Shift+KeyK')
      await page.waitForSelector('.v4-command:not([hidden])')
      await page.locator('.v4-command-search input').fill('游戏')
      assert.equal(await page.locator('.v4-command-item').count(), 1)
      await page.keyboard.press('Escape')
    }
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto('http://localhost:8888/#about', { waitUntil: 'networkidle' })
    await page.waitForSelector('.inside .top .v4-header-menu')
    assert.equal(await page.locator('.inside .top .brand').count(), 1)
    const headerBrandX = await page.locator('.inside .top .brand').evaluate((el) => el.getBoundingClientRect().x)
    assert(headerBrandX < 180, `original header brand was displaced to ${headerBrandX}px`)
    assert.equal(await page.locator('.front-clock37, .analog-clock37').count(), 0)
    assert.deepEqual(errors, [])
    console.log('PASS v4 shell 320/390/768/1280/1440')
  } finally {
    await browser.close()
  }
})().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
