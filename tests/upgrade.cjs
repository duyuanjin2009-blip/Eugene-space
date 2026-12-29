const { chromium } = require('playwright'),
  fs = require('node:fs'),
  assert = require('node:assert/strict'),
  z = require('fflate')
;(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    args: [
      '--no-sandbox',
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
    ],
  })
  const errors = []
  const base = 'http://localhost:8888/'
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } }),
    v = await b.newPage({ viewport: { width: 390, height: 844 } })
  for (const page of [p, v]) {
    page.setDefaultTimeout(6500)
    page.on('pageerror', (e) => {
      errors.push(e.message)
      console.error(e.message)
    })
    page.on('console', (m) => {
      if (m.type() === 'error' && !m.text().includes('Failed to load resource'))
        console.log('console', m.text().slice(0, 150))
    })
    page.on('dialog', (d) => d.accept())
    await page.route('https://api.open-meteo.com/**', (r) =>
      r.fulfill({ json: { current: { temperature_2m: 12 } } }),
    )
    await page.goto(base)
    await page.waitForSelector('.home')
  }
  const go = async (page, k, s) => {
    await page.goto(base + '#' + k)
    await page.waitForSelector(s)
  }
  const api = (page, url, d) =>
    page.evaluate(
      async ([url, d]) => {
        const r = await fetch(
          '/api/' + url,
          d
            ? {
                method: 'POST',
                headers: { 'X-Space': '1', 'Content-Type': 'application/json' },
                body: JSON.stringify(d),
              }
            : {},
        )
        return [r.status, await r.json().catch(() => null)]
      },
      [url, d],
    )
  const ok = (label, cond = true) => {
    assert(cond, label)
    console.log('PASS', label)
  }
  const closed = () => p.waitForSelector('dialog[open]', { state: 'hidden' })
  const dash = async () => (await api(p, 'admin/dashboard'))[1]
  const save = async () => {
    await p.click('dialog [type=submit]')
    await closed()
  }
  try {
    const auth = (await api(p, 'auth'))[1]
    ok(
      'upgrade suite owner login',
      (
        await api(p, 'login', {
          code: auth.setup ? 'localtest' : undefined,
          password: 'another-pass-123',
        })
      )[0] === 200,
    )
    await api(p, 'admin/ai', {
      owner: true,
      guest: true,
      limit: 100,
      perVisitor: 100,
      omit: [],
      providers: [
        {
          base: 'https://mock.example.org/v1',
          key: 'test-key-only',
          model: 'mock',
        },
      ],
    })
    await go(p, 'admin/content', '.pubgrid')
    ok(
      'thirteen independent publishing destinations',
      (await p.locator('.pubgrid a').count()) === 13,
    )
    for (const k of [
      'works',
      'music',
      'photos',
      'blog',
      'links',
      'resources',
      'games',
    ]) {
      await p.click('.adminnav a[href="#admin/' + k + '"]')
      await p.waitForFunction(
        (k) =>
          document.querySelector('.adminnav .active')?.hash === '#admin/' + k,
        k,
      )
      await p.click('[data-act="edit:new"]')
      ok(
        'editor ' + k,
        (await p.inputValue('dialog [name=type]')) ===
          (k === 'resources' ? 'files' : k) &&
          (await p.locator('dialog select[name=type]').count()) === 0,
      )
      if (k === 'blog') {
        ok(
          'blog has no mixed media field',
          (await p.locator('dialog [name=mediaFile]').count()) === 0,
        )
        await p.fill('dialog [name=title]', 'PRIVATE-CANARY')
        await p.click('dialog .writer summary')
        await p.fill('dialog [name=excerpt]', '为星空节目写一篇日志')
        await p.click('dialog [data-ai=compose]')
        await p.click('dialog [data-ai=apply]')
        ok(
          'AI draft inserted only on apply',
          (await p.inputValue('dialog [name=body]')) === '本地测试回答',
        )
        await save()
      } else if (k === 'photos') {
        await p.setInputFiles('dialog [name=mediaFile]', [
          'public/media/board.webp',
          'public/media/alpine.webp',
        ])
        await p.fill('dialog [name=subtitle]', '双图测试')
        await save()
        ok(
          'two photos, two separate drafts',
          (await dash()).site.data.items.filter(
            (a) => a.draft && a.subtitle === '双图测试' && a.cover === a.url,
          ).length === 2,
        )
      } else {
        await p.click('dialog [data-act=close]')
        await closed()
      }
    }
    ok(
      'no draft metadata exposed',
      !JSON.stringify(await api(v, 'site')).includes('PRIVATE-CANARY'),
    )
    await go(p, 'admin/projects', '.adminnav a.active[href="#admin/projects"]')
    await p.click('[data-act="edit:new"]')
    await p.fill('#projectEdit [name=repo]', 'https://github.com/sample/App')
    await p.click('#pull')
    await p.waitForSelector('#repoPreview b')
    ok(
      'import selects stable release over beta',
      (await p.inputValue('#projectEdit [name=version]')) === 'v2.0',
    )
    ok(
      'README is rendered as text',
      (await p.locator('#repoPreview script').count()) === 0,
    )
    await p.fill('#projectEdit [name=platform]', 'Windows x64')
    await p.fill('#projectEdit [name=body]', '个人说明')
    await p.click('#pull')
    await p.waitForFunction(() => !document.querySelector('#pull').disabled)
    ok(
      'sync preserves manual fields',
      (await p.inputValue('#projectEdit [name=body]')) === '个人说明',
    )
    await save()
    ok(
      'project held in draft',
      !(await api(v, 'site'))[1].data.items.some((i) => i.type === 'projects'),
    )
    await p.click('[data-item="App"] [data-act^="publish"]')
    await p.waitForFunction(() =>
      document
        .querySelector('[data-item="App"]')
        ?.textContent.includes('已发布'),
    )
    await v.reload()
    await go(v, 'projects', '#projSearch')
    await v.fill('#projSearch', 'x64')
    await v.click('#projectList a')
    await v.waitForSelector('.asset')
    ok(
      'multi-platform release links',
      (await v.locator('.asset').count()) === 6 &&
        (await v.locator('.asset a[href$=".exe"]').count()) === 2,
    )
    ok(
      'visitor cannot initiate repository imports',
      (await api(v, 'admin/github', { repo: 'sample/App' }))[0] === 401,
    )
    ok(
      'invalid repository input rejected',
      (await api(p, 'admin/github', { repo: 'not-a-repo' }))[0] === 400,
    )
    ok(
      'missing repository handled',
      (await api(p, 'admin/github', { repo: 'missing/demo' }))[0] === 422,
    )
    await v.click('.project [data-act=ask]')
    await v.fill('.composer textarea', 'App 的版本？')
    await v.click('.composer button')
    await v.getByText('本地测试回答').waitFor()
    ok(
      'streamed answer cites current project',
      (await v.locator('.transcript a[href^="/projects/"],.transcript a[href^="#item/"]').count()) > 0,
    )
    await v.fill('.composer textarea', '255 转成十六进制')
    await v.click('.composer button')
    await v.getByText(/本机计算结果.*FF/).waitFor()
    ok('local deterministic conversion')
    await v.fill('.composer textarea', '二维码：Eugene Space')
    await v.click('.composer button')
    await v.waitForSelector('.transcript a[download="QR.png"]')
    ok('assistant generates downloadable QR locally')
    const empty = (await api(p, 'admin/github', { repo: 'sample/Empty' }))[1]
    ok(
      'repository without README or releases',
      empty.readme === '' && empty.releases.length === 0,
    )
    await v.click('[data-ai=clear]')
    ok(
      'AI conversation cleared',
      (await v.locator('.transcript article').count()) === 0,
    )
    await v.click('dialog [data-act=close]')
    ok(
      'AI simulation fallback',
      (
        await api(v, 'assist', { question: '模拟中断 游戏' })
      )[1].message.includes('站内检索'),
    )
    await go(p, 'admin/assistant', '#aiSettings form')
    await p.uncheck('#aiSettings [name=guest]')
    await p.click('#aiSettings form button[type=submit]')
    await p.waitForTimeout(220)
    ok(
      'guest AI switch enforced',
      (await api(v, 'assist', { question: '你好' }))[0] === 403,
    )
    await api(p, 'admin/ai', { owner: true, guest: true, omit: [], limit: 1 })
    ok(
      'daily cap switches to search',
      (await api(v, 'assist', { question: '项目' }))[1].message.includes(
        '额度',
      ),
    )
    await go(p, 'admin/status', '#monitor form')
    await p.click('#addNote')
    await p.fill('#bulletins [name=title]', '测试公告')
    await p.click('#addProbe')
    await p.fill('#extra [name=name]', '图标')
    await p.click('#monitor form button.primary')
    await p.waitForSelector('#monitor [role=status]:not(:empty)')
    ok(
      'status notice and extra monitor persisted',
      (await api(p, 'admin/status'))[1].notices[0].title === '测试公告',
    )
    ok(
      'status edit denied to guests',
      (await api(v, 'admin/status', {}))[0] === 401,
    )
    const zip = z.zipSync({
      'about.html': z.strToU8('wrong'),
      'dist/3d/index.html': z.strToU8(
        '<title>轨道场景</title><canvas></canvas><script src="load.js"></script>',
      ),
      'dist/3d/load.js': z.strToU8(
        'Promise.all([fetch("scene.gltf").then(r=>r.json()),fetch("tex.webp").then(r=>r.blob())]).then(([a,b])=>document.body.textContent=a.ok&&b.size&&document.querySelector("canvas").getContext("webgl")?"3d-ok":"failed")',
      ),
      'dist/3d/scene.gltf': z.strToU8('{"ok":true}'),
      'dist/3d/tex.webp': fs.readFileSync('public/media/board.webp'),
    })
    await go(p, 'admin/cinema', '[data-act=import]')
    await p.click('[data-act=import]')
    await p.setInputFiles('dialog [name=packageFile]', {
      name: 'Viewer.zip',
      mimeType: 'application/zip',
      buffer: Buffer.from(zip),
    })
    await p.waitForSelector('dialog [name=title]')
    ok(
      '3D nested index prioritized',
      (await p.inputValue('dialog [name=entry]')) === 'dist/3d/index.html',
    )
    await save()
    const film = (await dash()).site.data.items.find(
      (i) => i.title === '轨道场景',
    )
    ok(
      '3D preview is private',
      (await api(v, 'play/' + film.package + '/' + film.entry))[0] === 403,
    )
    const [trial] = await Promise.all([
      p.waitForEvent('popup'),
      p.click('[data-act^="trial:"]'),
    ])
    await trial.getByText('3d-ok').waitFor()
    ok(
      '3D standalone preview with glTF and texture fetch',
      (await trial.locator('iframe').count()) === 0,
    )
    await trial.close()
    await p.bringToFront()
    await p.click('[data-act^="publish:"]', { timeout: 20000 })
    await p.waitForFunction(() =>
      document
        .querySelector('[data-item="轨道场景"]')
        ?.textContent.includes('已发布'),
    )
    await v.reload()
    await go(v, 'cinema', '.cinemahero')
    const [screen] = await Promise.all([
      v.context().waitForEvent('page'),
      v.click('.cinemahero a.primary'),
    ])
    await screen.getByText('3d-ok').waitFor()
    ok(
      'phone standalone theater playback',
      (await screen.locator('iframe').count()) === 0,
    )
    await screen.close()
    await v.bringToFront()
    await v.goto(base + 'orbit.html')
    await v.locator('canvas').waitFor()
    ok(
      'built-in WebGL shader active',
      await v.locator('canvas').evaluate((c) => {
        const g = c.getContext('webgl')
        return !!g?.getParameter(g.CURRENT_PROGRAM) && g.getError() === 0
      }),
    )
    await go(v, 'home', '.home')

    const id = await p.evaluate(async () => {
      const { upload } = await import('/importer.js')
      return upload(new File(['0123456789'], '取件.bin'), {
        folder: '下载',
        access: 'code',
        pin: 'abcdef',
      })
    })
    await go(v, 'receive/' + id, '[data-form=receive]')
    await v.fill('[name=pin]', 'abcdef')
    const [dl] = await Promise.all([
      v.waitForEvent('download'),
      v.click('[data-form=receive] [type=submit]'),
    ])
    ok(
      'pickup native download bytes and filename',
      dl.suggestedFilename() === '取件.bin' &&
        fs.readFileSync(await dl.path(), 'utf8') === '0123456789',
    )
    for (const [range, status, body] of [
      ['bytes=3-6', 206, '3456'],
      ['bytes=-3', 206, '789'],
      ['bytes=7-', 206, '789'],
      ['bytes=22-', 416, ''],
    ]) {
      const res = await v.request.get(base + 'api/file/' + id, {
        headers: { Range: range },
      })
      ok(
        'range ' + range,
        res.status() === status && (await res.text()) === body,
      )
    }
    await go(p, 'admin/files', '.disk')
    await p.click('[data-drive=new]')
    await p.fill('dialog [name=folder]', '暂存')
    await save()
    ok('empty folder persisted', (await dash()).folders.includes('暂存'))
    await p.click('[data-drive="cat:flat"]')
    await p.check('#filelist input[value="' + id + '"]')
    await p.click('[data-drive=move]')
    await p.fill('dialog [name=folder]', '暂存')
    await save()
    const row = async () => (await dash()).files.find((f) => f.id === id)
    ok(
      'move keeps permissions',
      (await row()).access === 'code' && (await row()).folder === '暂存',
    )
    await p.check('#filelist input[value="' + id + '"]')
    await p.click('[data-drive=organize]')
    await p.fill('dialog [name=next0]', '保留.bin')
    await save()
    ok('organize preview applied', (await row()).name === '保留.bin')
    await p.click('[data-drive=undo]')
    await save()
    ok(
      'undo restores original metadata',
      (await row()).name === '取件.bin' && (await row()).folder === '暂存',
    )
    await api(p, 'admin/file', {
      id,
      name: '取件.bin',
      folder: '暂存',
      access: 'code',
      pin: 'fedcba',
    })
    ok(
      'changed code invalidates download ticket',
      (await api(v, 'file/' + id))[0] === 403,
    )
    await go(v, 'desk', '.mobile.os')
    await v.click('.osicons [data-os="open:files"]')
    await v.frameLocator('.oswindow iframe').locator('.disk').waitFor()
    ok(
      'phone desktop opens full width app',
      await v
        .locator('.oswindow')
        .evaluate((el) => el.offsetWidth === innerWidth),
    )
    await v.click('.oshome')
    ok(
      'phone desktop returns to icons',
      await v.locator('.oswindow').isHidden(),
    )
    await go(p, 'desk', '.computer.os')
    await p.click('.osicons [data-os="open:projects"]')
    await p.click('[data-os="left:projects"]')
    await p.click('.ospins [data-os="open:files"]')
    await p.click('[data-os="right:files"]')
    await p.waitForTimeout(380)
    ok(
      'desktop split windows',
      await p
        .locator('.oswindow')
        .evaluateAll(
          (w) =>
            w.length === 2 &&
            w[0].getBoundingClientRect().right <=
              w[1].getBoundingClientRect().left,
        ),
    )
    await p.click('[data-os="close:files"]')
    ok(
      'desktop independent close',
      (await p.locator('.oswindow').count()) === 1,
    )
    ok('upgrade suite no uncaught errors', !errors.length)
  } catch (e) {
    console.log('FAILED', e.stack)
    for (const page of [p, v])
      console.log(page.url(), (await page.innerText('body')).slice(-280))
    process.exitCode = 1
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(e)
  process.exit(1)
})
