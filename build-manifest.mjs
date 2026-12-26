import { readdirSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
const files = [
  ...readdirSync('.').filter(
    (n) => n.endsWith('.js') && !['authlib.js', 'manifest.js'].includes(n),
  ),
  'package.json',
  'package-lock.json',
  ...execFileSync(
    'git',
    ['ls-files', '--cached', '--others', '--exclude-standard', 'public'],
    { encoding: 'utf8' },
  )
    .trim()
    .split('\n'),
].sort()
const hashes = execFileSync('git', ['hash-object', ...files], {
  encoding: 'utf8',
})
  .trim()
  .split('\n')
writeFileSync(
  'manifest.js',
  'export const manifest=' +
    JSON.stringify(
      Object.fromEntries(files.map((f, i) => [f, hashes[i]])),
      null,
      2,
    ) +
    '\n',
)
