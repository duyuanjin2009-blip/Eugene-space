import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
const labels = new Set([
  '建站至今',
  '累计访问',
  '今日',
  '天',
  '分钟',
  '服务器',
  '本地时间',
  '参加活动，有惊喜！',
  '累计访问 {0} · 今日 {1}',
  '{0} 分钟',
  '{0} 人',
  '第 {0} 页',
  '{0} 次',
  '{0} 天',
  '{0} 条',
  '显示更多',
  '点击查看详情',
])
for (const path of readdirSync('public').sort()) {
  if (
    !path.endsWith('.js') ||
    /^(terms6|locale6|frame-clock|package-rules)/.test(path)
  )
    continue
  const s = readFileSync('public/' + path, 'utf8')
  for (const str of s.split(/[\n"'\x60<>|$\{\}]/)) {
    const t = str.trim()
    if (
      t.length > 145 ||
      !/[\u3400-\u9fff]/.test(t) ||
      /[=\\@;\[\]]|https?:|^\/\//.test(t)
    )
      continue
    labels.add(t)
  }
}
writeFileSync(
  'public/terms6.js',
  '// Generated with node collect-terms6.mjs from public interface labels.\nexport const terms = new Set(' +
    JSON.stringify([...labels].sort()) +
    ')\n',
)
