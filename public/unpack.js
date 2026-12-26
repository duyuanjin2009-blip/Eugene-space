import { excludedPath } from './package-rules.js'
const table = Uint32Array.from({ length: 256 }, (_, x) => {
  for (let i = 0; i < 8; i++) x = x & 1 ? 0xedb88320 ^ (x >>> 1) : x >>> 1
  return x
})
function assert(ok, msg = 'ZIP 目录损坏，请重新压缩') {
  if (!ok) throw Error(msg)
}
async function unpack(file) {
  const view = async (start, len) =>
    new DataView(await file.slice(start, start + len).arrayBuffer())
  const tail = await view(Math.max(0, file.size - 65557), 65557)
  let i = tail.byteLength - 22
  while (
    i >= 0 &&
    (tail.getUint32(i, true) !== 0x06054b50 ||
      i + 22 + tail.getUint16(i + 20, true) !== tail.byteLength)
  )
    i--
  assert(i >= 0)
  const total = tail.getUint16(i + 10, true),
    size = tail.getUint32(i + 12, true),
    offset = tail.getUint32(i + 16, true)
  assert(
    total !== 65535 && offset !== 0xffffffff,
    '请使用普通 ZIP，暂不支持 ZIP64',
  )
  assert(
    size <= 16000000 && total <= 25000 && offset + size <= file.size,
    '压缩包目录过大或不完整',
  )
  const dir = await view(offset, size),
    list = [],
    seen = new Set(),
    skipped = []
  let p = 0,
    sum = 0
  for (let n = 0; n < total; n++) {
    assert(dir.getUint32(p, true) === 0x02014b50)
    const u16 = (k) => dir.getUint16(p + k, true),
      u32 = (k) => dir.getUint32(p + k, true)
    const bytes = new Uint8Array(dir.buffer, p + 46, u16(28))
    let name
    try {
      name = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
    } catch {
      name = new TextDecoder('gb18030').decode(bytes)
    }
    const row = {
      name,
      mode: u16(10),
      crc: u32(16),
      packed: u32(20),
      length: u32(24),
      start: u32(42),
      encrypted: u16(8) & 1,
    }
    p += 46 + u16(28) + u16(30) + u16(32)
    assert(
      !name.includes('\\') &&
        !name.startsWith('/') &&
        !name.split('/').includes('..') &&
        name.length <= 400,
      '压缩包路径不安全',
    )
    if (excludedPath(name)) {
      if (!name.endsWith('/')) skipped.push(name)
      continue
    }
    assert(!row.encrypted, '不支持加密 ZIP，请先解密')
    assert([0, 8].includes(row.mode), '请使用标准 ZIP（存储或 Deflate）')
    assert(!seen.has(name), '重复路径：' + name)
    seen.add(name)
    assert(row.length <= 200000000, '单个资源超过 200 MB：' + name)
    sum += row.length
    assert(
      sum <= 500000000 && list.length < 5000,
      '解压后最多 500 MB、5000 个文件',
    )
    list.push(row)
  }
  const map = new Map()
  let index = 0
  for (const r of list) {
    const h = await view(r.start, 30)
    assert(h.getUint32(0, true) === 0x04034b50)
    const start = r.start + 30 + h.getUint16(26, true) + h.getUint16(28, true)
    assert(start + r.packed <= offset)
    const slice = file.slice(start, start + r.packed)
    let stream = slice.stream()
    if (r.mode === 8) {
      try {
        stream = stream.pipeThrough(new DecompressionStream('deflate-raw'))
      } catch {
        throw Error('浏览器缺少 ZIP 解压能力，请使用新版浏览器')
      }
    }
    const reader = stream.getReader(),
      parts = []
    let length = 0,
      crc = -1
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      length += value.length
      if (length > r.length) {
        await reader.cancel()
        throw Error('解压体积异常')
      }
      for (let j = 0; j < value.length; j++)
        crc = table[(crc ^ value[j]) & 255] ^ (crc >>> 8)
      if (r.mode) parts.push(value)
    }
    assert(
      length === r.length && (crc ^ -1) >>> 0 === r.crc,
      '文件校验失败：' + r.name,
    )
    map.set(r.name, r.mode ? new Blob(parts) : slice)
    if (++index % 25 === 0 || index === list.length)
      postMessage({ status: '正在校验 ' + index + ' / ' + list.length })
  }
  postMessage({
    map,
    skipped: skipped.slice(0, 12),
    skippedCount: skipped.length,
  })
}
onmessage = (e) =>
  unpack(e.data).catch((err) => postMessage({ error: err.message }))
