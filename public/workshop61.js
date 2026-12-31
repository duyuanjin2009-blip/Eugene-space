import { S, api, esc as e, toast, blobDownload, list, on } from './ui.js'
import {
  card,
  button,
  input,
  tick,
  pick,
  row,
  el,
  go,
  bind,
  local,
} from './space61.js'
export function workshop(root, k) {
  if (k === 'maker') return maker(root)
  return import('./tools61.js').then((m) => m.tools(root))
}

function maker(root) {
  const [p, save] = local('hardware', {
    model: '',
    hardware: '',
    channel: 'stable',
    version: '',
  })
  const releases = on('firmware')
    ? list('firmware').filter(
        (x) => !x.member && !x.password && !x.draft && !x.trash,
      )
    : []
  root.innerHTML =
    card(
      '设备档案 · 本机',
      row(
        input('产品型号', 'model', p.model) +
          input('硬件版本', 'hardware', p.hardware) +
          input('当前固件', 'version', p.version) +
          pick(
            '渠道',
            'channel',
            { stable: '稳定', beta: '测试', alpha: '预览' },
            p.channel,
          ),
      ) +
        row(
          button('ota', '保存并检查更新', true) +
            go('firmware', '固件库') +
            go('models', '3D 模型') +
            go('hardware', '硬件项目'),
        ) +
        '<div id="updates61"></div>',
    ) +
    card(
      '接线与 GPIO · 经典 ESP32 开发板',
      '<pre>USB 转串口        ESP32\nGND ─────────── GND\nTX (3.3 V) ──── RX0 / GPIO3\nRX (3.3 V) ──── TX0 / GPIO1\nBOOT ────────── GPIO0 → GND\n复位 ────────── EN → GND（瞬时）</pre><p>优先使用板载 USB 接口。外置串口请断电接线，使用 3.3 V 逻辑，开发板独立供电并共地。GPIO34–39 仅输入，6–11 通常连接闪存。S 系列和 C 系列以对应板卡原理图为准。</p>',
    ) +
    card(
      '串口监视器',
      row(
        pick(
          '波特率',
          'rate',
          { 9600: '9600', 74880: '74880', 115200: '115200', 460800: '460800' },
          '115200',
        ) +
          button('read', '开始读取') +
          button('close', '断开') +
          button('export', '导出日志') +
          button('clear', '清空日志'),
      ) + '<pre id="log61" aria-live="off"></pre>',
    ) +
    card(
      'ESP32 · USB 烧录',
      '<p>需要支持 Web Serial 的电脑浏览器。仅支持单个应用镜像，请先备份设备。与固件发布者确认型号、分区与写入地址，勿用于加密或启用安全启动的设备。</p>' +
        input('应用镜像 .bin', 'bin', '', 'file', 'accept=".bin"') +
        input('官方 SHA-256', 'digest') +
        input(
          '应用分区偏移 · 十六进制',
          'offset',
          '',
          'text',
          'placeholder="以分区表为准"',
        ) +
        tick('已核对板卡、分区与备份，确认覆盖所选区域', 'approved', false) +
        button('write', '检查镜像并选择串口') +
        '<output id="flash61"></output>',
    ) +
    card(
      '连接与恢复',
      '<p>断开其他串口程序。按住 BOOT，轻按 EN 后松开 BOOT 进入下载模式。失败时检查供电与 USB 数据线，重新连接并按厂商分区表写回对应版本。不要盲目整片擦除。</p>',
    )
  const val = (k) => el('[name=' + k + ']', root).value.trim()
  const log = el('#log61', root),
    out = el('#flash61', root)
  const print = (t) => {
    log.textContent = (log.textContent + t).slice(-64000)
    log.scrollTop = log.scrollHeight
  }
  let reader,
    busy = false
  async function history(check) {
    for (const k of ['model', 'hardware', 'channel', 'version']) p[k] = val(k)
    const matches = releases
      .filter((a) => !p.model || p.model === a.model5)
      .sort((a, b) => b.updated - a.updated)
    const target = el('#updates61', root)
    target.innerHTML =
      '<h3>版本记录与兼容性</h3>' +
      (matches
        .map(
          (a) =>
            '<p>' +
            go('item/' + a.id, a.title) +
            ' ' +
            e(
              [a.version, a.model5, a.hw5, a.channel5]
                .filter(Boolean)
                .join(' · '),
            ) +
            '</p>',
        )
        .join('') || '暂无匹配记录')
    if (!p.hardware || !p.model) {
      if (check) toast('请填写型号和硬件版本')
      return
    }
    if (check) save()
    const a = await api(
      'next/ota?' +
        new URLSearchParams({
          model: p.model,
          hardware: p.hardware,
          channel: p.channel,
        }),
    )
    if (!root.isConnected) return
    target.insertAdjacentHTML(
      'afterbegin',
      a.available
        ? '<p>' +
            e(
              a.version === p.version
                ? '当前版本与发布版一致'
                : '可用版本 ' + a.version + '，请核对版本号',
            ) +
            '</p>' +
            go('item/' + a.id, '查看固件') +
            '<pre>' +
            e(
              [a.notes, a.instructions, a.rollback, 'SHA-256 ' + a.sha256]
                .filter(Boolean)
                .join('\n'),
            ) +
            '</pre>'
        : '<p>暂无对应的 OTA 发布。</p>',
    )
  }
  history(false).catch((err) => toast(err.message))
  bind(root, async (k) => {
    if (k === 'ota') return history(true)
    if (k === 'clear') {
      log.textContent = ''
      return
    }
    if (k === 'close') return reader?.cancel()
    if (k === 'export')
      return blobDownload(new Blob([log.textContent]), 'serial.log')
    if (!navigator.serial)
      throw Error('此浏览器不支持 Web Serial，请在电脑端 Chrome 或 Edge 打开')
    if (busy) throw Error('请先断开当前连接')
    const offset = Number(val('offset')),
      file = el('[name=bin]', root).files[0]
    if (
      k === 'write' &&
      (!file ||
        file.size < 24 ||
        file.size > 8388608 ||
        !/^0x[0-9a-f]+$/i.test(val('offset')) ||
        offset < 65536 ||
        offset % 65536 ||
        offset + file.size > 16777216 ||
        !el('[name=approved]', root).checked ||
        !/^([a-f0-9]{64})$/i.test(val('digest')))
    )
      throw Error('请核对应用镜像、校验值、分区偏移和确认项')
    busy = true
    let port, transport, watch
    try {
      port = await navigator.serial.requestPort()
      if (k === 'read') {
        await port.open({ baudRate: +val('rate') })
        reader = port.readable.getReader()
        const decoder = new TextDecoder()
        watch = setInterval(() => {
          if (!root.isConnected) reader?.cancel().catch(() => {})
        }, 500)
        while (root.isConnected) {
          const { done, value } = await reader.read()
          if (done) break
          print(decoder.decode(value, { stream: true }))
        }
      } else {
        const data = new Uint8Array(await file.arrayBuffer())
        const hash = Array.from(
          new Uint8Array(await crypto.subtle.digest('SHA-256', data)),
          (n) => n.toString(16).padStart(2, '0'),
        ).join('')
        if (data[0] !== 233 || hash !== val('digest').toLowerCase())
          throw Error('镜像格式或 SHA-256 不符，已停止')
        const { ESPLoader, Transport } = await import('./vendor/flash61.js')
        transport = new Transport(port)
        const loader = new ESPLoader({
          transport,
          baudrate: 115200,
          terminal: {
            clean() {},
            write: print,
            writeLine: (t) => print(t + '\n'),
          },
        })
        out.textContent = '识别设备…'
        await loader.main()
        const chip = loader.chip
        if (
          chip.IMAGE_CHIP_ID !==
            new DataView(data.buffer).getUint16(12, true) ||
          !chip.CHIP_NAME.startsWith('ESP32')
        )
          throw Error('镜像与芯片不匹配')
        if (
          !root.isConnected ||
          !confirm(
            '即将写入 ' +
              chip.CHIP_NAME +
              ' 地址 0x' +
              offset.toString(16) +
              '，共 ' +
              data.length +
              ' 字节。此操作无法撤销，继续？',
          )
        )
          return
        const warn = (ev) => {
          ev.preventDefault()
          ev.returnValue = ''
        }
        addEventListener('beforeunload', warn)
        try {
          await loader.writeFlash({
            fileArray: [{ data, address: offset }],
            flashSize: 'keep',
            flashFreq: 'keep',
            flashMode: 'keep',
            eraseAll: false,
            compress: true,
            reportProgress: (i, n, total) =>
              (out.textContent =
                '写入中 ' + Math.round((n / total) * 100) + '%'),
          })
          out.textContent = '写入结束，请按 EN 重启并核对版本'
        } finally {
          removeEventListener('beforeunload', warn)
        }
      }
    } catch (err) {
      if (k === 'write') out.textContent = err.message
      throw err
    } finally {
      clearInterval(watch)
      reader?.releaseLock()
      reader = null
      if (transport) await transport.disconnect().catch(() => {})
      else await port?.close().catch(() => {})
      busy = false
    }
  })
}
