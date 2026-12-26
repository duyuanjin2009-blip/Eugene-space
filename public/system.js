import { $, api, esc, size } from './ui.js'
const metric = (name, value, max, alert = 0.8) =>
  '<div><strong>' +
  name +
  '</strong><p>' +
  Number(value).toLocaleString() +
  ' / ' +
  Number(max).toLocaleString() +
  '</p><progress value="' +
  value +
  '" max="' +
  max +
  '"></progress>' +
  (value >= alert * max ? '<b class="warning">已达提醒线</b>' : '') +
  '</div>'
export async function systemPanel() {
  const root = $('#systemInfo')
  async function load(check = false) {
    const d = await api('admin/system' + (check ? '?check=1' : ''))
    if (!root?.isConnected) return
    const s = d.snapshot,
      op = (k) => Number(d.local.find((x) => x.item === k)?.n || 0)
    const diff = d.changes
    const result =
      d.gitError ||
      (diff
        ? diff.length
          ? '发现 ' + diff.length + ' 个部署源文件变化'
          : d.sha === d.latest
            ? '提交和文件清单一致'
            : '部署源文件一致，提交不同'
        : '尚未在线检查')
    const used = d.used / 1e9
    root.innerHTML =
      '<section class="box stack"><div class="spread"><h2>Eugene Space · v' +
      d.version +
      '</h2><button id="checkRelease" class="primary">检查更新与用量</button></div><p>手动发布 · ' +
      (d.released ? new Date(d.released).toLocaleString() : '本地环境') +
      '</p><p>主站提交 ' +
      esc(d.sha.slice(0, 10) || '无') +
      ' · GitHub main ' +
      esc(d.latest?.slice(0, 10) || '待检查') +
      ' · 清单 ' +
      d.files +
      ' 项</p><strong>' +
      esc(result) +
      '</strong>' +
      (diff?.length ? '<pre>' + esc(diff.join('\n')) + '</pre>' : '') +
      '<small>将本次发布清单与仓库对比，不会自动覆盖线上内容。控制台直接修改的文件需要另行核对。</small><div class="flow"><a class="soft" target="_blank" rel="noopener" href="https://github.com/duyuanjin2009-blip/Eugene-space/commits/main/">提交记录</a><a class="soft" target="_blank" rel="noopener" href="https://status.duyuanjin2009.site/">服务状态</a></div>' +
      d.history.map((x) => '<small>' + esc(x) + '</small>').join('') +
      '</section><section class="box stack"><h2>站内存储 · ' +
      size(d.used) +
      ' / 9 GB</h2><progress max="9" value="' +
      used +
      '"></progress><b class="' +
      (used >= 7 ? 'warning' : '') +
      '">' +
      (used >= 9
        ? '停止新增上传'
        : used >= 8
          ? '空间紧张，请清理'
          : used >= 7
            ? '请留意容量'
            : '可用 ' + size(d.cap - d.used)) +
      '</b><p>包括回收站、草稿和传输预留。本月站内记录读取 ' +
      op('r2:get') +
      ' 次，写入 ' +
      op('r2:put') +
      ' 次。</p></section><section class="box stack"><h2>Cloudflare 用量</h2>' +
      (s
        ? '<small>账户采样 · ' +
          new Date(s.end).toLocaleString() +
          ' · 非实时账单</small><div class="usagegrid">' +
          metric('月度 A 类操作', s.A, 1e6) +
          metric('月度 B 类操作', s.B, 1e7) +
          metric('Workers · UTC 当日', s.workers, 100000) +
          '</div>'
        : '暂无账户采样') +
      '<small>' +
      (d.analyticsError ? '刷新失败，显示发布时数据。' : '') +
      '未配置只读分析权限时仅显示发布时快照。按标准存储和免费方案估算，若保持当前站内容量整月、账户无其他用量且请求在免费范围内，预计 R2 费用为 0 美元。具体费用以账单为准。</small><a href="https://dash.cloudflare.com/" target="_blank" rel="noopener">前往 Cloudflare 查看账单 ↗</a></section>'
    $('#checkRelease').onclick = async (e) => {
      const b = e.target
      b.disabled = true
      b.textContent = '正在核对…'
      try {
        await load(true)
      } catch (err) {
        b.disabled = false
        b.textContent = err.message + ' · 重试'
      }
    }
  }
  await load()
}
