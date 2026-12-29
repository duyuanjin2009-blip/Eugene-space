import { $, api, field, modal, sheet, esc, toast } from './ui.js'
import { form, submit, values, b } from './portal.js'
import { sourceInfo } from './origin.js'
export function importPost(apply) {
  modal(
    '转载文章',
    form(
      '<div class="import36"><strong>从文章链接读取</strong><small>微信公众号 · 知乎 · 掘金 · CSDN · 博客园 · 简书 · 51CTO</small>' +
        field(
          '原文链接',
          'url',
          '',
          'url',
          'required maxlength="2048" placeholder="粘贴 https://…"',
        ) +
        '<div class="spread"><label><input type="checkbox" name="images"> 保留原站图片链接</label><label><input type=checkbox name=cache> 将获授权的图片存入公开 R2（每张最多 1 MB）</label>' +
        b('extract', '一键读取', 'primary') +
        '</div><small aria-live="polite" id="hint36">仅读取公开内容。外链图片可能失效，建议用媒体库替换。</small></div>' +
        '<div class="stack" id="paper36" hidden>' +
        field('文章标题', 'title', '', 'text', 'maxlength="120"') +
        field('原作者 / 公众号', 'author', '', 'text', 'maxlength="80"') +
        field('摘要', 'subtitle', '', 'area', 'maxlength="240"') +
        field(
          '正文 · Markdown',
          'body',
          '',
          'area',
          'maxlength="140000" placeholder="可粘贴已获授权的正文"',
        ) +
        '</div>' +
        b('paste', '手动粘贴正文') +
        '<div id="origin36" class="origin36">填写网址后自动注明来源</div><label><input type=checkbox required> 已核对来源和正文，并有权转载</label>',
      '导入编辑器 · 不发布',
    ),
  )
  const f = $('.sheetbody form'),
    el = f.elements,
    read = $('[data-do=extract]', f),
    paste = $('[data-do=paste]', f),
    hint = $('#hint36'),
    paper = $('#paper36'),
    go = $('button[type=submit]', f)
  go.disabled = true
  const reveal = () => {
    paste.hidden = true
    paper.hidden = false
    go.disabled = false
  }
  const source = () => {
    const s = sourceInfo(el.url.value)
    $('#origin36', f).textContent = s
      ? '转载自 ' + s.platform + ' · ' + new URL(s.url).hostname
      : '请填写完整的原文链接'
    return s
  }
  el.url.oninput = source
  paste.onclick = () => {
    reveal()
    el.title.focus()
  }
  read.onclick = async () => {
    if (!source()) return el.url.reportValidity() && toast('请填写公开文章网址')
    if (
      el.body.value.trim() &&
      !confirm('重新读取会替换本窗口的内容，继续吗？')
    )
      return
    const url = el.url.value
    read.disabled = go.disabled = el.url.readOnly = true
    paste.hidden = true
    hint.textContent = '正在提取标题、作者和正文…'
    try {
      const a = await api('friend', {
        op: 'article',
        url,
        images: el.images.checked||el.cache.checked,
      })
      if (!f.isConnected) return
      el.url.value = a.url
      source()
      for (const k of ['title', 'author', 'body']) el[k].value = a[k] || ''
      el.subtitle.value = a.description || ''
      hint.textContent =
        '已读取 ' + a.body.length + ' 字符，请对照原文核对作者、图片和末段。'
    } catch (e) {
      hint.textContent = e.message + '。可在下方粘贴已获授权的正文。'
    } finally {
      read.disabled = el.url.readOnly = false
      reveal()
    }
  }
  submit(f, async (d) => {
    const s = source()
    if (!s || !d.title.trim() || !d.body.trim())
      throw Error('请补全原文链接、标题和正文')
    if(el.cache.checked){
      const urls=[...new Set([...d.body.matchAll(/!\[[^\]\n]*\]\((https?:\/\/[^)\s]+)\)/g)].map(m=>m[1]))]
      let count=0
      for(const url of urls.slice(0,20)){
        hint.textContent='正在转存图片 '+(count+1)+' / '+urls.length
        try{
          const {path}=await api('friend',{op:'image',url})
          d.body=d.body.replaceAll(']('+url+')',']('+path+')')
          count++
        }catch{}
      }
      el.body.value=d.body
      if(count<urls.length&&!confirm('已转存 '+count+' / '+urls.length+' 张，未成功的图片将保留原链接。继续导入？'))return
    }
    if (
      await apply({
        sourceUrl: s.url,
        title: d.title.trim(),
        author: d.author.trim() || '原作者未署名',
        subtitle: d.subtitle.trim(),
        body: d.body.trim(),
      })
    ) {
      sheet.close()
      toast('已导入编辑器，请预览后再发布')
    }
  })
}
