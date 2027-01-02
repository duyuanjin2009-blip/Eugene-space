import {guide, recommendations} from './public/reading62.js'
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
// Only approved posts of active authors. Keep drafts, feedback, account info and private profile data out.
export async function communityPages(env, path='') {
  const id=path.match(/^\/community\/([\w-]+)\/?$/)?.[1]||''
  return (await env.DB.prepare(
    "SELECT p.data->>'$.id' id,p.data->>'$.title' title,p.data->>'$.at' updated,"+
    "CASE WHEN p.id='six:post:'||? THEN p.data->>'$.body' ELSE substr(p.data->>'$.body',1,320) END body,"+
    "CASE WHEN NOT coalesce(a.data->>'$.private6',0) THEN p.data->>'$.nick' END author "+
    "FROM config p JOIN config a ON a.id='u33:'||(p.data->>'$.uid') "+
    "WHERE p.id GLOB 'six:post:*' AND p.data->>'$.status'='published' AND a.data->>'$.status'='active' "+
    "ORDER BY p.data->>'$.at' DESC"
  ).bind(id).all()).results
}
const preview = s=>plain(s).replace(/海拥游戏大全收录\s*2000\+\s*款免费网页游戏[^。]*(?:。|$)/g,'').trim()
function compact(s,cap=153){
  if(s.length<=cap)return s
  const short=Array.from(s).slice(0,cap-1).join('')
  const end=Math.max(short.lastIndexOf('。'),short.lastIndexOf('！'),short.lastIndexOf('？'))
  return end>cap/2?short.slice(0,end+1):short.trimEnd()+'…'
}
export function pages(site, c, posts=[]) {
  const out = [],
    shown = (k) => !site.hidden?.includes(k)
  function add(k, title, desc, item = {}, body = '') {
    const path = cleanPath(k, item)
    if (!path) return
    const a = c.pages?.[path] || {}
    const community=k.startsWith('six/article/')
    const kind=community?'社区文章':item.type==='games'?'在线游戏':item.type==='blog'?'博客文章':''
    const snippet=preview(desc) && preview(desc)!==title?preview(desc):preview(body)
    const help=guide(path, title)
    const autoTitle=kind==='在线游戏' && title.length>56?title.replace(/: .{20,}$/,''):title
    const name=brandedTitle(plain(a.title||autoTitle).slice(0,104))
    const details=snippet.length>8?snippet:preview(body)||snippet
    const fallback=item.type==='music'?[title,details,'在线收听'].filter(Boolean).join(' · '):
      item.type==='models'&&details.length<10?'查看杜源锦在模型栏目分享的《'+title+'》及相关信息。':
      item.type==='notice'?'站点公告 · '+title+' · '+details:preview(desc||body||title)
    const summary=a.desc?plain(a.desc).slice(0,240):compact(
      (!item.id&&!['home','about'].includes(k)&&help) ? [sections[k]||title,help].join(' · ') :
      (help && (kind==='在线游戏'||item.type==='projects'||snippet.length<10)) ? [title,help].join(' · ') : (kind?[plain(title),kind,snippet,plain(item.version)].filter(Boolean).join(' · '):fallback))
    out.push({
      path,
      k,
      title: name,
      desc: summary.includes('杜源锦')?summary:'杜源锦 · '+summary,
      help,
      body: plain(body).slice(0, 64000),
      community, kind, modified:modified(item.updated),
      alt: a.alt || name,
      cover: item.cover || (item.type==='photos'&&!item.video?item.url:'') || '',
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
      !a.hidden && !a.private && !a.trash && !a.password &&
      a.id &&
      a.title &&
      /^[\w-]+$/.test(a.id)
    )
      add('item/' + a.id, a.title, a.subtitle, a, a.body || a.github?.repo)
  if (shown('tools') && shown('kits'))
    for (const [id, name, desc] of kitTools)
      add('kits/' + id, name + ' · 在线工具', desc)
  if(shown('blog'))for(const post of posts)
    if(post.title && post.id && /^[\w-]+$/.test(post.id)) add('six/article/'+post.id,post.title,'',post,post.body)
  for(const [k,label] of [['blog','博客'],['games','游戏厅']]){
    const hub=out.find(p=>p.k===k)
    if(!hub)continue
    const children=out.filter(p=>p.index&&(p.path.startsWith('/'+k+'/')||(k==='blog'&&p.community))).sort((a,b)=>(Date.parse(b.modified)||0)-(Date.parse(a.modified)||0))
    if(!children.length)continue
    if(!hub.settings.desc)hub.desc=compact('杜源锦的'+label+' · '+(k==='games'?'浏览 '+children.length+' 款在线游戏，查看玩法与启动入口。':'阅读最新文章和项目笔记。')+children.slice(0,3).map(p=>p.title.replace(/ · 杜源锦$/,'')).join('、'))
    hub.modified=children[0].modified
  }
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
  const list = pages(site, c, await communityPages(env,path)),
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
  if(path==='/images.xml'||path==='/robots.txt'){
    const images=[],rules=new Set()
    // Only consider covers referenced by pages that are both indexable and in the map.
    // Attached files can appear on public pages without a separate library entry.
    const candidates=map.flatMap(({cover})=>{
      if(!cover)return []
      try{
        const u=new URL(cover,origin)
        return u.origin===origin&&!u.search&&!u.hash&&/^\/api\/file\/[\w-]+$/.test(u.pathname)
          ? [u.pathname.slice(10)] : []
      }catch{return []}
    })
    const ids=new Set((await env.DB.prepare(
      "SELECT id FROM files WHERE id IN (SELECT value FROM json_each(?)) AND access IN ('public','listed','attached') AND mime LIKE 'image/%' AND (expiry=0 OR expiry>?)"
    ).bind(JSON.stringify(candidates),Date.now()).all()).results.map(row=>row.id))
    for(const page of map){
      if(!page.cover)continue
      let u
      try{u=new URL(page.cover,origin)}catch{continue}
      if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash)continue
      if(u.origin===origin){
        if(!(/^\/media\/.*\.(png|jpe?g|webp|avif|gif)$/i.test(u.pathname)||(/^\/api\/file\/[\w-]+$/.test(u.pathname)&&ids.has(u.pathname.slice(10)))))continue
      }else if(!/\.(png|jpe?g|webp|avif|gif)$/i.test(u.pathname))continue
      if(u.origin===origin&&u.pathname.startsWith('/api/file/'))rules.add('Allow: '+u.pathname+'$')
      images.push('<url><loc>'+esc(origin+page.path)+'</loc><image:image><image:loc>'+esc(u.href)+'</image:loc></image:image></url>')
    }
    if(path==='/robots.txt'){
      const base=['Disallow: /api/','Allow: /api/site$','Allow: /api/site?lite$','Allow: /api/site?visit=1&lite$',...rules,'Disallow: /admin','Disallow: /vault'].join('\n')
      return txt(['User-agent: *',base,'',...agents.map(a=>'User-agent: '+a),base,...list.filter(p=>!p.ai).map(p=>'Disallow: '+p.path+'$'),'','Sitemap: '+origin+'/sitemap.xml',...(images.length?['Sitemap: '+origin+'/images.xml']:[]),''].join('\n'))
    }
    return txt('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">'+images.join('')+'</urlset>','application/xml')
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
  if(!image && p.index && ['Googlebot','bingbot'].includes(bot)){
    ctx.waitUntil(env.DB.prepare("INSERT INTO config(id,data) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data")
      .bind('63:bot:'+bot+':'+dest,JSON.stringify({at:Date.now()})).run())
  }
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
  const article=dest.startsWith('/blog/')||p.community
  const by=p.community?(p.author||'社区作者'):'杜源锦'
  const tags = {
    description: p.desc,
    robots: p.index
      ? 'index,follow,max-image-preview:large'
      : 'noindex,nofollow',
    keywords: a.words,
    'google-site-verification': c.google,
    'msvalidate.01': c.bing,
    'baidu-site-verification': c.baidu,
    author: by,
    'og:site_name': '杜源锦 · Eugene Space',
    'og:type': article ? 'article' : 'website',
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
              : article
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
        articleBody:article?p.body:undefined,
        inLanguage:'zh-CN',
        mainEntityOfPage:article||p.kind?link:undefined,
        gamePlatform:dest.startsWith('/games/')?'Web browser':undefined,
        description: p.desc,
        url: link,
        image: cover,
        author: p.community?{'@type':'Person',name:by}:{ '@id': person['@id'] },
        mainEntity: dest === '/about' ? { '@id': person['@id'] } : undefined,
      },
    ],
  }
  const parentPath=p.community?'/blog':'/'+dest.split('/')[1]
  const parent=allowed.find(v=>v.path===parentPath&&v!==p)
  if(parent) schema['@graph'].push({
    '@type':'BreadcrumbList',
    itemListElement:[{title:'首页',path:'/'},parent,p].map((v,i)=>({
      '@type':'ListItem',position:i+1,name:v.title,item:origin+v.path,
    })),
  })
  const related=allowed.filter(v=>dest==='/blog'?(v.community||v.kind==='博客文章'):
    dest!=='/' && dest.split('/').length===2 && v.path.startsWith(dest+'/'))
  const directory=allowed.map(v=>[v.path,v.title])
  const more=recommendations(dest,p.title,directory,a.related||[])
  const reading=more.filter(([href])=>!related.some(v=>v.path===href))
  const help=p.help?'<p>'+esc(p.help)+'</p>':''
  const intro=p.help&&p.desc.includes(p.help)?'':'<p>'+esc(p.desc)+'</p>'
  if(related.length)schema['@graph'].push({'@type':'ItemList',itemListElement:related.map((v,i)=>({'@type':'ListItem',position:i+1,url:origin+v.path,name:v.title}))})
  const head =
    '<link rel="alternate" type="application/rss+xml" href="/feed.xml" title="杜源锦 · 博客">' +
    '<meta name="space-related" content="' +
    esc(JSON.stringify(reading)) +
    '"><meta name="space-directory" content="' +
    esc(JSON.stringify(directory.slice(0,250))) +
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
    '</h1>' + intro +
    (p.cover && /^(https:\/\/|\/api\/file\/)/.test(p.cover)
      ? '<img width="420" alt="' + esc(p.alt) + '" src="' + esc(p.cover) + '">'
      : '') +
    '<article>' +
    credit(p,esc)+(p.community?'<p>'+esc(by)+'</p>':'')+esc(p.body) + help +
    '</article>'+(p.kind&&parent?'<p><a href="'+esc(parentPath)+'">'+(p.kind==='在线游戏'?'返回游戏厅':'更多博客文章')+'</a></p>':'')+
    (related.length?'<section><h2>'+(dest==='/blog'?'文章目录':dest==='/games'?'游戏目录':esc(sections[p.k]||'内容')+'目录')+'</h2>'+related.map(v=>'<h3><a href="'+esc(v.path)+'">'+esc(v.title)+'</a></h3><p>'+esc(v.desc)+'</p>').join('')+'</section>':'')+
    (reading.length?'<section><h2>继续浏览</h2>'+reading.map(([href,name])=>'<p><a href="'+esc(href)+'">'+esc(name)+'</a></p>').join('')+'</section>':'')+'<nav>' +
    links.filter(v=>!reading.some(([href])=>href===v.path)&&!related.includes(v)&&(!p.kind||parent!==v))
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
