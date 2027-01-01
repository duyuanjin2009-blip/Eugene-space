const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const { spawn } = require('node:child_process')
const fs = require('node:fs')
fs.mkdirSync('tmp', { recursive: true })
const port = 8874
const base = 'http://localhost:' + port + '/'
const server = spawn(process.execPath, ['tests/server.mjs'], {
  env: { ...process.env, TEST_PORT: String(port) },
})
server.stderr.pipe(process.stderr)
server.stdout.once('data', async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    args: ['--no-sandbox'],
  })
  const p = await b.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  })
  const errors = []
  p.on('pageerror', (e) => {
    console.log(e.message)
    errors.push(e.message)
  })
  p.on('response', (r) => {
    if (r.status() >= 400) console.log(r.status(), r.url().split('?')[0])
  })
  await p.route('**/*', (r) =>
    r.request().url().startsWith(base) ? r.continue() : r.abort(),
  )
  p.setDefaultTimeout(10000)
  await p.addInitScript(() => {
    localStorage.introMode = 'off'
    localStorage.still40 = 'yes'
    localStorage['look40:messagesPhone'] = 'qq'
  })
  const call = async (path, data) => {
    const r = await p.request.fetch(base + 'api/' + path, {
      headers: { Origin: base.slice(0, -1), 'X-Space': '1' },
      method: data ? 'POST' : 'GET',
      data,
    })
    assert(r.ok(), path + ' ' + r.status())
    return r.json()
  }
  const go = async (k, sel) => {
    await p.goto(base + '#' + k)
    await p.waitForSelector(sel)
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
      k + ' overflow',
    )
  }
  const save = async (profile = false) => {
    const route = profile ? 'v6/profile' : 'account/profile'
    const res = p.waitForResponse(
      (r) =>
        r.url().endsWith('/api/' + route) && r.request().method() === 'POST',
    )
    await p.click(
      profile
        ? '#six [data-sixform=profile] [type=submit]'
        : '#profile33 [type=submit]',
    )
    const r = await res
    assert(r.ok(), route + ' ' + r.status())
    await p.waitForLoadState('domcontentloaded')
    await p.waitForSelector(
      profile ? '#six .intro6 .memberFace61' : '#profile33',
    )
  }
  try {
    await call('login', {
      code: 'localtest',
      password: require('crypto').randomUUID(),
    })
    const { name, pass } = await call('account/manage', { op: 'testMember' })
    await call('logout', {})
    await call('account/login', { name, pass })
    await go('account', '#profile33')
    assert.equal(await p.innerText('.face33'), '访')
    const icons = p.locator('.badges61')
    await icons.scrollIntoViewIfNeeded()
    await p.waitForTimeout(450)
    await icons.screenshot({ path: 'tmp/avatars61.png' })
    await p.check('.badges61 [value="🦊"]')
    await save()
    await p.waitForSelector('.face33 use[href$="#badge3"]')
    await go('six/me', '.intro6 use[href$="#badge3"]')
    await go('garden', '.portrait61 use[href$="#badge3"]')
    console.log(
      'PASS nickname and selected artwork across account, member and garden',
    )
    await go('six/profile', '[data-six="preset:1"]')
    await p.click('[data-six="preset:1"]')
    await save(true)
    await p.waitForSelector('.intro6 img[src="/pet/puppy/daily1.webp"]')
    await go('six/profile', '[name=photo]')
    await p.setInputFiles('#six [name=photo]', 'public/history61/B1.jpg')
    await p.waitForSelector('#six canvas:visible')
    await save(true)
    const { user } = await call('account/me')
    assert(user.picture.startsWith('data:image/'))
    await go('account', '#profile33')
    await p.fill('#profile33 [name=nick]', '新昵称')
    await save()
    assert.equal((await call('account/me')).user.picture, user.picture)
    await call('account/logout', {})
    await call('account/login', { name, pass })
    await p.reload()
    await p.waitForSelector('.face33 img')
    assert.equal(await p.getAttribute('.face33 img', 'src'), user.picture)
    console.log(
      'PASS puppy, crop, nickname changes and re-login without losing photo',
    )
    await p.check('.badges61 [value=""]')
    await save()
    await p.waitForSelector('.face33:has-text("新")')
    await go('garden', '.portrait61 .memberFace61')
    assert.equal(await p.innerText('.portrait61 .memberFace61'), '新')
    await go('messages', '#find4')
    await p.click('.thread4')
    await p.click('[data-im=smile]:visible')
    await p.waitForSelector('.imFaces [data-symbol]')
    await p.waitForTimeout(450)
    await p.locator('.imFaces').screenshot({ path: 'tmp/emotes61.png' })
    assert.equal(await p.locator('.imFaces [data-symbol]').count(), 53)
    await p.click('.imFaces [data-symbol="🎉"]', { trial: true })
    await p.click('.imFaces [data-symbol="❤️"]')
    assert(
      await p.evaluate(() =>
        Array.from(document.querySelectorAll('textarea')).some(
          (t) => t.value === '❤️',
        ),
      ),
    )
    const v = await p.evaluate(async () => {
      const { expressed } = await import('/emotes61.js')
      const t = document.createElement('div')
      t.innerHTML = expressed('❤️<img src=x>👍🏽😊')
      return [
        t.textContent,
        t.querySelectorAll('img').length,
        t.querySelectorAll('svg').length,
      ]
    })
    assert.deepEqual(v, ['❤️<img src=x>👍🏽😊', 0, 2])
    assert.deepEqual(errors, [])
    console.log('PASS reset, emoji selection, escaping and emoji combinations')
  } catch (err) {
    console.log(
      'route',
      p.url(),
      (await p.innerText('body').catch(() => '')).slice(0, 210),
    )
    await p.screenshot({ path: 'tmp/avatar-failure.png' }).catch(() => {})
    console.error(
      err.message.slice(0, 280),
      err.stack
        .split('\n')
        .filter((s) => s.includes('avatars61.cjs'))
        .slice(-2),
    )
    process.exitCode = 1
  } finally {
    await b.close()
    server.kill()
  }
})
