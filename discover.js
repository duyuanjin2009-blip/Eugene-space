import {credit} from './public/origin.js'
import {bot as recordBot} from './visits.js'
import { sections, cleanPath, brandedTitle } from './public/paths.js'
import { kitTools } from './public/tool-list.js'
import { safe as esc } from './public/letter.js'
import { visible } from './extensions.js'
import { card } from './social.js'
import { shell, headers } from './shell35.js'
export const origin = 'https://duyuanjin2009.site'
const plain = (t) =>
  String(t || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
function modified(time){
  const t = typeof time==='string' && /^\d+$/.test(time) ? Number(time) : time
  const ms = new Date(t).getTime()
  return ms > 946684800000 && ms<=Date.now()?new Date(ms).toISOString():undefined
}
export function pages(site, c) {
  const out = [],
    shown = (k) => !site.hidden?.includes(k)
  function add(k, title, desc, item = {}, body = '') {
    const path = cleanPath(k, item)
    if (!path) return
    const a = c.pages?.[path] || {}
    const kind = item.type==='games'?'在线游戏':item.type==='blog'?'博客文章':''
    const name = brandedTitle(plain(a.title || title).slice(0, 104)),
      summary = plain(a.desc || (kind ? [title,kind,desc||plain(body).slice(0,150),item.version].filter(Boolean).join(' · ') : desc || body || title)).slice(0, 240)
    out.push({
      path,
      k,
      title: name,
      desc: summary.includes('杜源锦')?summary:'杜源锦 · '+summary,
      body: plain(body).slice(0, 64000),
      kind, modified:modified(item.updated),
      alt: a.alt || name,
      cover: item.cover || '',
      updated: item.updated || 0,
      sourceUrl:item.sourceUrl,author:item.author,
      settings: a,
      index: a.index !== false && !site.maintenance,
      map: a.map !== false,
      ai: a.ai !== false,
    })
  }
  for (const [k, name] of Object.entries(sections))
    if (k === 'home' || shown(k)) {
      const home = k === 'home'
      add(
        k,
        home ? '杜源锦 · Eugene Du | Eugene Space' : name + ' · Eugene Du',
        home
          ? '杜源锦的个人空间，分享开源项目、智能硬件、原创小游戏、博客与在线工具。'
          : k === 'about'
            ? site.bio
            : '浏览 Eugene Du 的' + name + '与最新内容。',
        {},
        home || k === 'about' ? site.bio : '',
      )
    }
  for (const a of site.items || [])
    if (
      visible(a, Date.now()) &&
      shown(a.type) &&
      !a.private && !a.trash && !a.password &&
      a.id &&
      a.title &&
      /^[\w-]+$/.test(a.id)
    )
      add('item/' + a.id, a.title, a.subtitle, a, a.body || a.github?.repo)
  if (shown('tools') && shown('kits'))
    for (const [id, name, desc] of kitTools)
      add('kits/' + id, name + ' · 在线工具', desc)
  return out
}
export const read = async (env, id) =>
  JSON.parse(
    (
      await env.DB.prepare('SELECT data FROM config WHERE id=?')
        .bind(id)
        .first()
    )?.data || '{}',
  )
export const put = (env, id, data) =>
  env.DB.prepare(
    'INSERT INTO config(id,data) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data,rev=rev+1',
  )
    .bind(id, JSON.stringify(data))
    .run()
const agents = [
  'GPTBot',
  'OAI-SearchBot',
  'ChatGPT-User',
  'ClaudeBot',
  'Claude-SearchBot',
  'Claude-User',
  'Google-Extended',
  'PerplexityBot',
  'CCBot',
  'Bytespider',
]
export async function discover(req, env, ctx) {
  const url = new URL(req.url),
    path = url.pathname,
    txt = (s, type = 'text/plain', status = 200, extra = {}) =>
      new Response(s, {
        status,
        headers: {
          'content-type': type + '; charset=utf-8',
          'cache-control': 'no-store',
          ...extra,
        },
      })
  if (!['GET', 'HEAD'].includes(req.method))
    return txt('Method not allowed', 'text/plain', 405)
  const [site, c] = await Promise.all([read(env, 'site'), read(env, 'seo35')])
  const list = pages(site, c),
    allowed = list.filter((p) => p.index),
    map = allowed.filter((p) => p.map)
  if(path==='/feed.xml'){
    const xml=v=>esc(String(v??'').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,''))
    const feed=allowed.filter(v=>v.path.startsWith('/blog/')).sort((a,b)=>b.updated-a.updated).slice(0,40)
    return txt('<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>'+
      xml(site.brand||'Eugene Space')+' · 博客</title><link>'+origin+'/blog</link><description>最近发布的公开文章</description>'+
      feed.map(v=>{
        const url=xml(origin+v.path),date=new Date(v.updated)
        return '<item><title>'+xml(v.title)+'</title><link>'+url+'</link><guid>'+url+'</guid><description>'+xml(v.desc)+'</description>'+
        (v.updated && Number.isFinite(date.getTime())?'<pubDate>'+date.toUTCString()+'</pubDate>':'')+'</item>'
      }).join('')+'</channel></rss>','application/rss+xml')
  }
  if (path === '/sitemap.xml')
    return txt(
      '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
        map
          .map((p) => '<url><loc>' + esc(origin + p.path) + '</loc>'+(p.modified?'<lastmod>'+p.modified+'</lastmod>':'')+'</url>')
          .join('') +
        '</urlset>',
      'application/xml',
    )
  if (path === '/robots.txt') {
    const base = 'Disallow: /api/\nAllow: /api/site?lite$\nAllow: /api/site?visit=1&lite$\nDisallow: /admin\nDisallow: /vault\n'
    return txt(
      'User-agent: *\n' +
        base +
        '\n' +
        agents.map((a) => 'User-agent: ' + a).join('\n') +
        '\n' +
        base +
        list
          .filter((p) => !p.ai)
          .map((p) => 'Disallow: ' + p.path + '$')
          .join('\n') +
        '\n\nSitemap: ' +
        origin +
        '/sitemap.xml\n',
    )
  }
  if (c.key && path === '/' + c.key + '.txt') return txt(c.key)
  if (path === '/llms.txt')
    return txt(
      '# Eugene Space · 杜源锦\n' +
        allowed
          .filter((p) => p.ai)
          .map((p) => '- [' + p.title + '](' + origin + p.path + '): ' + p.desc)
          .join('\n'),
    )
  const image = path.startsWith('/social/') && path.endsWith('.png')
  const dest = image
    ? path.slice(7, -4)
    : path === '/index.html'
      ? '/'
      : path.replace(/\/$/, '') || '/'
  const p = list.find((x) => x.path === dest)
  if (
    !p &&
    /^\/(works|games|blog|tools|projects|models|hardware|firmware|web|experiments)\//.test(
      dest,
    )
  )
    ctx.waitUntil(
      env.DB.prepare(
        'INSERT INTO stats(day,item,n) VALUES(?,?,1) ON CONFLICT(day,item) DO UPDATE SET n=n+1',
      )
        .bind(
          new Date().toISOString().slice(0, 10),
          'seo:404:页面不存在:' + dest.slice(0, 110),
        )
        .run(),
    )
  if (!p)
    return txt('页面不存在 · <a href="/">返回首页</a>', 'text/html', 404, {
      'X-Robots-Tag': 'noindex',
    })
  const ua = req.headers.get('user-agent') || '',
    bot = [
      ...agents,
      'Googlebot',
      'bingbot',
      'Baiduspider',
      'Applebot',
      'YandexBot',
    ].find((a) => ua.toLowerCase().includes(a.toLowerCase()))
  if(bot)ctx.waitUntil(recordBot(env,req,url.pathname,ctx))
  if (bot && !p.ai && agents.includes(bot))
    return txt('Forbidden', 'text/plain', 403)
  if (image) return card(p)
  if (path !== dest) return Response.redirect(origin + dest + url.search, 301)
  const date = new Date().toISOString().slice(0, 10),
    source = (req.headers.get('referer') || '').match(
      /^https?:\/\/(?:www\.)?(google|bing|baidu|duckduckgo|yandex|sogou)\./i,
    )?.[1]
  if (bot || source)
    ctx.waitUntil(
      env.DB.prepare(
        'INSERT INTO stats(day,item,n) VALUES(?,?,1) ON CONFLICT(day,item) DO UPDATE SET n=n+1',
      )
        .bind(
          date,
          'seo:' + (bot ? 'bot:' + bot : 'ref:' + source) + ':' + dest,
        )
        .run(),
    )
  const a = p.settings,
    link = origin + dest,
    cover = /^https:\/\//.test(a.image)
      ? a.image
      : origin + '/social' + dest + '.png',
    title = brandedTitle(a.shareTitle || p.title),
    desc = a.shareDesc || p.desc
  const tags = {
    description: p.desc,
    robots: p.index
      ? 'index,follow,max-image-preview:large'
      : 'noindex,nofollow',
    keywords: a.words,
    'google-site-verification': c.google,
    'msvalidate.01': c.bing,
    'baidu-site-verification': c.baidu,
    author: '杜源锦',
    'og:site_name': '杜源锦 · Eugene Space',
    'og:type': dest.startsWith('/blog/') ? 'article' : 'website',
    'og:title': title,
    'og:description': desc,
    'og:url': link,
    'og:image': cover,
    'og:image:alt': p.alt,
    'twitter:card': 'summary_large_image',
    'twitter:title': title,
    'twitter:description': desc,
    'twitter:image': cover,
  }
  const person = {
    '@type': 'Person',
    '@id': origin + '/#person',
    name: '杜源锦',
    alternateName: 'Eugene Du',
    url: origin + '/about',
    sameAs: (c.profiles || 'https://github.com/duyuanjin2009-blip')
      .split(/\s+/)
      .filter((x) => /^https:\/\//.test(x)),
  }
  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      person,
      {
        '@type':
          dest === '/'
            ? 'WebSite'
            : dest === '/about'
              ? 'ProfilePage'
              : dest.startsWith('/blog/')
                ? 'BlogPosting'
                : dest.startsWith('/games/')
                  ? 'VideoGame'
                  : dest.startsWith('/tools/')
                    ? 'WebApplication'
                    : 'WebPage',
        name: dest==='/'?'杜源锦 · Eugene Space':p.title,
        alternateName: dest==='/'?['Eugene Space','Eugene Du','杜源锦']:undefined,
        headline: p.title,
        dateModified:p.modified,
        articleBody:dest.startsWith('/blog/')?p.body:undefined,
        gamePlatform:dest.startsWith('/games/')?'Web browser':undefined,
        description: p.desc,
        url: link,
        image: cover,
        author: { '@id': person['@id'] },
        mainEntity: dest === '/about' ? { '@id': person['@id'] } : undefined,
      },
    ],
  }
  const head =
    '<meta name="space-related" content="' +
    esc(
      JSON.stringify(
        allowed
          .filter((v) => a.related?.includes(v.path))
          .map((v) => [v.path, v.title]),
      ),
    ) +
    '"><title>' +
    esc(p.title) +
    '</title><link rel="canonical" href="' +
    esc(link) +
    '">' +
    Object.entries(tags)
      .filter(([, v]) => v)
      .map(
        ([k, v]) =>
          '<meta ' +
          (k.startsWith('og:') ? 'property' : 'name') +
          '="' +
          k +
          '" content="' +
          esc(v) +
          '">',
      )
      .join('') +
    '<script type="application/ld+json">' +
    JSON.stringify(schema).replaceAll('<', '\\u003c') +
    '</script><meta name="space-route" content="' +
    esc(p.k) +
    '">'
  const links = allowed.filter(
    (v) =>
      v !== p &&
      (dest === '/' ||
        v.path.startsWith(dest + '/') ||
        (p.kind && p.kind===v.kind) ||
        v.path.split('/').length === 2 ||
        a.related?.includes(v.path)),
  )
  const html =
    '<main class="static516"><h1>' +
    esc(p.title) +
    '</h1><p>' +
    esc(p.desc) +
    '</p>' +
    (p.cover && /^(https:\/\/|\/api\/file\/)/.test(p.cover)
      ? '<img width="420" alt="' + esc(p.alt) + '" src="' + esc(p.cover) + '">'
      : '') +
    '<article>' +
    credit(p,esc)+esc(p.body) +
    '</article>'+(p.kind?'<p><a href="/'+dest.split('/')[1]+'">'+(p.kind==='在线游戏'?'返回游戏厅':'更多博客文章')+'</a></p>':'')+'<nav>' +
    links
      .map(
        (v) => '<p><a href="' + esc(v.path) + '">' + esc(v.title) + '</a></p>',
      )
      .join('') +
    '</nav>'+(['home','friends'].includes(p.k)?(site.friends||[]).filter(x=>!x.hidden&&/^https?:\/\//i.test(x.url)).map(x=>'<a href="'+esc(x.url)+'" rel="noopener'+(x.nofollow?' nofollow':'')+'">'+esc(x.name)+'</a>').join(' '):'')+'</main>'
  const security = Object.fromEntries(
    headers
      .split('\n')
      .slice(1)
      .filter((x) => /^  [\w-]+: /.test(x) && !x.includes('Cache-Control'))
      .map((x) => [x.slice(2, x.indexOf(':')), x.slice(x.indexOf(':') + 2)]),
  )
  return txt(
    shell
      .replace(/<meta\s+name="description"[^>]*>/, '')
      .replace('<title>杜源锦 · Eugene Space</title>', () => head)
      .replace(
        '<div id="app"></div>',
        () => '<noscript><style>#launch{display:none!important}html,body{overflow:auto!important}</style></noscript><div id="app">' + html + '</div>',
      ),
    'text/html',
    200,
    { ...security, 'X-Robots-Tag': tags.robots },
  )
}
