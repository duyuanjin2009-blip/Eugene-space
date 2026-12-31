import { letter } from './letter.js'
import { bulletin } from './bulletin.js'
import {
  $,
  $$,
  esc,
  link,
  field,
  select,
  api,
  toast,
  modal,
  sheet,
} from './ui.js'
import { row, b, box, form, bind, submit, values, saveFile } from './portal.js'
import { challenges } from './pages.js'
import { tick } from './space4.js'
const call = (name, d) => api('account/' + name, d)
const when = (n) => (n ? new Date(n).toLocaleString('zh-CN') : '暂无')
const roles = { member: '普通用户', moderator: '社区管理员', editor: '编辑' }
const states = { active: '正常', pending: '待审核', banned: '已封禁' }
const tabs = {
  users: '用户管理',
  register: '注册设置',
  guard: '人机验证',
  posts: '稿件审核',
  events: '操作记录',
  mailadmin: '邮件服务',
  bulletin: '邮件中心',
  templates: '邮件模板',
  log: '发信记录',
}
const scenes = {
  register: '注册账号',
  login: '密码登录',
  send: '发送验证码',
  mailLogin: '验证码登录',
  reset: '找回密码',
  bind: '绑定或更换邮箱',
  admin: '管理员登录',
}
const labels = {
  signup: '注册验证码',
  signin: '登录验证码',
  reset: '找回密码',
  bind: '绑定邮箱',
  welcome: '欢迎加入',
  login: '新设备登录提醒',
  ban: '封禁通知',
  notice: '自定义通知',
  system:'系统通知',
  test: '测试邮件',
}
const part = (title, html) => box('<h2>' + title + '</h2>' + html)
const num = (text, k, v, lo, hi) =>
  field(text, k, v, 'number', 'required min=' + lo + ' max=' + hi)
const mapBool = (d, keys) => Object.fromEntries(keys.map((k) => [k, !!d[k]]))
export async function manage(root, page, id) {
  const tab = Object.hasOwn(tabs, id) ? id : page
  const data = await call('admin')
  const { cfg: c, stats, deliveries, events, totals, rev, users } = data
  const sum = (k) => stats.find((s) => s.item === k)?.n || 0
  const prefix = (k) =>
    ['templates', 'log', 'mailadmin', 'bulletin'].includes(k)
      ? 'mailadmin'
      : 'users'
  root.innerHTML =
    row(
      Object.entries(tabs)
        .map(([k, t]) =>
          link(
            prefix(k) + (prefix(k) === k ? '' : '/' + k),
            t,
            tab === k ? 'primary' : 'soft',
          ),
        )
        .join('') + link('admin', '管理后台', 'soft'),
    ) + '<div id="memberControl" class="stack"></div>'
  const main = $('#memberControl', root)
  const refresh = async () => {
    await manage(root, page, tab)
    toast('已更新')
  }
  const save = async (part, d) => {
    await call('settings', { ...d, part, rev })
    await refresh()
  }
  if (tab === 'bulletin') return bulletin(main)
  if (tab === 'register') {
    main.innerHTML = part(
      '注册方式与审核',
      form(
        row(
          tick('register', '开放注册', c.register) +
            tick('byName', '用户名注册', c.byName) +
            tick('byMail', '邮箱注册', c.byMail) +
            tick('review', '新用户需要审核', c.review) +
            tick('uploads', '允许成员上传和分享私人文件', c.uploads),
        ) +
          field(
            '注册邀请码 · ' +
              (c.invite ? '已启用，留空保留' : '可选，留空无需邀请码'),
            'invite',
            '',
            'password',
            'autocomplete=new-password maxlength=100',
          ) +
          tick('clearInvite', '取消邀请码') +
          '<small>新用户默认为普通用户。未配置邮件时，邮箱注册暂不显示。成员上传和分享会占用对象存储及请求额度。</small>',
      ),
    )
    submit(main, (d) =>
      save('register', {
        ...d,
        ...mapBool(d, ['register', 'byName', 'byMail', 'review', 'uploads']),
      }),
    )
  } else if (tab === 'guard') {
    const total = Object.keys(scenes).reduce(
      (n, k) => n + sum('guard:' + k + ':ok'),
      0,
    )
    const bad = Object.keys(scenes).reduce(
      (n, k) => n + sum('guard:' + k + ':blocked'),
      0,
    )
    main.innerHTML = part(
      'Cloudflare Turnstile',
      form(
        '<p>本月通过 ' +
          total +
          ' 次 · 拦截 ' +
          bad +
          ' 次 · 成功率 ' +
          (total + bad
            ? ((100 * total) / (total + bad)).toFixed(1) + '%'
            : '暂无') +
          '</p>' +
          '<div class="vgrid">' +
          Object.entries(scenes)
            .map(([k, t]) => tick(k, t, c.guard[k]))
            .join('') +
          '</div>' +
          '<small>当前使用' +
          (c.tsCustom ? '自定义密钥' : '站点环境密钥') +
          '。切换密钥只影响账号系统与后台登录，已有其他验证保持原配置。</small>' +
          field('新 Site Key', 'key', '', 'text', 'autocomplete=off') +
          field(
            '新 Secret Key',
            'secret',
            '',
            'password',
            'autocomplete=new-password',
          ) +
          row(b('try', '验证新密钥') + tick('resetKeys', '恢复站点环境密钥')) +
          '<div id="testWidget"></div>',
      ),
    )
    bind(main, () => {
      const key = $('[name=key]', main).value.trim()
      if (!/^[\w-]{10,120}$/.test(key)) throw Error('请输入 Site Key')
      $('#testWidget').innerHTML =
        '<div class="turn" data-key="' +
        esc(key) +
        '" data-scene="keytest"></div>'
      challenges()
    })
    submit(main, (d) => {
      if (!d.admin && c.guard.admin && !confirm('关闭管理员登录人机验证？'))
        return
      if (d.key && $('.turn', main)?.dataset.key !== d.key)
        throw Error('请验证新密钥后再保存')
      return save('guard', {
        ...d,
        guard: mapBool(d, Object.keys(scenes)),
        token: d['cf-turnstile-response'],
      })
    })
  } else if (tab === 'mailadmin') {
    const channel = (k, v = {}) => {
      v = v || {}
      const f = (t, n, type = 'text') =>
        field(t, k + n, v[n] || '', type, 'autocomplete=off')
      return (
        '<section class="channel33 stack" data-channel="' +
        k +
        '"><h3>' +
        (k === 'primary' ? '主发信通道' : '备用通道') +
        '</h3><button type="button" class="soft" data-gmail>Gmail 一键配置</button>' +
        select('服务类型', k + 'kind', v.kind || 'off', {
          off: '暂不配置',
          resend: 'Resend API',
          smtp: 'SMTP · Gmail / QQ / 网易 / 企业邮箱',
          api: '自定义邮件 API',
        }) +
        '<div class="stack" data-row="on">' +
        f('发件邮箱', 'from', 'email') +
        '<div class="stack" data-row="smtp">' +
        select('快速填写', k + 'preset', '', {
          '': '自定义',
          gmail: 'Google 邮箱 · Gmail',
          qq: 'QQ 邮箱',
          163: '网易 163',
          126: '网易 126',
          exmail: '腾讯企业邮箱',
        }) +
        '<small data-google hidden>填写完整 Google 邮箱地址，使用 <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noopener noreferrer">Google 应用专用密码</a>，请勿填写登录密码。保存后可在下方试发。</small>'+
        f('服务器', 'host') +
        select('传输方式', k + 'port', v.port || 465, {
          465: '465 · TLS',
          587: '587 · STARTTLS',
        }) +
        f('账号 · 默认同发件邮箱', 'login') +
        '</div>' +
        '<div data-row="api">' +
        f('HTTPS 接口地址', 'url') +
        '<small>Bearer 鉴权，JSON 字段为 from、to 数组、subject 和 html。</small></div>' +
        field(
          'API Key 或 SMTP 授权码' + (v.configured ? ' · 留空保留原密钥' : ''),
          k + 'secret',
          '',
          'password',
          'autocomplete=new-password',
        ) +
        '</div></section>'
      )
    }
    main.innerHTML =
      part(
        '邮件服务中心',
        '<p>本月已发送 ' +
          sum('mail:sent') +
          ' 封，失败 ' +
          sum('mail:failed') +
          ' 次。' +
          (c.primary ? '' : '未配置发信服务，邮箱注册尚未开放。') +
          '</p>' +
          '<div id="mailForm">' +
          form(
            field('发件人名称', 'sender', c.sender) +
              '<div class="accountCols">' +
              channel('primary', c.primary) +
              channel('backup', c.backup) +
              '</div>' +
              row(
                select('邮箱验证码字符','codeStyle',c.codeStyle||'digits',{digits:'纯数字',mixed:'字母 + 数字 · 不区分大小写'})+
                  field('验证码位数 · 手动填写','digits',c.digits,'number','required step=1 inputmode=numeric')+
                  '<small>用户和管理员邮箱通用。建议至少 6 位，位数过少容易被猜中。混合模式至少需两位，超长内容受邮件和接口容量限制。</small>' +
                  num('有效分钟', 'minutes', c.minutes, 1, 30) +
                  num('重发间隔（秒）', 'delay', c.delay, 30, 600) +
                  field(
                    '估算美元 / 封',
                    'price',
                    c.price,
                    'number',
                    'min=0 max=100 step=any',
                  ),
              ) +
              row(
                tick('welcome', '发送欢迎邮件', c.welcome) +
                  tick('alerts', '新设备登录和封禁提醒', c.alerts),
              ) +
              '<small>密钥加密保存。修改服务或发件地址后请重新填写密钥。使用 SMTP 前请在邮箱服务商处开启发信并创建授权码。</small>',
            '保存发信配置',
          ) +
          '</div>',
      ) +
      part(
        '测试已保存的配置',
        form(
          field('接收测试邮件的地址', 'email', '', 'email', 'required'),
          '发送测试邮件',
        ),
      )
    for (const zone of $$('[data-channel]', main)) {
      const k = zone.dataset.channel
      const kind = $('[name=' + k + 'kind]', zone)
      const preset = $('[name=' + k + 'preset]', zone)
      const input=n=>zone.querySelector('[name='+k+n+']')
      const hint=()=>zone.querySelector('[data-google]').hidden=input('host').value!=='smtp.gmail.com'
      if(input('host').value==='smtp.gmail.com')preset.value='gmail'
      hint()
      input('host').oninput=()=>{preset.value='';hint()}
      input('from').oninput=()=>{if(preset.value==='gmail')input('login').value=input('from').value.trim()}
      zone.querySelector('[data-gmail]').onclick=()=>{
        kind.value='smtp'
        kind.onchange()
        preset.value='gmail'
        preset.onchange()
        input('from').focus()
      }
      preset.onchange = () => {
        if(preset.value==='gmail'){
          input('port').value='465'
          input('login').value=input('from').value.trim()
        }
        if (preset.value)
          $('[name=' + k + 'host]', zone).value =
            'smtp.' +
            {
              gmail:'gmail.com',
              qq: 'qq.com',
              163: '163.com',
              126: '126.com',
              exmail: 'exmail.qq.com',
            }[preset.value]
        hint()
      }
      kind.onchange = () => {
        for (const t of $$('[data-row]', zone))
          t.hidden =
            t.dataset.row === 'on'
              ? kind.value === 'off'
              : kind.value !== t.dataset.row
      }
      kind.onchange()
    }
    const extract = (d, k) =>
      Object.fromEntries(
        ['kind', 'from', 'host', 'port', 'login', 'url', 'secret'].map((v) => [
          v,
          d[k + v],
        ]),
      )
    submit($('#mailForm'), (d) =>
      save('mail', {
        ...d,
        primary: extract(d, 'primary'),
        backup: extract(d, 'backup'),
      }),
    )
    submit($$('form', main)[1], async (d) => {
      await call('test', d)
      toast('邮件服务已接受测试邮件')
    })
  } else if (tab === 'templates') {
    main.innerHTML = part(
      '邮件模板',
      form(
        select('邮件用途', 'kind', 'signup', Object.fromEntries(Object.entries(labels).filter(([k])=>k!=='system'))) +
          field('邮件标题', 'title', '', 'text', 'required maxlength=100') +
          field(
            'HTML 正文',
            'body',
            '',
            'area',
            'required rows=8 maxlength=6000',
          ) +
          '<small>{{code}} 验证码　{{minutes}} 有效分钟　{{site}} 站点名称</small><iframe sandbox="" class="mailPreview" title="邮件效果"></iframe>',
        '保存此模板',
      ),
    )
    const f = $('form', main)
    const preview = () => {
      const count=Number(c.digits)||6
      const sample=(c.codeStyle==='mixed'?'K4W8N3':'123456').repeat(Math.ceil(Math.min(128,count)/6)).slice(0,count)+(count>128?'…':'')
      const fill = (t) =>
        t
          .replaceAll('{{code}}', sample)
          .replaceAll('{{minutes}}', String(c.minutes))
          .replaceAll('{{site}}', 'Eugene Space')
      $('iframe', main).srcdoc = letter(
        fill(f.elements.title.value),
        fill(f.elements.body.value),
        f.elements.body.value.includes('{{code}}') ? sample : '',
        f.elements.kind.value === 'notice',
      ).replace(
        '<head>',
        `<head><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src https: data:">`,
      )
    }
    f.elements.title.oninput = preview
    f.elements.kind.onchange = () => {
      const [title, body] = c.templates[f.elements.kind.value]
      f.elements.title.value = title
      f.elements.body.value = body
      preview()
    }
    f.elements.kind.onchange()
    f.elements.body.oninput = preview
    submit(main, (d) => save('template', d))
  } else if (tab === 'log' || tab === 'events') {
    const log = tab === 'log'
    main.innerHTML = part(
      tabs[tab],
      (log ? deliveries : events)
        .map(
          (v) =>
            '<div class="log33"><strong>' +
            esc(log ? labels[v.kind] : v.kind) +
            '</strong> ' +
            esc(
              log
                ? v.recipient +
                    ' · ' +
                    v.channel +
                    ' · ' +
                    (v.bounce ? '已退信' : v.ok ? '已受理' : v.reason)
                : v.uid,
            ) +
            '<small>' +
            when(v.at) +
            (log && v.ok && v.record && !v.bounce
              ? '<button type="button" class="soft" data-bounce="' +
                esc(v.record) +
                '">标记退信</button>'
              : '') +
            '</small></div>',
        )
        .join('') || '<p>暂无记录</p>',
    )
    if (log)
      for (const button of main.querySelectorAll('[data-bounce]'))
        button.onclick = async () => {
          if (confirm('已收到对应的退信通知？'))
            try {
              await call('bulletin', {
                op: 'bounce',
                id: button.dataset.bounce,
              })
              await refresh()
            } catch (e) {
              toast(e.message)
            }
        }
  } else if (tab === 'posts') {
    const posts = await call('moderate')
    main.innerHTML = part(
      '来稿审核',
      posts
        .map(
          (p, i) =>
            '<details class="log33"><summary>' +
            esc(p.title) +
            ' · ' +
            esc(p.author) +
            '</summary><pre class="copy">' +
            esc(p.body) +
            '</pre>' +
            row(b('accept:' + i, '转为文章草稿') + b('deny:' + i, '退回')) +
            '</details>',
        )
        .join('') || '<p>没有待审稿件</p>',
    )
    bind(main, async (a, i) => {
      const feedback = prompt('给投稿者的反馈（可选）', '')
      if (feedback === null) return
      await call('moderate', {
        id: posts[i].id,
        accept: a === 'accept',
        feedback,
      })
      await refresh()
    })
  } else {
    main.innerHTML = part(
      '用户管理',
      '<p>已注册 ' +
        totals.n +
        ' · 近 7 天新增 ' +
        (totals.joined || 0) +
        ' · 待审核 ' +
        (totals.waiting || 0) +
        '</p>' +
        row(
          field('搜索用户名、昵称、邮箱或 UID', 'query', '', 'search') +
            select('状态', 'status', '', { '': '全部', ...states }) +
            b('export', '导出筛选结果') + b('testMember', '领取普通测试账号'),
        ) +
        '<div id="users33"></div>',
    )
    const query = $('[name=query]', main),
      filter = $('[name=status]', main)
    let visible = []
    const draw = () => {
      visible = users.filter(
        (u) =>
          (!filter.value || filter.value === u.status) &&
          [u.name, u.nick, u.email, u.uid]
            .join(' ')
            .toLowerCase()
            .includes(query.value.trim().toLowerCase()),
      )
      $('#users33').innerHTML =
        visible
          .map(
            (v, i) =>
              '<div class="log33"><strong>' +
              esc(v.nick) +
              ' · ' +
              states[v.status] +
              ' · ' +
              roles[v.role] +
              '</strong><p>' +
              esc(v.name) +
              ' · ' +
              esc(v.email || '未绑定') +
              '</p><small>UID ' +
              v.uid +
              '<br>注册 ' +
              when(v.created) +
              '　登录 ' +
              when(v.last) +
              '<br>本月 AI 请求 ' +
              v.calls +
              ' 次</small>' +
              row(
                b('edit:' + i, '编辑') +
                  b('reset:' + i, '重置密码') +
                  b('revoke:' + i, '强制退出') +
                  (v.status === 'active'
                    ? b('ban:' + i, '封禁')
                    : b('activate:' + i, '批准或解封')) +
                  (v.email ? b('notice:' + i, '发送通知') : ''),
              ) +
              '</div>',
          )
          .join('') || '<p>暂无匹配用户</p>'
    }
    query.oninput = filter.onchange = draw
    draw()
    while (users.length < totals.n) {
      const more = (await call('admin?offset=' + users.length)).users
      if (!more.length) break
      users.push(...more)
      draw()
    }
    bind(main, async (a, i) => {
      if (a === 'export')
        return saveFile(JSON.stringify(visible, null, 2), 'Eugene-members.json')
      if(a==='testMember'){
        if(!confirm('领取独立普通用户的登录资料？初始密码只显示一次，请在私密环境查看。'))return
        const x=await call('manage',{op:'testMember'})
        modal('访问测试 · 普通会员','<div class="stack"><p>请用独立无痕窗口访问账号登录页，避免沿用本站管理员会话。</p><b>用户名 '+esc(x.name)+'</b>'+(x.pass?'<p>初始密码仅本次可见</p><code style="overflow-wrap:anywhere">'+esc(x.pass)+'</code>':'<p>密码已领取或已过期。如有需要，请在用户管理中重设密码。</p>')+'</div>')
        sheet.addEventListener('close',()=>{sheet.replaceChildren();refresh()},{once:true})
        return
      }
      const u = visible[i]
      const act = async (d) => {
        await call('manage', { ...d, uid: u.uid, op: a })
        sheet.close()
        await refresh()
      }
      if (a === 'edit' || a === 'reset') {
        modal(
          a === 'edit' ? '编辑用户' : '重设密码',
          form(
            a === 'edit'
              ? field('昵称', 'nick', u.nick) +
                  field('简介', 'bio', u.bio, 'area') +
                  select('权限', 'role', u.role, roles) +
                  '<small>社区管理员可管理聊天室，编辑可直接提交到文章草稿。两者均不能登录站长后台。修改后该用户需要重新登录。</small>'
              : field(
                  '新密码',
                  'pass',
                  '',
                  'password',
                  'required minlength=12 maxlength=128 autocomplete=new-password',
                ),
          ),
        )
        submit($('.sheetbody'), act)
      } else if (
        confirm(
          (a === 'notice' ? '向该用户发送通知邮件' : '确认执行此操作') + '？',
        )
      )
        await act({})
    })
  }
}
