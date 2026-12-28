import { font, chars, logo } from './glyphs.js'
import { unzlibSync, zlibSync } from 'fflate'
const unpack = (s) =>
  unzlibSync(Uint8Array.from(atob(s), (c) => c.charCodeAt(0)))
const bytes = new TextEncoder()
const u32 = (n) => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]
function chunk(type, data) {
  const block = new Uint8Array(data.length + 12)
  block.set(u32(data.length))
  block.set(bytes.encode(type), 4)
  block.set(data, 8)
  let c = -1
  for (const x of block.subarray(4, -4)) {
    c ^= x
    for (let i = 0; i < 8; i++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0)
  }
  block.set(u32(~c), block.length - 4)
  return block
}
export function card(p) {
  const pixels = new Uint8Array(1201 * 630),
    atlas = unpack(font),
    mark = unpack(logo)
  const rect = (x, y, w, h, col) => {
    for (let j = y; j < y + h; j++)
      pixels.fill(col, j * 1201 + x + 1, j * 1201 + x + w + 1)
  }
  rect(0, 0, 1200, 14, 2)
  rect(76, 494, 1048, 2, 3)
  rect(1040, 76, 84, 84, 2)
  rect(1060, 96, 44, 44, 0)
  for (let i = 0; i < mark.length; i++)
    if (mark[i] > 90)
      pixels[(68 + Math.floor(i / 520)) * 1201 + 77 + (i % 520)] = 2
  function line(str, y, z, color) {
    let x = 76
    for (const ch of str) {
      const n = chars.indexOf(ch)
      if (n >= 0)
        for (let r = 0; r < 32; r++)
          for (let q = 0; q < 32; q++)
            if (
              atlas[(Math.floor(n / 32) * 32 + r) * 1024 + (n % 32) * 32 + q] >
              96
            )
              rect(x + q * z, y + r * z, z, z, color)
      x +=
        z *
        (ch === ' '
          ? 10
          : /[ilI1:.,]/.test(ch)
            ? 11
            : /[a-z0-9]/.test(ch)
              ? 18
              : /[A-Z]/.test(ch)
                ? 22
                : 30)
      if (x > 1050) break
    }
  }
  let title = p.settings.shareTitle || p.title
  if ([...title].some((c) => !chars.includes(c)))
    title = 'Eugene Space / ' + (p.path.split('/')[1] || 'Home')
  line(title.slice(0, 16), 269, 2, 1)
  line(title.slice(16, 32), 353, 2, 1)
  line('duyuanjin2009.site  /  ' + (p.path.split('/')[1] || 'home'), 536, 1, 2)
  const parts = [
    new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', [...u32(1200), ...u32(630), 8, 3, 0, 0, 0]),
    chunk('PLTE', [248, 247, 241, 24, 43, 42, 20, 116, 104, 191, 202, 195]),
    chunk('IDAT', zlibSync(pixels, { level: 1 })),
    chunk('IEND', []),
  ]
  return new Response(new Blob(parts), {
    headers: {
      'content-type': 'image/png',
      'cache-control': 'public,max-age=300',
    },
  })
}
