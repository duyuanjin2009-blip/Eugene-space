import { esc as e, toast, blobDownload, copy } from './ui.js'
import {
  card,
  button,
  input,
  pick,
  row,
  el,
  go,
  bind,
  local,
} from './space61.js'
import { kitTools } from './tool-list.js'

const categories = {
  图像与设计: {
    photo: '批量压缩、裁剪与拼图',
    info: '照片 EXIF 与取色',
    palette: '渐变、阴影与图标',
  },
  视频与声音: {
    video: '截帧、GIF 与视频转换',
    record: '屏幕或声音录制',
    audio: '音频裁剪、音量与 WAV',
  },
  文字与开发: {
    json: 'JSON 格式化',
    regex: '正则匹配',
    time: '时间戳',
    diff: '逐行比较',
    md: 'Markdown 预览',
    resume: '简历与导出',
    table: '表格转换',
  },
  网络与硬件: {
    speed: '连接信息与本站测速',
    base: '进制转换',
    electric: '电阻与电池续航',
  },
  学习: {
    words: '单词卡',
    errors: '错题本',
    schedule: '课程表',
    plan: '学习计划',
  },
  隐私与安全: {
    lock: '文件加解密',
    password: '生成随机密码',
    mask: '文本脱敏',
  },
}
const num = (t, k, x, min, max) =>
  input(t, k, x, 'number', 'step="any" min="' + min + '" max="' + max + '"')
const file = (types = '', multi = false) =>
  input(
    '选择文件',
    'file',
    '',
    'file',
    'accept="' + types + '" ' + (multi ? 'multiple' : ''),
  )
const area = (t, k = 'text', v = '') =>
  '<label>' +
  e(t) +
  '<textarea class="entry" name="' +
  k +
  '">' +
  e(v) +
  '</textarea></label>'
const canvas = (w, h) => {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}
const download = (c, name, format = 'png', q = 0.9) =>
  new Promise((ok, fail) =>
    c.toBlob(
      (b) => {
        if (!b) return fail(Error('图片生成失败'))
        blobDownload(b, name + '.' + b.type.split('/')[1])
        ok()
      },
      'image/' + format,
      q,
    ),
  )
export function tools(root) {
  const [notes, save] = local('study', {})
  const catalog = Object.assign({}, ...Object.values(categories))
  root.innerHTML =
    card(
      '工具工坊',
      '<small>文件在本机处理。AI 识别需要另外确认发送。</small>' +
        input(
          '查找工具',
          'search',
          '',
          'search',
          'placeholder="输入名称，例如压缩、正则、录制"',
        ) +
        '<div id="list61"></div>',
    ) + '<div id="tool61" class="stack"></div>'
  const panel = el('#tool61', root),
    results = el('#list61', root)
  const index = (term = '') => {
    const filter = (t) => t.toLowerCase().includes(term.toLowerCase())
    results.innerHTML =
      Object.entries(categories)
        .map(([name, tools]) => {
          const items = Object.entries(tools)
            .filter(([, t]) => filter(name + t))
            .map(([id, t]) => button('tool:' + id, t))
            .join('')
          return items ? '<h3>' + name + '</h3>' + row(items) : ''
        })
        .join('') +
        row(
          kitTools
            .filter((x) => filter(x[1] + x[2]))
            .map((x) => go('kits/' + x[0], x[1]))
            .join('') +
            [
              ['copilot', '图片识别 OCR'],
              ['maker', '串口与烧录'],
              ['tools', '基础工具'],
            ]
              .filter((x) => filter(x[1]))
              .map((x) => go(...x))
              .join(''),
        ) || '没有匹配的工具'
  }
  index()
  el('[name=search]', root).oninput = (ev) => index(ev.target.value.trim())
  let mode, recorder, dispose
  const get = (k) => el('[name=' + k + ']', panel),
    v = (k) => get(k)?.value || ''
  const output = () => el('pre', panel)
  const n = (k) => {
    if (!get(k).checkValidity() || v(k) === '') throw Error('请检查数值范围')
    return +v(k)
  }
  const render = (id) => {
    if (recorder?.state === 'recording') throw Error('请先停止录制')
    dispose?.()
    mode = id
    const common = area('内容'),
      extra = area('第二段', 'second')
    const options = {
      photo:
        file('image/*', true) +
        row(
          pick('操作', 'op', {
            batch: '等比压缩或转换',
            crop: '中心正方形裁剪',
            join: '竖向拼图',
          }) +
            pick('格式', 'format', { webp: 'WebP', jpeg: 'JPEG', png: 'PNG' }) +
            num('最长边 px', 'width', 1280, 64, 4096) +
            num('质量 %', 'quality', 82, 1, 100),
        ),
      info:
        file('image/*') +
        '<small>读取后轻点图像取色。定位等隐私信息仅在本机显示。</small>',
      palette:
        row(
          input('主色', 'a', '#0a7368', 'color') +
            input('辅色', 'b', '#ffcb70', 'color') +
            input('图标文字', 'icon', 'E', 'text', 'maxlength=3') +
            num('阴影模糊 px', 'blur', 16, 0, 40),
        ) + button('icon', '导出 PNG'),
      video:
        file('video/*') +
        row(
          pick('方式', 'op', {
            shot: '静帧 PNG',
            gif: '动图 GIF',
            webm: '压缩并转 WebM（无声）',
          }) +
            num('开始秒数', 'start', 0, 0, 86400) +
            num('片段秒数', 'duration', 3, 1, 8),
        ),
      audio:
        file('audio/*') +
        row(
          num('开始秒数', 'start', 0, 0, 7200) +
            num('截止秒数 · 0 到末尾', 'end', 0, 0, 7200) +
            num('音量 %', 'gain', 100, 0, 300),
        ),
      record:
        pick('录制源', 'op', { mic: '麦克风', screen: '屏幕画面（无声）' }) +
        button('stop', '停止并保存') +
        '<small>最长录制 5 分钟。仅录制和处理你有权限的内容。</small>',
      json: common,
      regex: input('正则表达式', 're', '[0-9]+') + common,
      time: input('秒、毫秒或 ISO 日期', 'at', Date.now()),
      diff: common + extra,
      md: common,
      resume:
        input('姓名', 'name') +
        input('求职方向', 'target') +
        area('经历与作品') +
        button('print', '打印或保存 PDF'),
      table:
        area('粘贴制表符分列的表格') +
        pick('转换方式', 'op', {
          csv: 'CSV',
          json: 'JSON 数组',
          md: 'Markdown 表格',
        }),
      speed:
        '<p>将从本站读取一份静态资源。结果受缓存、线路和设备影响，仅供参考。</p>',
      base:
        input('数字', 'base', '255') +
        pick(
          '原进制',
          'radix',
          { 2: '二', 8: '八', 10: '十', 16: '十六' },
          '10',
        ),
      electric: row(
        num('电源 V', 'volts', 5, 0, 500) +
          num('负载压降 V', 'drop', 2, 0, 500) +
          num('电流 mA', 'current', 20, 0.01, 100000) +
          num('电池 mAh', 'capacity', 1000, 1, 1000000),
      ),
      lock:
        file() +
        pick('方式', 'op', { encrypt: '加密', decrypt: '解密' }) +
        input(
          '口令 · 至少 12 位，遗失无法恢复',
          'secret',
          '',
          'password',
          'autocomplete="new-password"',
        ),
      mask: common,
      password: num('密码长度', 'length', 24, 12, 96),
    }
    const study =
      area(
        id === 'words'
          ? '每行一张卡，单词与释义用空格分开'
          : '按行记录，保存到本机',
        'text',
        notes[id] || '',
      ) +
      button('save', '保存') +
      (id === 'words' ? button('show', '显示释义') : '')
    panel.innerHTML = card(
      catalog[id],
      (options[id] || study) +
        row(
          button(
            'run',
            {
              record: '开始录制',
              words: '随机抽卡',
              plan: '查看计划',
              schedule: '查看课程表',
              errors: '随机复习',
              photo: '处理并下载',
              video: '导出',
              audio: '导出 WAV',
              lock: '处理并下载',
            }[id] || '运行',
            true,
          ) + button('copy', '复制文字结果'),
        ) +
        '<pre aria-live="polite"></pre><div class="preview61"></div>',
    )
    panel.scrollIntoView({ block: 'start' })
  }
  let definition = ''
  bind(root, async (k) => {
    if (k.startsWith('tool:')) return render(k.slice(5))
    const out = output(),
      preview = el('.preview61', panel),
      text = v('text'),
      f = get('file')?.files[0]
    if (k === 'save') {
      notes[mode] = text
      save()
      return toast(
        localStorage.esPrivate === '1'
          ? '隐私模式下仅本页有效'
          : '已保存到本机',
      )
    }
    if (k === 'show') {
      if (definition) out.textContent = definition
      return
    }
    if (k === 'copy') return copy(out.textContent)
    if (k === 'stop') {
      if (recorder?.state === 'recording') recorder.stop()
      return
    }
    if (k === 'print') {
      document.body.classList.add('printing61')
      try {
        window.print()
      } finally {
        document.body.classList.remove('printing61')
      }
      return
    }
    if (k === 'icon') {
      const c = el('canvas', preview)
      if (!c) throw Error('请先运行预览')
      return download(c, 'icon')
    }
    if (k !== 'run') return
    if (get('file') && !f) throw Error('请选择文件')
    preview.replaceChildren()
    const lines = text.split(/\r?\n/),
      other = v('second').split(/\r?\n/)
    let result = ''
    out.textContent = ''
    switch (mode) {
      case 'photo':
      case 'info': {
        const files = [...get('file').files],
          op = v('op'),
          size = mode === 'info' ? 1200 : n('width'),
          format = v('format'),
          q = mode === 'info' ? 1 : n('quality') / 100
        if (files.length > 12 || files.some((x) => x.size > 20 * 1024 * 1024))
          throw Error('最多 12 张，每张 20 MB 以内')
        const stack = []
        let pixels = 0
        for (const src of files) {
          const img = await createImageBitmap(src)
          const w = op === 'crop' ? Math.min(img.width, img.height) : img.width,
            h = op === 'crop' ? w : img.height,
            r = Math.min(1, size / Math.max(w, h)),
            c = canvas(
              Math.max(1, Math.round(w * r)),
              Math.max(1, Math.round(h * r)),
            ),
            ctx = c.getContext('2d')
          if (format === 'jpeg') {
            ctx.fillStyle = 'white'
            ctx.fillRect(0, 0, c.width, c.height)
          }
          ctx.drawImage(
            img,
            (img.width - w) / 2,
            (img.height - h) / 2,
            w,
            h,
            0,
            0,
            c.width,
            c.height,
          )
          img.close()
          if (mode === 'info') {
            const { exifr } = await import('./vendor/media61.js')
            result =
              JSON.stringify(await exifr.parse(src), null, 2) || '未发现 EXIF'
            preview.append(c)
            c.onclick = (ev) => {
              const b = c.getBoundingClientRect(),
                rgba = ctx.getImageData(
                  ((ev.clientX - b.left) * c.width) / b.width,
                  ((ev.clientY - b.top) * c.height) / b.height,
                  1,
                  1,
                ).data
              out.textContent =
                '#' +
                [...rgba.slice(0, 3)]
                  .map((x) => x.toString(16).padStart(2, '0'))
                  .join('') +
                '\n' +
                result
            }
          } else if (op === 'join') {
            pixels += c.height * size
            if (pixels > 16000000) throw Error('拼图过大，请调低最长边')
            stack.push(c)
          } else
            await download(
              c,
              src.name.replace(/\.[^.]+$/, '') + '-new',
              format,
              q,
            )
        }
        if (stack.length) {
          const c = canvas(
              Math.max(...stack.map((x) => x.width)),
              stack.reduce((n, x) => n + x.height, 0),
            ),
            ctx = c.getContext('2d')
          ctx.fillStyle = 'white'
          ctx.fillRect(0, 0, c.width, c.height)
          let y = 0
          for (const x of stack) {
            ctx.drawImage(x, (c.width - x.width) / 2, y)
            y += x.height
          }
          await download(c, 'collage', format, q)
        }
        break
      }
      case 'palette': {
        const c = canvas(360, 360),
          ctx = c.getContext('2d'),
          g = ctx.createLinearGradient(0, 0, 360, 360)
        g.addColorStop(0, v('a'))
        g.addColorStop(1, v('b'))
        ctx.fillStyle = g
        ctx.shadowColor = '#0005'
        ctx.shadowBlur = n('blur')
        ctx.beginPath()
        ctx.roundRect(38, 38, 284, 284, 65)
        ctx.fill()
        ctx.fillStyle = 'white'
        ctx.font = 'bold 104px sans-serif'
        ctx.textBaseline = 'middle'
        ctx.textAlign = 'center'
        ctx.fillText(v('icon'), 180, 184, 230)
        preview.append(c)
        result =
          'background:linear-gradient(135deg,' +
          v('a') +
          ',' +
          v('b') +
          ');\nbox-shadow:0 0 ' +
          v('blur') +
          'px #0005;'
        break
      }
      case 'time': {
        const t = v('at')
        result = new Date(
          /^\d+$/.test(t) ? +t * (t.length <= 10 ? 1000 : 1) : t,
        ).toISOString()
        result += '\n' + Date.parse(result) + ' ms'
        break
      }
      case 'json':
        result = JSON.stringify(JSON.parse(text), null, 2)
        break
      case 'diff':
        result =
          Array.from(
            { length: Math.max(lines.length, other.length) },
            (_, i) =>
              lines[i] === other[i]
                ? ''
                : i +
                  1 +
                  ' − ' +
                  (lines[i] ?? '') +
                  '\n  + ' +
                  (other[i] ?? ''),
          )
            .filter(Boolean)
            .join('\n') || '没有差异'
        break
      case 'regex':
        result = await new Promise((ok, fail) => {
          const worker = new Worker('/regex61.js')
          const t = setTimeout(() => {
            worker.terminate()
            fail(Error('匹配超时'))
          }, 1200)
          worker.onmessage = (ev) => {
            clearTimeout(t)
            worker.terminate()
            ok(ev.data)
          }
          worker.postMessage([v('re'), text.slice(0, 200000)])
        })
        break
      case 'md': {
        const { marked, clean } = await import('./vendor/rich.js')
        preview.innerHTML = clean.sanitize(marked.parse(text), {
          ALLOWED_TAGS:
            'p strong em h1 h2 h3 h4 ul li ol table tr td th pre code br blockquote'.split(
              ' ',
            ),
          ALLOWED_ATTR: [],
        })
        result = preview.innerHTML
        break
      }
      case 'resume':
        result = [v('name'), v('target'), text].join('\n\n')
        break
      case 'table': {
        const rows = lines.map((s) => s.split('\t'))
        if (v('op') === 'md')
          rows.splice(
            1,
            0,
            rows[0].map(() => '---'),
          )
        result =
          v('op') === 'json'
            ? JSON.stringify(rows)
            : rows
                .map((a) =>
                  v('op') === 'md'
                    ? '| ' + a.join(' | ') + ' |'
                    : a
                        .map(
                          (s) =>
                            '"' +
                            (/^[\s]*[+@=\-]/.test(s) ? "'" : '') +
                            s.replaceAll('"', '""') +
                            '"',
                        )
                        .join(','),
                )
                .join('\n')
        break
      }
      case 'speed': {
        const start = performance.now(),
          response = await fetch('/pet/puppy/daily0.webp', {
            cache: 'no-store',
          }),
          latency = performance.now() - start
        if (!response.ok) throw Error('连接失败')
        const size = (await response.arrayBuffer()).byteLength
        result = [
          navigator.userAgent,
          navigator.connection?.effectiveType || '网络类型未知',
          '首字节 ' + latency.toFixed(0) + ' ms',
          '下载 ' +
            ((size * 8) / (performance.now() - start) / 1000).toFixed(2) +
            ' Mbps',
        ].join('\n')
        break
      }
      case 'electric': {
        const r = ((n('volts') - n('drop')) * 1000) / n('current')
        if (r < 0) throw Error('负载压降不能高于电源电压')
        result =
          '串联电阻 ' +
          r.toFixed(2) +
          ' Ω\n同电压理想续航 ' +
          (n('capacity') / n('current')).toFixed(2) +
          ' h'
        break
      }
      case 'base': {
        const radix = +v('radix'),
          digits = v('base').toLowerCase()
        if (
          !digits ||
          digits.length > 500 ||
          [...digits].some(
            (x) => !'0123456789abcdef'.slice(0, radix).includes(x),
          )
        )
          throw Error('数字超出进制范围')
        const value = BigInt(
          ({ 2: '0b', 8: '0o', 16: '0x' }[radix] || '') + digits,
        )
        result = [2, 8, 10, 16]
          .map((i) => i + ' 进制 ' + value.toString(i))
          .join('\n')
        break
      }
      case 'mask':
        result = text
          .replace(/[\w.+-]+@[\w.-]+/g, '***@***')
          .replace(/\d[\d -]{5,}\d/g, '*******')
        break
      case 'lock':
        await protectFile(f, v('secret'), v('op') === 'encrypt')
        get('secret').value = ''
        break
      case 'password':
        result = Array.from(
          crypto.getRandomValues(new Uint8Array(n('length'))),
          (b) =>
            'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-'[
              b % 64
            ],
        ).join('')
        break
      case 'audio':
        await wave(f, n('start'), n('end'), n('gain') / 100)
        break
      case 'video':
        await video(f, v('op'), n('start'), n('duration'))
        break
      case 'record': {
        if (!window.MediaRecorder) throw Error('本浏览器不支持录制')
        const screen = v('op') === 'screen',
          stream = await (screen
            ? navigator.mediaDevices.getDisplayMedia({
                video: true,
                audio: false,
              })
            : navigator.mediaDevices.getUserMedia({ audio: true }))
        const end = () => stream.getTracks().forEach((t) => t.stop())
        if (!panel.isConnected || mode !== 'record') {
          end()
          return
        }
        try {
          recorder = new MediaRecorder(stream)
          const rec = recorder,
            chunks = []
          dispose = () => {
            if (rec.state === 'recording') rec.stop()
            end()
          }
          rec.ondataavailable = (ev) => chunks.push(ev.data)
          rec.onstop = () => {
            clearInterval(watch)
            end()
            out.textContent = '录制结束'
            blobDownload(
              new Blob(chunks, { type: rec.mimeType }),
              'record.' + (rec.mimeType.includes('mp4') ? 'mp4' : 'webm'),
            )
          }
          rec.start(1000)
          const start = Date.now(),
            watch = setInterval(() => {
              if (!root.isConnected || Date.now() - start > 300000) dispose()
            }, 500)
          result = '录制中…'
        } catch (err) {
          end()
          throw err
        }
        break
      }
      case 'words':
      case 'errors':
        definition = lines[Math.floor(Math.random() * lines.length)]
        result = mode === 'words' ? definition.split(/\s/)[0] : definition
        break
      default:
        result = text
    }
    out.textContent = result || '已处理'
  })
}
async function protectFile(f, secret, encrypt) {
  if (secret.length < 12 || f.size > 100 * 1024 * 1024 + 44)
    throw Error('请使用至少 12 位口令及 100 MB 内的文件')
  const bytes = new Uint8Array(await f.arrayBuffer()),
    enc = new TextEncoder()
  const salt = encrypt
    ? crypto.getRandomValues(new Uint8Array(16))
    : bytes.slice(0, 16)
  const iv = encrypt
    ? crypto.getRandomValues(new Uint8Array(12))
    : bytes.slice(16, 28)
  const raw = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    'PBKDF2',
    false,
    ['deriveKey'],
  )
  const key = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 600000 },
    raw,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
  const params = { name: 'AES-GCM', iv }
  if (encrypt)
    blobDownload(
      new Blob([salt, iv, await crypto.subtle.encrypt(params, key, bytes)]),
      f.name + '.es61',
    )
  else {
    try {
      blobDownload(
        new Blob([await crypto.subtle.decrypt(params, key, bytes.slice(28))]),
        f.name.replace(/\.es61$/, '') || 'decrypted',
      )
    } catch {
      throw Error('口令有误或文件已损坏')
    }
  }
}
async function wave(f, start, end, gain) {
  if (f.size > 40 * 1024 * 1024) throw Error('请使用 40 MB 内的音频')
  const ac = new AudioContext()
  try {
    const data = await ac.decodeAudioData(await f.arrayBuffer()),
      rate = data.sampleRate,
      first = Math.floor(start * rate),
      frames =
        (end ? Math.min(Math.floor(end * rate), data.length) : data.length) -
        first
    if (frames <= 0 || frames > rate * 600)
      throw Error('请选择 10 分钟以内的有效片段')
    const channels = Array.from(
      { length: Math.min(2, data.numberOfChannels) },
      (_, i) => data.getChannelData(i),
    )
    const bytes = channels.length * 2,
      total = frames * bytes,
      view = new DataView(new ArrayBuffer(total + 44))
    const tag = (i, s) =>
      [...s].forEach((c, j) => view.setUint8(i + j, c.charCodeAt(0)))
    tag(0, 'RIFF')
    view.setUint32(4, total + 36, true)
    tag(8, 'WAVEfmt ')
    view.setUint32(16, 16, true)
    view.setUint16(20, 1, true)
    view.setUint16(22, channels.length, true)
    view.setUint32(24, rate, true)
    view.setUint32(28, rate * bytes, true)
    view.setUint16(32, bytes, true)
    view.setUint16(34, 16, true)
    tag(36, 'data')
    view.setUint32(40, total, true)
    let pos = 44
    for (let i = 0; i < frames; i++)
      for (const channel of channels) {
        view.setInt16(
          pos,
          Math.max(-1, Math.min(1, channel[first + i] * gain)) * 32767,
          true,
        )
        pos += 2
      }
    blobDownload(new Blob([view], { type: 'audio/wav' }), 'clip.wav')
  } finally {
    await ac.close()
  }
}
async function video(f, op, start, len) {
  const v = document.createElement('video')
  v.muted = true
  v.playsInline = true
  const url = URL.createObjectURL(f)
  const once = (name) =>
    new Promise((ok, fail) => {
      const timer = setTimeout(() => fail(Error('读取超时')), 12000)
      v['on' + name] = () => {
        clearTimeout(timer)
        ok()
      }
      v.onerror = () => {
        clearTimeout(timer)
        fail(Error('请使用浏览器可播放的视频'))
      }
    })
  try {
    const loaded = once('loadeddata')
    v.src = url
    await loaded
    if (start >= v.duration) throw Error('开始时间超出视频时长')
    const end = Math.min(v.duration, start + len),
      scale = Math.min(
        1,
        (op === 'gif' ? 320 : op === 'shot' ? 3840 : 720) /
          Math.max(v.videoWidth, v.videoHeight),
      )
    const c = canvas(
        Math.round(v.videoWidth * scale),
        Math.round(v.videoHeight * scale),
      ),
      ctx = c.getContext('2d', { willReadFrequently: true })
    const draw = () => ctx.drawImage(v, 0, 0, c.width, c.height)
    const seek = async (t) => {
      if (t !== v.currentTime) {
        const ready = once('seeked')
        v.currentTime = t
        await ready
      }
      draw()
    }
    await seek(start)
    if (op === 'shot') return download(c, 'frame')
    if (op === 'gif') {
      const { GIFEncoder, quantize, applyPalette } =
        await import('./vendor/media61.js')
      const gif = GIFEncoder()
      for (let t = start; t < end; t += 0.125) {
        await seek(t)
        const data = ctx.getImageData(0, 0, c.width, c.height).data,
          palette = quantize(data, 128)
        gif.writeFrame(applyPalette(data, palette), c.width, c.height, {
          palette,
          delay: 125,
        })
      }
      gif.finish()
      blobDownload(new Blob([gif.bytes()], { type: 'image/gif' }), 'clip.gif')
    } else {
      if (!window.MediaRecorder?.isTypeSupported('video/webm'))
        throw Error('本浏览器不支持 WebM 导出')
      const stream = c.captureStream(24),
        chunks = []
      try {
        const rec = new MediaRecorder(stream, {
          mimeType: 'video/webm',
          videoBitsPerSecond: 900000,
        })
        const ready = new Promise((ok) => (rec.onstop = ok))
        rec.ondataavailable = (ev) => chunks.push(ev.data)
        await v.play()
        rec.start()
        const stop = Date.now() + 12000
        while (v.currentTime < end && !v.ended && Date.now() < stop) {
          draw()
          await new Promise((ok) => setTimeout(ok, 40))
        }
        rec.stop()
        await ready
        blobDownload(new Blob(chunks, { type: 'video/webm' }), 'clip.webm')
      } finally {
        stream.getTracks().forEach((t) => t.stop())
      }
    }
  } finally {
    v.pause()
    URL.revokeObjectURL(url)
  }
}
