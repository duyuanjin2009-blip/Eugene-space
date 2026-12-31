// Collect display metadata only. Never log a request body, credentials, links or message text.
const notes = new WeakMap()
export const cleanLabel = (t) =>
  String(t ?? '')
    .replace(/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/g, ' ')
    .replace(/https?:\/\/\S+/gi, '[链接]')
    .replace(/\S+@\S+\.\S+/g, '[邮箱]')
    .slice(0, 180)
export const describe = (req, txt) => notes.set(req, txt)
export const fileInfo = (f) =>
  [
    '文件名　' + cleanLabel(f.name),
    f.id?'文件编号　'+cleanLabel(f.id):'',
    f.downloads!=null?'下载次数　'+Number(f.downloads):'',
    '目录　' + cleanLabel(f.folder || '根目录'),
    '大小　' +
      (f.bytes >= 1048576 ? (f.bytes / 1048576).toFixed(2) + ' MiB · ' : '') +
      Number(f.bytes || 0).toLocaleString('en-US') +
      ' 字节',
    '类型　' + cleanLabel(f.mime || f.name?.split('.').pop() || '文件'),
    '权限　' +
      ({
        code: '提取码',
        private: '私有',
        public: '公开',
        pending: '处理中',
        staged: '暂存',
      }[f.access] || '未公开'),
    f.expiry
      ? '到期　' +
        new Date(f.expiry).toLocaleString('zh-CN', {
          timeZone: 'Asia/Shanghai',
        })
      : '',
  ]
    .filter(Boolean)
    .join('\n')
const actions = {
  upload: '上传',
  remove: '移除',
  file: '文件权限',
  share: '分享',
  mail: '邮件',
  web: '网页',
  delete: '删除',
  save: '保存',
  restore: '恢复',
  package: '导入资源包',
  org: '整理',
  security: '验证设置',
  organize: '批量整理',
  test: '测试',
  moderate: '审核',
  status: '监控配置',
  folders: '文件夹',
  popups: '弹窗公告',
  github: '项目同步',
  draw: '开奖',
  ai: '模型设置',
  backup: '备份',
  password: '密码',
  part: '分片合并',
}
export function describeInput(req, d) {
  const a = []
  for (const k of [
    'title',
    'repo',
    'folder',
    'version',
    'section',
    'type',
    'access',
    'score',
    'model',
    'category',
    'kind',
    'op',
    'count',
    'days',
    'format',
    'game',
    'action',
  ])
    if (['number', 'string'].includes(typeof d[k]) && d[k])
      a.push(
        {
          title: '标题',
          repo: '项目',
          folder: '目录',
          version: '版本',
          section: '栏目',
          type: '类型',
          access: '权限',
          score: '分数',
          model: '模型',
          category: '分类',
          kind: '方式',
          op: '操作',
          count: '数量',
          days: '天数',
          format: '格式',
          game: '游戏',
          action: '动作',
        }[k] +
          '　' +
          cleanLabel(d[k]),
      )
  if (typeof d.id === 'string' && /^[a-f0-9-]{36}$/i.test(d.id))
    a.push('记录编号　' + d.id.slice(0, 8))
  if (d.changes?.length && Array.isArray(d.changes))
    a.push(
      '共 ' + d.changes.length + ' 项',
      ...d.changes
        .slice(0, 12)
        .map(
          (x) =>
            cleanLabel(x?.name) +
            ' → ' +
            cleanLabel(x?.to) +
            '/' +
            cleanLabel(x?.next),
        ),
    )
  if (Array.isArray(d.providers))
    a.push('模型　' + d.providers.map((x) => cleanLabel(x?.model)).join('、'))
  if (d.data?.title) a.push('标题　' + cleanLabel(d.data.title))
  if (d.remove) a.push('动作　删除')
  if (a.length) describe(req, a.join('\n'))
}
export function detail(req, r, key) {
  const u = new URL(req.url),
    n = u.searchParams.get('name')
  const agent = req.headers.get('user-agent') || ''
  const dev = /Android/i.test(agent)
    ? 'Android'
    : /iPad|iPhone/.test(agent)
      ? 'iOS'
      : /Windows/.test(agent)
        ? 'Windows'
        : /Mac/.test(agent)
          ? 'macOS'
          : /Linux/.test(agent)
            ? 'Linux'
            : '其他设备'
  const browser = /MicroMessenger/i.test(agent)?'微信':/Edg/i.test(agent)?'Edge':/Firefox|FxiOS/i.test(agent)?'Firefox':/Chrome|CriOS/i.test(agent)?'Chrome':/Safari/i.test(agent)?'Safari':'未知浏览器'
  const ray = req.headers.get('cf-ray')
  const country=req.cf?.country
  return [
    key.startsWith('v6/') ? '' : notes.get(req) ||
      (n
        ? fileInfo({
            name: n,
            folder: u.searchParams.get('folder'),
            bytes:
              req.headers.get('content-length') || u.searchParams.get('bytes'),
            access: u.searchParams.get('access'),
          })
        : ''),
    '时间　'+new Date().toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false})+' 北京时间',
    '来源　' +
      (key.startsWith('admin/')
        ? '管理后台'
        : key.startsWith('account/')
          ? '用户中心'
          : '网站') +
      ' · ' +
      dev +
      ' · ' +
      (actions[key.split('/')[1]] || key),
    '请求　'+req.method+' · '+cleanLabel(key)+' · '+browser,
    country && '地区　'+cleanLabel(country),
    ray && /^[a-f0-9]{10,32}-[A-Z]{3}$/i.test(ray) && '追踪编号　'+ray,
    '结果　' + (r.ok ? '成功' : '未完成') + ' · HTTP ' + r.status,
  ]
    .filter(Boolean)
    .join('\n')
}
