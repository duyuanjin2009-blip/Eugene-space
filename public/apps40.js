import {
  S,
  api,
  esc,
  field as f,
  select as sel,
  copy,
  safe,
  $,
  $$,
  toast,
  modal,
  sheet,
  blobDownload,
} from './ui.js'
import {
  go,
  button as b,
  listen,
  files,
  check,
  when,
  pair,
  showDate,
  blank,
  nav,
  safeRun,
  wrap40,
} from './edition.js'
import { box, row, form, submit, values } from './portal.js'
import qr from './qr.js'
const types = {
  text: '短文本',
  area: '长文本',
  number: '数字',
  phone: '电话',
  email: '电子邮件',
  date: '日期',
  radio: '单选',
  multi: '多选',
  select: '下拉',
  rating: '评分',
}
const styles = {
  film: '电影画幅',
  paper: '手账剪影',
  grid: '照片墙',
  time: '时光轴',
  book: '翻页相册',
  night: '星夜',
  campus:'青春毕业', instant:'拍立得', reel:'胶片相机', magazine5:'极简杂志', journey:'旅行地图', depth5:'3D 相册',
}
const templates = {
  contact: ['姓名', '邮箱', '留言'],
  register: ['姓名', '联系电话', '参加日期'],
  survey: ['满意度', '建议'],
  vote: ['选择一项'],
}
const make = (label = '问题', type = 'text') => ({
  key: 'q' + crypto.randomUUID().replaceAll('-',''),
  label,
  type,
  options: ['选项一', '选项二'],
  required: true,
})
function question(x) {
  const opts = x.type === 'rating' ? ['1', '2', '3', '4', '5'] : x.options
  const a = x.label + (x.required ? ' *' : '')
  if (x.type === 'select')
    return sel(
      a,
      x.key,
      '',
      Object.fromEntries(['', ...opts].map((s) => [s, s || '请选择'])),
    )
  if (['multi', 'radio', 'rating'].includes(x.type))
    return (
      '<div class="stack"><strong>' +
      esc(a) +
      '</strong>' +
      row(
        opts
          .map(
            (o) =>
              '<label><input name="' +
              x.key +
              '" type="' +
              (x.type === 'multi' ? 'checkbox' : 'radio') +
              '" value="' +
              esc(o) +
              '"> ' +
              esc(o) +
              '</label>',
          )
          .join(''),
      ) +
      '</div>'
    )
  return f(
    a,
    x.key,
    '',
    x.type === 'phone' ? 'tel' : x.type,
    x.required ? 'required' : '',
  )
}
function questionnaire(target,fields){
  target.innerHTML=fields.map(q=>'<div class="question40">'+question(q)+'</div>').join('')+'<small class="formProgress" aria-live="polite"></small>'
  const update=()=>{
    let passed=new Map(),total=0,answered=0
    for(const [i,wrap] of [...target.querySelectorAll('.question40')].entries()){
      const q=fields[i],active=!q.when||passed.get(q.when)?.includes(q.equals)
      wrap.hidden=!active
      const vals=[]
      for(const el of wrap.querySelectorAll('input,textarea,select')){
        el.disabled=!active
        if(active&&el.value.trim()&&(!['radio','checkbox'].includes(el.type)||el.checked))vals.push(el.value.trim())
      }
      if(active){passed.set(q.key,vals);total++;if(vals.length)answered++}
    }
    target.querySelector('.formProgress').textContent='已填 '+answered+' / '+total+' 项'
  }
  target.oninput=update;target.onchange=update;update()
}
const samples=['alpine','board','portfolio','studio'].map((k,i)=>({src:'/media/'+k+'.webp',caption:['日照金山','手作的温度','山巅的第一束光','写给明天'][i],date:'2026-0'+(i+1)+'-16'}))
function album(root, x) {
  let n = 0
  const media = x.media || []
  const card = (v, i) =>
    '<figure class="shot40">'+(['time','journey','campus'].includes(x.style)&&v.date?'<time>'+esc(v.date)+'</time>':'') +
    (v.video
      ? '<video controls playsinline preload="metadata"'
      : '<img loading="lazy" alt="' + esc(v.caption) + '"') +
    ' src="' +
    esc(safe(v.src)) +
    '">' +
    (v.video ? '</video>' : '') +
    '<figcaption>' +
    esc([v.caption || i + 1,v.place].filter(Boolean).join(' · ')) +
    '</figcaption></figure>'
  root.innerHTML =
    '<article class="memo40 ' +
    esc(x.style) +
    '"><header><small>' +
    esc(styles[x.style]) +
    '</small><h2>' +
    esc(x.title) +
    '</h2><p class="copy">' +
    esc(x.intro) +
    '</p>' +
    (safe(x.music)
      ? '<audio controls loop src="' + esc(safe(x.music)) + '"></audio>'
      : '') +
    (safe(x.page)
      ? '<a class="primary" rel="noopener" target="_blank" href="' +
        esc(safe(x.page)) +
        '">打开成品网页 ↗</a>'
      : '') +
    '</header><section></section></article>'
  const view = $('section', root)
  const player=$('audio',root)
  if(media.length){
    $('header',root).insertAdjacentHTML('beforeend',row(b('full','全屏欣赏')+b('auto','自动播放')))
    let timer
    const stop=()=>{clearInterval(timer);timer=null;const next=$('[data-e4=auto]',root);if(next)next.textContent='自动播放'}
    listen(root,async(a,_,button)=>{
      if(a==='full'){
        const el=$('.memo40',root)
        if(document.fullscreenElement)return document.exitFullscreen()
        if(el.requestFullscreen)return el.requestFullscreen()
        el.classList.toggle('memoFull')
        button.textContent=el.classList.contains('memoFull')?'退出全屏':'全屏欣赏'
      }
      if(a!=='auto')return
      if(timer)return stop()
      button.textContent='暂停播放'
      let current=-1
      timer=setInterval(()=>{
        if(!root.isConnected||root.closest('dialog:not([open])'))return stop()
        if(document.hidden||root.querySelector('dialog[open]')||[...view.querySelectorAll('video')].some(v=>!v.paused))return
        if(x.style==='book')$('[data-e4=next]',view)?.click()
        else{current=(current+1)%media.length;view.querySelectorAll('figure')[current]?.scrollIntoView({block:'center',behavior:'smooth'})}
      },4500)
    })
    root.closest('dialog')?.addEventListener('close',()=>{stop();player?.pause();view.querySelectorAll('video').forEach(v=>v.pause())},{once:true})
    view.addEventListener('play',e=>{if(e.target.matches('video'))player?.pause()},true)
  }
  const draw = () => {
    view.innerHTML =
      x.style === 'book' && media.length
        ? card(media[n], n) +
          row(
            b('prev', '上一页') +
              '<small>' +
              (n + 1) +
              ' / ' +
              media.length +
              '</small>' +
              b('next', '下一页'),
          )
        : media.map(card).join('')
  }
  listen(root, (a) => {
    if(!['prev','next'].includes(a)||!media.length)return
    n = (n + (a === 'prev' ? -1 : 1) + media.length) % media.length
    draw()
  })
  draw()
  let start
  view.ontouchstart=e=>{start=e.touches[0]}
  view.ontouchend=e=>{
    if(!start||x.style!=='book')return
    const t=e.changedTouches[0],dx=t.clientX-start.clientX
    if(Math.abs(dx)>60&&Math.abs(dx)>Math.abs(t.clientY-start.clientY)) $(dx<0?'[data-e4=next]':'[data-e4=prev]',view)?.click()
  }
  view.onclick=e=>{
    if(!e.target.matches('img'))return
    const light=document.createElement('dialog')
    light.className='light40'
    light.innerHTML='<button type="button" aria-label="返回相册">×</button><img alt="" src="'+esc(e.target.src)+'">'
    root.append(light)
    const shots=[...view.querySelectorAll('img')]
    let index=shots.indexOf(e.target)
    const move=i=>{index=(index+i+shots.length)%shots.length;const img=light.querySelector('img');img.src=shots[index].src;img.alt=shots[index].alt}
    light.onkeydown=e=>{if(e.key==='ArrowLeft')move(-1);if(e.key==='ArrowRight')move(1)}
    light.onclick=e=>{if(e.target.matches('img')&&shots.length>1)move(e.clientX<innerWidth/2?-1:1);else light.close()}
    light.onclose=()=>light.remove()
    light.showModal()
  }
}
export async function open(parent, k, id) {
  const key = ['form40', 'respond', 'forms'].includes(k)
    ? 'form'
    : ['links40', 'go40'].includes(k)
      ? 'link'
      : 'album'
  const isForm = key === 'form',
    short = key === 'link',
    manager = ['form40', 'links40', 'memo40'].includes(k),
    path = 'next/' + key
  const reload = () => open(parent, k, id)
  return wrap40(parent, async (root) => {
    if (k === 'go40') {
      const x = await api(path + '?id=' + id)
      root.innerHTML = box(
        '<h2>' +
          esc(x.title) +
          '</h2>' +
          form(
            x.locked
              ? f('访问口令', 'pin', '', 'password', 'required')
              : '<p>即将访问外部网站</p>',
            '继续访问',
          ),
      )
      const el = submit(root, async (d) => {
        const v = await api(path, { ...d, id })
        location.replace(v.url)
      })
      if (!x.locked) el.requestSubmit()
      return
    }
    if (k === 'respond' || k === 'albumview') {
      const x = await api(path + '?id=' + encodeURIComponent(id))
      if(!isForm&&x.locked){
        root.innerHTML=box('<h2>'+esc(x.title)+'</h2>'+form(f('访问口令','pin','','password','required'),'解锁纪念册'))
        submit(root,async d=>{await api(path,{id,pin:d.pin});await reload()})
        return
      }
      if (!isForm) return album(root, x)
      root.innerHTML = box(
        '<h2>' +
          esc(x.title) +
          '</h2><p class="copy">' +
          esc(x.intro) +
          '</p>' +
          (x.end ? '<small>截止 ' + showDate(x.end) + '</small>' : '') +
          (x.member && !S.member
            ? go('account', '请先登录')
            : form('<div id="questions40" class="stack"></div>', '提交')),
      )
      if($('#questions40',root))questionnaire($('#questions40',root),x.fields)
      if ($('form', root))
        submit(root, async (_, el) => {
          const data = new FormData(el),
            values = Object.fromEntries(
              x.fields.map((q) => [
                q.key,
                data.getAll(q.key).length ? data.getAll(q.key) : [''],
              ]),
            )
          const receipt=await api(path, { id, values })
          root.innerHTML = box(
            '<h2>' +
              esc(x.thanks || '已收到，感谢参与！') +
              '</h2>' +
              '<p>回执编号 '+esc(receipt.receipt||'')+' · '+showDate(receipt.at||Date.now())+'</p>'+go('forms'),
          )
        })
      return
    }
    const records = await api(path + (manager ? '?manage' : ''))
    if (!manager) {
      root.innerHTML =
        (S.admin ? go(isForm ? 'form40' : 'memo40') : '') +
        '<div class="cards40">' +
        (records
          .map((x) =>
            box(
              (safe(x.cover)
                ? '<img alt="" src="' + esc(safe(x.cover)) + '">'
                : '') +
                go((isForm ? 'respond/' : 'albumview/') + x.id, x.title) +
                '<small>' +
                esc(x.intro) +
                '</small>',
            ),
          )
          .join('') || blank('暂时没有开放的内容')) +
        '</div>'
      return
    }
    const url = (x) =>
      location.origin +
      (short ? '/s/' : '/#' + (isForm ? 'respond/' : 'albumview/')) +
      x.id
    root.innerHTML =
      nav('lab40', 'links40', 'form40', 'memo40') +
      b(
        'new',
        isForm ? '新建表单' : short ? '生成短链接' : '新建纪念册',
        'primary',
      ) +
      '<div class="cards40">' +
      records
        .map((x, i) =>
          box(
            '<small>' +
              (!x.live?'未开放':x.start>Date.now()?'尚未开始':x.end&&x.end<=Date.now()?'已截止':x.cap&&x.hits>=x.cap?'已达上限':'已启用') +
              ' · ' +
              showDate(x.at) +
              '</small><h2>' +
              esc(x.title) +
              '</h2><code>' +
              esc(url(x)) +
              '</code>' +
              row(
                b('edit:' + i, '编辑') +
                  b('copy:' + i, '复制') +
                  b('qr:' + i, '二维码') +
                  (isForm
                    ? b('results:' + i, '答卷 ' + x.hits)
                    : short
                      ? '<small>访问 ' + x.hits + '</small>'
                      : '') +
                  '<a class="soft" href="' +
                  esc(url(x)) +
                  '">打开</a>',
              ),
          ),
        )
        .join('') +
      '</div>'
    listen(root, async (action, i) => {
      if(!['new','edit','copy','qr','results'].includes(action))return
      const x = records[i] || {
        id: crypto.randomUUID().replaceAll('-',''),
        fields: [make('姓名')],
        media: [],
        live: false,
      }
      if (action === 'copy') return copy(url(x))
      if (action === 'qr') {
        modal(
          '扫码访问',
          '<canvas style="width:min(340px,100%)"></canvas>' +
            b('png', '保存二维码'),
        )
        const c = $('canvas', sheet)
        qr(c, url(x))
        $('[data-e4=png]', sheet).onclick = () =>
          c.toBlob((t) => blobDownload(t, x.id + '.png'))
        return
      }
      if (action === 'results') {
        const data = []
        for (;;) {
          const part = await api(
            'next/results?id=' + x.id + '&skip=' + data.length,
          )
          data.push(...part)
          if (part.length < 500) break
        }
        const headers = [
          ...new Set(data.flatMap((r) => r.answers.map((a) => a[0]))),
        ]
        const rows = [
          ['提交时间', '用户', ...headers],
          ...data.map((r) => [
            showDate(r.at),
            r.who,
            ...headers.map((h) => Object.fromEntries(r.answers)[h] || ''),
          ]),
        ]
        modal(
          x.title + ' · ' + data.length + ' 份',
          row(b('csv', 'CSV') + b('xlsx', 'Excel') + b('pdf', '打印 / PDF')) +
            '<div id="answers40"></div>',
        )
        const view = $('#answers40', sheet)
        view.innerHTML =
          x.fields
            .filter((t) =>
              ['radio', 'multi', 'rating', 'select'].includes(t.type),
            )
            .map((t) =>
              box(
                '<b>' +
                  esc(t.label) +
                  '</b>' +
                  (t.type === 'rating' ? ['1', '2', '3', '4', '5'] : t.options)
                    .map((o) => {
                      const n = data.filter((r) =>
                        Object.fromEntries(r.answers)
                          [t.label]?.split('、')
                          .includes(o),
                      ).length
                      return (
                        '<div>' +
                        esc(o) +
                        ' · ' +
                        n +
                        ' 票 <progress value="' +
                        n +
                        '" max="' +
                        (data.length || 1) +
                        '"></progress></div>'
                      )
                    })
                    .join(''),
              ),
            )
            .join('') +
          data
            .map((r) =>
              box(
                '<small>' +
                  showDate(r.at) +
                  ' · ' +
                  esc(r.who) +
                  '</small>' +
                  r.answers
                    .map(([n, v]) => '<p>' + esc(n) + '　' + esc(v) + '</p>')
                    .join(''),
              ),
            )
            .join('')
        listen($('.sheetbody', sheet), async (a) =>
          (await import('./ops40.js')).report(rows, a, x.id),
        )
        return
      }
      const edit = document.createElement('div')
      root.replaceChildren(edit)
      const state = structuredClone(x.fields||[]),media=structuredClone(x.media||[])
      edit.innerHTML = box(
        row(b('back', '返回列表')) +
          form(
            f('名称', 'title', x.title, 'text', 'required maxlength=120') +
              (short
                ? f(
                    '短码',
                    'slug',
                    x.id,
                    'text',
                    'required pattern="[a-zA-Z0-9_\\-]{2,64}" ' +
                      (x.rev ? 'readonly' : ''),
                  ) +
                  f('目标网址', 'url', x.url, 'url', 'required') +
                  f(
                    '口令 · 留空保持',
                    'pin',
                    '',
                    'password',
                    'autocomplete=new-password',
                  ) +
                  (x.locked ? check('clear', '取消口令') : '')
                : f('介绍', 'intro', x.intro, 'area') +
                  check('hidden', '仅通过分享链接访问', x.hidden)) +
              pair(
                f('开放时间', 'start', when(x.start), 'datetime-local') +
                  f('截止时间', 'end', when(x.end), 'datetime-local'),
              ) +
              (isForm || short
                ? f(
                    '数量上限 · 0 不限',
                    'cap',
                    x.cap || 0,
                    'number',
                    'min=0 max=1000000',
                  )
                : '') +
              (isForm
                ? row(
                    check('member', '仅登录后提交', x.member) +
                      check('once', '每个账号或访客网络仅一次', x.once),
                  ) +
                  f('提交后提示', 'thanks', x.thanks) +
                  row(
                    b('contact', '联系模板') +
                      b('register', '报名模板') +
                      b('survey', '问卷模板') +
                      b('vote', '投票模板'),
                  ) +
                  '<div id="fields40" class="stack"></div>' +
                  row(b('add', '添加字段') + b('preview', '预览'))
                : short
                  ? ''
                  : sel('模板', 'style', x.style, styles) +
                    f('成品网页地址', 'page', x.page) +
                    '<a class="soft" href="/#admin/web" target="_blank" rel="noopener">上传并预览成品 HTML / ZIP ↗</a>'+
                  '<div class="templates40">'+Object.entries(styles).map(([v,t],i)=>'<button type="button" class="'+v+'" data-e4="sample:'+v+'"><img alt="" src="'+samples[i%4].src+'"><b>'+t+'</b><small>预览效果</small></button>').join('')+'</div>'+
                  check('member','仅登录用户',x.member)+f('访问口令 · 留空保持','pin','','password','autocomplete=new-password')+(x.locked?check('clear','取消口令'):'')+
                    f('背景音乐', 'music', x.music) +
                    f(
                      '上传音乐',
                      '',
                      '',
                      'file',
                      'accept="audio/*" id="audio40"',
                    ) +
                    f(
                      '批量加入照片和视频',
                      'media',
                      '',
                      'file',
                      'multiple accept="image/*,video/*"',
                    ) +
                    '<div id="mediaList" class="stack"></div>' +
                    b('preview', '预览')) +
              check('live', '开放访问', x.live),
            '保存',
          ),
      )
      const el = $('form', edit)
      let cover=x.cover,busy=0
      function fields() {
        if (isForm)
          $('#fields40').innerHTML = state
            .map((t, i) =>
              box(
                pair(
                  f(
                    '问题 ' + (i + 1),
                    'label' + i,
                    t.label,
                    'text',
                    'required',
                  ) + sel('类型', 'type' + i, t.type, types),
                ) +
                  f(
                    '选择题的选项 · 用 | 分隔',
                    'opt' + i,
                    t.options.join('|'),
                  ) +
                  (i?pair(sel('显示条件','when'+i,t.when||'',Object.fromEntries([['','始终显示'],...state.slice(0,i).map((q,n)=>[q.key,(n+1)+' · '+q.label])]))+f('前题答案等于','equals'+i,t.equals||'')):'')+
                  row(
                    check('req' + i, '必填', t.required) +
                      b('up:' + i, '上移') +
                      b('del:' + i, '删除'),
                  ),
              ),
            )
            .join('')
        else if (!short)
          $('#mediaList').innerHTML = media
            .map((m, i) =>
              row(
                (m.video ? '<video muted controls' : '<img alt=""') +
                  ' width=100 src="' +
                  esc(safe(m.src)) +
                  '">' +
                  (m.video ? '</video>' : '') +
                  f('说明', 'caption' + i, m.caption) +
                  f('日期','date'+i,m.date,'date')+f('地点','place'+i,m.place)+
                  b('up:' + i, '上移') + b('down:'+i,'下移')+(m.video?'':b('cover:'+i,m.src===cover?'✓ 封面':'设为封面'))+
                  b('del:' + i, '移除'),
              ),
            )
            .join('')
      }
      function collect() {
        const d = values(el)
        if (isForm)
          state.forEach((t, i) =>
            Object.assign(t, {
              label: d['label' + i],
              type: d['type' + i],
              options: [
                ...new Set(
                  d['opt' + i]
                    .split('|')
                    .map((x) => x.trim())
                    .filter(Boolean),
                ),
              ],
              when:d['when'+i]||'',equals:(d['equals'+i]||'').trim(),required: !!d['req' + i],
            }),
          )
        else media.forEach((t,i)=>Object.assign(t,{caption:d['caption'+i],date:d['date'+i],place:d['place'+i]}))
        return {
          title: d.title,
          intro: d.intro,
          live: !!d.live,
          start: Date.parse(d.start) || 0,
          end: Date.parse(d.end) || 0,
          cap: +d.cap || 0,
          hidden: !!d.hidden,
          ...(short
            ? { url: d.url }
            : isForm
              ? {
                  fields: state,
                  thanks: d.thanks,
                  once: !!d.once,
                  member: !!d.member,
                }
              : {
                  style: d.style,
                  music: d.music,
                  page: d.page,
                  media,
                  member:!!d.member,cover:media.find(m=>m.src===cover)?.src||media.find(m=>!m.video)?.src,
                }),
        }
      }
      fields()
      if (!short && !isForm) {
        el.elements.media.onchange = safeRun(async () => {
          collect()
          busy++
          try{for (const file of el.elements.media.files) {
            toast('正在上传 ' + file.name)
            const src=await files(file,'纪念册','private')
            collect()
            media.push({src,
              caption: file.name,
              video: file.type.startsWith('video/'),
            })
            fields()
          }
          }finally{busy--;el.elements.media.value=''}
        })
        $('#audio40').onchange = safeRun(
          async e=>{if(!e.target.files[0])return;busy++;try{el.elements.music.value=await files(e.target.files[0],'纪念册音乐','private')}finally{busy--}},
        )
      }
      listen(edit, (a, j) => {
        if (a === 'back') return reload()
        const y = collect(),
          arr = isForm ? state : media
        if(a==='sample'){el.elements.style.value=y.style=j;a='preview'}
        if (a === 'preview') {
          modal('发布预览', '<div class="stack e40" id="preview40"></div>')
          const p = $('#preview40')
          if (isForm) questionnaire(p,state)
          else {
            if(!y.media.length&&!y.page){y.media=samples;y.title=y.title||'山海之间';y.intro='模板示例 · 示例照片不会保存到你的纪念册'}
            album(p,y)
          }
          return
        }
        if (a === 'add') state.push(make('新问题'))
        if (Object.hasOwn(templates, a) && confirm('使用模板替换当前问题？'))
          state.splice(
            0,
            state.length,
            ...templates[a].map((n) =>
              make(
                n,
                {
                  邮箱: 'email',
                  留言: 'area',
                  联系电话: 'phone',
                  参加日期: 'date',
                  满意度: 'rating',
                  建议: 'area',
                  选择一项: 'radio',
                }[n],
              ),
            ),
          )
        if (a === 'up' && +j > 0) arr.splice(j - 1, 0, ...arr.splice(j, 1))
        if(a==='down'&&+j<arr.length-1)arr.splice(+j+1,0,...arr.splice(+j,1))
        if(a==='cover')cover=arr[+j].src
        if (a === 'del') arr.splice(+j, 1)
        fields()
      })
      submit(el, async (d) => {
        if(busy)throw Error('素材上传中，请稍后保存')
        const data = collect()
        if(isForm&&state.some(q=>['radio','multi','select'].includes(q.type)&&q.options.length<2))throw Error('选择题至少需要两个不同选项')
        if (isForm && new Set(state.map((t) => t.label)).size !== state.length)
          throw Error('问题名称不能重复')
        if (!short && !isForm && !(media.length || safe(data.page)))
          throw Error('请加入照片、视频或成品网页')
        await api(path, {
          id: short ? d.slug : x.id,
          data,
          save: true,
          rev: x.rev || 0,
          pin: d.pin,
          clear: !!d.clear,
        })
        toast('已保存')
        await reload()
      })
    })
  })
}
