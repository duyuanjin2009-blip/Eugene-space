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
const memoryKey=()=>S.member?.uid?'esChat:'+S.member.uid:S.admin?'esChat:owner':'esChat'
let memory = JSON.parse(sessionStorage[memoryKey()] || '[]'),
  controller
const action = (id, label) =>
  '<button type="button" class="soft" data-ai="' +
  id +
  '">' +
  label +
  '</button>'
const localReason = (v, fallback) =>
  typeof v === 'string' && /[\u3400-\u9fff]/.test(v) && v.length < 280
    ? v
    : fallback
function apiIssue(status) {
  if (status === 429) return '请求暂时受限，请稍后重试'
  if ([401, 403].includes(status))
    return '此身份无权使用助手，请检查登录状态或访客权限'
  if ([408, 504, 524].includes(status)) return '连接超时，请稍后重试'
  if (status === 413) return '消息过长，请缩短消息或附件'
  if (status >= 500) return '服务暂时不可用，请稍后重试'
  return '未收到有效回复，请刷新后重试'
}
export async function answer(data, signal, update) {
  let text = '',
    refs = [],
    reader
  try {
    const send = () => fetch('/api/assist', {
      method: 'POST',
      headers: { 'X-Space': '1', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        language: document.documentElement.lang,
        ...data,
      }),
      signal,
    })
    let r=await send()
    if(r.status===503&&!signal?.aborted){
      const hint=r.headers.get('retry-after')
      const ms=hint?(isNaN(+hint)?Date.parse(hint)-Date.now():+hint*1000):1200+Math.random()*800
      if(ms<=5000){
        await r.body?.cancel().catch(()=>{})
        update('', [], '服务繁忙，正在自动重试一次…')
        await new Promise(resolve=>setTimeout(resolve,Math.max(800,ms)))
        signal?.throwIfAborted()
        r=await send()
      }
    }
    if (!r.ok || !r.headers.get('content-type')?.includes('event-stream')) {
      const body = await r.text()
      if (
        /^\s*</.test(body) ||
        r.headers.get('content-type')?.includes('text/html')
      ) {
        const reason = r.ok
          ? '聊天接口返回了网页，请刷新后重试'
          : apiIssue(r.status)
        throw Error(reason + '（HTTP ' + r.status + '）')
      }
      let x
      try {
        x = JSON.parse(body)
      } catch {
        throw Error(apiIssue(r.status) + '（HTTP ' + r.status + '）')
      }
      if (!x || !r.ok || x.error)
        throw Error(localReason(x?.error, apiIssue(r.status)))
      update('', x.refs || [], localReason(x.message, apiIssue(r.status)))
      return
    }
    if (!r.body) throw Error('未收到回复内容，请重新发送')
    reader = r.body.getReader()
    const decoder = new TextDecoder()
    let buf = '',
      complete = false
    while (!complete) {
      const { value, done } = await reader.read()
      buf += decoder.decode(value, { stream: !done })
      const lines = buf.split('\n')
      buf = done ? '' : lines.pop()
      for (const line of lines) {
        if (line.trimStart().startsWith('<'))
          throw Error('聊天连接收到异常网页，请稍后重新回答')
        if (!line.startsWith('data:')) continue
        const raw = line.slice(5).trim()
        if (!raw) continue
        if (raw === '[DONE]') {
          complete = true
          break
        }
        if (raw.startsWith('<'))
          throw Error('聊天连接收到异常网页，请稍后重新回答')
        const out = JSON.parse(raw)
        if (Array.isArray(out.refs)) refs = out.refs
        if (out.error || out.errors?.length)
          throw Error(localReason(out.message, '回答中断，请重试'))
        text += out.response || out.choices?.[0]?.delta?.content || ''
        update(text, refs, '')
      }
      if (done) break
    }
    if (!complete) throw Error('连接提前中断，请重新回答')
    if (!text) update('', refs, '模型没有返回文字，以下是站内检索结果')
  } catch (e) {
    if (signal?.aborted) throw Error('已停止')
    if (navigator.onLine === false) throw Error('当前网络已断开，请联网后重试')
    const fallback =
      e?.name === 'SyntaxError'
        ? '回复格式异常，请重试'
        : text
          ? '回答途中连接断开，请重新回答'
          : '暂时无法连接助手，请检查网络后重试'
    throw Error(localReason(e?.message, fallback))
  } finally {
    if (reader) await reader.cancel().catch(() => {})
  }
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
  const current = location.hash.slice(1) || document.querySelector('meta[name=space-route]')?.content || 'home',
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
  if (!S.ai) {
    root.insertAdjacentHTML(
      'afterbegin',
      '<p class="muted">未连接模型，当前仅使用本地工具和站内检索。</p>',
    )
  }
  if (S.vision)
    form.insertAdjacentHTML(
      'beforeend',
      '<label>附加图片 · 将发送到已配置的接口<input type=file accept="image/*" name=image></label>',
    )
  if (S.admin)
    form.insertAdjacentHTML(
      'beforeend',
      '<label><input type=checkbox name=analysis> 授权本次分析最近 120 个文件的名称、目录、大小及近 14 天访问量</label>',
    )
  const draw = () => {
    try {
      sessionStorage[memoryKey()] = JSON.stringify(memory.filter((x) => !x.png))
    } catch {}
    log.innerHTML =
      memory
        .map(
          (m, i) =>
            `<article><p class="askline">${esc(m.question)}</p><div class="copy">${esc(m.text || m.note || '正在查找资料…')}</div>${m.png ? '<img alt="二维码" class="qr-result" src="' + m.png + '">' : ''}<div class="flow">${links(m.refs)}</div><div class="flow">${m.text ? action('copy:' + i, '复制') : ''}${m.done ? action('retry:' + i, '重新生成') : ''}${m.note ? action('search:' + i, '普通搜索') : ''}${m.png ? '<a class="soft" download="QR.png" href="' + m.png + '">保存二维码</a>' : ''}${m.qr ? link('qr', '打开二维码工具', 'soft') : ''}</div></article>`,
        )
        .join('') ||
      '<div class="greeting stack"><h2>想了解什么？</h2>' +
        starter.map((q, i) => action('start:' + i, q)).join('') +
        '</div>'
    log.querySelectorAll('article .copy').forEach((el, i) => {
      const msg = memory[i]
      if (msg?.done && msg.text)
        import('./rich.js').then((m) => {
          if (el.isConnected) m.markdown(el, msg.text)
        })
    })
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
      } else {
        let image
        const f = form.elements.image?.files[0]
        if (f) {
          const { compress } = await import('./importer.js')
          const blob = await compress(f, 1024, 75, 'jpeg')
          image = await new Promise((ok, fail) => {
            const r = new FileReader()
            r.onload = () => ok(r.result)
            r.onerror = fail
            r.readAsDataURL(blob)
          })
          form.elements.image.value = ''
        }
        const analysis = form.elements.analysis?.checked
        if (analysis) form.elements.analysis.checked = false
        await answer(
          {
            question,
            image,
            analysis,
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
      }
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
  wrap(
    '全站助手',
    link('messages', 'AI 消息与群聊', 'primary') +
      ' ' +
      link('studio', '✦ AI 创作台 · Agent', 'soft') +
      '<section class="box aichat" id="assistantPage"></section>',
  )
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
      const dest =
        form.elements[$('select[aria-label="生成内容"]', box)?.value] || area
      if (
        !dest.value ||
        confirm('用这份建议替换编辑框内容？保存前可继续修改。')
      ) {
        dest.value = p.textContent
        dest.dispatchEvent(new Event('input', { bubbles: true }))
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
    { sections, settings: s, counts: c } = await api('admin/ai')
  const tick = (k, t, v) =>
    '<label class="tick"><input type=checkbox name="' +
    k +
    '" ' +
    (v ? 'checked' : '') +
    '>' +
    esc(t) +
    '</label>'
  root.innerHTML =
    '<h2>API 接入与用量</h2><div class="box stack"><b>今日 ' +
    (c.requests || 0) +
    ' / ' +
    (s.limit || '不限') +
    ' 次　·　费用估算 ' +
    ((c.micro || 0) / 1e6).toFixed(4) +
    '</b><small>输入 ' +
    (c.input || 0) +
    ' · 输出 ' +
    (c.output || 0) +
    ' tokens · ' +
    (c.estimated || 0) +
    ' 次用量为估算值，金额按下方单价计算，测试调用另计。</small></div><form class="stack"><div class="flow">' +
    tick('owner', '管理员问答与写作', s.owner) +
    tick('guest', '访客问答', s.guest) +
    tick('vision', '图片识别', s.vision) +
    tick('guestVision', '允许访客上传图片给模型', s.guestVision) +
    '</div><div class="split">' +
    field(
      '全站每日请求上限 · 0 不限',
      'limit',
      s.limit,
      'number',
      'required min=0 max=100000',
    ) +
    field(
      '每个访客 IP 每日上限 · 0 不限',
      'perVisitor',
      s.perVisitor,
      'number',
      'required min=0 max=10000',
    ) +
    field(
      '最大输出 tokens',
      'maxTokens',
      s.maxTokens,
      'number',
      'required min=64 max=32000',
    ) +
    field(
      '温度',
      'temperature',
      s.temperature,
      'number',
      'step=.01 min=0 max=2',
    ) +
    '</div><h2>OpenAI 兼容接口</h2><small>按顺序尝试，首段输出前失败才切换。Base URL 包含版本路径，例如 https://api.example.com/v1。更换地址需重新输入密钥。仅使用可信服务，开启备用接口会向其发送同一问题和上下文。</small><div class="stack" id="providers"></div>' +
    action('add', '＋ 添加接口') +
    field('自定义系统提示', 'prompt', s.prompt, 'area', 'maxlength=3000') +
    field(
      '公开知识库 · 请勿填写隐私或密钥',
      'knowledge',
      s.knowledge,
      'area',
      'maxlength=8000',
    ) +
    '<h2>公开检索范围</h2><div class="grid">' +
    Object.entries(sections)
      .map(([k, t]) => tick('include-' + k, t, !s.omit.includes(k)))
      .join('') +
    '</div><p class="warning"></p><button class="primary" type=submit>保存设置</button></form>'
  const form = $('form', root)
  function add(p = {}) {
    if ($$('.provider', root).length >= 5) return toast('最多五组接口')
    const el = document.createElement('section'),
      id = 'models' + crypto.randomUUID()
    el.className = 'box stack provider'
    el.dataset.id = p.id || ''
    el.innerHTML =
      field('Base URL', 'base', p.base, 'url', 'required') +
      field(
        'API Key ' + (p.id ? '· 已加密保存，留空不变' : ''),
        'key',
        '',
        'password',
        'autocomplete=new-password ' + (p.id ? '' : 'required'),
      ) +
      field(
        '模型名称',
        'model',
        p.model,
        'text',
        'required list="' + id + '"',
      ) +
      '<datalist id="' +
      id +
      '"></datalist><div class="split">' +
      field(
        '输入单价 / 百万 tokens',
        'price',
        p.price || 0,
        'number',
        'min=0 step=any',
      ) +
      field(
        '输出单价 / 百万 tokens',
        'output',
        p.output || 0,
        'number',
        'min=0 step=any',
      ) +
      '</div><div class="flow">' +
      action('models', '获取模型') +
      action('probe', '测试连接') +
      action('first', '设为首选') +
      action('remove', '移除') +
      '</div><small role=status></small>'
    $('#providers', root).append(el)
  }
  s.providers.forEach(add)
  const read = (el) => ({
    id: el.dataset.id,
    ...Object.fromEntries($$('input', el).map((x) => [x.name, x.value])),
  })
  form.onclick = async (e) => {
    const b = e.target.closest('[data-ai]')
    if (!b) return
    const k = b.dataset.ai,
      el = b.closest('.provider')
    if (k === 'add') return add()
    if (k === 'remove') return el.remove()
    if (k === 'first') return el.parentElement.prepend(el)
    const note = $('[role=status]', el)
    try {
      b.disabled = true
      note.textContent = '正在连接…'
      const x = await api('admin/probe', { ...read(el), list: k === 'models' })
      if (x.models) {
        $('datalist', el).innerHTML = x.models
          .map((v) => '<option value="' + esc(v) + '">')
          .join('')
        note.textContent =
          '已加载 ' + x.models.length + ' 个模型，点击模型名称选择'
      } else note.textContent = '连接成功'
    } catch (err) {
      note.textContent = err.message
    } finally {
      b.disabled = false
    }
  }
  form.onsubmit = async (e) => {
    e.preventDefault()
    e.stopPropagation()
    const d = new FormData(form),
      providers = $$('.provider', form).map(read)
    try {
      const data = {
        providers,
        omit: Object.keys(sections).filter((k) => !d.has('include-' + k)),
        prompt: d.get('prompt'),
        knowledge: d.get('knowledge'),
      }
      for (const k of ['owner', 'guest', 'vision', 'guestVision'])
        data[k] = d.has(k)
      for (const k of ['limit', 'perVisitor', 'temperature', 'maxTokens'])
        data[k] = Number(d.get(k))
      await api('admin/ai', data)
      S.ai = !!providers.length && data.owner
      S.vision = data.vision
      document.body.classList.toggle('aiOffline', !S.ai)
      toast('AI 设置已更新')
      await assistantSettings()
    } catch (err) {
      $('.warning', root).textContent = err.message
    }
  }
}
