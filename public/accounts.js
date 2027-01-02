import {
  $,
  $$,
  S,
  esc,
  link,
  field,
  api,
  toast,
  modal,
  sheet,
  copy,
  icon,
  names,
  blobDownload,
} from './ui.js'
import { row, b, box, form, bind, submit, values, saveFile } from './portal.js'
import { challenges } from './pages.js'
import { tick } from './space4.js'
import { get, set, del } from './vendor/store.js'
const call = (name, d) => api('account/' + name, d)
const password = (label, key = 'pass', fresh = false) =>
  field(
    label,
    key,
    '',
    'password',
    'required minlength=12 maxlength=128 autocomplete="' +
      (fresh ? 'new-password' : 'current-password') +
      '"',
  )
const stamp = (n) => (n ? new Date(n).toLocaleString('zh-CN') : '暂无')
const guard = (o, a) =>
  o.guard[a] && o.key
    ? '<div class="turn" data-scene="' +
      a +
      '" data-key="' +
      esc(o.key) +
      '"></div>'
    : ''
const formToken = (d) => ({ ...d, token: d['cf-turnstile-response'] })
const roles = { member: '普通用户', moderator: '社区管理员', editor: '编辑' }
const states = { active: '正常', banned: '已封禁', pending: '待审核' }
const authTitle = {
  login: '密码登录',
  register: '用户名注册',
  signup: '邮箱注册',
  signin: '邮箱验证码登录',
  reset: '找回密码',
  recovery: '恢复码找回',
  bind: '绑定或更换邮箱',
}
import {face} from './avatar6.js'
import {badge,badgeNames} from './emotes61.js'
import {avatarIcons} from './avatar-data.js'
const avatar=u=>'<span class="face33">'+face(u)+'</span>'
function refresh() {
  try{localStorage.esMemberChanged=Date.now()}catch{}
  if (location.hash !== '#account') history.replaceState(null, '', '#account')
  location.reload()
}
function showKey(root, r, reset = false) {
  root.innerHTML = box(
    '<h2>' +
      (reset
        ? '密码已更新'
        : r.updated
          ? '恢复码已更新'
          : r.pending
            ? '已提交注册，等待审核'
            : '注册成功') +
      '</h2><p>恢复码只显示一次。请单独保存，忘记密码时可用于找回账号。</p><code id="recover33">' +
      esc(r.recovery) +
      '</code>' +
      row(b('copy', '复制恢复码') + b('continue', '已保存，继续', 'primary')),
  )
  bind(root, (a) => (a === 'copy' ? copy(r.recovery) : refresh()))
}
function auth(root, o, mode = 'login', sent = '', returnRoom = false, flow='') {
  const before=root.querySelector('form')
  const old=before?.elements.email?.value || before?.elements.name?.value || ''
  const last=root.querySelector('.turn')
  if(last){last.onready?.();try{window.turnstile?.remove?.(last)}catch{last.replaceChildren()}}
  const run=Symbol()
  root.run=run
  const signup = ['signup', 'register'].includes(mode),
    reset = ['reset', 'recovery'].includes(mode),
    mail = ['signup', 'signin', 'reset', 'bind'].includes(mode)
  const send = mail && !sent
  const scene = send
    ? 'send'
    : { signup: 'register', signin: 'mailLogin', recovery: 'reset' }[mode] ||
      mode
  const choices =
    mode === 'bind'
      ? ['bind']
      : [
          'login',
          ...(o.mail ? ['signin'] : []),
          ...(o.register && o.byName ? ['register'] : []),
          ...(o.register && o.byMail && o.mail ? ['signup'] : []),
        ]
  let html = ''
  if (mail)
    html += field(
      '邮箱地址',
      'email',
      sent,
      'email',
      'required maxlength=254 autocomplete=email ' + (sent ? 'readonly' : ''),
    )
  if (!send) {
    if (mail)
      html +=
        field(
          '邮箱验证码 · '+o.digits+' 位'+(o.codeStyle==='mixed'?'字母和数字，不分大小写':'数字')+' · ' + o.minutes + ' 分钟有效',
          'otp',
          '',
          'text',
          'required autocomplete=one-time-code autocapitalize=characters spellcheck=false inputmode='+(o.codeStyle==='mixed'?'text':'numeric'),
        ) + b('resend', '更换邮箱或重新获取')
    if (signup || ['login', 'recovery'].includes(mode))
      html += field(
        mode === 'login' ? '用户名或已绑定邮箱' : '用户名',
        'name',
        '',
        'text',
        'required autocomplete=username maxlength=' +
          (mode === 'login' ? 254 : 24),
      )
    if (mode === 'recovery')
      html += field(
        '注册时保存的恢复码',
        'recovery',
        '',
        'password',
        'required autocomplete=off',
      )
    if (mode === 'bind') html += password('确认当前密码', 'current')
    if (mode === 'login') html += password('密码')
    if (signup || reset)
      html +=
        password('设置密码 · 12–128 位', 'pass', true) +
        password('再次输入密码', 'repeat', true)
    if (signup && o.invite)
      html += field('邀请码', 'invite', '', 'text', 'required')
    if (!reset && mode !== 'bind')
      html += tick('remember', '在此设备保持登录 30 天', false)
  }
  if(!(flow && sent && o.guard.send)) html += guard(o, scene)
  root.innerHTML =
    '<section class="box stack accountAuth"><div class="spread"><h2>' +
    authTitle[mode] +
    '</h2>' +
    icon('account') +
    '</div>' +
    (mode === 'bind'
      ? b('back', '返回账号')
      : row(
          '<a class="soft sms61" href="#six/connect/sms">手机验证码登录</a>' +
          choices
            .map((k) =>
              b('tab:' + k, authTitle[k], k === mode ? 'primary' : 'soft'),
            )
            .join('') + '<a class="soft" href="#six/connect">微信、QQ 与 GitHub</a><a href="#admin" class="soft adminAccess">管理员登录</a>',
        )) +
    (sent
      ? '<small>邮件服务已受理验证码。请检查收件箱与垃圾邮件。</small>'
      : '') +
    form(
      html,
      send
        ? '发送验证码'
        : signup
          ? '注册账号'
          : reset
            ? '重设密码'
            : mode === 'bind'
              ? '确认绑定'
              : '登录',
    ) +
    (mode !== 'bind'
      ? row(
          (o.mail ? b('tab:reset', '邮箱找回') : '') +
            b('tab:recovery', '恢复码找回') +
            link('home', '继续浏览', 'soft'),
        ) +
        (!o.mail
          ? '<small>邮箱服务尚未配置。' +
            (o.register && o.byName ? '用户名注册无需邮箱。' : '') +
            '已有聊天室账号可直接登录。</small>'
          : '')
      : '') +
    '</section>'
  const current=root.querySelector('form')
  if(!sent && old && !['register','signup'].includes(mode)){
    const e=current.elements
    if(e.email && old.includes('@'))e.email.value=old
    else if(e.name)e.name.value=old
  }
  challenges()
  if(['login','register'].includes(mode)) import('./panel40.js').then(m=>m.google(current,false,mode,()=>root.run===run && root.isConnected)).catch(e=>toast(e.message))
  bind(root, (a, k) => {
    if (a === 'tab') auth(root, o, k, '', returnRoom)
    if (a === 'back') refresh()
    if (a === 'resend') auth(root, o, mode, '', returnRoom)
  })
  submit(root, async (d) => {
    if (send) {
      const reply=await call('send', { ...formToken(d), purpose: mode })
      if(!root.isConnected||root.run!==run)return
      auth(root, o, mode, d.email.trim(), returnRoom,reply.flow)
      const again = $('[data-do=resend]', root)
      const until = Date.now() + o.delay * 1000
      const tickDown = () => {
        if (!again?.isConnected) return
        const left = Math.ceil((until - Date.now()) / 1000)
        again.textContent =
          left > 0 ? '更换邮箱 · ' + left + ' 秒后可重发' : '更换邮箱或重新获取'
        if (left > 0) setTimeout(tickDown, 1000)
      }
      tickDown()
      return
    }
    if ((signup || reset) && d.pass !== d.repeat) throw Error('两次密码不一致')
    const r = await call(
      signup ? 'register' : reset ? 'reset' : mode,
      {...formToken(d),flow},
    )
    if(!root.isConnected||root.run!==run)return
    if (r.recovery) return showKey(root, r, reset)
    if (r.pending) {
      toast('账号正在等待管理员审核')
      return
    }
    if (returnRoom&& !reset) {
      try{localStorage.esMemberChanged=Date.now()}catch{}
      history.replaceState(null, '', '#'+returnRoom)
      location.reload()
    } else refresh()
  })
}
export async function accountPage(root, k, id) {
  root.classList.add('account33')
  if (k === 'users' || k === 'mailadmin')
    return (await import('./member-admin.js')).manage(root, k, id)
  if (k === 'member') {
    const u = await call('public?uid=' + encodeURIComponent(id))
    root.innerHTML = box(
      avatar(u) +
        '<h2>' +
        esc(u.nick) +
        '</h2><p>' +
        esc(u.bio || '暂无简介') +
        '</p><small>加入时间 · ' +
        stamp(u.created) +
        '</small>',
    )
    return
  }
  const { user: u, options: o, sessions } = await call('me')
  if(!u&&S.admin&&!id){
    root.innerHTML=box('<h2>管理员已登录</h2><p>当前使用管理员身份，可直接进入管理后台。</p>'+row(link('admin','进入管理后台','primary')+link('account/login','另行登录普通用户','soft')+'<button type="button" class="danger" data-act="adminSignOut">退出管理员登录</button>'))
    return
  }
  if (!u)
    return auth(
      root,
      o,
      id === 'register' && o.register
        ? o.byName
          ? 'register'
          : o.byMail && o.mail
            ? 'signup'
            : 'login'
        : 'login',
      '',
      ['rooms','gallery'].includes(id)?id:'',
    )
  const safeId = encodeURIComponent(u.uid)
  const store = 'member4:' + u.uid + '-ai'
  const local = 'es4:' + u.uid + ':'
  const note = local + 'note'
  const card = (t, h) => box('<h2>' + t + '</h2>' + h)
  const keepPhoto = !!(u.picture || u.useGoogle)
  const selected = keepPhoto ? 'keep' : u.avatar || ''
  const iconChoices = [
    ...(keepPhoto ? [['keep',u.useGoogle?'Google 头像':'当前图片',face(u)]] : []),
    ...avatarIcons.map((v,i)=>[v,badgeNames[i],badge(v)||face({nick:u.nick})])
  ]
  const picker = '<fieldset class="badges61"><legend>选择头像 · 保存资料后生效</legend>' +
    iconChoices.map(([v,name,art])=>'<label><input type="radio" name="avatar" value="'+esc(v)+'" '+(selected===v?'checked':'')+'><span>'+art+'</span><small>'+name+'</small></label>').join('')+
    '</fieldset>'
  root.innerHTML =
    box(
      '<div class="spread"><div class="flow">' +
        avatar(u) +
        '<div><h2>' +
        esc(u.nick) +
        '</h2><small>' +
        esc(u.name) +
        ' · ' +
        roles[u.role] +
        '</small></div></div>' +
        row(`<a href="#admin" class="soft adminAccess">${S.admin?'进入后台':'管理员登录'}</a>` + b('logout', '退出登录')) +
        '</div><small>UID　' +
        esc(u.uid) +
        '</small><p>' +
        esc(u.bio || '欢迎回来') +
        '</p>' +
        row(
          link('member/' + safeId, '公开主页', 'soft') +
            link('mine', '收藏和历史', 'soft') +
            link('gallery/mine','我的图床','soft')+
            link('rooms', '公共聊天室', 'soft') +
            link('messages', 'AI 消息', 'soft') +
            link('preferences', '偏好设置', 'soft'),
        ),
    ) +
    '<div class="box spread" id="daily5"></div>'+
    '<div class="accountCols"><div class="stack">' +
    card(
      '个人资料',
      '<div id="profile33">' +
        form(
          picker +
            link('six/profile', '上传、裁剪或更换头像', 'soft') +
            field('昵称', 'nick', u.nick, 'text', 'required maxlength=24') +
            field(
              '个人简介 · 对外公开',
              'bio',
              u.bio,
              'area',
              'rows=3 maxlength=200',
            ),
          '保存资料',
        ) +
        '</div>',
    ) +
    card(
      '账号与安全',
      row('<a class="soft sms61" href="#six/connect/sms">绑定手机 · 短信验证码</a><a class="soft" href="#six/connect">第三方账号</a><a class="soft" href="#garden">个性主页</a>')+'<p>' +
        esc(u.email || '暂未绑定邮箱') +
        '</p>' +
        row(
          (u.email?b('newsletter',u.newsletter===false?'订阅公告邮件':'退订公告邮件'):'')+
          (o.mail ? b('bind', u.email ? '更换邮箱' : '绑定邮箱') : '') +
            b('password', '修改密码') +
            b('recovery', '更新恢复码') +
            b('delete', '注销账号'),
        ),
    ) +
    card(
      '登录设备',
      sessions
        .map(
          (s) =>
            '<div class="spread device33"><div><strong>' +
            (s.current ? '本机' : '其他设备') +
            '</strong><small>' +
            esc(s.agent) + (s.country?' · '+esc(s.country):'') +
            '<br>' +
            stamp(s.created) +
            '</small></div>' +
            (s.current ? '' : b('revoke:' + s.sid, '退出')) +
            '</div>',
        )
        .join('') + b('revoke', '退出其他设备'),
    ) +
    '</div><div class="stack">' +
    card(
      '云同步',
      '<p>手动同步本账号的收藏、浏览记录、笔记、主题、首页偏好与 AI 会话。云端副本仅本账号可读取。</p><small>云端副本会包含已保存的 AI 会话。临时会话不参与备份。</small>' +
        row(
          b('upload', '上传本机副本', 'primary') +
            b('download', '恢复云端副本') +
            b('import', '导入本机游客数据'),
        ) +
        '<small id="sync33"></small>',
    ) +
    card(
      '私人笔记与待办',
      field(
        '保存在此设备，可通过云同步备份',
        'note',
        localStorage[note] || '',
        'area',
        'rows=6 maxlength=50000',
      ) + '<small id="noteStatus">输入时自动保存</small>',
    ) +
    card('创作与通知', '<div id="inbox33"></div>') +
    '<div id="files33"></div></div></div>'
  const daily=async(post=false)=>{
    const node=$('#daily5',root)
    if(!node)return
    const v=await api('next/checkin',post?{}:undefined)
    node.innerHTML='<div><b>Lv.'+(1+Math.floor(v.xp/100))+'　'+(v.streak>=30?'星河常客':v.streak>=7?'一周之约':'初见')+'</b><p>连续 '+v.streak+' 天 · 累计 '+v.total+' 天 · '+v.xp+' 经验</p></div><button class="soft" '+(v.checked?'disabled':'')+'>'+(v.checked?'今日已签到':'每日签到')+'</button>'
    $('button',node).onclick=async e=>{e.target.disabled=true;try{await daily(true)}catch(err){e.target.disabled=false;toast(err.message)}}
  }
  daily().catch(()=>$('#daily5',root)?.remove())
  const editor = $('#profile33 form')
  const previewFace = () => {
    const selected = editor.elements.avatar.value
    const nick = editor.elements.nick.value || u.nick
    $('.face33',root).innerHTML = face(selected === 'keep' ? u : {nick,avatar:selected})
    $('[name=avatar][value=""] + span', editor).innerHTML = face({nick})
  }
  for(const radio of editor.querySelectorAll('[name=avatar]'))radio.onchange=previewFace
  editor.elements.nick.oninput = previewFace
  submit($('#profile33'), async (d) => {
    await call('profile', d)
    refresh()
  })
  $('[name=note]', root).oninput = (e) => {
    localStorage[note] = e.target.value
    $('#noteStatus').textContent = '已保存到本机'
  }
  const cloud = await call('sync')
  $('#sync33', root).textContent = cloud.rev
    ? '云端副本 · ' + stamp(cloud.data.at)
    : '尚未上传'
  const fields = ['stars', 'recent', 'note']
  const prefs = ['esHomeVersion', 'esTheme', 'esHome', 'esLang', 'esPrivate']
  const validPrefs = {
    esHomeVersion: ['', 'new', 'original'],
    esHome: ['', 'B1', 'B2', 'B3', 'M'],
    esTheme: ['day', 'dark', 'auto', 'black', 'cycle'],
    esLang: ['auto', 'zh-CN', 'zh-TW', 'en'],
    esPrivate: ['0', '1'],
  }
  const restoreList = (k, a) => {
    const valid = (Array.isArray(a) ? a : []).filter(
      (x) =>
        x &&
        typeof x.path === 'string' &&
        /^[a-zA-Z0-9_/-]+$/.test(x.path) &&
        typeof x.title === 'string',
    )
    localStorage[local + k] = JSON.stringify(valid)
  }
  bind(root, async (a, i, button) => {
    if (button.closest('#files33,#inbox33')) return
    if (a === 'bind') return auth(root, o, 'bind')
    if(a==='newsletter'){
      await call('subscription',{enabled:u.newsletter===false})
      toast('订阅状态已更新')
      return refresh()
    }
    if (a === 'logout') {
      await call('logout', {})
      return refresh()
    }
    if (a === 'revoke') {
      await call('revoke', { sid: i })
      return accountPage(root, k, id)
    }
    if (['password', 'recovery', 'delete'].includes(a)) {
      modal(
        a === 'delete'
          ? '注销账号'
          : a === 'password'
            ? '修改密码'
            : '更新恢复码',
        form(
          (a === 'delete'
            ? '<p>将删除账户、云端副本、私人文件和图床照片。已发布的公共发言和文章可能保留。此操作无法撤销。</p>'
            : '') +
            password('请输入当前密码', 'current') +
            (a === 'password' ? password('新密码', 'pass', true) : ''),
          '确认操作',
        ),
      )
      submit($('.sheetbody'), async (d) => {
        if (a === 'delete' && !confirm('永久注销此账号？')) return
        const r = await call(a, d)
        sheet.close()
        if (a === 'recovery')
          return showKey(root, { ...r, updated: true }, false)
        if (a === 'delete') {
          fields.forEach((s) => localStorage.removeItem(local + s))
          await del(store)
        }
        refresh()
      })
      return
    }
    if (a === 'upload') {
      if (!confirm('将本机记录和 AI 会话上传并覆盖此账号的云端副本？')) return
      const value = {
        lists: Object.fromEntries(
          fields.map((v) => [v, localStorage[local + v] || '']),
        ),
        prefs: Object.fromEntries(prefs.map((v) => [v, localStorage[v] || ''])),
        ai: await get(store),
      }
      const saved = await call('sync', { rev: cloud.rev, value })
      cloud.rev = saved.rev
      cloud.data = { value }
      $('#sync33').textContent = '已上传至云端'
    }
    if (a === 'download') {
      const v = cloud.data?.value
      if (!v) throw Error('尚无云端副本')
      if (!confirm('将用云端副本替换当前设备上的账号数据，继续？')) return
      for (const k of ['stars', 'recent'])
        restoreList(k, JSON.parse(v.lists[k] || '[]'))
      localStorage[note] = String(v.lists.note || '')
      for (const k of prefs)
        if (validPrefs[k].includes(v.prefs[k])) localStorage[k] = v.prefs[k]
      if (v.ai) await set(store, v.ai)
      else await del(store)
      refresh()
    }
    if (
      a === 'import' &&
      confirm(
        '把本浏览器的游客收藏、历史和 AI 会话复制到当前账号？现有会话不会被替换。',
      )
    ) {
      for (const k of ['stars', 'recent'])
        restoreList(k, [
          ...JSON.parse(localStorage[local + k] || '[]'),
          ...JSON.parse(localStorage['es4:' + k] || '[]'),
        ])
      const old = await get('guest4-ai')
      if (old && !(await get(store))) await set(store, old)
      refresh()
    }
  })
  await extras(root, u)
}

async function extras(root, u) {
  const { files, uploads, posts, comments } = await call('extras')
  if (!root.isConnected) return
  const inbox = $('#inbox33', root)
  inbox.innerHTML =
    row(b('write', '提交文章', 'primary')) +
    posts
      .map(
        (p) =>
          '<p>' +
          esc(p.title) +
          ' · ' +
          esc(p.status) +
          '<br><small>' +
          esc(p.feedback) +
          '</small></p>',
      )
      .join('') +
    '<h3>评论与回复</h3>' +
    (comments
      .map(
        (v) =>
          '<p>' +
          esc(v.body) +
          '<br><small>' +
          esc(v.reply || (!v.shown ? '等待审核' : '已发布')) +
          '</small></p>',
      )
      .join('') || '<small>暂无评论和回复</small>')
  bind(inbox, (a) => {
    if (a !== 'write') return
    modal(
      '投稿',
      form(
        field('标题', 'title', '', 'text', 'required maxlength=120') +
          field(
            '正文 · Markdown',
            'body',
            '',
            'area',
            'required maxlength=40000 rows=12',
          ) +
          '<small>由站主审核发布，投稿时将附上当前昵称。</small>',
        '提交',
      ),
    )
    submit($('.sheetbody'), async (d) => {
      await call('contribute', d)
      sheet.close()
      await extras(root, u)
    })
  })
  const host = $('#files33', root)
  host.innerHTML = box(
    '<h2>私人文件</h2>' +
      (uploads
        ? form(field('选择文件', 'file', '', 'file', 'required'), '上传')
        : '<small>站长暂未开启成员上传</small>') +
      files
        .map(
          (f) =>
            '<p>' +
            esc(f.name) +
            ' · ' +
            Math.ceil(f.size / 1024) +
            ' KB</p>' +
            row(
              '<a class="soft" href="/api/account/download?id=' +
                f.id +
                '">下载</a>' +
                b('share:' + f.id, f.share ? '重建链接' : '创建分享') +
                (f.share ? b('cancel:' + f.id, '撤销分享') : '') +
                b('delete:' + f.id, '删除'),
            ),
        )
        .join(''),
  )
  if (uploads)
    submit(host, async (_, f) => {
      const data = f.elements.file.files[0]
      const r = await fetch(
        '/api/account/upload?name=' + encodeURIComponent(data.name),
        {
          method: 'POST',
          body: data,
          headers: {
            'X-Space': '1',
            'Content-Type': 'application/octet-stream',
          },
        },
      )
      if (!r.ok)
        throw Error(
          (await r.json().catch(() => ({}))).error ||
            '未能上传，请检查文件大小和网络',
        )
      await extras(root, u)
    })
  bind(host, async (a, i) => {
    if (
      !confirm(
        a === 'delete'
          ? '永久删除文件？'
          : a === 'cancel'
            ? '停止公开分享？'
            : '持有链接的人都能下载，原链接将失效。继续？',
      )
    )
      return
    const { share } = await call('file', { op: a, id: i })
    if (share) {
      const url =
        location.origin + '/api/account/download?id=' + i + '&share=' + share
      modal(
        '文件分享',
        field('分享链接', 'share', url, 'text', 'readonly') + b('copy', '复制'),
      )
      bind($('.sheetbody'), () => copy(url))
    }
    await extras(root, u)
  })
}
