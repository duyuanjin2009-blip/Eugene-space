import { execFileSync as exec } from 'node:child_process'
import { writeFileSync, readFileSync } from 'node:fs'
import { deflateSync } from 'node:zlib'
const chars = [
  ...new Set(
    Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('') +
      '·' +
      (process.argv[2] || '') +
      ['public/paths.js', 'public/tool-list.js', 'discover.js']
        .map((p) => readFileSync(p, 'utf8'))
        .join('')
        .match(/[\u4e00-\u9fff]/g)
        .join(''),
  ),
]
const svg =
  '<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="' +
  Math.ceil(chars.length / 32) * 32 +
  '">' +
  chars
    .map(
      (c, i) =>
        '<text font-family="Noto Sans CJK SC" font-weight="bold" font-size="27" x="' +
        ((i % 32) * 32 + 1) +
        '" y="' +
        (Math.floor(i / 32) * 32 + 26) +
        '">&#' +
        c.codePointAt(0) +
        ';</text>',
    )
    .join('') +
  '</svg>'
const png = exec(
  'inkscape',
  ['--pipe', '--export-type=png', '--export-filename=-'],
  { input: svg },
)
const encode = (b) => deflateSync(b).toString('base64')
const mask = (file, input) =>
  encode(
    exec('convert', [file, '-alpha', 'extract', '-depth', '8', 'gray:-'], {
      input,
    }),
  )
writeFileSync(
  'glyphs.js',
  'export const chars=' +
    JSON.stringify(chars.join('')) +
    ',font="' +
    mask('png:-', png) +
    '",logo="' +
    mask('public/mail-signature.png') +
    '"\n',
)
