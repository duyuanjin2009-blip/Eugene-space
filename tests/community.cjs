const { chromium } = require('playwright'),
  assert = require('node:assert/strict')
const base = 'http://localhost:8888/'
;(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    args: ['--no-sandbox', '--disable-gpu'],
  })
  const errors = []
  try {
    const page = await browser.newPage()
    const guest = await browser.newPage({
      viewport: { width: 390, height: 844 },
    })
    for (const p of [page, guest]) {
      p.setDefaultTimeout(6500)
      p.on('pageerror', (e) => {
        console.error(e.stack)
        errors.push(e.message)
      })
      await p.route('https://**', (r) => r.abort())
      await p.addInitScript(() => {
        if (window === top) localStorage.fastIntro = '1'
      })
      await p.goto(base)
      await p.waitForSelector('.home')
    }
    const api = (p, k, d) =>
      p.evaluate(
        async ([k, d]) => {
          const r = await fetch(
            '/api/' + k,
            d
              ? {
                  method: 'POST',
                  headers: {
                    'X-Space': '1',
                    'Content-Type': 'application/json',
                  },
                  body: JSON.stringify(d),
                }
              : {},
          )
          return [r.status, await r.json()]
        },
        [k, d],
      )
    const [code, res] = await api(page, 'login', {
      code: 'localtest',
      password: 'another-pass-123',
    })
    assert.equal(code, 200, JSON.stringify(res))
    await page.reload()
    await page.waitForSelector('.home')
    const open = async (k, sel, p = page) => {
      await p.goto(base + '#' + k)
      await p.waitForSelector(sel)
    }
    const click = async (k) =>
      page
        .locator('[data-do="' + k + '"]:visible')
        .first()
        .click()
    for (const k of ['docs', 'cost', 'capture'])
      assert.equal((await api(guest, 'v4/' + k))[0], 401)
    const draft = await api(page, 'v4/docs/note-test', {
      title: 'Private',
      value: { text: 'canary' },
      rev: 0,
    })
    assert.equal(draft[0], 200)
    assert.equal(
      (await api(page, 'v4/docs/note-test', { title: 'Conflict', rev: 0 }))[0],
      409,
    )
    console.log('PASS admin isolation and write conflicts')
    await open('rooms', '[name=nick]', guest)
    await open('messages', '#find4')
    await click('group')
    await page.check('[name=member0]')
    await page.check('[name=member1]')
    await click('start')
    await page.waitForSelector('#who4:text("讨论组")')
    console.log('PASS AI discussion setup')
    await open('publish', '#editor4')
    await page.fill('[name=title]', '文章测试')
    await page.fill('#editor4', '## 第一章\n\n内容测试\n\n::提示|蓝色提示|')
    await click('visual')
    await page.waitForSelector('#visual4 h2')
    await click('md')
    await click('save')
    await page.waitForFunction(() =>
      document.querySelector('#saved4')?.textContent.includes('云草稿'),
    )
    assert(!JSON.stringify((await api(guest, 'site'))[1]).includes('文章测试'))
    await click('preview')
    await page.waitForSelector('#preview4 h2')
    await page.keyboard.press('Escape')
    await click('publish')
    await click('confirm')
    await page.waitForSelector('#prose4 h2')
    assert(JSON.stringify((await api(guest, 'site'))[1]).includes('文章测试'))
    console.log('PASS publish preview, draft confidentiality and reading')
    await open('cost', '#result4, .trend4, [name=budget]')
    await page.selectOption('[name=mode]', 'warn')
    await page.fill('[name=budget]', '5')
    await page.click('#portal button[type=submit]')
    await page.waitForFunction(() =>
      document.querySelector('#portal')?.innerText.includes('预算已用'),
    )
    console.log('PASS budget')
    await open('kits', '#kit4 form')
    await page.fill('[name=text]', 'aa\naa\nbb')
    await page.click('#kit4 button[type=submit]')
    assert.equal(await page.textContent('#result4'), 'aa\nbb')
    console.log('PASS text tool')
    await page.route('**/api/v4/capture', (r) =>
      r.fulfill({
        status: 200,
        headers: { 'x-media': 'text/html' },
        body: '<title>Testing</title><h1>hello</h1><form><input></form><script>alert("not allowed")</script>',
      }),
    )
    await open('clone', '[name=urls]')
    await page.fill('[name=urls]', 'https://fixture.example.org/')
    await page.check('[name=permission]')
    await page.click('#portal button[type=submit]')
    await page.waitForSelector('#capture4')
    const copy = await page.inputValue('#sourceClone')
    assert(
      copy.includes('hello') &&
        !copy.includes('<form') &&
        !copy.includes('<script'),
    )
    console.log('PASS isolated static import')
    for (const width of [320, 360, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 880 })
      for (const [k, sel] of Object.entries({
        messages: '#find4',
        rooms: '#threads4',
        cost: '[name=budget]',
        posts: '#q4',
        publish: '#editor4',
        mine: '#privacy4',
        backup: '#portal [name=source]',
        kits: '#kit4 form',
        clone: '[name=urls]',
        journal: '[name=todo]',
      })) {
        await open(k, sel)
        await page.evaluate(async () => {
          window.scrollTo(0, 0)
          await Promise.allSettled(
            document
              .getAnimations()
              .filter(
                (a) =>
                  a.effect?.getTiming().iterations === 1 &&
                  a.effect?.getTiming().duration < 1000,
              )
              .map((a) => a.finished),
          )
        })
        if (width === 390 || width === 1440)
          await page.screenshot({ path: 'tmp/' + k + width + '.png' })
        const excess = await page.evaluate(
          () => document.documentElement.scrollWidth - innerWidth,
        )
        if (excess > 1)
          errors.push(k + ' ' + width + ' horizontal overflow ' + excess)
      }
      console.log('Viewport', width, errors)
    }
    assert.equal(errors.length, 0)
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
