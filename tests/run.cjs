const fs = require('node:fs'),
  z = require('fflate'),
  { spawn, spawnSync } = require('node:child_process')
fs.mkdirSync('tmp', { recursive: true })
fs.writeFileSync(
  'tmp/Game.zip',
  z.zipSync({
    'sample-hm/index.html': z.strToU8(
      '<title>飞越测试</title><meta name=description content=好玩的游戏><script defer src=js/test.js></script><div id=test>OK</div>',
    ),
    'sample-hm/js/test.js': z.strToU8(
      'document.querySelector("#test").textContent="zip-success"',
    ),
    'sample-hm/poster.webp': fs.readFileSync('public/media/board.webp'),
    'sample-hm/manifest.json': z.strToU8(JSON.stringify({ version: '3.42' })),
  }),
)
fs.writeFileSync(
  'tmp/Missing.zip',
  z.zipSync({ 'readme.txt': z.strToU8('none') }),
)
fs.writeFileSync(
  'tmp/Auto.html',
  '<title>Auto HTML</title><meta name=version content=1.6><img src="unknown.png"><script>document.body.innerHTML="single-success"</script>',
)
const server = spawn(process.execPath, ['tests/server.mjs'], {
  stdio: ['ignore', 'pipe', 'inherit'],
})
server.on('error', (e) => {
  throw e
})
server.on('exit', (code) => {
  if (code) process.exitCode = 1
})
server.stdout.once('data', () => {
  try {
    for (const script of process.argv.includes('--edition') ? ['edition'] : process.argv.includes('--floors') ? ['floors'] : process.argv.includes('--pace') ? ['pace'] : process.argv.includes('--welcome') ? ['welcome'] : process.argv.includes('--gallery') ? ['gallery'] : process.argv.includes('--layout') ? ['layout'] : process.argv.includes('--community') ? ['community'] : process.argv.includes('--v3') ? ['intro','v3'] : process.argv.includes('--release')
      ? ['release']
      : process.env.UPGRADE_ONLY
        ? ['upgrade']
        : [
            'matrix',
            'integration',
            'upgrade',
            'studio',
            'reliability',
            'regressions',
          ]) {
      const run = spawnSync(process.execPath, ['tests/' + script + '.cjs'], {
        stdio: 'inherit',
      })
      if (run.status !== 0) process.exitCode = 1
    }
  } finally {
    server.kill()
  }
})
