const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const { spawn } = require('node:child_process')
const server = spawn(process.execPath, ['tests/server.mjs'], {
  env: { ...process.env, TEST_PORT: '8876' },
})
server.stderr.pipe(process.stderr)
const base = 'http://localhost:8876/'
server.stdout.once('data', async () => {
  let browser
  try {
    browser = await chromium.launch({
      executablePath: process.env.CHROMIUM_PATH,
      args: ['--no-sandbox'],
    })
    for (const [width, height, ua] of [
      [320, 568, 'MicroMessenger/8.0'],
      [360, 740, 'QQ/9.0'],
      [390, 844, 'Version/17.0 Mobile/15E148 Safari/604.1'],
    ]) {
      const p = await browser.newPage({
        isMobile: true,
        hasTouch: true,
        viewport: { width, height },
        userAgent:
          'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 ' +
          ua,
      })
      const errors = []
      p.on('pageerror', (e) => errors.push(e.message))
      p.setDefaultTimeout(12000)
      await p.route('**/*', (r) =>
        r.request().url().startsWith(base) ? r.continue() : r.abort(),
      )
      await p.addInitScript(() => {
        localStorage.introMode = 'compact'
      })
      await p.goto(base, { waitUntil: 'domcontentloaded' })
      await p.waitForFunction(() => window.esIntro?.result === 'complete')
      assert.ok(
        await p.evaluate(
          () =>
            esIntro.hold >= 250 &&
            document.documentElement.scrollWidth <= innerWidth,
        ),
      )
      if (width === 390) {
        const thumbs = await p.evaluate(async () => {
          const { uploadCover63 } = await import('/admin.js')
          const { art } = await import('/home.js')
          const f = new File(
            [await (await fetch('/media/alpine.webp')).blob()],
            'test.webp',
            { type: 'image/webp' },
          )
          const sizes = []
          const item = await uploadCover63(f, async (file, opts) => {
            const bmp = await createImageBitmap(file)
            sizes.push([Math.max(bmp.width, bmp.height), opts.access])
            bmp.close()
            return crypto.randomUUID()
          })
          const mobile = art(item)
          return {
            sizes,
            valid:
              !!item.coverSmall63 &&
              mobile.includes('src="' + item.coverSmall63 + '"') &&
              mobile.includes(
                'data-full63="' + location.origin + item.cover + '"',
              ),
          }
        })
        assert.ok(thumbs.valid, JSON.stringify(thumbs))
        assert.equal(thumbs.sizes[1][1], 'staged')
        assert.ok(thumbs.sizes[1][0] <= 720)
        console.log('PASS mobile cover sizes and fallback', thumbs.sizes)
      }
      await p.route('**/api/site?*', (r) => r.abort())
      await p.addInitScript(() => (localStorage.light63 = 'on'))
      await p.goto(base + 'tools/dates', { waitUntil: 'domcontentloaded' })
      await p.waitForSelector('.static516')
      await p.waitForSelector('#launch', { state: 'detached' })
      await p.getByText('重试完整页面').waitFor()
      const box = await p.locator('.static516').boundingBox()
      assert.ok(box.width >= 300 && box.width <= width, JSON.stringify(box))
      assert.ok(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      )
      assert.deepEqual(errors, [])
      console.log(
        'PASS Chromium UA',
        ua,
        width,
        'compact intro and static reading on API failure',
      )
      await p.close()
    }
  } catch (e) {
    console.error(e)
    process.exitCode = 1
  } finally {
    await browser?.close()
    server.kill()
  }
})
