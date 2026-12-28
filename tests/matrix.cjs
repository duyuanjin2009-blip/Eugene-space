const { chromium } = require('playwright'),
  fs = require('node:fs')
;(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    args: ['--no-sandbox', '--disable-gpu'],
  })
  const p = await b.newPage()
  p.on('pageerror', (e) => console.log('ERROR', e.message))
  await p.route('https://api.open-meteo.com/**', (r) =>
    r.fulfill({ json: { current: { temperature_2m: 12 } } }),
  )
  await p.goto('http://localhost:8888/')
  await p.waitForSelector('.home')
  await p.waitForSelector('#launch',{state:'detached'})
  await p.evaluate(async () => {
    const u = await import('/ui.js')
    window.s = u.S
    s.c = u.merge()
    s.page = 'home'
    window.render = (await import('/home.js')).home
  })
  let count = 0
  for (let [width, height] of [
    [320, 568],
    [360, 800],
    [390, 844],
    [430, 932],
    [600, 860],
    [768, 1024],
    [1024, 768],
    [1280, 720],
    [1440, 900],
    [1586, 992],
    [1920, 1080],
  ]) {
    await p.setViewportSize({ width, height })
    for (let mode of ['B1', 'B2', 'B3', 'M'])
      for (let theme of ['dark', 'day']) {
        const issues = await p.evaluate(
          async ([mode, theme]) => {
            localStorage.esTheme = theme
            s.apply()
            render(mode)
            document.querySelector('#app').scrollIntoView({behavior:'instant'})
            await document.fonts.ready
            await new Promise((ok) =>
              requestAnimationFrame(() => requestAnimationFrame(ok)),
            )
            const issues = []
            if (document.documentElement.scrollWidth > innerWidth + 1)
              issues.push('overflow ' + document.documentElement.scrollWidth)
            if (!document.querySelector('.' + mode)) issues.push('mode')
            for (const el of document.querySelectorAll(
              '#app a,#app button, .track,.pcaption strong',
            )) {
              const r = el.getBoundingClientRect()
              if (!r.width || !r.height || el.closest('.previewbar')) continue
              if (r.left < -1 || r.right > innerWidth + 1)
                issues.push('edge ' + el.textContent)
              if (
                el.matches('.track,.pcaption strong') &&
                el.scrollWidth > el.clientWidth + 2
              )
                issues.push('clip ' + el.textContent)
              if (el.matches('a, button')) {
                el.scrollIntoView({ block: 'center' })
                const t = el.getBoundingClientRect()
                const hit = document.elementFromPoint(
                  t.x + t.width / 2,
                  t.y + t.height / 2,
                )
                if (!el.contains(hit))
                  issues.push([
                    el.getAttribute('aria-label') || el.textContent,
                    hit?.className?.baseVal || hit?.tagName || 'none',
                  ])
              }
            }
            scrollTo(0, 0)
            return issues
          },
          [mode, theme],
        )
        if (issues.length)
          console.log('ISSUE', width, mode, theme, JSON.stringify(issues))
        else count++
      }
  }
  console.log('LAYOUT PASS', count, '/88')
  if (count !== 88) process.exitCode = 1
  await b.close()
})().catch((e) => {
  console.log(e)
  process.exit(1)
})
