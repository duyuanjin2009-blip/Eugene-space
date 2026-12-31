const { chromium } = require('playwright')
const assert = require('node:assert/strict')
;(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    args: ['--no-sandbox', '--disable-gpu'],
  })
  try {
    for (const width of [320, 390, 820, 1440]) {
      const p = await b.newPage({
        viewport: { width, height: width === 320 ? 568 : 870 },
        hasTouch: width < 760,
      })
      p.setDefaultTimeout(7000)
      const errors = []
      p.on('pageerror', (e) => errors.push(e.message))
      await p.route('https://**', (r) => r.abort())
      await p.addInitScript(() => {
        localStorage.fastIntro = '1'
      })
      await p.goto('http://localhost:8888/')
      await p.waitForSelector('.floor37')
      await p.waitForSelector('#launch', { state: 'detached' })
      await p.waitForSelector('.elapsed37')
      await p.evaluate(() => document.fonts.ready)
      const time = p.locator('.elapsed37')
      const before = await time.innerText()
      const w = (await time.boundingBox()).width
      await p.waitForTimeout(1200)
      assert.notEqual(await time.innerText(), before)
      assert.equal((await time.boundingBox()).width, w)
      assert.ok(
        await p.evaluate(
          () =>
            document.fonts.check('800 16px NunitoClock') &&
            document.fonts.check('700 13px MaruClock'),
        ),
      )
      await p.waitForTimeout(4200)
      await p.screenshot({ path: 'tmp/clock' + width + '.png' })
      await p.evaluate(async () => {
        const { S, merge } = await import('/ui.js'),
          { home } = await import('/home.js')
        S.c = merge()
        S.page = 'home'
        S.c.items.push(
          ...[
            'games',
            'games',
            'blog',
            'blog',
            'hardware',
            'models',
            'updates',
            'moments',
            'projects',
          ].map((type, i) => ({
            id: 'test' + i,
            type,
            title:
              [
                '羌塘无人区 · CHANGTHANG',
                '急速苍穹 Kitewake GP · Iron Skies',
                'Inkeys 智绘教',
                '关于手写签名与新主页',
              ][i] || '一次迭代 · ' + i,
            subtitle: '记录一些开发过程中的小发现，欢迎来试试。',
            cover: i % 2 ? '/media/board.webp' : '/media/alpine.webp',
            updated: Date.now() - i * 100000,
          })),
        )
        S.c.friends = [{ name: '测试友链', url: 'https://example.org/' }]
        const d = {
          blocks: ['intro', 'quick', 'cards', 'directory'],
          quick: ['blog', 'games', 'tools', 'photos'],
        }
        S.c.homeDesign = { desktop: d, mobile: d }
        S.c.desktop = S.c.mobile = 'M'
        home('M')
      })
      await p.waitForSelector('.rail37 button[aria-label=博客]')
      assert.equal(await p.locator('.floor37').count(), 8)
      const jump = p.locator('.rail37 button[aria-label=博客]')
      if (width < 760) {
        await jump.tap()
        await p.waitForSelector('.rail37.open37')
        await jump.tap()
      } else await jump.click()
      await p.waitForTimeout(890)
      await p.waitForFunction(() => Math.abs(document.querySelector('.floor37').getBoundingClientRect().y - 18) < 5, null, {timeout: 5000})
      assert.ok(
        Math.abs((await p.locator('.floor37').first().boundingBox()).y - 18) <
          5,
      )
      if (width === 1440) {
        await p.evaluate(async () => {
          const { S } = await import('/ui.js'),
            { home } = await import('/home.js')
          S.c.items = S.c.items.filter(
            (v) => v.type !== 'blog' || v.id.startsWith('test'),
          )
          home('M')
        })
        const covers = p.locator('[data-block37=journal] .tile37 .cover37')
        assert.equal(await covers.count(), 2)
        const [x, y] = await Promise.all(
          [0, 1].map((i) => covers.nth(i).boundingBox()),
        )
        assert.ok(
          Math.abs(x.width - y.width) < 1 &&
            Math.abs(x.y - y.y) < 1 &&
            y.x > x.x,
        )
        console.log('PASS balanced two-column magazine')
      }
      await p.screenshot({ path: 'tmp/floor' + width + '.png' })
      await p.locator('.floor37 [data-tab37=projects]').click()
      assert.equal(
        await p.locator('[data-block37=portfolio] .tile37').count(),
        1,
      )
      await p.evaluate(async () => {
        const { announcements } = await import('/popups.js')
        announcements([
          {
            id: 'check',
            revision: 2,
            style: 'center',
            device: 'all',
            page: 'all',
            title: '欢迎来到全新的个人空间',
            type: 'update',
            frequency: 'day',
            body: '这里是 Eugene Du 的个人空间。\n\n**本次更新**\n\n- 新增博客、游戏和作品分区\n- 新增左侧快速导航和毛玻璃效果',
            dismiss: true,
            href: '#games',
            label: '去看看',
          },
        ])
      })
      await p.waitForSelector('.newsCard .rich')
      await p.waitForTimeout(320)
      await p.screenshot({ path: 'tmp/notice' + width + '.png' })
      assert.equal(
        await p
          .locator(
            '.newsCard select,.newsCard input[type=radio],.newsCard summary',
          )
          .count(),
        0,
      )
      await p.locator('.popAck37').click()
      assert.equal(
        await p.evaluate(() => localStorage['esNotice:check:2']),
        new Date(Date.now() + 28800000).toISOString().slice(0, 10),
      )
      assert.equal(
        await p.evaluate(() => document.documentElement.scrollWidth),
        width,
      )
      assert.deepEqual(errors, [])
      console.log(
        'PASS',
        width,
        'floors, jump, filters, admin-only reminder frequency',
      )
      await p.close()
    }
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
