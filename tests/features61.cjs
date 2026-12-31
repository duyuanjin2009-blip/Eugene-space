require('node:fs').mkdirSync('tmp', { recursive: true })
const assert = require('node:assert/strict')
const { chromium } = require('playwright')
const { spawn } = require('node:child_process')
const server = spawn(process.execPath, ['tests/server.mjs'], {
  env: { ...process.env, TEST_PORT: '8877' },
})
const url = 'http://localhost:8877/'
server.stderr.pipe(process.stderr)
server.stdout.once('data', async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    args: ['--no-sandbox'],
  })
  try {
    for (const width of [390, 1280]) {
      const p = await browser.newPage({
        viewport: { width, height: width === 390 ? 844 : 860 },
        isMobile: width === 390,
        hasTouch: width === 390,
      })
      const errors = []
      p.on('pageerror', (err) => {
        errors.push(err.message)
        console.log('ERROR', err.message)
      })
      p.on('response', (r) => {
        if (r.status() >= 400 && r.url().includes('/api/'))
          console.log(r.status(), r.url().split('?')[0])
      })
      await p.route('**/*', (r) =>
        r.request().url().startsWith(url) ? r.continue() : r.abort(),
      )
      if (width === 390) {
        await p.route('**/api/v6/info*', async (route) => {
          const res = await route.fetch()
          const info = await res.json()
          await route.fulfill({
            response: res,
            json: { ...info, providers: ['sms'] },
          })
        })
      }
      p.setDefaultTimeout(12000)
      await p.addInitScript(() => (localStorage.introMode = 'off'))
      for (const [key, selector] of Object.entries({
        atlas: '[href="#six/connect/sms"]',
        account: '.sms61',
        'six/connect/sms':
          width === 390
            ? '#six input[name=phone]'
            : '#six .entry6 [role=status]',
        puppy: '.room61',
        maker: '#updates61',
        copilot: '[name=prompt]',
        years: '.compare61',
        games61: '#feed61',
        club: '#feed61',
        garden: '#space61 h2',
        plus: '#list61',
        desk: '.os',
      })) {
        await p.goto(url + '#' + key)
        try {
          await p.locator(selector).first().waitFor()
          await p.waitForTimeout(300)
          if (width === 390)
            await p.screenshot({ path: 'tmp/61-' + key.split('/')[0] + '.png' })
          const overflow = await p.evaluate(
            () => document.documentElement.scrollWidth - innerWidth,
          )
          assert(overflow <= 1, '宽度溢出 ' + overflow)
          if (key === 'atlas') {
            await p.fill('.seek40 input', '手机验证码')
            assert(
              (await p.locator('[href="#six/connect/sms"]:visible').count()) >
                0,
            )
          }
          if (key === 'puppy') {
            await p.click('[data-pick=food]')
            await p.waitForTimeout(350)
            assert((await p.innerText('.needs61')).includes('100%'))
          }
          if (key === 'plus') {
            const action = (k) => p.click('[data-pick="' + k + '"]')
            await action('tool:json')
            await p.fill('#tool61 textarea', '{"a":1}')
            await action('run')
            assert.equal(JSON.parse(await p.innerText('#tool61 pre')).a, 1)
            await action('tool:regex')
            await p.fill('#tool61 textarea', 'test123')
            await action('run')
            await p.waitForSelector('#tool61 pre:text("123")')
            await action('tool:palette')
            await action('run')
            await p.waitForSelector('#tool61 canvas')
            await action('tool:info')
            await p.setInputFiles(
              '#tool61 input[type=file]',
              'public/history61/B1.jpg',
            )
            await action('run')
            await p.waitForSelector('#tool61 canvas')
          }
          if (key === 'desk') {
            await p.click('[data-os=control]')
            await p.click('[data-os=shop61]')
            await p.waitForSelector('[data-os^="install:"]')
          }
          console.log('PASS', width, key)
        } catch (err) {
          console.log(
            'FAIL',
            width,
            key,
            err.message.slice(0, 130),
            (await p.innerText('body')).slice(0, 150),
          )
          process.exitCode = 1
        }
      }
      if (width === 390) {
        const request = async (path, data) => {
          const r = await p.request.post(url + 'api/' + path, {
            headers: { Origin: url.slice(0, -1), 'X-Space': '1' },
            data,
          })
          assert(r.ok(), path + ' ' + r.status())
          return r.json()
        }
        await request('login', {
          code: 'localtest',
          password: require('crypto').randomUUID(),
        })
        await p.reload()
        await p.goto(url + '#six/panel/sms')
        await p.waitForSelector('details[open] select[name=gateway]')
        await p.waitForTimeout(350)
        await p.screenshot({ path: 'tmp/61-sms-admin.png' })
        await p.goto(url + '#ops61')
        await p.waitForSelector('#space61 form')
        const { name, pass } = await request('account/manage', {
          op: 'testMember',
        })
        await request('logout', {})
        await request('account/login', { name, pass })
        await p.goto(url + '#garden')
        await p.reload()
        await p.waitForSelector('#settings61')
        await p.fill('#settings61 [name=slug]', 'testgarden')
        await p.click('#settings61 button.primary')
        await p.waitForSelector('[data-pick=copy]')
        await p.screenshot({ path: 'tmp/61-member.png' })
        console.log('PASS admin SMS, member access and profile editor')
      }
      if (errors.length) process.exitCode = 1
      await p.close()
    }
  } finally {
    await browser.close()
    server.kill()
  }
})
