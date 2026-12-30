import {queueReview} from './review5.js'
import {detail as noticeDetail,describe,describeInput,fileInfo,cleanLabel} from './details40.js'
// Per-member data is isolated from the owner's file library and public index.
export async function memberTools(x, action, u, c, helpers) {
  const {
    req,
    env,
    now,
    stmt,
    one,
    all,
    run,
    get,
    post,
    check,
    hash,
    inc,
    uuid,
    parse,
    clean,
    json,
    throttle,
    isAdmin,
  } = x
  const { put, change, track } = helpers
  const fileKey = (id) => 'file33:' + id
  const assetKey = (uid, id) => 'members/' + uid + '/' + id
  const info = (r) => JSON.parse(r.data)
  const list = async (prefix) =>
    (
      await all(
        "SELECT data FROM config WHERE id GLOB ? AND json_extract(data,'$.uid')=? ORDER BY json_extract(data,'$.at') DESC",
        prefix + '*',
        u.uid,
      )
    ).map(info)
  const url = new URL(req.url)
  if (action === 'download' && !post) {
    const id = url.searchParams.get('id'),
      share = url.searchParams.get('share')
    const f = (await get(fileKey(id))).data
    check(
      f &&
        (u?.uid === f.uid ||
          (share && f.share && f.share === (await hash(share)))),
      '文件不存在或无权访问',
      404,
    )
    const owner = (await get('u33:' + f.uid)).data
    check(owner?.status === 'active', '分享已停止', 404)
    const obj = await env.MEDIA.get(assetKey(f.uid, id))
    check(obj, '文件不存在', 404)
    await inc('r2:get')
    return new Response(obj.body, {
      headers: {
        'Content-Type': 'application/octet-stream',
        'Content-Disposition':
          "attachment; filename*=UTF-8''" + encodeURIComponent(f.name),
        'Content-Security-Policy': "default-src 'none'",
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'no-store',
        'Referrer-Policy': 'no-referrer',
      },
    })
  }
  if (action === 'moderate') {
    check(await isAdmin(), '请先登录管理后台', 401)
    if (!post)
      return json(
        (
          await all(
            "SELECT data FROM config WHERE id GLOB 'submit33:*' AND json_extract(data,'$.status')='待审核' ORDER BY json_extract(data,'$.at') DESC LIMIT 60",
          )
        ).map(info),
      )
    const d = await parse(req, 1500),
      key = 'submit33:' + d.id
    const r = await get(key)
    check(r.data?.status === '待审核', '稿件已处理', 409)
    const v = r.data
    if (d.accept) {
      const draft = {
        id: v.id,
        type: 'blog',
        title: v.title,
        body: v.body,
        author: v.author,
        draft: true,
      }
      await run(
        'INSERT OR IGNORE INTO config(id,data) VALUES(?,?)',
        'doc4:blog-' + v.id,
        JSON.stringify({
          title: v.title,
          value: { draft, history: [] },
          at: now,
        }),
      )
    }
    v.status = d.accept ? '已交编辑台' : '已退回'
    v.feedback = clean(d.feedback, 300)
    await change(key, v, r.rev)
    return json({ ok: true })
  }
  check(u, '请先登录', 401)
  if (action === 'extras' && !post) {
    const comments = await all(
      "SELECT b.id,b.body,b.reply,b.shown,b.section,b.created FROM board b JOIN config c ON c.id='comment33:'||b.id WHERE json_extract(c.data,'$.uid')=? ORDER BY b.created DESC LIMIT 100",
      u.uid,
    )
    return json({
      comments,
      uploads: !!c.uploads,
      files: (await list('file33:')).map((f) => ({ ...f, share: !!f.share })),
      posts: (await list('submit33:')).map(({ body, ...v }) => v),
    })
  }
  check(post, '需要 POST', 405)
  if (action === 'contribute') {
    await throttle('post33', 12, 3600000)
    const d = await parse(req, 160000)
    const v = {
      id: uuid(),
      uid: u.uid,
      author: u.nick,
      title: clean(d.title, 120),
      body: clean(d.body, 40000),
      at: now,
      status: u.role === 'editor' ? '已交编辑台' : '待审核',
    }
    check(v.title && v.body, '请填写标题与正文')
    if (u.role === 'editor')
      await put('doc4:blog-' + v.id, {
        title: v.title,
        value: {
          draft: {
            id: v.id,
            type: 'blog',
            author: u.nick,
            title: v.title,
            body: v.body,
            draft: true,
          },
          history: [],
        },
        at: now,
      })
    await put('submit33:' + v.id, v)
    if(v.status==='待审核')queueReview(x.ctx,env,'submit33:'+v.id,v.title+'\n'+v.body)
    return json({ ok: true })
  }
  if (action === 'upload') {
    check(c.uploads, '站长暂未开启用户上传', 403)
    const size = Number(req.headers.get('content-length')),
      name = clean(url.searchParams.get('name'), 160)
    check(size > 0 && name && !/[\r\n]/.test(name), '请选择非空文件')
    await throttle('memberFiles', 15)
    const id = uuid(),
      key = assetKey(u.uid, id)
    await env.MEDIA.put(key, req.body, {
      httpMetadata: { contentType: 'application/octet-stream' },
    })
    try {
      describe(req,'用户　'+cleanLabel(u.nick)+'\n'+fileInfo({name,folder:'个人文件',bytes:size,access:'private'}))
      await put(fileKey(id), { uid: u.uid, name, id, at: now, size })
    } catch (e) {
      await env.MEDIA.delete(key)
      throw e
    }
    await inc('r2:put')
    return json({ ok: true })
  }
  if (action === 'file') {
    const d = await parse(req, 1000),
      key = fileKey(d.id)
    const r = await get(key)
    check(r.data?.uid === u.uid, '无权操作', 403)
    describe(req,cleanLabel(u.nick)+' · '+cleanLabel(d.op)+'\n'+fileInfo({...r.data,bytes:r.data.size,folder:'个人文件'}))
    if (d.op === 'delete') {
      await env.MEDIA.delete(assetKey(u.uid, d.id))
      await run('DELETE FROM config WHERE id=?', key)
    } else {
      const share = d.op === 'share' ? uuid() : ''
      await change(
        key,
        { ...r.data, share: share ? await hash(share) : '' },
        r.rev,
      )
      return json({ share })
    }
    return json({ ok: true })
  }
  check(false, '操作不存在', 404)
}
