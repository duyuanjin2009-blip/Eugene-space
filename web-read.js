// Only fetch public web URLs. Do not forward cookies, credentials or request headers.
export function web(input, base) {
  const u = new URL(input, base)
  if (
    !/^https?:$/.test(u.protocol) ||
    u.port ||
    u.username ||
    u.password ||
    u.href.length > 2048 ||
    !/^(?:[a-z0-9][a-z0-9-]*\.)+[a-z][a-z0-9-]+$/i.test(u.hostname) ||
    /(?:^|\.)(localhost|local|internal|home|lan|test|invalid|onion|arpa|nip\.io|sslip\.io|localtest\.me)$/i.test(
      u.hostname,
    )
  )
    throw Error('请使用公开的 HTTP 或 HTTPS 网址')
  u.hash = ''
  return u
}
function absolute(value, base) {
  try {
    return value ? web(decode(value), base).href : ''
  } catch {
    return ''
  }
}
async function download(input, image = false) {
  const abort = new AbortController(),
    timer = setTimeout(() => abort.abort(), 9000)
  try {
    let url = web(input)
    for (let hop = 0; hop < 4; hop++) {
      const res = await fetch(url.href, {
        redirect: 'manual',
        signal: abort.signal,
        headers: {
          Accept: image ? 'image/*' : 'text/html,application/xhtml+xml',
          'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.7',
        },
      })
      if (
        [301, 302, 303, 307, 308].includes(res.status) &&
        res.headers.get('location')
      ) {
        await res.body?.cancel()
        url = web(res.headers.get('location'), url)
        continue
      }
      const limit = image ? 1048576 : 3145728
      if (
        !res.ok ||
        !res.body ||
        Number(res.headers.get('content-length')) > limit ||
        (!image &&
          !/text\/html|application\/xhtml/i.test(
            res.headers.get('content-type') || '',
          ))
      ) {
        await res.body?.cancel()
        throw Error(
          !res.ok ? '原站返回 HTTP ' + res.status : '文件过大或页面格式不支持',
        )
      }
      const reader = res.body.getReader(),
        chunks = []
      let n = 0
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        n += value.length
        if (n > limit) {
          await reader.cancel()
          throw Error('文件超过读取上限')
        }
        chunks.push(value)
      }
      const bytes = new Uint8Array(n)
      let off = 0
      for (const c of chunks) {
        bytes.set(c, off)
        off += c.length
      }
      return { bytes, url }
    }
    throw Error('跳转次数过多')
  } finally {
    clearTimeout(timer)
  }
}
const decode = (s) =>
  String(s || '').replace(
    /&(amp|lt|gt|quot|apos|nbsp|#\d+|#x[\da-f]+);/gi,
    (m, k) => {
      if (k[0] !== '#')
        return { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }[
          k.toLowerCase()
        ]
      const n = Number(k.slice(1).replace(/^x/i, '0x'))
      return n > 0 && n <= 1114111 ? String.fromCodePoint(n) : ''
    },
  )
const tidy = (s, n = 120) => decode(s).replace(/\s+/g, ' ').trim().slice(0, n)
const md = (s) => decode(s).replace(/([\\<>*_~\[\]#!|$\x60:])/g, '\\$1')
export async function inspect(input, article = false, images = false) {
  const { bytes, url } = await download(input)
  const meta = Object.create(null),
    fields = {},
    r = new HTMLRewriter()
  let reciprocal = false,
    icon = '',
    apple = ''
  r.on('meta', {
    element(e) {
      const k = (
        e.getAttribute('property') ||
        e.getAttribute('name') ||
        e.getAttribute('itemprop') ||
        ''
      ).toLowerCase()
      meta[k] ||= e.getAttribute('content') || ''
    },
  })
    .on('link', {
      element(e) {
        const rel = (e.getAttribute('rel') || '').toLowerCase(),
          href = absolute(e.getAttribute('href'), url)
        if (/\bapple-touch-icon/.test(rel)) apple ||= href
        else if (
          rel.split(/\s+/).includes('icon') &&
          href &&
          (!icon || /\.svg/i.test(icon))
        )
          icon = href
      },
    })
    .on('a[href]', {
      element(e) {
        if (
          /^https?:\/\/(?:www\.)?duyuanjin2009\.site\//i.test(
            absolute(e.getAttribute('href'), url),
          )
        )
          reciprocal = true
      },
    })
  for (const [key, selectors] of Object.entries({
    title: ['title'],
    ...(article
      ? {
          headline: ['#activity-name', '.Post-Title', '.article-title', 'h1'],
          writer: [
            '#js_name',
            '.AuthorInfo-name',
            '.author-name',
            '[rel="author"]',
            '[itemprop="author"]',
          ],
        }
      : {}),
  })) {
    for (const sel of selectors) {
      let text = '',
        done = false
      r.on(sel, {
        text(t) {
          if (!done && text.length < 600) text += t.text
        },
        element(e) {
          if (
            e.canHaveContent !== false &&
            !['img', 'br', 'input', 'meta', 'hr', 'link'].includes(e.tagName)
          )
            e.onEndTag(() => {
              done = true
              if (!fields[key] && text.trim()) fields[key] = text
            })
        },
      })
    }
  }
  const candidates = []
  if (article) {
    let skip = 0,
      pre = 0
    for (const sel of [
      'script',
      'style',
      'template',
      'noscript',
      'nav',
      'footer',
      'aside',
      'button',
      'form',
      'iframe',
      'svg',
      '[hidden]',
      '.comments',
      '.comment-list',
      '.recommend-box',
      '.author-info-block',
      '.RichContent-actions',
      '.article-suspended-panel',
      '#js_bottom_ad_area','#js_ad_area','#js_pc_qr_code','#js_tags_preview_toast','#js_profile_qrcode','#js_share_content','#js_read_area3','#js_like_profile_bar','.rich_media_tool','.rich_media_area_extra','.rich_media_extra','.article-bottom','.recommend-box','.recommend-list','.RichContent-actions','.ContentItem-actions','.Post-SideActions','.article-end','.article-footer','.advertisement','.ad-container','.related-posts','.blog_extension_box','.reward-box','.follow-wechat','.comment-box','mp-ad','mp-common-profile','mp-common-ad','[data-ad-slot]',
      '.copy-code-btn',
      '.hljs-ln-numbers',
      '.reward_area',
    ]) {
      r.on(sel, {
        element(e) {
          if (
            e.canHaveContent !== false &&
            !['img', 'br', 'input', 'meta', 'hr', 'link'].includes(e.tagName)
          ) {
            skip++
            e.onEndTag(() => {
              skip--
            })
          }
        },
      })
    }
    const selectors = [
      '#js_content',
      '.Post-RichTextContainer',
      '.RichText.ztext',
      '.article-content',
      '#content_views',
      '#cnblogs_post_body', '.postBody', '.show-content', '.article-detail', '#article-content', '.article_details', '.article-detail-content',
      '.markdown-body',
      '[itemprop="articleBody"]',
      '.entry-content',
      '.post-content',
      'article',
      'main',
    ]
    const active = new Set()
    for (const [priority, sel] of selectors.entries()) {
      let current = null,
        depth = 0
      r.on(sel, {
        element(e) {
          if (skip || e.canHaveContent === false || candidates.length > 100)
            return
          if (!depth++) {
            current = { priority, out: '', pending: '' }
            candidates.push(current)
            active.add(current)
          }
          const c = current
          e.onEndTag(() => {
            if (!--depth) {
              flush(c)
              active.delete(c)
            }
          })
        },
        text(t) {
          if (!skip && active.has(current) && current.out.length < 180000) {
            current.pending += t.text
            if (t.lastInTextNode) flush(current)
          }
        },
      })
    }
    function flush(c) {
      if (!c.pending) return
      c.out += pre
        ? decode(c.pending).replace(/\x60{3}/g, '\x60\x60\u200b\x60')
        : md(c.pending).replace(/\s+/g, ' ')
      c.pending = ''
    }
    function put(s) {
      if (!skip)
        for (const c of active)
          if (c.out.length < 180000) {
            flush(c)
            c.out += s
          }
    }
    for (const tag of [
      'p',
      'div',
      'section',
      'br',
      'li',
      'blockquote',
      'h1',
      'h2',
      'h3',
      'h4',
      'h5',
      'h6',
      'pre',
      'tr',
      'td',
      'img',
    ]) {
      r.on(tag, {
        element(e) {
          if (skip || !active.size) return
          if (tag === 'img') {
            const src = absolute(
              e.getAttribute('data-src') ||
                e.getAttribute('data-original') ||
                e.getAttribute('src'),
              url,
            )
            if (images && src.startsWith('https:'))
              put(
                '\n\n![' +
                  md(tidy(e.getAttribute('alt'), 70)) +
                  '](<' +
                  src +
                  '>)\n\n',
              )
            return
          }
          if (pre) {
            if (tag === 'br') put('\n')
            return
          }
          const marker =
            tag === 'li'
              ? '\n- '
              : tag === 'blockquote'
                ? '\n\n> '
                : tag[0] === 'h'
                  ? '\n\n' + '#'.repeat(+tag[1]) + ' '
                  : tag === 'pre'
                    ? '\n\n\x60\x60\x60\n'
                    : tag === 'td'
                      ? '  '
                      : tag === 'br'
                        ? '\n'
                        : '\n\n'
          put(marker)
          if (tag === 'pre') pre++
          if (
            e.canHaveContent !== false &&
            !['img', 'br', 'input', 'meta', 'hr', 'link'].includes(e.tagName)
          )
            e.onEndTag(() => {
              if (tag === 'pre') {
                pre--
                put('\n\x60\x60\x60\n\n')
              } else if (!['td', 'li'].includes(tag)) put('\n\n')
            })
        },
      })
    }
  }
  await r
    .transform(
      new Response(bytes, {
        headers: { 'Content-Type': 'text/html;charset=UTF-8' },
      }),
    )
    .arrayBuffer()
  const title = tidy(fields.headline || meta['og:title'] || fields.title),
    description = tidy(meta.description || meta['og:description'], 240)
  if (
    /安全验证|环境异常|访问验证|访问异常|人机验证|访问受限|Just a moment|验证码|登录后查看|captcha/i.test(
      title,
    ) ||
    /\/(?:login|signin|wappoc_appmsgcaptcha)\b/.test(url.pathname)
  )
    throw Error('原站要求登录或验证')
  const base = {
    url: url.href,
    name: tidy(meta['og:site_name'] || title || url.hostname, 60),
    description,
    icon: icon || apple || url.origin + '/favicon.ico',
    cover: absolute(meta['og:image'] || meta['twitter:image'], url),
    color: /^#[\da-f]{6}$/i.test(meta['theme-color'])
      ? meta['theme-color']
      : '',
    reciprocal,
  }
  if (!article) return base
  let body =
    candidates
      .sort((a, b) => a.priority - b.priority || b.out.length - a.out.length)
      .map((c) => c.out.replace(/[ \t]*\n(?:[ \t]*\n)+/g, '\n\n').trim())
      .find((s) => s.length >= 50) || ''
  if (
    !body ||
    body.length > 140000 ||
    /登录后(?:可|才能)?(?:继续)?(?:阅读|查看)|付费(?:后|解锁)|购买后(?:可)?阅读|剩余内容需|展开阅读全文|访问过于频繁|完成验证后/.test(
      body,
    )
  )
    throw Error(
      body.length > 140000
        ? '文章过长，请分段整理'
        : '没有读到完整公开正文，可能需要登录、验证或动态加载',
    )
  if (title && body.startsWith('# ' + md(title) + '\n'))
    body = body.slice(md(title).length + 2).trim()
  return {
    url: url.href,
    title,
    body,
    description,
    author: tidy(
      fields.writer ||
        meta.author ||
        meta['article:author'] ||
        meta['og:article:author'],
      80,
    ),
  }
}
export async function imageData(input) {
  let bytes
  if (input.startsWith('data:image/') && input.includes(';base64,'))
    bytes = Uint8Array.from(atob(input.split(',')[1]), (c) => c.charCodeAt(0))
  else bytes = (await download(input, true)).bytes
  const h = Array.from(bytes.slice(0, 12), (v) =>
    v.toString(16).padStart(2, '0'),
  ).join('')
  const type = h.startsWith('89504e470d0a1a0a')
    ? 'png'
    : h.startsWith('ffd8ff')
      ? 'jpeg'
      : /^52494646.{8}57454250/.test(h)
        ? 'webp'
        : h.startsWith('00000100')
          ? 'x-icon'
          : h.startsWith('47494638')
            ? 'gif'
            : ''
  if (!type || bytes.length > 1048576 || bytes.length < 16)
    throw Error('请使用 1 MB 内的 PNG、ICO、WebP、JPG 或 GIF')
  const id = Array.from(
    new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
    (v) => v.toString(16).padStart(2, '0'),
  ).join('')
  return { id, bytes, type: 'image/' + type }
}
