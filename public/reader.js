import {credit} from './origin.js'
import {
  $,
  $$,
  S,
  esc,
  link,
  toast,
  list,
  find,
  safe,
  external,
  modal,
  sheet,
  copy,
} from './ui.js'
import { b, row, bind } from './portal.js'
import { markdown } from './rich.js'
import { capture } from './space4.js'
export async function renderArticle(root, text = '') {
  const blocks = text.split(
    /(^::(?:提示|视频|音乐|下载|文章|进度|网页|按钮|倒计时|图片)\|[^\n]*$)/gm,
  )
  root.replaceChildren()
  for (const chunk of blocks) {
    if (!chunk.trim()) continue
    const block = document.createElement('div')
    root.append(block)
    if (!chunk.startsWith('::') || chunk.includes('\n')) {
      await markdown(block, chunk)
      continue
    }
    const [t, label, url] = chunk.slice(2).split('|')
    if (t === '提示') block.innerHTML = '<aside>' + esc(label) + '</aside>'
    else if (t === '进度')
      block.innerHTML =
        esc(label) +
        ' <progress max="100" value="' +
        Math.min(100, Math.max(0, +url || 0)) +
        '"></progress>'
    else if (t === '倒计时')
      block.textContent =
        label +
        ' · ' +
        (Date.parse(url) > Date.now()
          ? '还有 ' +
            Math.ceil((Date.parse(url) - Date.now()) / 86400000) +
            ' 天'
          : '已到期')
    else if (t === '文章' && find(url))
      block.innerHTML = link(
        'item/' + url,
        esc(find(url).title) + ' ↗',
        'box stack',
      )
    else if (safe(url)) {
      const href = esc(safe(url))
      block.innerHTML =
        t === '视频'
          ? '<video controls preload="metadata" src="' + href + '"></video>'
          : t === '音乐'
            ? '<audio controls src="' + href + '"></audio>'
            : t === '图片'
              ? '<img loading="lazy" alt="' +
                esc(label) +
                '" src="' +
                href +
                '">'
              : external(url, (t === '下载' ? '↓ ' : '') + (label || t))
    } else block.textContent = chunk
  }
}
export async function read(a, node) {
  const root = document.createElement('section')
  root.className = 'read4'
  node.replaceWith(root)
  const article = a.type === 'blog' || a.type === 'works'
  if (!article) return markdown(root, a.body || '')
  const similar = list(a.type)
    .filter((x) => x.id !== a.id)
    .sort(
      (x, y) =>
        Number(y.category === a.category) - Number(x.category === a.category),
    )
    .slice(0, 4)
  root.innerHTML =
    '<progress max="1" value="0" id="reading4"></progress>' +
    row(
      b('smaller', 'A−') +
        b('bigger', 'A＋') +
        b('space', '行距') +
        b('focus', '专注阅读') +
        b('print', '打印 / PDF') +
        b('picture', '分享长图') +
        b('summary', 'AI 摘要') +
        b('ask', '问文章') +
        b('translate','翻译')+b('speech','朗读 / 停止')+b('mark','选文批注')+
        b('marks','我的批注')+(a.type==='blog'?b('rss','复制 RSS 订阅地址'):'')+
        (a.type === 'blog' && S.admin
          ? link('publish/' + a.id, '编辑文章', 'soft')
          : ''),
    ) +
    '<div id="article4"><small>' +
    esc(
      [
        a.author,
        a.category,
        a.series,
        a.tags,
        (a.body || '').length + ' 字',
        Math.max(1, Math.ceil((a.body || '').length / 400)) + ' 分钟',
      ]
        .filter(Boolean)
        .join(' · '),
    ) +
    '</small>'+credit(a,esc)+'<div id="toc4"></div><div id="prose4"></div><small>' +
    esc(a.copyright || '') +
    '</small></div>' +
    (similar.length
      ? '<h3>继续浏览</h3>' +
        row(
          similar
            .map((x) => link('item/' + x.id, esc(x.title), 'soft'))
            .join(''),
        )
      : '')
  const content = $('#prose4', root),
    progress = $('#reading4', root)
  await renderArticle(content, a.body)
  if (!root.isConnected) return
  const headings = $$('h1,h2,h3', content),
    toc = $('#toc4', root)
  if (headings.length)
    toc.innerHTML =
      '<details><summary>文章目录 · ' +
      headings.length +
      '</summary>' +
      headings
        .map((h, i) => '<div>' + b('to:' + i, h.textContent) + '</div>')
        .join('') +
      '</details>'
  const key = 'es-read:' + a.id
  const track = () => {
    if (!root.isConnected) return
    const top = content.getBoundingClientRect().top
    const ratio = Math.max(
      0,
      Math.min(
        1,
        (90 - top) / Math.max(1, content.offsetHeight - innerHeight + 140),
      ),
    )
    progress.value = ratio
    if (localStorage.esPrivate !== '1') localStorage[key] = ratio
  }
  const last = localStorage.esPrivate === '1' ? 0 : Number(localStorage[key])
  if (last > 0.03 && last < 0.99)
    toc.insertAdjacentHTML(
      'afterbegin',
      b('resume', '继续上次阅读 · ' + Math.round(last * 100) + '%'),
    )
  if(last>0.03&&last<0.99&&!location.hash.includes('comment')&&!location.search.includes('start')){
    requestAnimationFrame(()=>{if(root.isConnected&&scrollY<10)scrollBy(0,content.getBoundingClientRect().top-90+last*Math.max(1,content.offsetHeight-innerHeight+140))})
  }
  content.style.fontSize = (Number(localStorage.esFont) || 17) + 'px'
  content.style.lineHeight = localStorage.esLine || '1.85'
  addEventListener('scroll', track, { passive: true })
  addEventListener(
    'hashchange',
    () => {
      removeEventListener('scroll', track)
      document.body.classList.remove('focus4')
    },
    { once: true },
  )
  for (const img of $$('img', content))
    img.onclick = () =>
      modal(
        '图片预览',
        '<img src="' + esc(img.src) + '" style="max-width:100%">',
      )
  const noteKey='readingNotes5:'+a.id
  let marks=[],selection='',speaking=false
  if(localStorage.esPrivate!=='1')try{marks=JSON.parse(localStorage[noteKey]||'[]')}catch{}
  const readSelection=()=>{
    const sel=getSelection()
    if(sel?.rangeCount && content.contains(sel.anchorNode)&&content.contains(sel.focusNode))
      selection=sel.toString().trim().slice(0,1500)
  }
  document.addEventListener('selectionchange',readSelection)
  const persist=()=>{
    if(localStorage.esPrivate!=='1')localStorage[noteKey]=JSON.stringify(marks)
    else toast('隐私模式下批注仅在本页有效')
  }
  const highlight=()=>{
    for(const el of content.querySelectorAll('mark[data-note5]'))el.replaceWith(el.textContent)
    content.normalize()
    for(const item of marks){
      const walker=document.createTreeWalker(content,NodeFilter.SHOW_TEXT)
      while(walker.nextNode()){
        const node=walker.currentNode,idx=node.data.indexOf(item.text)
        if(idx<0||node.parentElement.closest('mark,code,pre'))continue
        const mark=document.createElement('mark')
        mark.dataset.note5=item.id;mark.title=item.note
        const middle=node.splitText(idx)
        middle.splitText(item.text.length)
        middle.replaceWith(mark);mark.append(middle);break
      }
    }
  }
  highlight()
  addEventListener('hashchange',()=>{
    document.removeEventListener('selectionchange',readSelection)
    if(speaking)window.speechSynthesis?.cancel()
  },{once:true})
  bind(root, async (act, i) => {
    if(act==='rss')return copy(location.origin+'/feed.xml')
    if(act==='speech'){
      if(!window.speechSynthesis)return toast('此浏览器不支持语音朗读')
      if(speaking){speechSynthesis.cancel();speaking=false;return}
      const parts=(selection||content.innerText).match(/[\s\S]{1,180}/g)||[]
      const next=()=>{
        if(!root.isConnected||!speaking||!parts.length){speaking=false;return}
        const msg=new SpeechSynthesisUtterance(parts.shift())
        msg.onend=next
        msg.onerror=()=>{if(speaking)toast('朗读中断，请检查设备语音服务');speaking=false}
        speechSynthesis.speak(msg)
      }
      speaking=true;next();return
    }
    if(act==='mark'){
      if(!selection)return toast('先选中正文，再点选文批注')
      const note=prompt('添加批注 · '+selection.slice(0,40))
      if(note===null)return
      marks.push({text:selection,note:note.slice(0,2000),id:crypto.randomUUID()})
      selection='';persist();highlight();return
    }
    if(act==='marks'){
      modal('本机批注',marks.map((m,i)=>'<article class="box stack"><blockquote>'+esc(m.text)+'</blockquote><p>'+esc(m.note)+'</p><div class="flow"><button class="soft" data-jump="'+i+'">定位</button><button class="soft" data-remove="'+i+'">删除</button></div></article>').join('')||'暂无批注')
      $('.sheetbody',sheet).onclick=e=>{
        const {jump,remove}=e.target.dataset
        if(jump!=null){
          const mark=Array.from(content.querySelectorAll('mark')).find(el=>el.dataset.note5===marks[jump].id)
          if(!mark)return toast('原文已修改或跨段，请按摘录查找')
          sheet.close();mark.scrollIntoView({block:'center'})
        }
        if(remove!=null){marks.splice(+remove,1);persist();highlight();sheet.close()}
      }
      return
    }
    if (act === 'to'){toc.querySelector('details').open=false;headings[i].scrollIntoView()}
    if (act === 'resume')
      scrollBy(
        0,
        content.getBoundingClientRect().top -
          90 +
          last * Math.max(1, content.offsetHeight - innerHeight + 140),
      )
    if (act === 'focus') document.body.classList.toggle('focus4')
    if (act === 'print') window.print()
    if (act === 'picture') await capture($('#article4', root), a.title)
    if (act === 'space')
      content.style.lineHeight = localStorage.esLine =
        content.style.lineHeight === '1.85' ? '2.2' : '1.85'
    if (['smaller', 'bigger'].includes(act)) {
      localStorage.esFont = Math.min(
        30,
        Math.max(
          14,
          parseInt(content.style.fontSize) + (act === 'smaller' ? -1 : 1),
        ),
      )
      content.style.fontSize = localStorage.esFont + 'px'
    }
    if (['ask','summary','translate'].includes(act)) {
      const language=act==='translate'&&prompt('将文章交给已配置的 AI 翻译，目标语言','英语')
      if(act==='translate'&&!language)return
      const q = act === 'ask' ? prompt('针对本文提问') : act==='translate'?'保留段落和格式，译为'+language:'概括文章重点'
      if (!q) return
      const size=(S.admin?44000:3600)-q.length-a.title.length
      if(size<200)return toast('问题过长，请精简后再问')
      const pages=Math.ceil(a.body.length/size)||1
      const page=pages>1?Number(prompt('文章共 '+pages+' 段，请选择阅读段落（1–'+pages+'）',1)):1
      if(!Number.isInteger(page)||page<1||page>pages)return
      const ctrl=new AbortController()
      modal('文章助手', '<small>阅读范围 · '+page+' / '+pages+'</small><div id="answer4">正在阅读…</div>')
      sheet.addEventListener('close',()=>ctrl.abort(),{once:true})
      const out = $('#answer4')
      try {
        const { ask } = await import('./studio3.js')
        await markdown(
          out,
          await ask(
            q +
              '\n文章资料：' +
              a.title +
              '\n' +
              a.body.slice((page-1)*size,page*size),
            {},
            ctrl.signal,
            (t) => (out.textContent = t),
          ),
        )
      } catch (e) {
        out.textContent = e.message
      }
    }
  })
}
