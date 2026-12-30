import {
  S,
  api,
  esc,
  field as f,
  select as sel,
  safe,
  $,
  $$,
  toast,
  modal,
  sheet,
  blobDownload,
  merge,
} from './ui.js'
import {
  fontPresets,cfg,
  go,
  button as b,
  listen,
  settings,
  files,
  check,
  pair,
  nav,
  safeRun,
  wrap40,
} from './edition.js'
import {
  box,
  row,
  form,
  submit,
  values,
  dashboard,
  storeSite,
} from './portal.js'
const image = (c, name) =>
  new Promise((ok, no) =>
    c.toBlob((x) =>
      x
        ? ok(new File([x], name, { type: 'image/png' }))
        : no(Error('图片生成失败')),
    ),
  )
export function cover(fm, changed) {
  modal(
    '设计封面',
    '<div class="stack e40">' +
      sel('配色', 'style', 'sea', {
        sea: '深海',
        mist: '薄暮',
        woods: '松林',
        ink: '石墨',
        fire: '焰火',
      }) +
      f('标题', 'line', fm.elements.title.value) +
      f(
        '副标题',
        'sub',
        fm.elements.version.value || fm.elements.category.value || 'Eugene Du.',
      ) +
      '<canvas width="1440" height="810"></canvas>' +
      row(b('save', '使用这张封面', 'primary') + b('download', '下载 PNG')) +
      '</div>',
  )
  const root = $('.e40', sheet),
    c = $('canvas', root),
    g = c.getContext('2d')
  function draw() {
    paintCover(g,$('select',root).value,$('[name=line]',root).value,$('[name=sub]',root).value)
  }
  draw()
  root.oninput = draw
  listen(root, async (a) => {
    const file = await image(c, 'cover.png')
    if (a === 'download') return blobDownload(file, file.name)
    fm.elements.cover.value = await files(file, '文章封面')
    changed()
    sheet.close()
  })
}
export async function watermark(c, w,picked) {
  if (!w?.enabled) return
  const g = c.getContext('2d'),
    s = Math.max(10, (c.width * (+w.size || 4)) / 100),
    p = Math.max(6, c.width * 0.03)
  let logo
  if (picked||safe(w.logo)) {
    logo = new Image()
    logo.src = picked||safe(w.logo)
    await logo.decode()
  }
  g.save()
  g.globalAlpha = (+w.opacity || 65) / 100
  g.fillStyle = w.color || '#ffffff'
  g.textBaseline = 'middle'
  g.font = 'bold ' + s + 'px system-ui'
  g.shadowColor = '#0006'
  g.shadowBlur = s / 7
  const width = logo
    ? Math.min(c.width*.9,(s * 2 * logo.width) / logo.height)
    : g.measureText(w.text).width
  const paint = (x, y) => {
    g.save()
    g.translate(x, y)
    g.rotate((+w.angle * Math.PI) / 180 || 0)
    if (logo) {const h=width*logo.height/logo.width;g.drawImage(logo,-width/2,-h/2,width,h)}
    else {
      g.textAlign = 'center'
      g.fillText(w.text, 0, 0, c.width * 0.9)
    }
    g.restore()
  }
  if (w.pos === 'tile') {
    for (let y = p; y < c.height; y += s * 5)
      for (let x = p; x < c.width + width; x += width + s * 4) paint(x, y)
  } else
    paint(
      w.pos === 'center'
        ? c.width / 2
        : w.pos?.includes('l')
          ? p + width / 2
          : c.width - p - width / 2,
      w.pos === 'center'
        ? c.height / 2
        : w.pos?.includes('t')
          ? p + s
          : c.height - p - s,
    )
  g.restore()
}
export async function stamp(file) {
  const w = cfg().watermark
  if (!w?.enabled || !w.library || !/^image\/(png|jpeg|webp)$/.test(file.type))
    return file
  const img = await createImageBitmap(file),
    c = document.createElement('canvas')
  c.width = img.width
  c.height = img.height
  c.getContext('2d').drawImage(img, 0, 0)
  img.close()
  await watermark(c, w)
  const blob = await new Promise((ok) => c.toBlob(ok, file.type, 0.94))
  if (!blob) throw Error('水印处理失败')
  return new File([blob], file.name, { type: file.type })
}
const scopes = {
  header: '标题',
  body: '全站',
  article: '正文',
  clock: '时钟与运行时间',
  chat: '聊天',
  admin: '管理面板',
  code: '代码',
  status: '签名与状态',
  nav: '导航',
  popup: '公告',
}
export async function open(parent, k) {
  return wrap40(parent, async (root) => {
    const c = cfg(),
      w = c.watermark || {},
      arr = c.fonts || [],
      again = () => open(parent, k)
    if (k === 'media40') {
      root.innerHTML =
        nav('gallery', 'load40', 'draw40', 'lab40') +
        box(
          '<h2>自动水印</h2>' +
            form(
              row(
                check('enabled', '图床加水印', w.enabled) +
                  check('library', '同时处理资源库静态图片', w.library),
              ) +
                pair(
                  f('文字', 'text', w.text || S.c.brand) +
                    f('颜色', 'color', w.color || '#ffffff', 'color') +
                    sel('位置', 'pos', w.pos, {
                      br: '右下',
                      bl: '左下',
                      tl: '左上',
                      tr: '右上',
                      center: '中心',
                      tile: '平铺',
                    }) +
                    f(
                      '不透明度 %',
                      'opacity',
                      w.opacity || 65,
                      'number',
                      'min=1 max=100',
                    ) +
                    f(
                      '相对宽度 %',
                      'size',
                      w.size || 4,
                      'number',
                      'min=1 max=15',
                    ) +
                    f(
                      '旋转角度',
                      'angle',
                      w.angle || 0,
                      'number',
                      'min=-90 max=90',
                    ) +
                    f(
                      '上传图标替代文字',
                      'logo',
                      '',
                      'file',
                      'accept=image/*',
                    ) +
                    check('clear', '恢复文字水印'),
                ) +
                '<canvas width=960 height=480></canvas>',
            ),
        )
      const el = $('form', root),
        preview = safeRun(async () => {
          const cv = $('canvas', el),
            g = cv.getContext('2d'),
            grad = g.createLinearGradient(0, 0, 960, 480)
          grad.addColorStop(0, '#c7b598')
          grad.addColorStop(1, '#24364b')
          g.fillStyle = grad
          g.fillRect(0, 0, 960, 480)
          const d = values(el)
          const picked=!d.clear&&d.logo?.size?URL.createObjectURL(d.logo):''
          try{
            await watermark(cv,{...d,enabled:true,logo:d.clear?'':picked||w.logo},picked)
          }finally{if(picked)URL.revokeObjectURL(picked)}
        })
      el.oninput = preview
      await preview()
      submit(el, async (d) => {
        d.logo = d.clear
          ? ''
          : d.logo.size
            ? await files(d.logo, '水印图标')
            : w.logo
        d.enabled = !!d.enabled
        d.library = !!d.library
        await settings({ watermark: d })
        await again()
      })
      return
    }
    root.innerHTML =
      nav('lab40', 'admin/profile', 'media40') +
      box(
        '<h2>字体库</h2>' +
          arr
            .map((x, i) =>
              row(
                '<strong>' +
                  esc(x.name) +
                  '</strong><small>' +
                  scopes[x.scope] +
                  '</small>' +
                  b('switch:' + i, x.off ? '启用' : '停用') +
                  b('delete:' + i, '移除'),
              ),
            )
            .join('') +
          form(
            f(
              '选择字体 · 请使用已获网页授权的文件',
              'font',
              '',
              'file',
              'required accept=".ttf,.otf,.woff,.woff2"',
            ) +
              '<p id="sample40">Eugene Du.　我的个人主页　0123456789</p>' +
              pair(
                sel('应用区域', 'scope', 'header', scopes) +
                  f('字重', 'weight', '', 'number', 'min=100 max=900') +
                  f('字间距 px', 'gap', 0, 'number', 'min=-3 max=18 step=.1') +
                  f('行距', 'leading', '', 'number', 'min=1 max=3 step=.1') +
                  f('电脑字号 px', 'size', '', 'number', 'min=10 max=90') +
                  f('手机字号 px', 'phone', '', 'number', 'min=10 max=70'),
              ),
            '上传并应用',
          ),
      ) +
      box(
        '<h2>手写签名与字库</h2><small>手指或鼠标书写。制作字体时每次写一个字，保存字形后继续。未写的字由系统字体补齐。</small>' +
          pair(
            f('笔色', 'ink', '#23549a', 'color') +
              f('粗细', 'width', 10, 'range', 'min=2 max=48'),
          ) +
          '<canvas style="touch-action:none;background:#f3f5fa;border-radius:16px;width:100%" width=1200 height=560></canvas>' +
          row(
            b('undo', '撤销') +
              b('redo', '重做') +
              b('clear', '清空') +
              b('play', '回放') +
              b('png', 'PNG') +
              b('svg', 'SVG') +
              b('logo', '设为首屏 Logo'),
          ) +
          f('对应字符', 'symbol', '', 'text', 'maxlength=2') +
          row(
            b('glyph', '存入字库') +
              b('build', '生成 OTF') +
              b('reset', '重置字库'),
          ) +
          '<small id="glyphs40"></small>',
      )
    const preset=document.createElement('section')
    preset.className='box stack'
    preset.innerHTML='<h2>字体与排版</h2>'+pair(sel('使用位置','area5','body',scopes)+sel('预设字体','preset5','',{'':'跟随原样或自定义字体',...Object.fromEntries(Object.entries(fontPresets).map(([k,v])=>[k,v[0]]))}))+'<p style="font-size:1.45rem">Eugene Du. · 山河有信<br>建站至今 365 天　12:34:56</p><button class="primary">应用到所选位置</button>'
    root.prepend(preset)
    const [area,pick]=preset.querySelectorAll('select')
    const preview=()=>preset.querySelector('p').style.fontFamily=fontPresets[pick.value]?.[1]||''
    area.onchange=()=>{pick.value=cfg().typePresets?.[area.value]||'';preview()}
    pick.onchange=preview
    area.onchange()
    preset.querySelector('button').onclick=safeRun(async()=>{await settings({typePresets:{...cfg().typePresets,[area.value]:pick.value}})})
    let face
    const load = async (file) => {
      if (!/\.(otf|ttf|woff2?)$/i.test(file.name) || file.size > 32000000)
        throw Error('请选择 32 MB 内的字体文件')
      face = await new FontFace('Sample40', await file.arrayBuffer()).load()
      document.fonts.add(face)
      $('#sample40').style.fontFamily = 'Sample40'
    }
    $('[name=font]', root).onchange = safeRun((e) => load(e.target.files[0]))
    submit(root, async (d) => {
      await load(d.font)
      const url = await files(d.font, '站点字体')
      await settings({
        typePresets:{...cfg().typePresets,[d.scope]:''},fonts: [
          ...arr.map((v) => (v.scope === d.scope ? { ...v, off: true } : v)),
          { ...d, font: undefined, name: d.font.name, url },
        ],
      })
      await again()
    })
    const cv = $('canvas', root),
      g = cv.getContext('2d')
    let lines = [],
      redo = [],
      active,
      frame
    const draw = (src = lines) => {
      g.clearRect(0, 0, 1200, 560)
      g.lineCap = g.lineJoin = 'round'
      for (const t of src) {
        g.strokeStyle = t.color
        g.lineWidth = t.w
        g.beginPath()
        for (const p of t.pts) g.lineTo(...p)
        g.stroke()
      }
    }
    function point(e) {
      const r = cv.getBoundingClientRect()
      return [
        Math.round(((e.clientX - r.left) * cv.width) / r.width),
        Math.round(((e.clientY - r.top) * cv.height) / r.height),
      ]
    }
    cv.onpointerdown = (e) => {
      if (active) return
      cancelAnimationFrame(frame)
      cv.setPointerCapture(e.pointerId)
      redo = []
      active = {
        pts: [point(e)],
        w: +$('[name=width]', root).value,
        color: $('[name=ink]', root).value,
      }
      active.pts.push([active.pts[0][0] + 1, active.pts[0][1]])
      lines.push(active)
      draw()
    }
    cv.onpointermove = (e) => {
      if (active && cv.hasPointerCapture(e.pointerId)) {
        active.pts.push(point(e))
        draw()
      }
    }
    cv.onlostpointercapture = cv.onpointercancel = () => (active = null)
    const { get, set } = await import('./vendor/store.js'),
      glyphs = (await get('hand40')) || {}
    const refresh = () =>
      ($('#glyphs40').textContent =
        '已录入 ' +
        Object.keys(glyphs).length +
        ' 字　' +
        Object.keys(glyphs).join(''))
    refresh()
    listen(root, async (a, i) => {
      if (a === 'switch' || a === 'delete') {
        const fonts = structuredClone(arr)
        if (a === 'switch') fonts[i].off = !fonts[i].off
        else fonts.splice(i, 1)
        await settings({ fonts })
        return again()
      }
      cancelAnimationFrame(frame)
      if (a === 'undo' && lines.length) redo.push(lines.pop())
      if (a === 'redo' && redo.length) lines.push(redo.pop())
      if (a === 'clear') {
        lines = []
        redo = []
      }
      draw()
      if (a === 'play') {
        let n = 0
        const play = () => {
          let left = (n += 6)
          draw(
            lines.map((l) => ({
              ...l,
              pts: l.pts.slice(
                0,
                Math.max(0, (left -= l.pts.length) + l.pts.length),
              ),
            })),
          )
          if (left < 0) frame = requestAnimationFrame(play)
        }
        play()
        return
      }
      if (a === 'reset' && confirm('清除本设备录入的字形？')) {
        for (const k in glyphs) delete glyphs[k]
        await set('hand40', glyphs)
        refresh()
        return
      }
      if (a === 'build') {
        if (!Object.keys(glyphs).length) throw Error('请先存入字形')
        const { Path, Glyph, Font } = await import('./vendor/handtype.js')
        const out = [
          new Glyph({ name: '.notdef', advanceWidth: 1000, path: new Path() }),
        ]
        for (const [ch, strokes] of Object.entries(glyphs)) {
          const path = new Path(),
            points = strokes.flatMap((t) => t.pts),
            xs = points.map((p) => p[0]),
            ys = points.map((p) => p[1]),
            mx = (Math.min(...xs) + Math.max(...xs)) / 2,
            my = (Math.min(...ys) + Math.max(...ys)) / 2,
            z =
              800 /
              Math.max(
                200,
                Math.max(...xs) - Math.min(...xs),
                Math.max(...ys) - Math.min(...ys),
              )
          for (const l of strokes)
            for (let j = 1; j < l.pts.length; j++) {
              const [x, y] = l.pts[j - 1],
                [u, v] = l.pts[j],
                t = Math.atan2(v - y, u - x),
                r = l.w / 2
              for (let i = 0; i < 12; i++) {
                const h = t + Math.PI * ((i % 6) / 5 + 0.5 + (i >= 6 ? 1 : 0))
                path[i ? 'lineTo' : 'moveTo'](
                  500 + ((i < 6 ? x : u) + r * Math.cos(h) - mx) * z,
                  300 - ((i < 6 ? y : v) + r * Math.sin(h) - my) * z,
                )
              }
              path.close()
            }
          out.push(
            new Glyph({
              name: 'uni' + ch.codePointAt(0).toString(16),
              unicode: ch.codePointAt(0),
              advanceWidth: 1000,
              path,
            }),
          )
        }
        const font = new Font({
          familyName: 'Eugene Hand',
          styleName: 'Regular',
          unitsPerEm: 1000,
          ascender: 800,
          descender: -200,
          glyphs: out,
        })
        const file = new File([font.toArrayBuffer()], 'EugeneHand.otf', {
          type: 'font/otf',
        })
        await load(file)
        blobDownload(file, file.name)
        const dt = new DataTransfer()
        dt.items.add(file)
        $('[name=font]', root).files = dt.files
        $('#sample40').textContent = Object.keys(glyphs).join('')
        $('#sample40').scrollIntoView({ block: 'center' })
        return
      }
      if (!lines.length) return
      if (a === 'glyph') {
        const el = $('[name=symbol]', root)
        if ([...el.value.trim()].length !== 1)
          throw Error('请输入对应的一个字符')
        glyphs[el.value] = lines
        await set('hand40', glyphs)
        el.value = ''
        lines = []
        redo = []
        draw()
        refresh()
      }
      if (a === 'png')
        blobDownload(await image(cv, 'signature.png'), 'signature.png')
      if (a === 'svg')
        blobDownload(
          new Blob(
            [
              '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 560">' +
                lines
                  .map(
                    (l) =>
                      '<polyline fill="none" stroke="' +
                      l.color +
                      '" stroke-linecap="round" stroke-linejoin="round" stroke-width="' +
                      l.w +
                      '" points="' +
                      l.pts.join(' ') +
                      '"/>',
                  )
                  .join('') +
                '</svg>',
            ],
            { type: 'image/svg+xml' },
          ),
          'signature.svg',
        )
      if (a === 'logo' && confirm('将当前手写签名替换为网站首屏 Logo？')) {
        const { site } = await dashboard('content'),
          data = merge(site.data)
        data.welcome = {
          ...data.welcome,
          image: await files(await image(cv, 'signature.png'), '手写签名'),
          ink: 'image',
        }
        await storeSite(site, data)
        toast('已应用')
      }
    })
  })
}

function paintCover(g,style,lineText,sub){
  const colors = {
    sea: ['#082944', '#07adbe'],
    mist: ['#362141', '#d18289'],
    woods: ['#123b28', '#629457'],
    ink: ['#161618', '#555561'],
    fire: ['#541426', '#e96542'],
  }
    const grad = g.createLinearGradient(80, 0, 1330, 810),
      col = colors[style]
    grad.addColorStop(0, col[0])
    grad.addColorStop(1, col[1])
    g.fillStyle = grad
    g.fillRect(0, 0, 1440, 810)
    for (let i = 0; i < 30; i++) {
      g.beginPath()
      g.ellipse(
        1340,
        390,
        440 + i * 12,
        156 + i * 10,
        i * 0.026,
        0,
        2 * Math.PI,
      )
      g.strokeStyle = '#ffffff3a'
      g.lineWidth = 2
      g.stroke()
    }
    g.fillStyle = 'white'
    g.font = 'bold 32px system-ui'
    g.fillText(S.c.brand, 96, 105, 1000)
    const title = lineText || '未命名',
      rows = []
    g.font = 'bold 86px system-ui'
    let line = ''
    for (const ch of title) {
      if (g.measureText(line + ch).width > 1120) {
        rows.push(line)
        line = ''
      }
      line += ch
    }
    rows.push(line)
    rows
      .slice(0, 4)
      .forEach((t, i) =>
        g.fillText(
          t + (i === 3 && rows.length > 4 ? '…' : ''),
          96,
          432 + 110 * i - (Math.min(4, rows.length) - 1) * 55,
          1210,
        ),
      )
    g.font = '36px system-ui'
    g.fillText(sub, 96, 704, 1160)
}
export function automatic(a){
  const canvas=document.createElement('canvas')
  canvas.width=1440;canvas.height=810
  paintCover(canvas.getContext('2d'),({firmware:'ink',updates:'woods',notice:'fire',moments:'mist'})[a.type]||'sea',a.title,a.version||a.category||a.author||'Eugene Du.')
  return {preview:canvas.toDataURL(),save:async()=>files(await image(canvas,'cover.png'),'文章封面','staged')}
}
