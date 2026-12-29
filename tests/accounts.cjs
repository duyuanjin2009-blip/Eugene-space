const { chromium } = require('playwright'),
  assert = require('node:assert/strict')
process.env.ACCOUNT_TEST = '1'
const base = 'http://localhost:8899/'
const sent = [],
  errors = []
const pass = 'fixture-pass-330'
const email = 'visitor@example.org'
const token = (scene) => 'test-es_' + scene
async function suite() {
  const { db } = await import('./server.mjs')
  const mock = global.fetch
  global.fetch = async (url, opts) => {
    if (url === 'https://api.resend.com/emails') {
      sent.push(JSON.parse(opts.body))
      return Response.json({ id: 'fixture' })
    }
    if (url.includes('challenges.cloudflare.com/turnstile')) {
      const v = opts.body.get('response')
      return Response.json({
        success: v.startsWith('test-es_'),
        action: v.slice(5),
        hostname: 'localhost',
      })
    }
    return mock(url, opts)
  }
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    args: ['--no-sandbox', '--disable-gpu'],
  })
  async function open(width) {
    const p = await browser.newPage({ viewport: { width, height: 850 } })
    p.setDefaultTimeout(6500)
    p.on('pageerror', (e) => {
      errors.push(e.message)
      console.error(e.stack)
    })
    p.on('response', async (r) => {
      if (r.status() >= 400 && r.url().includes('/api/'))
        console.log(
          'response',
          r.url().split('?')[0],
          r.status(),
          (await r.json().catch(() => ({}))).error,
        )
    })
    await p.route('https://**', (r) => r.abort())
    await p.route('https://challenges.cloudflare.com/**', (r) =>
      r.fulfill({
        contentType: 'application/javascript',
        body: "window.turnstile={render(n,o){const v=document.createElement('input');v.type='hidden';v.name='cf-turnstile-response';v.value='test-'+o.action;n.append(v)},reset(){}}",
      }),
    )
    await p.addInitScript(() => {
      if (window === top) localStorage.fastIntro = '1'
    })
    await p.goto(base)
    await p.waitForSelector('.home')
    return p
  }
  async function api(p, k, d, status = 200) {
    const [s, v] = await p.evaluate(
      async ([k, d]) => {
        const r = await fetch(
          '/api/' + k,
          d
            ? {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'X-Space': '1' },
                body: JSON.stringify(d),
              }
            : {},
        )
        return [r.status, await r.json()]
      },
      [k, d],
    )
    assert.equal(s, status, k + ' ' + s + ' ' + v.error)
    return v
  }
  const go = async (p, k, sel) => {
    await p.goto(base + '#' + k)
    await p.waitForSelector(sel)
  }
  const fit = async (p, k) => {
    for (const width of [320, 390, 768, 1440]) {
      await p.setViewportSize({ width, height: 850 })
      await p.waitForTimeout(60)
      const spill = await p.evaluate(() =>
        [
          ...document.querySelectorAll(
            '.account33 input,.account33 button,.account33 select,.account33 .box',
          ),
        ]
          .filter(
            (e) =>
              e.offsetWidth && e.getBoundingClientRect().right > innerWidth + 2,
          )
          .map((e) => e.name || e.className),
      )
      assert.deepEqual(spill, [], k + ' ' + width + ' ' + spill)
      if (process.env.SCREENSHOTS && (width === 390 || width === 1440))
        await p.screenshot({ path: 'tmp/' + k + width + '.png' })
    }
  }
  const otp = () => sent.at(-1).html.match(/>(\d{6})<\/div>/)[1]
  const cooldown = () => db.exec("DELETE FROM limits WHERE id GLOB 'cool33:*'")
  try {
    const a = await open(1280),
      p = await open(390)
    const acc = (k, d, s) => api(p, 'account/' + k, d, s)
    await acc('admin', null, 401)
    await api(a, 'login', { password: pass }, 403)
    await api(a, 'login', { password: pass, token: token('register') }, 403)
    await go(a, 'account', '.accountAuth .adminAccess')
    await a.click('.accountAuth .adminAccess')
    await a.waitForSelector('[data-form=login] [name=code]')
    await a.waitForSelector('.turn[data-scene=admin] input', {
      state: 'attached',
    })
    for (const [k, v] of Object.entries({
      code: 'localtest',
      password: pass,
      repeat: pass,
    }))
      await a.fill('[data-form=login] [name=' + k + ']', v)
    await Promise.all([
      a.waitForResponse((r) => r.url().endsWith('/api/login') && r.ok()),
      a.click('[data-form=login] button[type=submit]'),
    ])
    await a.waitForTimeout(450)
    await api(a, 'logout', {})
    await api(a, 'login', { password: pass }, 403)
    await api(a, 'login', { password: pass, token: token('admin') })
    console.log('PASS administrator challenge')
    await go(p, 'account', '.accountAuth')
    assert.equal(await p.locator('[data-do="tab:signup"]').count(), 0)
    await p.click('[data-do="tab:register"]')
    await fit(p, 'user-register')
    await go(p, 'home', '.home')
    await go(a, 'mailadmin', '#mailForm')
    await a.selectOption('[name=primarykind]', 'resend')
    await a.fill('[name=primaryfrom]', 'sender@example.org')
    await a.fill('[name=primarysecret]', 'fixture-secret-value')
    await fit(a, 'mail')
    await Promise.all([
      a.waitForResponse(
        (r) => r.url().endsWith('/api/account/settings') && r.ok(),
      ),
      a.click('#mailForm button[type=submit]'),
    ])
    const admin = await api(a, 'account/admin')
    assert(admin.cfg.primary.configured)
    assert(!JSON.stringify(admin).includes('fixture-secret-value'))
    await go(a, 'users/guard', '#memberControl [name=admin]')
    await fit(a, 'guard')
    await go(a, 'mailadmin/templates', '.mailPreview')
    await fit(a, 'template')
    console.log('PASS mail settings, guard and templates')
    await go(p, 'account', '.accountAuth')
    await fit(p, 'login')
    await p.click('[data-do="tab:signup"]')
    await p.fill('.accountAuth [name=email]', email)
    await p.click('.accountAuth button[type=submit]')
    await p.waitForSelector('.accountAuth [name=otp]')
    await fit(p, 'signup')
    assert.equal(sent.length, 1)
    const code = otp()
    await acc('send', { purpose: 'signup', email, token: token('send') }, 429)
    await acc(
      'register',
      { email, name: 'Alpha', pass, otp: code, token: token('login') },
      403,
    )
    await acc(
      'register',
      {
        email,
        name: 'Alpha',
        pass,
        otp: code === '111111' ? '222222' : '111111',
        token: token('register'),
      },
      403,
    )
    for (const [k, v] of Object.entries({
      name: 'Alpha',
      otp: code,
      pass,
      repeat: pass,
    }))
      await p.fill('.accountAuth [name=' + k + ']', v)
    await p.click('.accountAuth button[type=submit]')
    await p.waitForSelector('#recover33')
    await p.click('[data-do=continue]')
    await p.waitForSelector('#profile33')
    await fit(p, 'profile')
    const u = (await acc('me')).user
    assert.equal(u.email, email)
    await acc(
      'register',
      { name: 'Other', email, pass, otp: code, token: token('register') },
      403,
    )
    assert.equal((await api(p, 'v4/rooms')).me.uid, u.uid)
    await acc('sync', { value: { note: 'private' } })
    await acc('contribute', { title: 'sample', body: 'sample post' })
    assert((await acc('extras')).posts.length)
    await acc('logout', {})
    await acc('sync', null, 401)
    console.log('PASS email registration, OTP replay, sync, submission, logout')
    cooldown()
    await acc('send', { purpose: 'signin', email, token: token('send') })
    await acc('signin', { email, otp: otp(), token: token('mailLogin') })
    await acc('signin', { email, otp: otp(), token: token('mailLogin') }, 403)
    cooldown()
    await acc('send', { purpose: 'reset', email, token: token('send') })
    await acc('reset', {
      email,
      otp: otp(),
      pass: pass + '2',
      token: token('reset'),
    })
    assert.equal((await acc('me')).user, null)
    await acc('login', { name: email, pass, token: token('login') }, 403)
    await acc('login', {
      name: 'alpha',
      pass: pass + '2',
      token: token('login'),
    })
    await acc('logout', {})
    console.log('PASS email sign-in and password reset')
    await acc('register', { name: 'Beta', pass }, 403)
    const r = await acc('register', {
      name: 'Beta',
      pass,
      token: token('register'),
    })
    assert(r.recovery)
    assert(!(await acc('sync')).data)
    const other = 'other@example.org'
    await acc('send', { purpose: 'bind', email: other, token: token('send') })
    await acc('bind', {
      email: other,
      otp: otp(),
      current: pass,
      token: token('bind'),
    })
    const m = (await acc('me')).user
    assert.equal(m.email, other)
    await api(a, 'account/settings', {
      rev: admin.rev,
      part: 'register',
      register: true,
      byName: true,
      byMail: true,
      uploads: true,
    })
    const fileStatus = await p.evaluate(
      async () =>
        (
          await fetch('/api/account/upload?name=member.txt', {
            method: 'POST',
            body: 'file-data',
            headers: {
              'X-Space': '1',
              'Content-Type': 'application/octet-stream',
            },
          })
        ).status,
    )
    assert.equal(fileStatus, 200)
    const id = (await acc('extras')).files[0].id
    await api(a, 'account/download?id=' + id, null, 404)
    const share = (await acc('file', { id, op: 'share' })).share
    assert.equal(
      await a.evaluate(
        async (url) => await (await fetch(url)).text(),
        '/api/account/download?id=' + id + '&share=' + share,
      ),
      'file-data',
    )
    await acc('file', { op: 'cancel', id })
    await api(a, 'account/download?id=' + id + '&share=' + share, null, 404)
    await acc('file', { op: 'delete', id })
    const [post] = await api(a, 'account/moderate')
    await api(a, 'account/moderate', { id: post.id, accept: true })
    await go(a, 'users', '#users33 .log33')
    await fit(a, 'users')
    await api(a, 'account/manage', { op: 'ban', uid: m.uid })
    assert.equal((await acc('me')).user, null)
    await acc('login', { name: 'Beta', pass, token: token('login') }, 403)
    await api(a, 'account/manage', { op: 'activate', uid: m.uid })
    await acc('reset', {
      name: 'Beta',
      recovery: r.recovery,
      pass: pass + 'new',
      token: token('reset'),
    })
    await acc(
      'reset',
      {
        name: 'Beta',
        recovery: r.recovery,
        pass: pass + 'new',
        token: token('reset'),
      },
      403,
    )
    await acc('login', {
      name: 'Beta',
      pass: pass + 'new',
      token: token('login'),
    })
    await acc('delete', { current: pass + 'new' })
    assert.equal((await acc('me')).user, null)
    const cfg = await api(a, 'account/admin')
    await api(a, 'account/settings', {
      part: 'register',
      rev: cfg.rev,
      register: true,
      byName: true,
      byMail: true,
      review: true,
      invite: 'test-invite',
    })
    await acc(
      'register',
      { name: 'awaiting', pass, token: token('register') },
      403,
    )
    const pending = await acc('register', {
      name: 'awaiting',
      pass,
      invite: 'test-invite',
      token: token('register'),
    })
    assert(pending.pending)
    assert.equal((await acc('me')).user, null)
    const waiting = (await api(a, 'account/admin')).users.find(
      (v) => v.name === 'awaiting',
    )
    await api(a, 'account/manage', { uid: waiting.uid, op: 'activate' })
    await acc('login', { name: 'awaiting', pass, token: token('login') })
    assert.equal((await acc('me')).user.status, 'active')
    console.log('PASS invite and approval')
    assert.deepEqual(errors, [])
    console.log(
      'PASS username registration, privacy, email binding, suspension',
    )
  } finally {
    await browser.close()
  }
}
suite().then(
  () => process.exit(0),
  (e) => {
    console.error(e)
    process.exit(1)
  },
)
