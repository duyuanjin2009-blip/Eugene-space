import {
  $,
  $$,
  S,
  modal,
  sheet,
  esc,
  field,
  link,
  api,
  copy,
  toast,
  names,
  external,
  icon,
} from './ui.js'
let memory = [],
  controller
const action = (id, label) =>
  '<button type="button" class="soft" data-ai="' +
  id +
  '">' +
  label +
  '</button>'
async function answer(data, signal, update) {
  const r = await fetch('/api/assist', {
    method: 'POST',
    headers: { 'X-Space': '1', 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
    signal,
  })
  if (!r.headers.get('content-type')?.includes('event-stream')) {
    const x = await r.json()
    if (x.error) throw Error(x.error)
    update('', x.refs, x.message)
    return
  }
  const reader = r.body.pipeThrough(new TextDecoderStream()).getReader()
  let buf = '',
    text = '',
    refs = []
  for (;;) {
    const { value, done } = await reader.read()
    if (done && !buf.trim()) break
    buf += done ? '\n' : value
    const lines = buf.split('\n')
    buf = lines.pop()
    for (const line of lines) {
      if (!line.startsWith('data:')) continue
      const raw = line.slice(5).trim()
      if (!raw || raw === '[DONE]') continue
      const out = JSON.parse(raw)
      if (out.refs) refs = out.refs
      if (out.error || out.errors?.length)
        throw Error('模型没有完成回答，请重试')
      text += out.response || out.choices?.[0]?.delta?.content || ''
      update(text, refs, '')
    }
    if (done) break
  }
  if (!text) update('', refs, '模型没有返回文字，以下是站内检索结果')
}
const links = (refs) =>
  (refs || [])
    .map((v, i) =>
      v.key === 'status'
        ? external('https://status.duyuanjin2009.site', '运行状态')
        : link(v.key, '[' + (i + 1) + '] ' + esc(v.title), 'soft'),
    )
    .join('')
function chat(root, query = '') {
  const current = location.hash.slice(1) || 'home',
    scope =
      names[current] || S.c.items.find((a) => 'item/' + a.id === current)?.title
  const starter = [
    '找一下站内的固件和课堂工具',
    '有哪些游戏和 3D 作品？',
    '现在服务状态怎么样？',
  ]
  if (current.startsWith('item/'))
    starter.unshift('总结当前项目，说明版本和使用方法')
  const selected = window.getSelection()?.toString().trim().slice(0, 400)
  root.innerHTML = `<div class="spread"><b>${icon('star')} Eugene AI</b><div class="flow">${action('clear', '清空')}${root.closest('dialog') ? action('expand', '展开') : ''}</div></div><div class="transcript" aria-live="polite"></div><form class="stack"><div class="flow"><select aria-label="参考范围" class="entry"><option value="all">全站公开资料</option>${scope && !['admin', 'vault', 'assistant', 'home', 'desk'].includes(current) ? '<option value="page">当前 · ' + esc(scope) + '</option>' : ''}</select>${selected && !['admin', 'vault', 'receive'].includes(S.page) ? action('quote', '引用选中文字') : ''}</div><div class="composer"><textarea rows="2" aria-label="问题" placeholder="查找内容，或问我怎么用…" required maxlength="420"></textarea><button type="submit" class="primary">发送</button></div><small>回答可能有误，请核对来源。请勿输入密码或提取码。</small></form>`
  const log = $('.transcript', root),
    input = $('textarea', root),
    form = $('form', root),
    submit = $('[type=submit]', form)
  const draw = () => {
    log.innerHTML =
      memory
        .map(
          (m, i) =>
            `<article><p class="askline">${esc(m.question)}</p><p class="copy">${esc(m.text || m.note || '正在查找资料…')}</p>${m.png ? '<img alt="二维码" class="qr-result" src="' + m.png + '">' : ''}<div class="flow">${links(m.refs)}</div><div class="flow">${m.text ? action('copy:' + i, '复制') : ''}${m.done ? action('retry:' + i, '重新生成') : ''}${m.note ? action('search:' + i, '普通搜索') : ''}${m.png ? '<a class="soft" download="QR.png" href="' + m.png + '">保存二维码</a>' : ''}${m.qr ? link('qr', '打开二维码工具', 'soft') : ''}</div></article>`,
        )
        .join('') ||
      '<div class="greeting stack"><h2>想了解什么？</h2>' +
        starter.map((q, i) => action('start:' + i, q)).join('') +
        '</div>'
    log.scrollTop = log.scrollHeight
  }
  function cancel() {
    controller?.abort()
    controller = null
  }
  function close() {
    cancel()
    sheet.removeEventListener('close', close)
    window.removeEventListener('hashchange', close)
  }
  if (root.closest('dialog')) sheet.addEventListener('close', close)
  window.addEventListener('hashchange', close)
  const send = async () => {
    if (controller) {
      cancel()
      return
    }
    const question = input.value.trim()
    if (!question) return
    input.value = ''
    const prev = memory.at(-1)
    const m = { question, text: '', refs: [] }
    memory = [...memory.slice(-9), m]
    const job = new AbortController()
    controller = job
    submit.textContent = '停止'
    input.required = false
    const change = () => {
      if (root.isConnected) draw()
    }
    change()
    try {
      const conv = question.match(
        /(-?\d{1,100})\s*(?:转换?成?|换算为|转为)\s*(二|八|十六|2|8|16)\s*进制/,
      )
      if (conv) {
        m.text =
          '本机计算结果　' +
          BigInt(conv[1])
            .toString({ 二: 2, 八: 8, 十六: 16 }[conv[2]] || Number(conv[2]))
            .toUpperCase()
        m.refs = [{ key: 'convert', title: '进制转换' }]
      } else if (/二维码/.test(question)) {
        m.text = '打开二维码工具后，粘贴文字或网址，即可在本机生成并保存。'
        m.qr = true
        const value =
          question.match(/二维码\s*[:：]\s*(.+)/)?.[1] ||
          question.match(/https?:\/\/[^\s，。]+/)?.[0]
        if (value) {
          const canvas = document.createElement('canvas')
          const qr = (await import('./qr.js')).default
          qr(canvas, value)
          m.png = canvas.toDataURL()
          m.text = '已在本机生成二维码，内容为 ' + value
        }
      } else
        await answer(
          {
            question,
            current,
            scope: $('select', form).value,
            previous:
              prev && !prev.qr
                ? prev.question + '\n' + prev.text.slice(0, 260)
                : '',
          },
          job.signal,
          (text, refs, note) => {
            Object.assign(m, { text, refs, note })
            change()
          },
        )
    } catch (e) {
      m.note = job.signal.aborted ? '已停止' : e.message || '连接中断'
      if (m.text) m.text += '\n' + m.note
    } finally {
      m.done = true
      if (controller === job) controller = null
      submit.textContent = '发送'
      input.required = true
      change()
    }
  }
  root.onclick = async (e) => {
    const cmd = e.target.closest('[data-ai]')?.dataset.ai
    if (!cmd) return
    const [k, n] = cmd.split(':')
    if (k === 'clear') {
      cancel()
      memory = []
      draw()
    }
    if (k === 'expand') {
      sheet.classList.toggle('expanded')
      e.target.textContent = sheet.classList.contains('expanded')
        ? '收起'
        : '展开'
    }
    if (k === 'quote') {
      input.value = selected
      input.focus()
    }
    if (k === 'copy') await copy(memory[n].text)
    if (k === 'search') {
      const q = memory[n].question
      close()
      ;(await import('./pages.js')).search(q)
    }
    if (k === 'retry' || k === 'start') {
      input.value = k === 'retry' ? memory[n].question : starter[n]
      if (!controller) send()
    }
  }
  input.onkeydown = (e) => {
    if (
      e.key === 'Enter' &&
      !e.isComposing &&
      !e.shiftKey &&
      innerWidth > 760
    ) {
      e.preventDefault()
      if (!controller) send()
    }
  }
  form.onsubmit = (e) => {
    e.preventDefault()
    e.stopPropagation()
    send()
  }
  draw()
  input.value = query
  if (innerWidth > 760) input.focus()
}
export function openAssistant(query = '') {
  if ($('#assistantPage')) {
    $('#assistantPage textarea').focus()
    return
  }
  modal('全站助手', '<div class="aichat"></div>', 'aidrawer')
  chat($('.aichat', sheet), query)
}
export function assistantPage(wrap) {
  wrap('全站助手', '<section class="box aichat" id="assistantPage"></section>')
  chat($('#assistantPage'))
}
export function writing(form) {
  const area = form?.elements.body
  if (!area) return
  const box = document.createElement('details')
  box.className = 'writer'
  box.innerHTML = `<summary>✦　AI 辅助写作</summary><div class="stack"><small>请核对将发送的文字。只发送下方文本，不发送附件。生成后可编辑。</small>${field('参考材料', 'excerpt', '', 'area', 'maxlength="1400"')}${field('要求', 'instruction', '根据材料起草简洁的中文说明，保留版本和限制，不虚构信息。', 'text', 'maxlength=420')}${action('compose', '生成建议')}<p class="copy"></p></div>`
  area.closest('label').after(box)
  box.ontoggle = () => {
    if (box.open && !form.elements.excerpt.value)
      form.elements.excerpt.value = [
        form.elements.title?.value,
        form.elements.subtitle?.value,
        form.elements.version?.value,
        area.value,
        $('#repoPreview details p', form)?.textContent,
        ...$$('.warning', form).map((n) => n.textContent),
      ]
        .filter(Boolean)
        .join('\n')
        .slice(0, 1400)
  }
  let job
  box.onclick = async (e) => {
    const b = e.target.closest('[data-ai]')
    if (!b) return
    const p = $('p', box)
    if (b.dataset.ai === 'apply') {
      if (
        !area.value ||
        confirm('用这份建议替换编辑框内容？保存前可继续修改。')
      ) {
        area.value = p.textContent
        box.open = false
      }
      return
    }
    if (job) {
      job.abort()
      return
    }
    const excerpt = form.elements.excerpt.value.trim()
    if (!excerpt) {
      p.textContent = '请先填写参考材料'
      return
    }
    $('[data-ai=apply]', box)?.remove()
    b.textContent = '停止'
    job = new AbortController()
    try {
      let result = ''
      await answer(
        {
          question: form.elements.instruction.value,
          scope: 'page',
          current: 'admin',
          excerpt,
        },
        job.signal,
        (text, refs, note) => {
          result = text
          p.textContent = text || note
        },
      )
      if (result)
        p.insertAdjacentHTML('afterend', action('apply', '填入编辑框'))
    } catch (err) {
      p.textContent = job.signal.aborted ? '已停止' : err.message
    } finally {
      b.textContent = '生成建议'
      job = null
    }
  }
}
export async function assistantSettings() {
  const root = $('#aiSettings'),
    {
      sections,
      settings: s,
      counts: c,
      model,
      connected,
    } = await api('admin/ai')
  const tick = (k, t, checked) =>
    '<label class="tick"><input type="checkbox" name="' +
    k +
    '" ' +
    (checked ? 'checked' : '') +
    '>' +
    esc(t) +
    '</label>'
  root.innerHTML = `<h2>全站 AI 助手</h2><small>Workers AI · ${esc(model)} · ${connected ? '已绑定' : '未连接'}</small><div class="box">今日已请求 ${c.requests || 0} / ${s.limit} 次　访客 ${c.guest || 0}　站主 ${c.owner || 0}　失败或中断 ${(c.failure || 0) + (c.interrupt || 0)}</div><form class="stack">${tick('owner', '站主问答及辅助写作', s.owner)}${tick('guest', '访客问答', s.guest)}${field('每日模型请求上限（北京时间，最多 20 次）', 'limit', s.limit, 'number', 'min=1 max=20 required')}<small>先扣次数再调用，失败也计入限额。实际用量以 Cloudflare 为准。用尽时自动切换站内检索。</small><h2>允许检索的公开栏目</h2><div class="grid">${Object.entries(
    sections,
  )
    .map(([k, v]) => tick('include-' + k, v, !s.omit.includes(k)))
    .join(
      '',
    )}</div><button class="primary">保存设置</button><p class="warning"></p></form>${link('assistant', '打开助手', 'soft')}`
  $('form', root).onsubmit = async (e) => {
    e.preventDefault()
    e.stopPropagation()
    const d = new FormData(e.target)
    try {
      await api('admin/ai', {
        owner: d.has('owner'),
        guest: d.has('guest'),
        limit: Number(d.get('limit')),
        omit: Object.keys(sections).filter((k) => !d.has('include-' + k)),
      })
      toast('设置已更新')
      await assistantSettings()
    } catch (err) {
      $('.warning', root).textContent = err.message
    }
  }
}
