export function sourceInfo(input) {
  try {
    const u = new URL(input)
    if (
      !/^https?:$/.test(u.protocol) ||
      u.password ||
      u.username ||
      u.port ||
      !u.hostname.includes('.') ||
      u.href.length > 2048
    )
      return null
    const sites = {
      'mp.weixin.qq.com': '微信公众号',
      'zhihu.com': '知乎',
      'juejin.cn': '掘金',
      'csdn.net': 'CSDN',
      '51cto.com':'51CTO', 'cnblogs.com': '博客园',
      'jianshu.com': '简书',
      'segmentfault.com': '思否',
      'medium.com': 'Medium',
      'weixin.qq.com': '微信',
    }
    return {
      url: u.href,
      platform:
        Object.entries(sites).find(
          ([h]) => h === u.hostname || u.hostname.endsWith('.' + h),
        )?.[1] || u.hostname,
    }
  } catch {
    return null
  }
}
export function credit(a, esc) {
  const s = sourceInfo(a.sourceUrl)
  return s
    ? '<aside class="origin36"><span>转载自 <strong>' +
        esc(s.platform) +
        '</strong>' +
        (a.author ? ' · ' + esc(a.author) : '') +
        '</span><a href="' +
        esc(s.url) +
        '" target="_blank" rel="noopener noreferrer nofollow">阅读原文 ↗</a></aside>'
    : ''
}
