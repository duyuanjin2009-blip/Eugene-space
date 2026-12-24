const { chromium } = require('playwright'),
  fs = require('fs'),
  assert = require('node:assert/strict')
;(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    args: ['--no-sandbox', '--disable-gpu'],
  })
  const base = 'http://localhost:8888/'
  const errors = [],
    checks = []
  function ok(title, v = true) {
    if (!v) throw Error(title)
    checks.push(title)
    console.log('PASS', title)
  }
  async function tab(size = [1440, 900]) {
    const page = await b.newPage({
      viewport: { width: size[0], height: size[1] },
    })
    page.setDefaultTimeout(3700)
    page.on('pageerror', (e) => {
      console.log('ERROR', e.message)
      errors.push(e.message)
    })
    page.on('dialog', (d) => d.accept())
    page.on('console', (m) => {
      if (
        m.type() === 'error' &&
        !/Failed to load resource|AudioContext|favicon/.test(m.text())
      )
        console.log('console', m.text().slice(0, 150))
    })
    await page.route('https://challenges.cloudflare.com/**', (r) =>
      r.fulfill({
        contentType: 'text/javascript',
        body: `window.turnstile={render(el){el.innerHTML='<input name="cf-turnstile-response" type=hidden value="test-token">'},reset(){}}`,
      }),
    )
    await page.route('https://api.open-meteo.com/**', (r) =>
      r.fulfill({ json: { current: { temperature_2m: 12 } } }),
    )
    await page.goto(base)
    await page.waitForSelector('.home')
    return page
  }
  const p = await tab(),
    v = await tab([390, 844])
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
  const go = async (page, k, selector = 'main') => {
    await page.goto(base + '#' + k)
    await wait(105)
    await page.waitForSelector(selector)
  }
  const click = (page, s) => page.locator(s).first().click()
  const fill = (page, k, t) =>
    page
      .locator('[name="' + k + '"]')
      .first()
      .fill(t)
  const submit = (page, id) =>
    click(page, '[data-form="' + id + '"] [type=submit]')
  const act = (page, s) => click(page, '[data-act="' + s + '"]')
  const choose = (page, k, t) => page.selectOption('[name="' + k + '"]', t)
  const set = (page, k, t) =>
    page.setInputFiles('[name="' + k + '"]', 'tmp/' + t)
  const request = (page, url, data) =>
    page.evaluate(
      async ({ url, data }) => {
        const r = await fetch(
          '/api/' + url,
          data
            ? {
                method: 'POST',
                headers: { 'X-Space': '1', 'content-type': 'application/json' },
                body: JSON.stringify(data),
              }
            : {},
        )
        return [r.status, await r.json().catch(() => ({}))]
      },
      { url, data },
    )
  try {
    ok(
      'visitor cannot access dashboard',
      (await request(v, 'admin/dashboard'))[0] === 401,
    )
    ok(
      'guest writes need valid challenge',
      (
        await request(v, 'message', { name: 'x', body: 'hello', token: 'bad' })
      )[0] === 403,
    )
    ok(
      'wrong setup code denied',
      (await request(p, 'login', { code: 'bad', password: 'test' }))[0] === 403,
    )
    await go(p, 'admin', '[name=code]')
    const password = 'local-only-testing'
    await fill(p, 'code', 'localtest')
    await fill(p, 'password', password)
    await fill(p, 'repeat', password)
    await submit(p, 'login')
    await p.waitForSelector('.adminnav')
    ok('one time admin setup')
    ok(
      'initialization cannot be repeated',
      (await request(v, 'login', { code: 'localtest', password }))[0] === 403,
    )
    for (let k of [
      'overview',
      'appearance',
      'profile',
      'content',
      'games',
      'files',
      'messages',
      'event',
      'vault',
      'security',
    ]) {
      await go(p, 'admin/' + k, '.adminnav')
      assert(!(await p.locator('.failure').count()), k)
      ok('admin ' + k + ' render')
    }
    await go(p, 'admin/appearance', '[name=desktop]')
    for (let i = 0; i < 3; i++) {
      const pc = 'B' + [2, 3, 1][i],
        m = 'B' + [3, 1, 2][i]
      await choose(p, 'desktop', pc)
      await choose(p, 'mobile', m)
      await p.check('[name=visitor]')
      await submit(p, 'appearance')
      await wait(220)
      await v.reload()
      await v.waitForSelector('.' + m)
      ok('saved mobile ' + m)
      await go(p, 'home', '.' + pc)
      ok('saved desktop ' + pc)
      await go(p, 'admin/appearance', '[name=desktop]')
    }
    ok(
      'revision conflict handled',
      (
        await request(p, 'admin/save', {
          id: 'site',
          rev: 1,
          data: (await request(p, 'site'))[1].data,
        })
      )[0] === 409,
    )
    await act(p, 'preview:B3')
    await p.waitForSelector('.B3')
    await act(p, 'exitpreview')
    await p.waitForSelector('.adminnav')
    ok('template preview and return')
    await act(p, 'resetDesign')
    await wait(280)
    await v.reload()
    await v.waitForSelector('.B1')
    await act(v, 'theme')
    ok('light mode', await v.locator('.day').count())
    await act(v, 'theme')
    await act(v, 'search')
    await v.fill('#query', '进制')
    await click(v, '#hits a')
    await v.waitForSelector('[name=integer]')
    await submit(v, 'convert')
    await v.getByText('FF', { exact: true }).waitFor()
    ok('search + integer bases')
    await fill(v, 'integer', 'x')
    await submit(v, 'convert')
    await v.waitForSelector('.failure')
    ok('bad input rejected')
    await go(v, 'qr')
    await fill(v, 'text', '你好，Eugene Space')
    await submit(v, 'qr')
    await v.waitForSelector('a[download="QR.png"]')
    ok('Chinese QR render and PNG')
    await go(v, 'compress')
    await v.setInputFiles('[name=picture]', 'public/media/board.webp')
    await submit(v, 'compress')
    await v.waitForSelector('.output img')
    ok('image compression')
    for (let k of ['memo', 'clip']) {
      await go(v, k)
      await fill(v, 'text', 'note')
      await submit(v, k)
      await v.reload()
      await v.waitForSelector('[name=text]')
      ok(k + ' persistence', (await v.inputValue('[name=text]')) === 'note')
    }
    await go(v, 'home', '.B1')
    await act(v, 'play')
    await wait(420)
    ok(
      'music playback',
      await v.locator('audio').evaluate((a) => a.currentTime > 0),
    )
    await act(v, 'next')
    await wait(250)
    ok('switch song', (await v.locator('.track').innerText()).includes('深蓝'))
    await act(v, 'play')
    await go(v, 'play/slick')
    const game = v.frameLocator('.gameframe')
    await game.locator('#primary').waitFor()
    await wait(550)
    console.log('game button', await game.locator('#primary').innerText())
    await game.locator('#primary').click()
    ok('Slick game starts')
    for (let k of [
      'works',
      'games',
      'photos',
      'files',
      'blog',
      'music',
      'links',
      'item/board',
      'item/slick',
      'item/inkeys',
      'about',
      'activity',
      'ranking',
      'clock',
      'stats',
      'event',
      'tools',
      'drop',
      'guest',
    ]) {
      await go(v, k)
      const width = await v.evaluate(() => document.documentElement.scrollWidth)
      ok(
        'mobile page ' + k,
        width <= 391 && !(await v.locator('.failure').count()),
      )
    }
    await fill(v, 'name', 'Visitor')
    await fill(v, 'body', 'Hi <script>bad()</script>')
    await submit(v, 'message')
    await wait(200)
    ok(
      'pending message hidden',
      (await request(v, 'board?section=guest'))[1].length === 0,
    )
    await go(p, 'admin/messages', '[name=reply]')
    await fill(p, 'reply', 'Welcome')
    await p.check('[name=shown]')
    await submit(p, 'moderate')
    await wait(210)
    await v.reload()
    await v.waitForSelector('[data-act^="heart:"]')
    await click(v, '[data-act^="heart:"]')
    await wait(120)
    ok(
      'moderation, safe text, likes',
      (await request(v, 'board?section=guest'))[1][0]?.likes === 1 &&
        !!(await v.getByText('Hi <script>bad()').count()),
    )
    await go(p, 'admin/vault')
    await fill(p, 'text', 'secret memo')
    await submit(p, 'vault')
    await wait(220)
    ok(
      'private notes absent from public site',
      !JSON.stringify(await request(v, 'site')).includes('secret memo'),
    )
    await go(p, 'admin/event')
    await fill(p, 'title', 'Party')
    await fill(p, 'end', '2030-12-24T20:00')
    await submit(p, 'eventEdit')
    await wait(220)
    await go(v, 'event')
    await v.reload()
    await v.waitForSelector('form[data-form=event]')
    await fill(v, 'name', 'Evan')
    await submit(v, 'event')
    await wait(210)
    await act(p, 'draw')
    await p.waitForSelector('dialog h2')
    ok('signup and draw', /Evan/.test(await p.locator('dialog').innerText()))
    await act(p, 'close')
    await go(p, 'admin/games')
    await act(p, 'import')
    await set(p, 'packageFile', 'Missing.zip')
    await p.getByText(/没有找到 index/).waitFor()
    ok('reject empty ZIP')
    await set(p, 'packageFile', 'Auto.html')
    await p.waitForSelector('#details [name=title]')
    ok(
      'single HTML title + missing assets',
      (await p.inputValue('#details [name=title]')) === 'Auto HTML' &&
        /unknown.png/.test(await p.innerText('#details')),
    )
    await set(p, 'packageFile', 'Game.zip')
    await p.waitForSelector('#details img')
    ok(
      'nested ZIP: entry + title + poster + version',
      (await p.inputValue('[name=entry]')) === 'sample-hm/index.html' &&
        (await p.inputValue('#details [name=version]')) === '3.42',
    )
    await submit(p, 'package')
    await p.waitForSelector('[data-item="飞越测试"]')
    ok(
      'draft not visible',
      !(await request(v, 'site'))[1].data.items.some(
        (a) => a.title === '飞越测试',
      ),
    )
    await click(p, '[data-item="飞越测试"] [data-act^="trial"]')
    await p.frameLocator('dialog iframe').getByText('zip-success').waitFor()
    ok('ZIP preview with linked JS')
    await act(p, 'close')
    await click(p, '[data-item="飞越测试"] [data-act^="publish"]')
    await wait(200)
    const uploaded = (await request(v, 'site'))[1].data.items.find(
      (a) => a.title === '飞越测试',
    )
    await go(v, 'play/' + uploaded.id)
    await v.reload()
    await v.frameLocator('.gameframe').getByText('zip-success').waitFor()
    ok('published ZIP playable')
    await go(p, 'admin/files', '.disk')
    for (let level of ['public', 'private', 'code']) {
      await click(p, '[data-drive=upload]')
      await p.setInputFiles('[name=files]', 'public/media/board.webp')
      await fill(p, 'folder', '中转')
      await choose(p, 'access', level)
      if (level === 'code') await fill(p, 'pin', 'abc123')
      await submit(p, 'driveLocal')
      await p.waitForSelector('dialog[open]', { state: 'hidden' })
      await wait(300)
      let row = (await request(p, 'admin/dashboard'))[1].files.find(
        (f) => f.name === 'board.webp' && f.access === level,
      )
      assert(row, level)
      const r = await request(v, 'file/' + row.id)
      ok(
        'file access ' + level,
        r[0] === { public: 200, private: 404, code: 403 }[level],
      )
      if (level === 'code') {
        ok(
          'wrong pickup code',
          (await request(v, 'file/' + row.id, { pin: 'wrong' }))[0] === 403,
        )
        ok(
          'valid pickup code',
          (await request(v, 'file/' + row.id, { pin: 'abc123' }))[0] === 200,
        )
      }
    }
    await click(p, '[data-drive="view:grid"]')
    await wait(80)
    ok(
      'file manager grid view',
      (await p.getAttribute('#filelist', 'data-view')) === 'grid',
    )
    await click(p, '[data-drive="root"]')
    await p.getByRole('button', { name: '中转', exact: true }).click()
    await wait(80)
    ok(
      'file manager folder filter',
      (await p.locator('#filelist .fileline').count()) === 3,
    )
    await click(p, '[data-drive="cat:image"]')
    await wait(80)
    ok(
      'file manager type filter',
      (await p.locator('#filelist .fileline').count()) === 4,
    )
    await fill(p, 'fileQuery', 'board.webp')
    ok(
      'file manager search',
      (await p.locator('#filelist .fileline').count()) === 3,
    )
    await click(p, '[data-drive="cat:all"]')
    await go(p, 'admin/blog')
    await act(p, 'edit:new')

    await fill(p, 'title', 'new post')
    await p.uncheck('[name=draft]')
    await submit(p, 'content')
    await wait(200)
    ok(
      'post publishing',
      (await request(v, 'site'))[1].data.items.some(
        (a) => a.title === 'new post',
      ),
    )
    await go(p, 'admin/profile')
    await fill(p, 'tagline', 'Updated profile')
    await submit(p, 'profile')
    await wait(230)
    ok(
      'profile change',
      (await request(v, 'site'))[1].data.tagline === 'Updated profile',
    )
    await go(p, 'admin/games')
    await act(p, 'import')
    await set(p, 'packageFile', 'Auto.html')
    await p.waitForSelector('[data-form=package] [name=title]')
    await submit(p, 'package')
    await p.waitForSelector('[data-item="Auto HTML"]')
    await click(p, '[data-item="Auto HTML"] [data-act^="trial"]')
    await p.frameLocator('dialog iframe').getByText('single-success').waitFor()
    ok('single HTML package playable')
    await act(p, 'close')
    await click(p, '[data-item="飞越测试"] [data-act^="publish"]')
    await wait(170)
    ok(
      'unpublish ZIP disables public access',
      (
        await request(v, 'play/' + uploaded.package + '/' + uploaded.entry)
      )[0] === 403,
    )
    await go(p, 'admin/music')
    await act(p, 'edit:new')
    await p.setInputFiles('[name=mediaFile]', 'public/media/sunset.mp3')
    ok(
      'audio auto title and type',
      (await p.inputValue('dialog [name=type]')) === 'music' &&
        (await p.inputValue('dialog [name=title]')) === 'sunset',
    )
    await act(p, 'close')
    await go(p, 'admin/files')
    await click(p, '[data-drive="cat:flat"]')
    const rows = (await request(p, 'admin/dashboard'))[1].files
    const publ = rows.find(
      (x) => x.access === 'public' && x.name === 'board.webp',
    )
    await act(p, 'view:' + publ.id)
    await p.waitForSelector('dialog img')
    await act(p, 'close')
    await act(p, 'editfile:' + publ.id)
    await p.selectOption('dialog [name=access]', 'private')
    await submit(p, 'editfile')
    await wait(230)
    ok('unpublic file', (await request(v, 'file/' + publ.id))[0] === 404)
    await act(p, 'editfile:' + publ.id)
    await act(p, 'trashFile:' + publ.id)
    await wait(240)
    await click(p, '[data-drive="cat:trash"]')
    ok(
      'recoverable deletion',
      (await p.locator('[data-act="recoverFile:' + publ.id + '"]').count()) ===
        1,
    )
    await act(p, 'deleteFile:' + publ.id)
    await wait(200)
    ok(
      'delete file',
      !(await request(p, 'admin/dashboard'))[1].files.find(
        (f) => f.id === publ.id,
      ),
    )
    await go(p, 'admin/vault')
    await p.fill('form[data-form="note"] [name=text]', 'My task')
    await submit(p, 'note')
    await wait(220)
    await click(p, '[data-act^="done:"]')
    await wait(220)
    ok(
      'task completion',
      (await request(p, 'admin/dashboard'))[1].vault.data.notes[0].done,
    )
    await go(p, 'admin/security')
    const [down] = await Promise.all([
      p.waitForEvent('download'),
      act(p, 'backup'),
    ])
    const payload = JSON.parse(fs.readFileSync(await down.path()))
    ok(
      'private backup export',
      payload.site.tagline === 'Updated profile' && !payload.tables.sessions,
    )
    payload.site.tagline = 'Restored'
    await p.setInputFiles('[name=backup]', {
      name: 'recovery.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(payload)),
    })
    await submit(p, 'restore')
    await wait(240)
    ok(
      'restore backup',
      (await request(v, 'site'))[1].data.tagline === 'Restored',
    )
    await go(v, 'about')
    await act(v, 'share')
    await v.waitForSelector('[data-act=savecard]')
    const [poster] = await Promise.all([
      v.waitForEvent('download'),
      act(v, 'savecard'),
    ])
    ok('QR share poster', fs.statSync(await poster.path()).size > 5000)
    await act(v, 'close')
    await go(p, 'desk', '.deskspace')
    await act(p, 'restore')
    await act(p, 'max')
    await act(p, 'min')
    await act(p, 'restore')
    ok('desktop window restore', await p.isVisible('.windowpane'))
    await go(p, 'home', '.home')
    await p.keyboard.press('Control+k')
    await p.waitForSelector('#query')
    await p.keyboard.press('Escape')
    ok('keyboard shortcut')
    await go(p, 'admin/appearance')
    await choose(p, 'desktop', 'B3')
    await submit(p, 'appearance')
    await wait(230)
    await go(p, 'home', '.B3')
    await act(p, 'slide:1')
    ok(
      'B3 switch project',
      (await p.innerText('.feature h2')).includes('SLICK'),
    )
    await p.keyboard.press('ArrowRight')
    ok(
      'B3 keyboard switch',
      (await p.innerText('.feature h2')).includes('Inkeys'),
    )
    ok(
      'protect invalid scores',
      (
        await request(v, 'ranking', {
          value: 99999,
          name: 'q',
          token: 'test-token',
        })
      )[0] === 400,
    )
    ok(
      'valid score in local board',
      (
        await request(v, 'ranking', {
          value: 12222,
          name: 'q',
          token: 'test-token',
        })
      )[1][0].score === 12222,
    )
    ok(
      'duplicate event signup prevented',
      (
        await request(v, 'event', {
          token: 'test-token',
          name: 'Evan',
          id: payload.site.event.id,
        })
      )[0] >= 400,
    )

    await go(p, 'admin/security')
    await fill(p, 'old', password)
    await fill(p, 'next', 'another-pass-123')
    await fill(p, 'repeat', 'another-pass-123')
    await submit(p, 'password')
    await p.waitForSelector('[data-form=login]')
    ok(
      'password change invalidates sessions',
      (await request(p, 'admin/dashboard'))[0] === 401,
    )
    ok(
      'login with new password',
      (await request(p, 'login', { password: 'another-pass-123' }))[0] === 200,
    )
    await request(p, 'logout', {})
    ok('logout', (await request(p, 'admin/dashboard'))[0] === 401)
    ok('zero uncaught JS errors', errors.length === 0)
    console.log('TOTAL', checks.length)
  } catch (err) {
    console.log('FAILED', String(err).slice(0, 1200))
    for (let q of [p, v])
      console.log(
        q.url(),
        (await q.locator('body').innerText())
          .replaceAll('•', '')
          .trim()
          .slice(-240),
      )
    process.exitCode = 1
  }
  await b.close()
})().catch((e) => {
  console.error(e)
  process.exit(1)
})
