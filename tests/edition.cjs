const { chromium } = require('playwright'),
  assert = require('node:assert/strict')
const base = 'http://localhost:8888/'
;(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    args: ['--no-sandbox', '--disable-gpu'],
  })
  try {
    const p = await browser.newPage({ viewport: { width: 390, height: 844 } }),
      guest = await browser.newPage({ viewport: { width: 320, height: 720 } })
    const errors = []
    for (const page of [p, guest]) {
      page.setDefaultTimeout(6000)
      page.on('pageerror', (e) => errors.push(e.message))
      page.on('dialog', (d) => d.accept())
      await page.goto(base)
      await page.waitForSelector('#welcome')
    }
    async function api(page, path, data, status = 200) {
      const r = await page.request.fetch(base + 'api/' + path, {
        headers: { Origin: base.slice(0, -1), 'X-Space': '1' },
        data,
        method: data ? 'POST' : 'GET',
      })
      assert.equal(r.status(), status, path + ' · ' + r.status())
      return r.json()
    }
    const { randomUUID } = require('node:crypto')
    const pin = randomUUID()
    assert.ok(process.env.EDITION_SETUP, 'Set EDITION_SETUP to the local test server setup code')
    await api(p, 'login', {
      code: process.env.EDITION_SETUP,
      password: randomUUID(),
    })
    await p.reload()
    const route = async (k, pg = p) => {
      await pg.goto(base + '#' + k)
      await pg.waitForSelector(
        '#page40 .box,#page40 .flow,#pressForm,#page40 [data-e4="new"]',
      )
      await pg.waitForTimeout(220)
    }
    await route('form40')
    await p.click('[data-e4=new]')
    await p.fill('#page40 [name=title]', '测试表单')
    await p.check('#page40 [name=live]')
    await p.check('#page40 [name=once]')
    await p.click('#page40 [type=submit]')
    await p.waitForSelector('[data-e4^="results:"]')
    const [form] = await api(guest, 'next/form')
    assert.equal(form.title, '测试表单')
    await route('respond/' + form.id, guest)
    await guest.fill('#page40 input', '测试人')
    await guest.click('#page40 [type=submit]')
    await guest.getByText('已收到，感谢参与！').waitFor()
    const results = await api(p, 'next/results?id=' + form.id)
    assert.equal(results[0].answers[0][1], '测试人')
    await api(guest, 'next/results?id=' + form.id, undefined, 401)
    console.log('PASS form public submit, private results')
    await route('links40')
    await p.click('[data-e4=new]')
    await p.fill('#page40 [name=title]', '测试')
    await p.fill('#page40 [name=url]', 'https://example.org/')
    await p.fill('#page40 [name=slug]', 'example')
    await p.check('#page40 [name=live]')
    await p.fill('#page40 [name=pin]', pin)
    await p.click('#page40 [type=submit]')
    await p.waitForSelector('[data-e4^="edit:"]')
    await api(guest, 'next/link', { id: 'example', pin: 'wrong' }, 403)
    assert.equal(
      (await api(guest, 'next/link', { id: 'example', pin: pin })).url,
      'https://example.org/',
    )
    assert.equal((await api(guest, 'next/link?id=example')).url, undefined)
    console.log('PASS protected short URL')
    await route('memo40')
    await p.click('[data-e4=new]')
    await p.fill('#page40 [name=title]', '纪念相册')
    await p.check('#page40 [name=live]')
    await p.click('[data-e4=preview]')
    await p.waitForSelector('#preview40 .shot40 img')
    await p.keyboard.press('Escape')
    assert.equal(await p.inputValue('#page40 [name=title]'),'纪念相册')
    await p.setInputFiles('[name=media]', 'public/media/board.webp')
    await p.waitForSelector('#mediaList img')
    await p.click('#page40 [type=submit]')
    await p.waitForSelector('[data-e4^="edit:"]')
    const [album] = await api(guest, 'next/album')
    await guest.goto(base + '#albumview/' + album.id)
    await guest.waitForSelector('.shot40 img')
    assert.ok(
      await guest
        .locator('.shot40 img')
        .evaluate((img) => img.complete && img.naturalWidth > 0),
    )
    const logs = await api(p, 'next/events')
    assert.ok(
      logs.find(
        (x) =>
          x.kind === 'upload' &&
          ['board.webp', '纪念册', '字节', '私有'].every((t) =>
            x.body.includes(t),
          ),
      ),
    )
    console.log('PASS photo album and detailed upload event')
    await route('lab40')
    await p.selectOption('[name=clock]', 'flip')
    await p.click('#page40 button[type=submit]')
    await p.getByText('设置已保存').waitFor()
    await p.goto(base)
    await p.waitForSelector('.clock40.flip')
    await p.click('#entry40')
    await p.waitForSelector('.drawer40')
    await p.keyboard.press('Escape')
    console.log('PASS time settings and phone drawer')
    await route('draw40')
    const cv = p.locator('#page40 canvas')
    await cv.scrollIntoViewIfNeeded()
    const r = await cv.boundingBox()
    await p.mouse.move(r.x + 22, r.y + 21)
    await p.mouse.down()
    await p.mouse.move(r.x + 89, r.y + 63, { steps: 12 })
    await p.mouse.up()
    await p.fill('[name=symbol]', '字')
    await p.click('[data-e4=glyph]')
    await p.waitForFunction(() =>
      document.querySelector('#glyphs40').textContent.includes('1 字'),
    )
    const font = p.waitForEvent('download')
    await p.click('[data-e4=build]')
    assert.equal((await font).suggestedFilename(), 'EugeneHand.otf')
    console.log('PASS handwritten glyph to OTF')
    await p.goto(base + '#create40')
    await p.waitForSelector('#page40 a[href*="kind=firmware"]')
    await p.click('#page40 a[href*="kind=firmware"]')
    await p.waitForSelector('#pressForm')
    assert.equal(await p.inputValue('[name=target40]'), 'firmware')
    await p.fill('#pressForm [name=title]', '测试固件')
    await p.fill('[name=version]', '4.0')
    await p.click('[data-do="preset40:10"]')
    await p.click('[data-do="generate40"]')
    await p.click('#sheet [data-e4=save]')
    await p.waitForFunction(() =>
      document.querySelector('[name=cover]').value.startsWith('/api/file/'),
    )
    await p.click('#pressForm [data-do=publish]')
    await p.click('#sheet [data-do=confirm]')
    await p.waitForURL(/#item\/|\/firmware\//)
    assert.ok(
      (await api(guest, 'site')).data.items.some(
        (x) =>
          x.title === '测试固件' &&
          x.type === 'firmware' &&
          x.version === '4.0',
      ),
    )
    console.log('PASS firmware editor with generated local cover')
    const state = await api(p, 'next/maintenance')
    await api(p, 'next/maintenance', {
      live: true,
      title: '维护中',
      text: '暂时关闭',
      rev: state.rev,
    })
    const g = await api(guest, 'site')
    assert.ok(g.gate.live && !g.data.items.length)
    await api(guest, 'next/album', undefined, 503)
    await api(p, 'next/album')
    await guest.goto(base)
    await guest.waitForSelector('#welcome')
    await api(p, 'next/maintenance', { live: false, rev: state.rev + 1 })
    assert.ok((await api(guest, 'site')).data.items.length)
    console.log('PASS maintenance isolation and recovery')
    for (const width of [320, 1440]) {
      await p.setViewportSize({ width, height: 820 })
      for (const k of [
        'lab40',
        'draw40',
        'work40',
        'social40',
        'load40',
        'links40',
        'events40',
        'export40',
        'bots40',
        'form40',
        'memo40',
        'media40',
        'create40',
        'auth40',
        'atlas',
      ]) {
        await route(k)
        assert.ok(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth + 1,
          ),
          k + ' at ' + width,
        )
      }
    }
    assert.deepEqual(errors, [])
    console.log('PASS 320 / 1440 layout and no JS errors')
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
