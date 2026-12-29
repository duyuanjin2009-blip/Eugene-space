import { S, esc, toast, copy, modal, sheet } from './ui.js'
import { glyph } from './symbols40.js'
const icons = {
  face: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M8 9v1m8-1v1m-8 4q4 6 8 0',
  plus: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M7 12h10M12 7v10',
  mic: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M8 11v2m3-5q3 4 0 8m3-11q5 7 0 14',
  tune: 'M3 7h5m4 0h9M3 17h10m4 0h4M12 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  back: 'M15 4l-8 8 8 8',
  dots: 'M5 12h.3m6.5 0h.3m6.5 0h.3',
  menu: 'M4 6h16M4 12h16M4 18h16',
  new: 'M9 5H4v15h15v-5M13 4h7v7m0-7L10 14',
  camera: 'M3 7h4l2-3h6l2 3h4v13H3zM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
}
const svg = (k) =>
  icons[k]
    ? '<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="' +
      (k === 'dots' ? 3 : 1.7) +
      '" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="' +
      icons[k] +
      '"/></svg>'
    : glyph(k)
const btn = (action, k, name) =>
  '<button type="button" class="imBtn" data-im="' +
  action +
  '" title="' +
  name +
  '" aria-label="' +
  name +
  '">' +
  svg(k) +
  '</button>'
const narrow = '(max-width:760px), (max-height:500px) and (max-width:1024px)'
const labels = { wechat: '微信', qq: 'QQ', original: '经典' }
export function dress(main, human) {
  const $ = (sel) => main.querySelector(sel),
    q = matchMedia(narrow),
    input = $('#send4'),
    footer = $('footer'),
    plus = $('#plus4'),
    compose = $('.compose4'),
    log = $('#log4'),
    head = $('.dialog4 header'),
    aside = $('aside'),
    cfg = S.c?.edition || {}
  const kind = human ? 'rooms' : 'messages',
    local = () => kind + (q.matches ? 'Phone' : 'PC')
  const key = () => 'look40:' + local()
  const enter = () => 'enter40:' + local()
  const phone = () => q.matches || matchMedia('(pointer:coarse)').matches
  const preference = () =>
    localStorage[enter()] || (phone() ? 'newline' : 'send')
  const action = (a) => $('[data-do="' + a + '"]')?.click()
  const mic = btn('talk', 'mic', human ? '录制或结束语音' : '语音输入'),
    emoji = btn('smile', 'face', '表情')
  const setup = btn('settings', 'tune', '聊天外观与输入设置')
  aside.insertAdjacentHTML(
    'afterbegin',
    '<div class="imTitle"><b>' +
      (human ? '群聊' : '消息') +
      '</b>' +
      setup +
      btn('pop', 'new', '在独立窗口打开') +
      '</div>',
  )
  head.querySelector('strong').insertAdjacentHTML('afterend', setup)
  const buttons = [...main.querySelectorAll('nav a')]
  buttons.forEach((a, i) => {
    a.title = a.textContent
    a.insertAdjacentHTML(
      'afterbegin',
      svg(['messages', 'rooms', 'blog', 'clip'][i]),
    )
  })
  input.insertAdjacentHTML('beforebegin', mic)
  input.insertAdjacentHTML('afterend', emoji)
  compose.insertAdjacentHTML(
    'afterend',
    '<div class="imTools">' +
      mic +
      btn(
        'file',
        human ? 'photos' : 'files',
        human ? '相册和文件' : '添加文档',
      ) +
      (human
        ? btn('camera', 'camera', '拍照') + btn('poll', 'activity', '投票')
        : btn('memory', 'clip', '记忆') + btn('digest', 'memo', '总结')) +
      emoji +
      btn('plus', 'plus', '更多') +
      '</div><div class="imFaces" hidden></div>',
  )
  const faces = $('.imFaces'),
    bar = $('.imTools')
  faces.innerHTML =
    '😀 😂 🥹 🤣 😊 🥳 🥰 😘 🤔 😎 🫡 😭 🥲 🙃 😅 🤩 🤗 🫠 😴 😮 😇 😏 🤝 🙏 👍 👌 👏 💪 🤞 🫶 ❤️ 💔 🌹 🎉 🎂 ☕ 🍉 🍀 🎁 💡 🚀 🐱 🌙 ⭐'
      .split(' ')
      .map((x) => '<button type="button" data-im="emoji">' + x + '</button>')
      .join('')
  const grip = document.createElement('button')
  grip.className = 'imGrip'
  grip.type = 'button'
  grip.title = '拖动调整会话栏宽度，双击复原'
  grip.setAttribute('aria-label', grip.title)
  main.append(grip)
  const resize = (w) =>
    main.style.setProperty('--imWidth', Math.min(410, Math.max(210, w)) + 'px')
  resize(+localStorage.imWidth || 262)
  grip.onpointerdown = (e) => grip.setPointerCapture(e.pointerId)
  grip.onpointermove = (e) => {
    if (grip.hasPointerCapture(e.pointerId))
      resize(e.clientX - aside.getBoundingClientRect().left)
  }
  grip.onpointerup = () => (localStorage.imWidth = aside.offsetWidth)
  grip.ondblclick = () => resize((localStorage.imWidth = 262))
  grip.onkeydown = (e) => {
    if (['ArrowLeft', 'ArrowRight'].includes(e.key))
      resize(
        (localStorage.imWidth =
          aside.offsetWidth + (e.key === 'ArrowLeft' ? -10 : 10)),
      )
  }
  const replace = (a, t, icon) => {
    const b = $('[data-do="' + a + '"]')
    b.title = t
    b.setAttribute('aria-label', t)
    b.innerHTML = svg(icon)
  }
  replace('plus', '更多', 'plus')
  replace('back', '返回会话列表', 'back')
  const update = () => {
    const v =
      (cfg.allowLook !== false && localStorage[key()]) ||
      cfg[local()] ||
      cfg.chat ||
      'original'
    main.dataset.look = Object.hasOwn(labels, v) ? v : 'original'
    replace('options', '会话详情', v === 'qq' ? 'menu' : 'dots')
    main.dataset.wall = localStorage.imWall || 'plain'
    input.enterKeyHint = preference() === 'send' ? 'send' : 'enter'
    input.placeholder = v === 'wechat' ? ' ' : human ? '输入消息，@ 提及成员' : v === 'qq' ? '发消息…' : '输入消息'
    if (q.matches) compose.after(bar)
    else compose.before(bar)
  }
  update()
  q.addEventListener('change', update)
  const shortcuts = (e) => {
    if (!main.isConnected || sheet.open) return
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault()
      main.dataset.phone = 'list'
      $('#find4').focus()
    }
    if (e.key === 'Escape') {
      faces.hidden = plus.hidden = true
    }
  }
  document.addEventListener('keydown', shortcuts)
  addEventListener(
    'hashchange',
    () => {
      q.removeEventListener('change', update)
      document.removeEventListener('keydown', shortcuts)
    },
    { once: true },
  )
  const insert = (text) => {
    input.setRangeText(text, input.selectionStart, input.selectionEnd, 'end')
    input.dispatchEvent(new Event('input', { bubbles: true }))
  }
  input.addEventListener('focus', () => {
    faces.hidden = plus.hidden = true
  })
  input.addEventListener('keydown', (e) => {
    if (
      e.isComposing ||
      e.keyCode === 229 ||
      e.defaultPrevented ||
      e.key !== 'Enter' ||
      e.shiftKey ||
      e.repeat
    )
      return
    if (e.ctrlKey || e.metaKey || preference() === 'send') {
      e.preventDefault()
      action('send')
    }
  })
  const send = $('[data-do=send]')
  new MutationObserver(() =>
    send.classList.toggle('busy40', send.textContent === '停止'),
  ).observe(send, { childList: true })
  send.addEventListener('pointerdown', (e) => {
    if (document.activeElement === input) e.preventDefault()
  })
  let voice = false
  const audioState = () => {
    voice = $('[data-do=audio]')?.textContent.includes('结束')
    main.classList.toggle('imRecording', !!voice)
  }
  if (human)
    new MutationObserver(audioState).observe(plus, {
      childList: true,
      subtree: true,
    })
  const assign = (files) => {
    const field = $(human ? '#file4' : '#attachment4')
    if (!field || !files.length) return
    const transfer = new DataTransfer()
    for (const f of files) {
      transfer.items.add(f)
      if (human) break
    }
    field.files = transfer.files
    field.dispatchEvent(new Event('change'))
    if (human && files.length > 1) toast('每次可发送一个文件，已选择第一个')
  }
  input.addEventListener('paste', (e) => {
    if (e.clipboardData?.files.length) {
      e.preventDefault()
      assign(e.clipboardData.files)
    }
  })
  $('.dialog4').ondragover = (e) => {
    if (e.dataTransfer.types.includes('Files')) e.preventDefault()
  }
  $('.dialog4').ondrop = (e) => {
    if (e.dataTransfer.files.length) {
      e.preventDefault()
      assign(e.dataTransfer.files)
    }
  }
  main.addEventListener('click', (e) => {
    if (e.target.closest('[data-do=plus]')) faces.hidden = true
    if (e.target.closest('[data-do=back],[data-do^="open:"],[data-do=send]'))
      faces.hidden = plus.hidden = true
    if (e.target.closest('.payload4 a img') && human) {
      e.preventDefault()
      const img = e.target
      modal(
        img.alt || '图片',
        '<img class="imPhoto" src="' +
          esc(img.src) +
          '" alt=""><a class="soft" download="' +
          esc(img.alt) +
          '" href="' +
          esc(img.src) +
          '">保存图片</a>',
      )
      return
    }
    const b = e.target.closest('[data-im]'),
      a = b?.dataset.im
    if (!a) return
    if (a === 'pop')
      return window.open(
        location.href,
        '_blank',
        'noopener,popup,width=1080,height=780',
      )
    if (a === 'emoji') return insert(b.textContent)
    if (a === 'smile') {
      plus.hidden = true
      faces.hidden = !faces.hidden
      input.blur()
      return
    }
    if (a === 'camera') {
      const cam = document.createElement('input')
      cam.type = 'file'
      cam.accept = 'image/*'
      cam.capture = 'environment'
      cam.onchange = () => assign(cam.files)
      cam.click()
      return
    }
    if (a !== 'settings')
      return action(a === 'talk' ? (human ? 'audio' : 'voice') : a)
    const choices = (title, name, values, chosen) =>
      '<label>' +
      title +
      '<select class="entry" name="' +
      name +
      '">' +
      Object.entries(values)
        .map(
          ([k, v]) =>
            '<option value="' +
            k +
            '" ' +
            (k === chosen ? 'selected' : '') +
            '>' +
            v +
            '</option>',
        )
        .join('') +
      '</select></label>'
    modal(
      '聊天设置 · ' + (human ? '聊天室' : 'AI 消息'),
      '<div class="stack" id="imSettings">' +
        (cfg.allowLook !== false
          ? choices(
              '当前设备的界面',
              'look',
              { '': '跟随网站', ...labels },
              localStorage[key()] || '',
            )
          : '') +
        choices(
          '回车键',
          'enter',
          {
            newline: '换行 · Ctrl / ⌘ + Enter 发送',
            send: '发送 · Shift + Enter 换行',
          },
          preference(),
        ) +
        choices(
          '聊天背景',
          'wall',
          { plain: '默认', sea: '海盐蓝', rose: '晚霞', mint: '青竹' },
          localStorage.imWall || 'plain',
        ) +
        '<small>更改即时生效 · Ctrl / ⌘ + K 搜索会话</small></div>',
    )
    document.querySelector('#imSettings').onchange = (e) => {
      localStorage[
        { look: key(), enter: enter(), wall: 'imWall' }[e.target.name]
      ] = e.target.value
      update()
    }
  })
  const tools = {
    file: 'files',
    audio: 'music',
    poll: 'activity',
    roll: 'games',
    rps: 'games',
    check: 'event',
    emoji: 'face',
    stars: 'clip',
    voice: 'mic',
    memory: 'clip',
    digest: 'memo',
  }
  const decorate = () => {
    for (const b of plus.querySelectorAll('button,a'))
      if (!b.querySelector('svg'))
        b.insertAdjacentHTML('afterbegin', svg(tools[b.dataset.do] || 'blog'))
  }
  new MutationObserver(decorate).observe(plus, { childList: true })
  queueMicrotask(decorate)
}
