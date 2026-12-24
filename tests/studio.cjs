const { chromium } = require('playwright'),
  assert = require('node:assert/strict')
;(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    args: ['--no-sandbox', '--disable-gpu'],
  })
  const base = 'http://localhost:8888/'
  const p = await browser.newPage(),
    v = await browser.newPage({ viewport: { width: 390, height: 844 } })
  const errors = []
  for (const page of [p, v]) {
    page.setDefaultTimeout(6500)
    page.on('pageerror', (e) => errors.push(e.message))
    await page.goto(base)
    await page.waitForSelector('.home')
  }
  const api = (page, k, d) =>
    page.evaluate(
      async ([k, d]) => {
        const r = await fetch(
          '/api/' + k,
          d
            ? {
                method: 'POST',
                headers: { 'X-Space': '1', 'Content-Type': 'application/json' },
                body: JSON.stringify(d),
              }
            : {},
        )
        return { status: r.status, data: await r.json().catch(() => null) }
      },
      [k, d],
    )
  const yes = (name, val = true) => {
    assert(val, name)
    console.log('PASS', name)
  }
  const go = async (k, sel) => {
    await p.goto(base + '#admin/' + k)
    await p.waitForSelector(sel)
  }
  const closed = () => p.waitForSelector('dialog[open]', { state: 'hidden' })
  const list = async () => (await api(p, 'admin/web')).data
  const screen = async (path) =>
    v.request.get(base + '__preview/' + path, { maxRedirects: 0 })
  try {
    const auth = (await api(p, 'auth')).data
    if (!auth.admin)
      yes(
        'studio login',
        (
          await api(p, 'login', {
            code: auth.setup ? 'localtest' : undefined,
            password: 'another-pass-123',
          })
        ).status === 200,
      )
    await go('content', '.pubgrid')
    await p.click('[data-act="quick:web"]')
    await p.waitForSelector('#webEditor')
    await p.fill('#webEditor [name=slug]', 'demo')
    await p.fill('#webEditor [name=title]', '测试站')
    await p.fill(
      '#webEditor textarea',
      '<!doctype html><title>Test</title><body>web-one</body>',
    )
    await p.click('[data-w=preview]')
    await p.waitForSelector('#webEditor [role=status] a')
    const pre = await p.getAttribute('#webEditor [role=status] a', 'href')
    yes(
      'unlisted package preview',
      (await (await screen(new URL(pre).pathname.slice(1))).text()).includes(
        'web-one',
      ),
    )
    await p.click('#webEditor [type=submit]')
    await closed()
    let doc = (await list())[0]
    yes(
      'private page hidden',
      (await screen('demo/')).status() === 404 &&
        !(await api(v, 'web')).data.length,
    )
    yes(
      'private author preview',
      (await screen('demo~' + doc.preview + '/')).status() === 200,
    )
    yes(
      'private package not on main',
      (
        await v.request.get(base + 'api/play/' + doc.pkg + '/index.html')
      ).status() === 404,
    )
    yes('unauthorized editor', (await api(v, 'admin/web')).status === 401)
    await p.click('[data-w="edit:0"]')
    await p.waitForFunction(() =>
      document.querySelector('#webEditor textarea')?.value.includes('web-one'),
    )
    await p.fill('#webEditor textarea', '<html>web-two</html>')
    await p.selectOption('#webEditor [name=mode]', 'public')
    await p.click('#webEditor [type=submit]')
    await closed()
    doc = (await list())[0]
    yes(
      'current version',
      doc.history.length === 1 &&
        (await (await screen('demo/')).text()).includes('web-two'),
    )
    await v.goto(base + '#web')
    await v.waitForSelector('.webcard')
    await v.click('[data-w="star:demo"]')
    yes(
      'visitor favorites',
      await v
        .locator('.webcard')
        .innerText()
        .then((t) => t.includes('已收藏')),
    )
    await v.click('[data-w="share:demo"]')
    await v.waitForSelector('canvas.qr-result')
    yes('share QR')
    await p.click('[data-w="history:0"]')
    p.once('dialog', (d) => d.accept())
    await p.click('[data-w="rollback:1"]')
    await closed()
    yes('rollback', (await (await screen('demo/')).text()).includes('web-one'))
    const save = async (attrs) => {
      const r = await api(p, 'admin/web', { ...(await list())[0], ...attrs })
      assert.equal(r.status, 200)
    }
    await save({ mode: 'password', password: '12345678' })
    yes(
      'password challenge',
      (await (await screen('demo/')).text()).includes('需要密码'),
    )
    const unlock = async (pw) =>
      v.request.post(base + '__preview/demo/', {
        headers: { Origin: 'https://pages.duyuanjin2009.site' },
        form: { password: pw },
        maxRedirects: 0,
      })
    yes('wrong password denied', (await unlock('0000')).status() === 403)
    const result = await unlock('12345678')
    yes('valid password', result.status() === 303)
    const unlocked = new URL(result.headers().location).pathname.slice(1)
    yes(
      'password capability',
      (await (await screen(unlocked)).text()).includes('web-one'),
    )
    await save({ mode: 'link' })
    yes(
      'unlisted mode',
      (await screen('demo/')).status() === 200 &&
        (await api(v, 'web')).data.length === 0,
    )
    await save({ mode: 'public', start: Date.now() + 50000 })
    yes('scheduled publish', (await screen('demo/')).status() === 404)
    await save({ start: 0, end: Date.now() - 1000 })
    yes('expired page', (await screen('demo/')).status() === 404)
    await save({ end: 0 })
    await p.click('#webAdmin [data-w=new]')
    await p.setInputFiles('#webEditor [name=package]', 'tmp/Game.zip')
    await p.waitForFunction(
      () =>
        document.querySelector('#webEditor [name=entry]')?.value ===
        'sample-hm/index.html',
    )
    yes('nested ZIP discovers entry')
    await p.fill('#webEditor [name=slug]', 'nested')
    await p.selectOption('#webEditor [name=mode]', 'public')
    await p.click('#webEditor [type=submit]')
    await closed()
    yes(
      'nested website redirect',
      (await screen('nested/'))
        .headers()
        .location.endsWith('/nested/sample-hm/index.html'),
    )
    yes(
      'relative script MIME',
      (await screen('nested/sample-hm/js/test.js'))
        .headers()
        ['content-type'].includes('javascript'),
    )
    const fs = require('node:fs')
    fs.mkdirSync('tmp/source/css', { recursive: true })
    fs.writeFileSync(
      'tmp/source/index.html',
      '<title>Folder</title><link rel=stylesheet href="css/hello.css">',
    )
    fs.writeFileSync('tmp/source/css/hello.css', 'body{color:teal}')
    fs.writeFileSync('tmp/source/.env', 'ignored')
    await p.click('#webAdmin [data-w=new]')
    await p.setInputFiles(
      '#webEditor [name=folder]',
      require('node:path').resolve('tmp/source'),
    )
    await p.waitForFunction(
      () =>
        document.querySelector('#webEditor [name=title]').value === 'Folder',
    )
    yes(
      'folder upload ignores .env',
      (await p.locator('#webEditor [name=path] option').count()) === 2,
    )
    await p.keyboard.press('Escape')
    await go('assistant', '#aiSettings form')
    await p.click('[data-ai=add]')
    await p.fill(
      '.provider:last-child [name=base]',
      'https://mock.example.org/v1',
    )
    await p.fill('.provider:last-child [name=key]', 'local-key-test-unique')
    await p.click('.provider:last-child [data-ai=models]')
    await p.waitForSelector('.provider:last-child datalist option', {
      state: 'attached',
    })
    await p.fill('.provider:last-child [name=model]', 'mock')
    await p.click('.provider:last-child [data-ai=probe]')
    await p.getByText('连接成功', { exact: true }).waitFor()
    await p.click('#aiSettings button[type=submit]')
    await p.waitForFunction(
      () =>
        document.querySelector('.provider:last-child [name=key]')?.value === '',
    )
    yes(
      'models and probe, masked secret',
      !JSON.stringify(await api(p, 'admin/ai')).includes(
        'local-key-test-unique',
      ),
    )
    const aiCfg = (await api(p, 'admin/ai')).data.settings
    const changed = structuredClone(aiCfg)
    changed.providers[0].base = 'https://new.example.org/v1'
    yes(
      'URL change requires separate key',
      (await api(p, 'admin/ai', changed)).status === 400,
    )
    yes(
      'key absent from backup',
      !JSON.stringify(await api(p, 'admin/backup')).includes(
        'local-key-test-unique',
      ),
    )
    await go('content', '.pubgrid')
    await p.click('[data-act="quick:photos"]')
    await p.setInputFiles('dialog [name=mediaFile]', 'public/media/board.webp')
    await p.click('#draftIt')
    await closed()
    const dashboard = async () => (await api(p, 'admin/dashboard')).data
    const photo = (await dashboard()).site.data.items.find(
      (x) => x.type === 'photos' && x.draft,
    )
    yes(
      'draft image private',
      (await v.request.get(base + photo.url.slice(1))).status() === 404,
    )
    await p.click('[data-act="publish:' + photo.id + '"]')
    await p.waitForTimeout(350)
    yes(
      'attached image available but unlisted',
      (await v.request.get(base + photo.url.slice(1))).status() === 200 &&
        !(await api(v, 'files')).data.some((x) => photo.url.includes(x.id)),
    )
    await p.click('[data-act="publish:' + photo.id + '"]')
    await p.waitForTimeout(350)
    yes(
      'unpublish revokes image',
      (await v.request.get(base + photo.url.slice(1))).status() === 404,
    )
    const file = await p.evaluate(async () => {
      const { upload } = await import('/importer.js')
      return upload(new File([new Uint8Array(17 * 1024 * 1024)], 'big.bin'), {
        folder: 'A/B',
        access: 'public',
      })
    })
    yes(
      'multipart download size',
      (await v.request.head(base + 'api/file/' + file)).headers()[
        'content-length'
      ] === String(17 * 1024 * 1024),
    )
    await go('files', '#disk, .disk')
    yes(
      'nested file hidden at root',
      (await p.locator('#filelist input[value="' + file + '"]').count()) === 0,
    )
    await p.click('#dirs [aria-label=A]')
    await p.click('#dirs [aria-label="A/B"]')
    await p.check('#filelist input[value="' + file + '"]')
    await p.click('[data-drive="view:grid"]')
    await p.selectOption('.disk select', 'name')
    yes(
      'selection after sort and grid',
      await p.isChecked('#filelist input[value="' + file + '"]'),
    )
    await p.click('[data-act="editfile:' + file + '"]')
    await p.click('[data-act="trashFile:' + file + '"]')
    await closed()
    yes(
      'trash blocks public access',
      (await v.request.get(base + 'api/file/' + file)).status() === 404,
    )
    await p.click('[data-drive="cat:trash"]')
    await p.click('[data-act="recoverFile:' + file + '"]')
    await p.waitForTimeout(240)
    yes(
      'restore access',
      (await v.request.head(base + 'api/file/' + file)).status() === 200,
    )
    for (const w of [320, 390, 768, 1440]) {
      await p.setViewportSize({ width: w, height: 850 })
      for (const [k, sel] of Object.entries({
        content: '.pubgrid',
        files: '.disk',
        assistant: '#aiSettings form',
        web: '#webAdmin [data-w=new]',
        appearance: '[name=desktop]',
      })) {
        await go(k, sel)
        if (k === 'web') {
          await p.click('#webAdmin [data-w=new]')
          await p.waitForSelector('#webEditor')
        }
        const dimensions = await p.evaluate(() => [
          document.body.scrollWidth,
          innerWidth,
          ...Array.from(
            document.querySelectorAll('dialog[open],.sheetbody'),
            (x) => x.scrollWidth - x.clientWidth,
          ),
        ])
        yes(
          w + ' admin ' + k + ' layout ' + dimensions,
          dimensions[0] <= w + 1 && dimensions.slice(2).every((n) => n < 3),
        )
        if (process.env.CAPTURE && [390, 1440].includes(w)) {
          if (k === 'files') await p.click('[data-drive="cat:flat"]')
          await p.waitForTimeout(400)
          await p.screenshot({ path: 'tmp/' + k + w + '.png' })
        }
        if (k === 'web') await p.keyboard.press('Escape')
      }
    }
    await p.setViewportSize({ width: 390, height: 844 })
    await go('files', '.disk')
    await p.click('.adminBottom [data-drive=transfers]')
    await p.waitForSelector('#transferList')
    yes('mobile transfer shortcut')
    await p.keyboard.press('Escape')
    await p.click('.adminBottom [data-drive="cat:trash"]')
    yes(
      'mobile trash shortcut',
      await p
        .locator('#trail')
        .innerText()
        .then((t) => t.includes('回收站')),
    )
    await p.click('.adminBottom [data-drive="cat:all"]')
    await p.click('.floatUpload')
    await p.waitForSelector('input[name=files]', { state: 'attached' })
    yes('mobile floating upload shortcut')
    await p.keyboard.press('Escape')
    yes('no browser errors ' + errors.join('|'), !errors.length)
  } catch (e) {
    console.error(
      'FAILED',
      e.stack,
      (await p.innerText('body')).slice(-380),
      errors,
    )
    process.exitCode = 1
  } finally {
    await browser.close()
  }
})()
