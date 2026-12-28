const { chromium } = require('playwright'),
  assert = require('node:assert/strict'),
  { zipSync, strToU8 } = require('fflate'),
  fs = require('fs')
const base = 'http://localhost:8888/',
  password = 'test-only-secure-72'
function ok(test, name) {
  assert.ok(test, name)
  console.log('PASS', name)
}
;(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    args: ['--no-sandbox', '--disable-gpu'],
  })
  try {
    const p = await (await b.newContext()).newPage(),
      v = await b.newPage({ viewport: { width: 390, height: 844 } })
    p.setDefaultTimeout(6500)
    p.on('pageerror', (e) => console.log('error', e.message))
    p.on('dialog', (d) => d.accept())
    const call = async (page, path, data) => {
      const r = await page.request.fetch(base + 'api/' + path, {
        method: data ? 'POST' : 'GET',
        headers: { Origin: base.slice(0, -1), 'X-Space': '1' },
        data,
      })
      return [r.status(), await r.json()]
    }
    const sec = async (d) => (await call(p, 'admin/security', d))[1]
    ok(
      (await call(p, 'login', { code: 'localtest', password }))[0] === 200,
      'fresh admin',
    )
    ok((await call(v, 'admin/security'))[0] === 401, 'security requires login')
    const gh = 'admin/github-config'
    ok(
      (await call(p, gh, { token: 'mock_valid_example_1234' }))[1].configured,
      'save validated GitHub token',
    )
    ok(
      (await call(p, gh, { token: 'mock_invalid_example_5678' }))[0] === 422 &&
        (await call(p, gh))[1].hint.endsWith('1234'),
      'keep GitHub token after failed validation',
    )
    ok(
      (await call(p, gh, { test: true }))[1].remaining === 4500,
      'read GitHub quota',
    )
    for (const route of ['system', 'popups', 'security', 'projects']) {
      await p.goto(base + '#admin/' + route)
      await p.waitForSelector(
        {
          system: '#checkRelease',
          popups: '[data-popup=new]',
          security: '[data-sec=startOTP]',
          projects: '#githubTokenForm',
        }[route],
      )
      for (const width of [390, 760, 1440]) {
        await p.setViewportSize({ width, height: 850 })
        await p.waitForTimeout(180)
        ok(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth + 1,
          ),
          route + ' width ' + width,
        )
      }
    }
    await p.goto(base + '#admin/popups')
    await p.click('[data-popup=new]')
    await p.fill('#noticeEdit [name=title]', 'Preview')
    await p.fill('#noticeEdit [name=body]', '**hello**')
    await p.selectOption('#noticeEdit [name=state]', 'live')
    await p.click('#noticeEdit [type=submit]')
    await p.waitForSelector('[data-popup=edit]')
    await v.goto(base)
    await v.click('.w-down')
    await v.waitForSelector('.newsCard strong', { timeout: 6000 })
    ok(
      (await v.textContent('.newsCard strong')) === 'hello',
      'visitor rich text popup',
    )
    await v.click('.newsCard button')
    await v.reload()
    await v.waitForTimeout(1700)
    ok(!(await v.locator('.newsCard').count()), 'visitor once dismissal')
    await p.goto(base + '#admin/security')
    const cd = await p.context().newCDPSession(p)
    await cd.send('WebAuthn.enable')
    await cd.send('WebAuthn.addVirtualAuthenticator', {
      options: {
        protocol: 'ctap2',
        transport: 'internal',
        hasResidentKey: true,
        hasUserVerification: true,
        isUserVerified: true,
        automaticPresenceSimulation: true,
      },
    })
    const fill = () => p.fill('#securityBox [name=password]', password)
    await fill()
    await p.click('[data-sec=startKey][data-id=passkey]')
    await p.waitForSelector('[data-sec=prove]')
    await p.click('[data-sec=prove]')
    await p.waitForSelector('#securityBox input[value=passkey]:enabled')
    ok((await sec()).keys[0]?.verified, 'verified passkey')
    const usb = await p.context().newPage()
    usb.setDefaultTimeout(6500)
    await usb.goto(base + '#admin/security')
    const port = await p.context().newCDPSession(usb)
    await port.send('WebAuthn.enable')
    await port.send('WebAuthn.addVirtualAuthenticator', {
      options: {
        protocol: 'ctap2',
        transport: 'usb',
        hasResidentKey: false,
        hasUserVerification: false,
        isUserVerified: false,
        automaticPresenceSimulation: true,
      },
    })
    await usb.fill('#securityBox [name=password]', password)
    await usb.click('[data-sec=startKey][data-id=key]')
    await usb.waitForSelector('[data-sec=prove] >> nth=1')
    await usb.fill('#securityBox [name=password]', password)
    await usb.locator('[data-sec=prove]').last().click()
    await usb.waitForSelector('#securityBox input[value=key]:enabled')
    ok((await sec()).keys[1]?.verified, 'verified USB key with password')
    const start = await sec({ op: 'startOTP', password })
    const { TOTP } = await import('../authlib.js')
    const otp = new TOTP({ secret: start.secret }).generate()
    ok(
      (
        await sec({
          op: 'finishOTP',
          password,
          ticket: start.ticket,
          newOTP: otp,
        })
      ).ok,
      'TOTP enrollment',
    )
    ok(
      (await call(v, 'login', { kind: 'totp', otp, password }))[0] === 403,
      'reject OTP replay',
    )
    const codes = (await sec({ op: 'codes', password })).codes
    ok(codes.length === 10, 'recovery issuance')
    ok(
      (
        await sec({
          op: 'policy',
          enabled: ['totp', 'passkey', 'key'],
          preferred: 'passkey',
          hours: 6,
          password,
        })
      ).ok,
      'strict policy',
    )
    ok(
      (await call(v, 'login', { password }))[0] === 403,
      'blocked legacy password',
    )
    ok(
      (
        await call(v, 'login', {
          password,
          kind: 'recovery',
          recovery: codes[0],
        })
      )[0] === 200,
      'recovery login',
    )
    ok(
      (
        await call(v, 'login', {
          password,
          kind: 'recovery',
          recovery: codes[0],
        })
      )[0] === 403,
      'recovery cannot repeat',
    )
    ok(
      (
        await call(p, 'admin/password', {
          op: 'finishOTP',
          old: password,
          next: 'another-test-only',
        })
      )[0] === 403,
      'reject incomplete step up',
    )
    await call(p, 'logout', {})
    await p.reload()
    await p.waitForSelector('form[data-form=login]')
    await p.click('form[data-form=login] [type=submit]')
    await p.waitForSelector('#securityBox [data-sec=codes]')
    ok((await sec()).left === 9, 'passkey sign-in and remaining recovery count')
    await call(p, 'logout', {})
    await usb.reload()
    await usb.selectOption('form[data-form=login] [name=kind]', 'key')
    await usb.fill('form[data-form=login] [name=password]', password)
    await usb.click('form[data-form=login] [type=submit]')
    await usb.waitForSelector('#securityBox [data-sec=codes]')
    ok((await sec()).logs[0]?.kind === 'key', 'USB key sign-in with password')
    await p.reload()
    const next = new TOTP({ secret: start.secret }).generate({
      timestamp: Date.now() + 30000,
    })
    ok(
      (await call(v, 'login', { kind: 'totp', otp: next, password }))[0] ===
        200,
      'password and TOTP sign-in',
    )
    const html = strToU8('<title>Large</title><body>OK</body>'),
      bytes = new Uint8Array(51000000)
    fs.writeFileSync(
      'tmp/large.zip',
      zipSync(
        { 'dist/index.html': html, 'a.bin': bytes, 'b.bin': bytes },
        { level: 1 },
      ),
    )
    await p.goto(base + '#admin/games')
    const result = await p.evaluate(async () => {
      const el = document.createElement('input')
      el.type = 'file'
      el.id = 'testupload'
      document.body.append(el)
    })
    await p.setInputFiles('#testupload', 'tmp/large.zip')
    const out = await p.evaluate(async () => {
      const { scan, publishPackage } = await import('/importer.js')
      const pack = await scan(document.querySelector('#testupload').files[0])
      const id = await publishPackage(
        pack,
        { name: 'example.esgame', folder: '游戏包', access: 'private' },
        pack.entry,
      )
      return [pack.blob.size, id, pack.entry]
    })
    ok(
      out[0] > 102000000 && out[1] && out[2] === 'dist/index.html',
      '102 MB upload and private index',
    )
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
