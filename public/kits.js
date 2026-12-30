import {
  $,
  $$,
  S,
  esc,
  link,
  field,
  select,
  toast,
  copy,
  blobDownload,
  modal,
} from './ui.js'
import { box, row, b, bind, form, submit, saveFile } from './portal.js'
import { option } from './space4.js'
import { readDoc } from './studio3.js'
const chars = (t) => new TextEncoder().encode(t)
const to64 = (buf) => {
  let s = ''
  for (let i = 0; i < buf.length; i += 32768)
    s += String.fromCharCode(...buf.slice(i, i + 32768))
  return btoa(s)
}
function pages(s, n) {
  if (!s.trim()) return Array.from({ length: n }, (_, i) => i)
  const a = []
  for (const range of s.split(/[,，]/)) {
    const m = range.trim().match(/^(\d+)(?:-(\d+))?$/)
    if (!m || +m[1] < 1 || +m[1] > n || (m[2] && (+m[2] > n || +m[2] < +m[1])))
      throw Error('页码超出范围')
    for (let i = +m[1]; i <= +(m[2] || m[1]); i++) a.push(i - 1)
  }
  return a
}
import {kitTools} from './tool-list.js'
export async function kits(root,id) {
  const modes=kitTools.map(x=>x[1])
  const selected=kitTools.findIndex(x=>x[0]===id)
  root.innerHTML=(selected<0?row(modes.map((x,i)=>b('tool:'+i,x)).join('')):'')+
    '<div id="kit4"></div>'+ (selected<0?link('tools','打开完整工具箱','soft'):'')
  const panel = $('#kit4')
  if(selected<0){
    const bar=document.createElement('div')
    bar.className='stack'
    const keys=kitTools.map(x=>x[0])
    const read=key=>{try{return JSON.parse(localStorage[key]||'[]').filter(k=>keys.includes(k))}catch{return []}}
    const tags=read('kitFav5'),recent=read('kitHistory5')
    bar.innerHTML='<input class="entry" type="search" placeholder="搜索工具"><div class="flow"></div>'
    const input=bar.querySelector('input')
    const refresh=()=>{
      const favorites=tags.map(k=>link('kits/'+k,'★ '+modes[keys.indexOf(k)],'soft'))
      bar.querySelector('div').innerHTML=favorites.concat(recent.filter(k=>!tags.includes(k)).map(k=>link('kits/'+k,'最近 · '+modes[keys.indexOf(k)],'soft'))).join('')
      root.querySelectorAll('[data-do^="tool:"]').forEach((el,i)=>el.hidden=!modes[i].toLowerCase().includes(input.value.toLowerCase()))
    }
    root.prepend(bar);input.oninput=refresh;refresh()
    root.addEventListener('click',e=>{
      const el=e.target.closest('[data-do^="tool:"]')
      if(!el||localStorage.esPrivate==='1')return
      const k=keys[el.dataset.do.split(':')[1]]
      localStorage.kitHistory5=JSON.stringify([k,...recent.filter(v=>v!==k)].slice(0,5))
      const pin=document.createElement('button')
      pin.className='soft';pin.type='button'
      pin.textContent=tags.includes(k)?'取消收藏':'收藏此工具'
      pin.onclick=()=>{if(tags.includes(k))tags.splice(tags.indexOf(k),1);else tags.push(k);localStorage.kitFav5=JSON.stringify(tags);refresh();pin.textContent=tags.includes(k)?'取消收藏':'收藏此工具'}
      queueMicrotask(()=>panel.prepend(pin))
    })
  }
  let timer
  addEventListener('hashchange', () => clearInterval(timer), { once: true })
  const ops = [
    '去除重复行',
    '升序排列',
    '倒序排列',
    '去除空行',
    '去除首尾空格',
    '文本替换',
    'JSON 格式化',
    'JSON 压缩',
    'URL 编码',
    'URL 解码',
    'Base64 编码',
    'Base64 解码',
    'Unicode 转义',
    'Unicode 还原',
    '时间戳转日期',
    '日期转时间戳',
    '逐行比较',
  ]
  const fileInput = field('选择本机文件', 'file', '', 'file', 'required')
  function open(i) {
    clearInterval(timer)
    const inputs = [
      select('操作', 'mode', '', option(ops)) +
        field('输入文本', 'text', '', 'area', 'rows=8 required') +
        field('查找 / 对比文本', 'find', '', 'area') +
        field('替换为', 'replace'),
      field(
        '按选取顺序处理，文件不会上传',
        'files',
        '',
        'file',
        'required multiple accept=".pdf"',
      ) +
        select(
          '操作',
          'mode',
          '',
          option([
            '合并 / 提取 / 排序',
            '顺时针旋转 90°',
            '两页合一 · 横版',
            '逐页拆分 ZIP',
          ]),
        ) +
        field(
          '每份文件的页码 · 留空全部',
          'range',
          '',
          'text',
          'placeholder="1-3,5,4"',
        ),
      fileInput + field('参考 SHA-256 · 可选', 'expected'),
      fileInput +
        '<small>支持 PDF、DOCX、XLSX、ZIP 中的文本及纯文本。大型文档仅提取部分内容。</small>',
      row(
        field(
          '开始',
          'a',
          new Date().toISOString().slice(0, 10),
          'date',
          'required',
        ) + field('结束', 'b', '', 'date', 'required'),
      ),
      field('每行一个选项', 'text', '', 'area', 'rows=8 required') +
        field('不重复抽取数量', 'n', 1, 'number', 'min=1 required'),
      field('分钟', 'n', 25, 'number', 'min=1 required') + b('stop', '停止'),
      field('选择颜色', 'color', '#348eff', 'color'),
      row(
        field('笔色', 'color', '#459fff', 'color') +
          field('线宽', 'width', 5, 'range', 'min=1 max=30') +
          b('clear', '清空') +
          b('undo', '撤销'),
      ) +
        '<canvas id="pad4" width=1440 height=940 style="width:100%;background:white;touch-action:none;border-radius:12px"></canvas>',
      row(
        field('输入', 'n', 1, 'number', 'step=any required') +
          select(
            '换算',
            'mode',
            '',
            option([
              '厘米 → 英寸',
              '英寸 → 厘米',
              '千克 → 磅',
              '摄氏度 → 华氏度',
              '华氏度 → 摄氏度',
              'GB → GiB',
              'GiB → GB',
              '千米/时 → 米/秒',
            ]),
          ),
      ),
    ]
    panel.innerHTML = box(
      (selected<0?'<h2>'+modes[i]+'</h2>':'') +
        form(inputs[i], i === 8 ? '保存 PNG' : i === 6 ? '开始计时' : '处理') +
        '<pre class="copy" id="result4" aria-live="polite"></pre>' +
        row(b('copy', '复制结果') + b('export', '导出文本')),
    )
    const out = $('#result4'),
      pad = $('#pad4'),
      ctx = pad?.getContext('2d'),
      stack = []
    const clear = () => {
      ctx.fillStyle = '#fff'
      ctx.fillRect(0, 0, pad.width, pad.height)
    }
    if (pad) {
      clear()
      const point = (e) => [
        (e.offsetX * pad.width) / pad.clientWidth,
        (e.offsetY * pad.height) / pad.clientHeight,
      ]
      pad.onpointerdown = (e) => {
        stack.push(ctx.getImageData(0, 0, pad.width, pad.height))
        if (stack.length > 10) stack.shift()
        pad.setPointerCapture(e.pointerId)
        ctx.lineCap = 'round'
        ctx.strokeStyle = $('[name=color]', panel).value
        ctx.lineWidth = +$('[name=width]', panel).value
        ctx.beginPath()
        ctx.moveTo(...point(e))
      }
      pad.onpointermove = (e) => {
        if (pad.hasPointerCapture(e.pointerId)) {
          ctx.lineTo(...point(e))
          ctx.stroke()
        }
      }
    }
    bind(panel, (a) => {
      if (a === 'clear') clear()
      if (a === 'undo' && stack.length) ctx.putImageData(stack.pop(), 0, 0)
      if (a === 'stop') {
        clearInterval(timer)
        out.textContent = '已停止'
      }
      if (a === 'copy') copy(out.textContent)
      if (a === 'export') saveFile(out.textContent, 'result.txt')
    })
    submit(panel, async (d, f) => {
      const t = d.text || '',
        lines = t.split(/\r?\n/),
        n = +d.n
      if (i === 0) {
        const other = d.find.split('\n')
        const actions = [
          () => [...new Set(lines)].join('\n'),
          () => lines.sort((a, b) => a.localeCompare(b, 'zh')).join('\n'),
          () => lines.reverse().join('\n'),
          () => lines.filter((x) => x.trim()).join('\n'),
          () => t.trim(),
          () => t.split(d.find).join(d.replace),
          () => JSON.stringify(JSON.parse(t), null, 2),
          () => JSON.stringify(JSON.parse(t)),
          () => encodeURIComponent(t),
          () => decodeURIComponent(t),
          () => to64(chars(t)),
          () =>
            new TextDecoder().decode(
              Uint8Array.from(atob(t), (c) => c.charCodeAt(0)),
            ),
          () =>
            t
              .split('')
              .map((c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'))
              .join(''),
          () =>
            t.replace(/\\u([\da-f]{4})/gi, (_, s) =>
              String.fromCharCode(parseInt(s, 16)),
            ),
          () => new Date(+t * (t.length < 12 ? 1000 : 1)).toLocaleString(),
          () => Date.parse(t),
          () =>
            Array.from(
              { length: Math.max(lines.length, other.length) },
              (_, j) =>
                lines[j] === other[j]
                  ? ''
                  : j +
                    1 +
                    ' − ' +
                    (lines[j] || '') +
                    '\n  + ' +
                    (other[j] || ''),
            )
              .filter(Boolean)
              .join('\n') || '完全相同',
        ]
        out.textContent = actions[ops.indexOf(d.mode)]()
      }
      if (i === 1) {
        const { PDFDocument, degrees } = await import('./vendor/pdfedit.js'),
          merged = await PDFDocument.create()
        for (const file of f.elements.files.files) {
          const src = await PDFDocument.load(await file.arrayBuffer())
          for (const page of await merged.copyPages(
            src,
            pages(d.range, src.getPageCount()),
          )) {
            if (d.mode.startsWith('顺'))
              page.setRotation(degrees(page.getRotation().angle + 90))
            merged.addPage(page)
          }
        }
        const total = merged.getPageCount()
        let final = merged
        if (d.mode.startsWith('两')) {
          final = await PDFDocument.create()
          for (let k = 0; k < total; k += 2) {
            const page = final.addPage([842, 595])
            for (let side = 0; side < 2 && k + side < total; side++) {
              const doc = await final.embedPage(merged.getPage(k + side))
              const ratio = Math.min(403 / doc.width, 577 / doc.height)
              page.drawPage(doc, {
                x: side * 421 + (421 - doc.width * ratio) / 2,
                y: (595 - doc.height * ratio) / 2,
                xScale: ratio,
                yScale: ratio,
              })
            }
          }
        }
        if (d.mode.startsWith('逐')) {
          const { zipSync } = await import('./zip.js'),
            files = {}
          for (let j = 0; j < total; j++) {
            const doc = await PDFDocument.create()
            doc.addPage((await doc.copyPages(merged, [j]))[0])
            files[j + 1 + '.pdf'] = await doc.save()
          }
          blobDownload(new Blob([zipSync(files)]), 'pages.zip')
        } else
          blobDownload(
            new Blob([await final.save()], { type: 'application/pdf' }),
            'result.pdf',
          )
        out.textContent = '已处理 ' + total + ' 页'
      }
      if (i === 2) {
        const sum = Array.from(
          new Uint8Array(
            await crypto.subtle.digest('SHA-256', await d.file.arrayBuffer()),
          ),
          (n) => n.toString(16).padStart(2, '0'),
        ).join('')
        out.textContent =
          sum +
          (d.expected
            ? '\n' +
              (sum === d.expected.trim().toLowerCase() ? '一致' : '不一致')
            : '')
      }
      if (i === 3) out.textContent = await readDoc(d.file)
      if (i === 4)
        out.textContent = (Date.parse(d.b) - Date.parse(d.a)) / 86400000 + ' 天'
      if (i === 5) {
        const names = [...new Set(lines.map((s) => s.trim()).filter(Boolean))]
        if (n > names.length) throw Error('数量大于备选人数')
        for (let j = names.length - 1; j > 0; j--) {
          const k = Math.floor(Math.random() * (j + 1))
          ;[names[k], names[j]] = [names[j], names[k]]
        }
        out.textContent = names.slice(0, n).join('\n')
      }
      if (i === 6) {
        clearInterval(timer)
        const end = Date.now() + n * 60000
        out.textContent = n + ':00'
        timer = setInterval(() => {
          const s = Math.ceil((end - Date.now()) / 1000)
          out.textContent =
            s > 0
              ? Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0')
              : '时间到'
          if (s <= 0) clearInterval(timer)
        }, 500)
      }
      if (i === 7)
        out.textContent =
          d.color +
          ' · rgb(' +
          d.color
            .slice(1)
            .match(/../g)
            .map((x) => parseInt(x, 16))
            .join(', ') +
          ')'
      if (i === 8) pad.toBlob((blob) => blobDownload(blob, 'drawing.png'))
      if (i === 9)
        out.textContent = String(
          +[
            n / 2.54,
            n * 2.54,
            n * 2.20462262,
            n * 1.8 + 32,
            (n - 32) / 1.8,
            (n * 1e9) / 2 ** 30,
            (n * 2 ** 30) / 1e9,
            n / 3.6,
          ][f.elements.mode.selectedIndex].toFixed(8),
        )
    })
  }
  bind(root, (a, i) => {
    if (a === 'tool') open(+i)
  })
  open(Math.max(0,selected))
}
