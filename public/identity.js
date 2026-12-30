import { $, $$, api, esc, field, select, toast } from './ui.js'
const labels = {
  password: '密码',
  key: '物理安全密钥',
  passkey: '通行密钥',
  totp: '密码 + 动态码',
  recovery: '密码 + 恢复码',
}
const hardware = (k) => ['passkey', 'key'].includes(k)
const decode = (s) =>
  Uint8Array.from(atob(s.replaceAll('-', '+').replaceAll('_', '/')), (c) =>
    c.charCodeAt(0),
  )
const encode = (b) =>
  btoa(String.fromCharCode(...new Uint8Array(b)))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '')
export async function credential({ options: o, ticket }, register = false) {
  if (!window.PublicKeyCredential)
    throw Error('请在支持安全密钥的系统浏览器中使用正式域名')
  o.challenge = decode(o.challenge)
  if (o.user) o.user.id = decode(o.user.id)
  for (const k of o.allowCredentials || o.excludeCredentials || [])
    k.id = decode(k.id)
  const c = await navigator.credentials[register ? 'create' : 'get']({
    publicKey: o,
  }).catch(() => null)
  if (!c) throw Error('验证取消或未完成，请检查设备后重试')
  const response = {}
  for (const k of [
    'attestationObject',
    'authenticatorData',
    'clientDataJSON',
    'signature',
    'userHandle',
  ])
    if (c.response[k]) response[k] = encode(c.response[k])
  if (register) response.transports = c.response.getTransports?.() || []
  return {
    ticket,
    credential: {
      id: c.id,
      rawId: encode(c.rawId),
      type: c.type,
      response,
      clientExtensionResults: c.getClientExtensionResults(),
    },
  }
}
export function loginOptions(auth) {
  const f = $('[data-form=login]'),
    p = f.elements.password
  const options = Object.fromEntries(
    [...auth.methods, ...(auth.recovery ? ['recovery'] : [])].map((k) => [
      k,
      labels[k],
    ]),
  )
  if (auth.ownerMail && options.password)
    options.password = '账号 + 密码 + 邮箱验证码'
  if(['mailOnly','both'].includes(auth.quick))options.mailOnly='账号 + 邮箱验证码'
  if(['passOnly','both'].includes(auth.quick))options.passOnly='仅管理员密码'
  if (Object.keys(options).length === 1 && options.password && !auth.ownerMail)
    return
  f.insertAdjacentHTML(
    'afterbegin',
    select('登录方式', 'kind', auth.preferred, options),
  )
  p.closest('label').insertAdjacentHTML(
    'afterend',
    field(
      '验证器动态码',
      'otp',
      '',
      'text',
      'inputmode="numeric" pattern="[0-9]{6}" autocomplete="one-time-code"',
    ) +
      field('一次性恢复码', 'recovery', '', 'password', 'autocomplete="off"') +
      '<small class="muted" id="keyHelp"></small>',
  )
  if (auth.ownerMail && options.password) {
    p.closest('label').insertAdjacentHTML(
      'beforebegin',
      field(
        '管理员账号或邮箱',
        'account',
        '',
        'text',
        'required maxlength=254 autocomplete=username autocapitalize=none',
      ),
    )
    p.closest('label').insertAdjacentHTML(
      'afterend',
      '<div id="ownerLogin" class="stack">' +
        field(
          '邮箱验证码',
          'mailOTP',
          '',
          'text',
          'required autocomplete=one-time-code autocapitalize=characters spellcheck=false',
        ) +
        '<button type="button" class="soft" id="sendOwner">发送验证码</button><small role="status">验证码仅发送到已验证的管理员邮箱，5 分钟内有效。</small></div>',
    )
    const btn = $('#sendOwner', f),
      status = $('#ownerLogin small', f)
    btn.onclick = async () => {
      if (!f.elements.account.reportValidity() || (!p.disabled&&!p.reportValidity())) return
      const turn = $('.turn', f)
      if(turn?.hidden){
        turn.hidden=false
        window.turnstile?.reset(turn)
        status.textContent='请重新完成人机验证后发送新验证码'
        turn.scrollIntoView({block:'center'})
        return
      }
      btn.disabled = true
      try {
        const data = Object.fromEntries(new FormData(f))
        await api('login', {
          kind: data.kind,
          op: 'sendOwnerCode',
          account: data.account,
          password: data.password,
          token: data['cf-turnstile-response'],
        })
        status.textContent = '验证码已提交发送，请检查管理员邮箱。'
        f.elements.mailOTP.focus()
        let left = 60
        btn.textContent = left + ' 秒后可重发'
        const timer = setInterval(() => {
          if (--left <= 0 || !btn.isConnected) {
            clearInterval(timer)
            btn.disabled = false
            btn.textContent = '重新发送'

          } else btn.textContent = left + ' 秒后可重发'
        }, 1000)
      } catch (e) {
        status.textContent = e.message
        btn.disabled = false
      } finally {
        if(turn && window.turnstile){ if(btn.disabled)turn.hidden=true;else window.turnstile.reset(turn) }
      }
    }
  }
  const update = () => {
    const k = f.elements.kind.value
    const turn=$('.turn',f)
    if(turn?.hidden){turn.hidden=false;window.turnstile?.reset(turn)}
    if (f.elements.account) {
      const hidden = !['password','mailOnly'].includes(k)
      f.elements.account.closest('label').hidden = f.elements.account.disabled =
        hidden
      $('#ownerLogin', f).hidden = f.elements.mailOTP.disabled = hidden
    }
    for (const e of [p, f.elements.otp, f.elements.recovery]) {
      const use =
        e === p
          ? !['passkey','mailOnly'].includes(k)
          : k === e.name || (k === 'totp' && e.name === 'otp')
      e.closest('label').hidden = e.disabled = !use
      e.required = use && k !== 'key'
    }
    $('#keyHelp').textContent =
      k === 'key'
        ? '插入或轻触密钥。支持 PIN 的密钥可免密码，否则请同时输入管理员密码。'
        : k === 'passkey'
          ? '使用指纹、人脸或设备解锁码。'
          : ''
    if (k === 'key') p.placeholder = '支持 PIN 时可留空'
    else p.placeholder = ''
  }
  f.elements.kind.onchange = update
  update()
}
export async function signIn(d) {
  if (hardware(d.kind))
    Object.assign(
      d,
      await credential(await api('login', { kind: d.kind, op: 'options' })),
    )
  return api('login', d)
}
const dt = (v) => (v ? new Date(v).toLocaleString() : '未使用')
const button = (k, t, id = '') =>
  '<button type="button" class="soft" data-sec="' +
  k +
  '" data-id="' +
  esc(id) +
  '">' +
  esc(t) +
  '</button>'
let confirmation
export function proofFields() {
  return {
    confirm: confirmation,
    securityMail: $('#securityBox [name=securityMail]')?.value,
    otp: $('#securityBox [name=otp]')?.value,
    recovery: $('#securityBox [name=recovery]')?.value,
  }
}
export async function securityCenter() {
  const root = $('#securityBox')
  const call = (d) => api('admin/security', d)
  const s = await call()
  if (!root?.isConnected) return
  confirmation = ''
  const types = ['password', 'totp', 'passkey', 'key']
  const ready = (k) =>
    k === 'password' ||
    (k === 'totp' ? s.totp : s.keys.some((x) => x.kind === k && x.verified))
  const strict = !!s.owner || !s.methods.includes('password')
  const label = (k) =>
    k === 'password' && s.owner ? '账号 + 密码 + 邮箱验证码' : labels[k]
  const extra = strict
    ? '<p>使用恢复码登录后的 5 分钟内可凭密码执行一次操作，建议先重新生成恢复码。修改设置或密码请使用已启用的二次验证方式。</p>' +
      (s.methods.includes('totp')
        ? field(
            '当前动态码',
            'otp',
            '',
            'text',
            'inputmode="numeric" autocomplete="one-time-code"',
          )
        : '') +
      (s.owner
        ? field(
            '安全操作验证码',
            'securityMail',
            '',
            'text',
            'autocomplete=one-time-code autocapitalize=characters spellcheck=false',
          ) + button('securityCode', '向当前管理员邮箱发送安全操作码')
        : '') +
      field('备用恢复码', 'recovery', '', 'password', 'autocomplete="off"') +
      s.methods
        .filter(hardware)
        .map((k) => button('prove', '使用' + labels[k] + '复核', k))
        .join('')
    : ''
  root.innerHTML =
    '<div class="secgrid"><section class="box stack"><h2>登录保护</h2><p class="muted">输入当前密码后修改。更改认证设置将退出其他会话。关闭单密码登录前，先保存恢复码并验证其他方式。</p>' +
    field(
      '确认管理员密码',
      'password',
      '',
      'password',
      'autocomplete="current-password"',
    ) +
    extra +
    '<details class="box" id="ownerConfig"' +
    (s.owner ? '' : ' open') +
    '><summary>管理员账号与邮箱 · ' +
    (s.owner ? '已绑定' : '待绑定') +
    '</summary><div class="stack"><p>验证新邮箱后，密码登录必须同时提供账号或邮箱和验证码。其他受信登录方式保留。首次启用请离线保存恢复码。</p>' +
    field(
      '管理员账号',
      'ownerAccount',
      s.owner?.account || '',
      'text',
      'maxlength=32 autocomplete=off',
    ) +
    field(
      '管理员邮箱',
      'ownerEmail',
      s.owner?.email || '',
      'email',
      'maxlength=254 autocomplete=off',
    ) +
    button('startOwner', '发送绑定验证码') +
    '<div id="ownerVerify"></div>' +
    (s.owner
      ? button('remove', '解除邮箱验证，恢复密码登录', 'ownerMail')
      : '') +
    '</div></details>' +
    '<div class="flow">' +
    types
      .map(
        (k) =>
          '<label class="tick"><input type="checkbox" value="' +
          k +
          '" ' +
          (s.methods.includes(k) ? 'checked ' : '') +
          (!ready(k) ? 'disabled' : '') +
          '>' +
          label(k) +
          '</label>',
      )
      .join('') +
    '</div>' +
    select(
      '默认登录方式',
      'preferred',
      s.preferred,
      Object.fromEntries(types.filter(ready).map((k) => [k, label(k)])),
    ) +
    select(
      '会话有效时间',
      'hours',
      s.hours,
      Object.fromEntries([1, 3, 6, 12, 24].map((h) => [h, h + ' 小时'])),
    ) +
    (s.owner?select('额外快捷登录 · 开启后可单因素登录','quick',s.quick,{none:'关闭（建议）',mailOnly:'邮箱验证码',passOnly:'密码',both:'两者均可独立使用'}):'')+
    button('policy', '保存登录方式') +
    '<h3>一次性恢复码 · 剩余 ' +
    s.left +
    '</h3>' +
    button('codes', '生成 10 个新恢复码') +
    '</section><section class="box stack"><h2>验证设备</h2><p>动态验证码 · ' +
    (s.totp ? '已绑定' : '未绑定') +
    '</p><div class="flow">' +
    button('startOTP', s.totp ? '更换验证器' : '绑定验证器') +
    (s.totp ? button('remove', '解绑', 'totp') : '') +
    '</div><div id="enroll"></div>' +
    (s.validHost
      ? field(
          '设备名称',
          'device',
          '',
          'text',
          'maxlength="36" placeholder="例如 随身 USB 密钥"',
        ) +
        '<div class="flow">' +
        button('startKey', '绑定物理密钥', 'key') +
        button('startKey', '绑定通行密钥', 'passkey') +
        '</div>'
      : '请使用正式域名管理密钥') +
    '<small>绑定后请点验证，再勾选该方式并保存。</small>' +
    s.keys
      .map(
        (k) =>
          '<div class="stack"><strong>' +
          esc(k.name) +
          ' · ' +
          labels[k.kind] +
          '</strong><small>绑定 ' +
          dt(k.created) +
          ' · 最近验证 ' +
          dt(k.last) +
          '</small><div class="flow">' +
          button('prove', k.verified ? '重新验证' : '验证设备', k.id) +
          button('remove', '解绑', k.id) +
          '</div></div>',
      )
      .join('') +
    '</section></div><div class="box stack"><h2>在线设备</h2>' +
    s.sessions
      .map(
        (x) =>
          '<div class="flow"><span>' +
          (x.current ? '本机' : '其他设备') +
          ' · ' +
          dt(x.expiry) +
          ' 到期</span>' +
          (x.current ? '' : button('revoke', '退出', x.id)) +
          '</div><small>' +
          esc(x.agent || '旧会话') +
          '</small>',
      )
      .join('') +
    button('revoke', '退出所有其他设备', 'others') +
    '<details><summary>最近登录记录 · ' +
    s.logs.length +
    '</summary>' +
    s.logs
      .map(
        (x) =>
          '<p>' +
          dt(x.at) +
          ' · ' +
          esc(x.ip) +
          ' · ' +
          labels[x.kind] +
          ' · ' +
          (x.ok ? '成功' : '失败') +
          '<br><small>' +
          esc(x.agent) +
          '</small></p>',
      )
      .join('') +
    '</details></div>'
  const val = (n) => $('[name=' + n + ']', root)?.value
  let ticket, ownerTicket
  root.onclick = async (e) => {
    const b = e.target.closest('[data-sec]')
    if (!b || b.disabled) return
    const { sec: op, id } = b.dataset,
      target = op === 'prove' && !hardware(id) ? id : undefined,
      kind = target
        ? s.keys.find((k) => k.id === id).kind
        : hardware(id)
          ? id
          : 'password'
    if (
      ['remove', 'codes', 'revoke'].includes(op) &&
      !confirm(
        op === 'codes'
          ? '已有恢复码将立即失效，是否继续？'
          : '确定执行此操作？',
      )
    )
      return
    b.disabled = true
    try {
      const body = {
        op,
        id,
        kind,
        target,
        password: val('password'),
        ...proofFields(),
      }
      if (op === 'securityCode') {
        await call(body)
        toast('已向当前管理员邮箱发送安全操作码')
        return
      }
      if (op === 'startOwner') {
        const account = val('ownerAccount').trim(),
          email = val('ownerEmail').trim()
        if (!account || !email) throw Error('请填写账号和邮箱')
        const result = await call({ ...body, account, email })
        ownerTicket = result.ticket
        $('#ownerVerify', root).innerHTML =
          '<p>请查看 ' +
          esc(email) +
          '，验证码有效期 5 分钟。</p>' +
          field(
            '绑定验证码',
            'bindOTP',
            '',
            'text',
            'autocomplete=one-time-code autocapitalize=characters spellcheck=false',
          ) +
          button('finishOwner', '确认绑定并启用')
        for (const k of ['ownerEmail', 'ownerAccount'])
          $('[name=' + k + ']', root).oninput = () => {
            ownerTicket = null
            $('#ownerVerify', root).innerHTML = ''
          }
        return
      }
      if (op === 'finishOwner')
        Object.assign(body, { ticket: ownerTicket, bindOTP: val('bindOTP') })
      if (op === 'prove') {
        const result = await call({
          ...body,
          ...(await credential(await call({ op: 'options', kind, target }))),
        })
        if (!target && s.methods.includes(kind)) {
          confirmation = result.confirm
          toast('验证成功，2 分钟内可确认一次操作')
          return
        }
      } else if (op === 'startKey') {
        await call({
          ...body,
          op: 'finishKey',
          name: val('device'),
          ...(await credential(await call(body), true)),
        })
      } else if (op === 'startOTP') {
        const data = await call(body)
        ticket = data.ticket
        const el = $('#enroll', root)
        el.innerHTML =
          '<p>使用验证器扫码或手动输入密钥。请勿分享。</p><canvas style="width:min(230px,100%);background:white"></canvas><p>' +
          esc(data.secret) +
          '</p>' +
          field(
            '新验证器的 6 位动态码',
            'newOTP',
            '',
            'text',
            'inputmode="numeric"',
          ) +
          button('finishOTP', '验证并启用')
        ;(await import('./qr.js')).default($('canvas', el), data.uri)
        return
      } else {
        if (op === 'finishOTP')
          Object.assign(body, { ticket, newOTP: val('newOTP') })
        if (op === 'policy') {
          const enabled = $$('input[type=checkbox]:checked', root).map(
            (x) => x.value,
          )
          if (!enabled.includes(val('preferred')))
            throw Error('请勾选默认登录方式')
          Object.assign(body, {
            enabled,
            preferred: val('preferred'),
            hours: +val('hours'),quick:s.owner?val('quick'):'none',
          })
        }
        const result = await call(body)
        if (result.codes) {
          const dlg = document.createElement('dialog')
          dlg.className = 'box stack secretSheet'
          dlg.innerHTML =
            '<h2>恢复码仅显示一次</h2><p>每个码需配合密码使用。请离线妥善保存。</p><pre>' +
            result.codes.join('\n') +
            '</pre><button class="primary">已保存，关闭</button>'
          document.body.append(dlg)
          dlg.onclose = () => dlg.remove()
          $('button', dlg).onclick = () => dlg.close()
          dlg.showModal()
        }
      }
      toast('安全设置已更新')
      await securityCenter()
    } catch (err) {
      toast(err.message)
    } finally {
      b.disabled = false
    }
  }
}
