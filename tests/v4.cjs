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
      assert.equal(await page.locator('.v4-home-clock, .timebox[data-v4-home-clock]').count(), 1)
      const noOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
      )
      assert(noOverflow, `v4 shell horizontal overflow at ${width}px`)
      await page.click('.v4-header-menu')
      assert.equal(await page.locator('.v4-drawer[data-open="true"]').count(), 1)
      assert.equal(await page.locator('.v4-nav-item').count() > 5, true)
      await page.keyboard.press('Escape')
      assert.equal(await page.locator('.v4-drawer[data-open="true"]').count(), 0)
      await page.keyboard.press('Control+Shift+KeyK')
      await page.waitForSelector('.v4-command:not([hidden])')
      await page.locator('.v4-command-search input').fill('游戏')
      assert.equal(await page.locator('.v4-command-item').count(), 1)
      await page.keyboard.press('Escape')
    }
    assert.deepEqual(errors, [])
    console.log('PASS v4 shell 320/390/768/1280/1440')
  } finally {
    await browser.close()
  }
})().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
