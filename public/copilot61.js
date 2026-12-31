import { S, esc as e, toast, names, on } from './ui.js'
import { stations } from './edition.js'
import { answer } from './assistant.js'
import {
  card,
  button,
  pick,
  tick,
  input,
  row,
  el,
  go,
  bind,
  local,
} from './space61.js'

async function extract(f) {
  if (f.size > 12 * 1024 * 1024) throw Error('请选择 12 MB 以内的文件')
  const ext = f.name.toLowerCase().split('.').pop()
  if (f.type.startsWith('image/')) {
    const { compress } = await import('./importer.js')
    const file = await compress(f, 1024, 75, 'jpeg')
    const image = await new Promise((resolve, reject) => {
      const r = new FileReader()
      r.onload = () => resolve(r.result)
      r.onerror = () => reject(r.error)
      r.readAsDataURL(file)
    })
    return { image }
  }
  const data = await f.arrayBuffer()
  if (ext === 'pdf') {
    const pdf = await import('./vendor/pdf.js')
    pdf.GlobalWorkerOptions.workerSrc = '/vendor/pdf.worker.js'
    const doc = await pdf.getDocument({ data, isEvalSupported: false }).promise
    try {
      let text = ''
      for (
        let i = 1;
        i <= Math.min(doc.numPages, 50) && text.length < 50000;
        i++
      )
        text +=
          (await (await doc.getPage(i)).getTextContent()).items
            .map((x) => x.str)
            .join(' ') + '\n'
      return { text }
    } finally {
      await doc.destroy()
    }
  }
  if (ext === 'docx')
    return {
      text: (
        await (
          await import('./vendor/word.js')
        ).default.extractRawText({ arrayBuffer: data })
      ).value,
    }
  if (ext === 'xlsx') {
    const { default: Excel } = await import('./vendor/book.js'),
      book = new Excel.Workbook()
    await book.xlsx.load(data)
    let text = ''
    book.eachSheet((sheet) => {
      text += sheet.name + '\n'
      sheet.eachRow((r) => {
        if (text.length < 50000)
          text +=
            r.values.map((x) => x?.result ?? x?.text ?? x).join('\t') + '\n'
      })
    })
    return { text }
  }
  if (!['md', 'txt', 'csv', 'json'].includes(ext))
    throw Error('请选择支持的文档或图片')
  return { text: new TextDecoder().decode(data) }
}
export function copilot(root) {
  const [memo, save] = local('memory', { notes: '' })
  const roles = {
    问答: '通用问答',
    讲解: '学习导师',
    代码审阅: '开发助手',
    文章摘要: '文章摘要',
    聊天纪要: '聊天纪要',
    识别图片文字: '图片识别 · OCR',
  }
  const models = Object.fromEntries((S.models || []).map((m) => [m, m]))
  root.innerHTML =
    card(
      '站内导航',
      input(
        '想找什么',
        'find',
        '',
        'search',
        'placeholder="手机验证码、个性主页、游戏…"',
      ) + '<div class="flow" id="links61"></div>',
    ) +
    card(
      '智能管家',
      pick('任务', 'role', roles, '问答') +
        '<label>问题或需总结的内容<textarea class="entry" name="prompt" placeholder="输入问题，或粘贴已获授权的聊天记录"></textarea></label>' +
        row(button('voice', '语音输入') + button('article', '载入公开文章')) +
        '<label>本地提取 · PDF 前 50 页、Word、Excel、文本或图片<input class="entry" type="file" name="source" accept=".pdf,.docx,.xlsx,.txt,.md,.csv,.json,image/*"></label>' +
        '<small id="file61"></small><img hidden alt="待发送图片" style="max-width:180px"><textarea hidden name="doc" class="entry" aria-label="即将发送的文件内容"></textarea>' +
        (S.admin
          ? pick('主模型', 'model', { '': '自动', ...models }) +
            pick('对照模型 · 额外调用一次', 'compare', {
              '': '不比较',
              ...models,
            }) +
            tick('本次附上文件清单和近 14 天访问统计', 'analysis', false) +
            go('cost', '用量与成本')
          : '') +
        '<small>点击发送后，问题、预览资料和勾选的偏好将发送给站点配置的 AI 服务。请先删除敏感信息。</small>' +
        row(
          button('ask', '发送', true) +
            button('stop', '停止') +
            button('clear', '清空本次资料'),
        ) +
        '<div id="reply61" aria-live="polite"></div>',
    ) +
    card(
      '本机记忆',
      '<label>常用偏好<textarea name="notes" class="entry" maxlength="500">' +
        e(memo.notes) +
        '</textarea></label>' +
        tick('本次附上偏好', 'use', false) +
        row(button('save', '保存在本机') + button('forget', '删除记忆')),
    )
  const field = (k) => el('[name=' + k + ']', root),
    out = el('#reply61', root),
    pic = el('img', root),
    note = el('#file61', root)
  const find = () => {
    const v = field('find').value.trim().toLowerCase()
    el('#links61', root).innerHTML =
      Object.values(stations)
        .flat()
        .filter(
          (k) => on(k) && ((names[k] || '') + k).toLowerCase().includes(v),
        )
        .slice(0, 8)
        .map((k) => go(k, names[k]))
        .join('') || '暂无匹配，请尝试其他关键词'
  }
  field('find').oninput = find
  find()
  let controller,
    rec,
    serial = 0
  const limit = S.admin ? 48000 : 4000
  function reset() {
    serial++
    field('doc').value = ''
    field('doc').hidden = true
    pic.removeAttribute('src')
    pic.hidden = true
    note.textContent = ''
  }
  function preview(text) {
    field('doc').value = text.slice(0, limit - 600)
    field('doc').hidden = false
    note.textContent =
      (text.length > limit - 600 ? '已截取开头，' : '') + '请核对以下内容后发送'
  }
  field('source').onchange = async (ev) => {
    reset()
    const n = serial,
      f = ev.target.files[0]
    if (!f) return
    note.textContent = '正在本机解析…'
    try {
      const { image, text } = await extract(f)
      if (n !== serial) return
      if (image) {
        pic.src = image
        pic.hidden = false
        note.textContent = '图片已压缩，请核对'
      } else if (text?.trim()) preview(text)
      else note.textContent = '未提取到文本，请改用图片识别'
    } catch (err) {
      if (n === serial) note.textContent = err.message
    }
  }
  bind(root, async (k) => {
    if (k === 'save' || k === 'forget') {
      if (k === 'forget') {
        field('notes').value = ''
        field('use').checked = false
      }
      memo.notes = field('notes').value
      save()
      toast(
        k === 'forget'
          ? '已删除偏好'
          : localStorage.esPrivate === '1'
            ? '隐私模式下仅本页有效'
            : '偏好已保存',
      )
    }
    if (k === 'clear') {
      controller?.abort()
      reset()
      field('source').value = ''
      out.replaceChildren()
      field('prompt').value = ''
    }
    if (k === 'stop') {
      controller?.abort()
      rec?.stop()
    }
    if (k === 'voice') {
      const Speech = window.SpeechRecognition || window.webkitSpeechRecognition
      if (!Speech) throw Error('当前浏览器暂不支持语音输入')
      if (!confirm('浏览器可能使用在线语音识别服务。开始录音？')) return
      rec = new Speech()
      rec.lang = 'zh-CN'
      rec.onresult = (ev) =>
        (field('prompt').value += ev.results[0][0].transcript)
      rec.onerror = (ev) => toast('语音输入失败 ' + ev.error)
      rec.start()
    }
    if (k === 'article') {
      const articles = S.c.items
        .filter(
          (x) =>
            x.type === 'blog' &&
            on(x.type) &&
            x.body &&
            !x.password &&
            !x.member &&
            !x.trash &&
            !x.draft,
        )
        .slice(0, 40)
      if (!articles.length) throw Error('暂无可导入文章，可粘贴正文')
      const idx = prompt(
        articles.map((x, i) => i + 1 + ' ' + x.title).join('\n') +
          '\n选择文章序号',
      )
      if (!articles[idx - 1]) return
      reset()
      field('source').value = ''
      field('role').value = '文章摘要'
      preview(articles[idx - 1].body)
    }
    if (k !== 'ask') return
    const image = pic.hidden ? undefined : pic.src,
      q = field('prompt').value.trim()
    if (!q && !image && !field('doc').value) throw Error('请填写问题或载入资料')
    const question = [
      field('role').value,
      q,
      field('use').checked ? field('notes').value : '',
      field('doc').value,
    ]
      .filter(Boolean)
      .join('\n')
    if (question.length > limit)
      throw Error('请删减 ' + (question.length - limit) + ' 字后再发送')
    const main = field('model')?.value || '',
      other = field('compare')?.value
    if (other && (!main || main === other))
      throw Error('比较时请选择两个不同的模型')
    out.replaceChildren()
    controller = new AbortController()
    for (const model of other ? [main, other] : [main]) {
      if (controller.signal.aborted || !root.isConnected) break
      const pre = document.createElement('pre'),
        title = document.createElement('strong')
      title.textContent = model || '回答'
      out.append(title, pre)
      pre.textContent = '正在生成…'
      try {
        await answer(
          {
            question,
            model,
            image,
            studio: true,
            analysis: !!field('analysis')?.checked,
          },
          controller.signal,
          (text, refs, status) => {
            pre.textContent = text || status || '…'
          },
        )
      } catch (err) {
        pre.textContent = controller.signal.aborted ? '已停止' : err.message
      }
    }
  })
}
