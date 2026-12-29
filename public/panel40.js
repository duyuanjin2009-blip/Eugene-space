import {badge,brand} from './symbols40.js'
import {
  S,
  api,
  esc,
  link,
  field as f,
  select as sel,
  copy,
  safe,
  $,
  $$,
  toast,
  modal,
  sheet,
  names,
  list,
  merge,
} from './ui.js'
import {
  cfg,
  go,
  button as b,
  listen,
  settings,
  files,
  check,
  when,
  pair,
  showDate,
  blank,
  nav,
  safeRun,
  staff,
  groups,
  wrap40,
} from './edition.js'
import { box, row, form, submit, dashboard, storeSite } from './portal.js'
const themes = {
  dark: '深色',
  day: '日间',
  auto: '跟随系统',
  black: '纯黑',
  cycle: '按时间 · 7–19 时日间',
}
const timeFields = (x) =>
  pair(
    f('开始时间', 'start', when(x.start), 'datetime-local') +
      f('结束时间', 'end', when(x.end), 'datetime-local'),
  )
export async function google(root, owner) {
  const c=await api('next/googleStatus'+(owner?'?owner':''))
  if(!c.enabled&&!c.bound&&!c.stale)return
  const box=document.createElement('section')
  box.className='googleBox40 stack'
  root.append(box)
  const has=c.bound||c.stale
  const challenge=(scene)=>'<div class="turn" data-key="'+esc(c.key)+'" data-scene="'+scene+'"></div>'
  box.innerHTML='<strong>'+(owner?'管理员 · ':'')+'Google 快捷登录</strong>'+
    (has?'<small>'+esc(c.email||'已关联 Google')+' · '+(c.stale?'客户端已更换，请重新绑定':'绑定于 '+showDate(c.at))+' · '+(c.last?'上次登录 '+showDate(c.last):'尚未登录')+'</small>':owner?'<small>仅供已绑定的管理员登录。首次绑定请先登录后台，打开「Google 快捷登录」。</small>':'')+
    (c.first?'<div>'+f('首次设置本站密码，设置后请重新登录','firstPassword','','password','autocomplete=new-password')+b('first','设置密码')+'</div>':'')+
    (c.enabled?'<div class="stack">'+(c.loginGuard?challenge(owner?'admin':'login'):'')+
      (!owner&&c.uid?check('sync','登录时同步 Google 昵称与头像',!!c.sync):'')+
      b('google',has?'重新授权 / 换绑 Google':c.uid?'绑定 Google 账号':'使用 Google 登录')+'</div>':'')+
    (c.signup&&c.enabled?'<details><summary>首次使用 Google 注册</summary><div class="stack">'+(c.signupGuard?challenge('register'):'')+check('sync','同步 Google 昵称与头像',true)+b('signup','用 Google 注册普通账号')+'</div></details>':'')+
    (has&&!c.first?b('unlink','解除 Google 绑定'):'')
  const refresh=async()=>{(await import('./pages.js')).challenges()}
  if(c.loginGuard||c.signupGuard)await refresh()
  listen(box,async(a,id,btn)=>{
    if(a==='unlink'&&!confirm('确认解除绑定？原登录方式仍可使用。'))return
    if(a==='google'&&has&&!confirm('授权成功后将替换原绑定。是否继续？'))return
    const parent=btn.parentNode
    try{
      const res=await api('next/googleStart',{owner,bind:c.uid,signup:a==='signup',unlink:a==='unlink',first:a==='first',pass:a==='first'?parent.querySelector('input').value:undefined,sync:!!parent.querySelector('[name=sync]')?.checked,token:parent.querySelector('[name=cf-turnstile-response]')?.value})
      if(res.url)location.assign(res.url)
      else location.reload()
    }catch(e){const turn=parent.querySelector('.turn');if(turn)window.turnstile?.reset(turn);throw e}
  })
}
export async function open(container, k, id) {
  const c = cfg(),
    again = () => open(container, k, id)
  return wrap40(container, async (root) => {
    if (k === 'lab40') {
      const a = c.activity || {}
      root.innerHTML =
        nav('social40', 'draw40', 'media40', 'layout', 'export40', 'admin') +
        box(
          '<h2>网站与首屏</h2>' +
            form(
              pair(
                sel('默认外观', 'dark', c.dark || S.c.theme, themes) +
                  sel('聊天室界面', 'chat', c.chat, {
                    original: '经典',
                    wechat: '微信风格',
                    qq: 'QQ 风格',
                  }) +
                  ['roomsPhone','roomsPC','messagesPhone','messagesPC'].map((k,i)=>sel(['手机 · 公共聊天室','电脑 · 公共聊天室','手机 · AI 消息','电脑 · AI 消息'][i],k,c[k]||'',{'':'跟随默认',original:'经典',wechat:'微信',qq:'QQ'})).join('')+
                  check('allowLook','允许访客自行切换聊天外观',c.allowLook!==false)+
                  sel('实时时钟', 'clock', c.clock||'dial', {
                    line: '圆体数字',
                    flip: '翻页样式',
                    dial: '指针',
                    off: '关闭',
                  }) +
                  sel('时钟数量','clockCount',c.clockCount||(c.clock?'1':'2'),{'1':'单时钟','2':'本地 · 服务器','3':'本地 · 服务器 · 世界时钟'})+
                  f('世界时钟 · 时区','zoneCustom',c.zoneCustom||'Europe/London','text','list="timezones40"')+
                  '<datalist id="timezones40">'+(Intl.supportedValuesOf?.('timeZone')||['Asia/Tokyo','Europe/London','America/New_York']).map(x=>'<option>'+esc(x)+'</option>').join('')+'</datalist>'+
                  f('世界时钟名称','zoneName',c.zoneName)+f('秒针颜色','hand',c.hand||'#fb6347','color')+
                  sel('表盘设计','dialStyle',c.dialStyle||'regular',{regular:'经典数字',night:'夜光刻度',roman:'机械罗马字',simple:'极简四刻'})+
                  f('表盘直径','diameter',c.diameter||94,'number','min=60 max=144')+
                  check('digital','表盘下显示数字',c.digital!==false)+
                  sel('位置', 'clockPlace', c.clockPlace||(c.clock?'left':'top'), {
                    left: '运行时间左侧',
                    top: 'Logo 上方独立一行',
                  }) +
                  sel('时区', 'zone', c.zone, {
                    cn: '北京时间',
                    device: '访客本地',custom:'自定义时区',
                  }) +
                  sel('桌面模式 Beta', 'beta', c.beta, {
                    on: '开放',
                    off: '保留经典版',
                    hide: '关闭入口',
                  }) +
                  sel('手机桌面', 'mobileOS', c.mobileOS, {
                    hyper: 'HyperOS 4 风格',
                    ios: 'iOS 风格',
                  }) +
                  sel('电脑桌面', 'pcOS', c.pcOS, {
                    win: 'Windows 风格',
                    mac: 'macOS 风格',
                  }),
              ) +
                row(
                  check('seconds', '显示秒', c.seconds !== false) +
                    check('date', '显示日期', c.date) +
                    check('hour12', '12 小时制', c.hour12),
                ) +
                f(
                  '菜单扩展 · 每行填写 名称 | 网址',
                  'menu',
                  (c.menu || []).map((x) => x.name + ' | ' + x.url).join('\n'),
                  'area',
                ) +
                '<h2>活动入口</h2>' +
                pair(
                  f('按钮文字 · 留空隐藏', 'title', a.title) +
                    f('链接 · 默认活动中心', 'href', a.href) +
                    sel('位置', 'pos', a.pos, {
                      logo: 'Logo 下方',
                      float: '浮动入口',
                      bottom: '联系方式下方',
                    }) +
                    f('字号', 'size', a.size || 15, 'number', 'min=12 max=28') +
                    f('颜色', 'color', a.color || '#286edf', 'color'),
                ) +
                timeFields(a) +
                row(
                  check('pulse', '呼吸动效', a.pulse) +
                    check('count', '活动倒计时', a.count),
                ),
            ),
        ) +
        box(
          '<details><summary>后台功能目录</summary>' +
            groups(staff) +
            '</details>',
        )
      submit(root, async (d) => {
        const {
          chat,
          dark,
          clock,
          clockPlace,
          zone,
          beta,
          mobileOS,
          pcOS,
          title,
          href,
          pos,
          color,
          size,
        } = d
        const menu = d.menu
          .split('\n')
          .filter(Boolean)
          .map((line) => {
            const [name, url] = line.split('|').map((s) => s.trim())
            if (!name || !safe(url)) throw Error('菜单应填写名称 | 网址')
            return { name, url }
          })
        const activity = {
          title,
          href,
          pos,
          color,
          size,
          start: Date.parse(d.start) || 0,
          end: Date.parse(d.end) || 0,
          pulse: !!d.pulse,
          count: !!d.count,
        }
        if (activity.end && activity.end <= activity.start)
          throw Error('结束时间应晚于开始')
        const zoneCustom=d.zoneCustom.trim()||'Europe/London'
        try{new Intl.DateTimeFormat('zh-CN',{timeZone:zoneCustom})}catch{throw Error('请从列表选择有效时区')}
        await settings({
          roomsPhone:d.roomsPhone,roomsPC:d.roomsPC,messagesPhone:d.messagesPhone,messagesPC:d.messagesPC,allowLook:!!d.allowLook,
          dialStyle:d.dialStyle,zoneCustom,zoneName:d.zoneName,clockCount:+d.clockCount,hand:d.hand,diameter:+d.diameter,digital:!!d.digital,
          chat,
          dark,
          clock,
          clockPlace,
          zone,
          beta,
          mobileOS,
          pcOS,
          menu,
          activity,
          seconds: !!d.seconds,
          date: !!d.date,
          hour12: !!d.hour12,
        })
      })
      return
    }
    if (k === 'look40') {
      root.innerHTML =
        box(
          form(
            sel('此设备的显示模式', 'mode', localStorage.esTheme || '', {
              '': '网站默认',
              ...themes,
            }) + check('still', '减少动效', localStorage.still40 === 'yes'),
          ),
        ) + nav('preferences', 'desk')
      submit(root, (d) => {
        localStorage.esTheme = d.mode
        localStorage.still40 = d.still ? 'yes' : ''
        S.apply()
      })
      return
    }
    if (k === 'social40') {
      const choices = [
        '微信',
        'QQ',
        '微博',
        '小红书',
        'Facebook',
        'X',
        'Instagram',
        'YouTube',
        'Telegram',
        '哔哩哔哩',
        '抖音',
        'GitHub','邮箱','电话',
        '自定义',
      ]
      root.innerHTML =
        nav('support', 'lab40') +
        ['social', 'reward']
          .map((type) => {
            const reward = type === 'reward',
              arr = c[type] || []
            const edit = (x, i) =>
              '<details><summary>' +
              esc(x.name || '＋ 添加') +
              '</summary>' +
              form(
                '<input type=hidden name=group value="' +
                  type +
                  '"><input type=hidden name=index value="' +
                  i +
                  '">' +
                  sel(
                    '平台预设',
                    'preset',
                    x.preset|| (brand(x)?x.name:''),
                    Object.fromEntries(
                      [
                        '',
                        ...(reward
                          ? ['微信', '支付宝', 'QQ 钱包', 'PayPal', '自定义']
                          : choices),
                      ].map((k) => [k, k || '选择平台']),
                    ),
                  ) +
                  pair(
                    f('名称', 'name', x.name, 'text', 'required') +
                      sel(
                        '点击动作',
                        'action',
                        x.action || (reward ? 'qr' : 'link'),
                        {
                          qr: '二维码弹窗',
                          link: '新窗口',
                          same: '直接打开',
                          info: '信息弹窗',
                          copy: '复制',
                        },
                      ),
                  ) +
                  f('网址、账号、图片地址或提示', 'value', x.value) +
                  f('上传二维码', 'picture', '', 'file', 'accept="image/*"') +
                  pair(
                    f('图标文字', 'mark', x.mark) +
                      f('品牌色', 'color', x.color || (brand(x)?'#'+brand(x)[0]:'#4084ed'), 'color') +
                      f('图标图片地址', 'icon', x.icon) +
                      f('上传图标', 'logo', '', 'file', 'accept="image/*"') +
                      sel('设备', 'device', x.device, {
                        all: '全部',
                        mobile: '手机',
                        desktop: '电脑',
                      }) +
                      sel('未配置', 'empty', x.empty, {
                        hide: '不显示',
                        show: '点击提示暂未配置',
                      }),
                  ) +
                  check('hide', '暂时隐藏', x.visible === 'no'),
              ) +
              (x.name
                ? row(b('up', '上移') + b('down', '下移') + b('del', '删除'))
                : '') +
              '</details>'
            return box(
              '<h2>' +
                (reward ? '赞赏渠道' : '首屏联系方式') +
                '</h2>' +
                [...arr, {}].map(edit).join(''),
            )
          })
          .join('')
      for (const el of $$('form', root)) {
        const fieldset=el.elements,preview=document.createElement('div')
        preview.className='flow socialPreview'
        el.prepend(preview)
        const show=()=>{
          const v=Object.fromEntries(new FormData(el))
          preview.innerHTML=(safe(v.icon)?'<img width="34" alt="" src="'+esc(safe(v.icon))+'">':badge(v))+'<b>'+esc(v.name||'平台预览')+'</b><small>'+esc(fieldset.action.selectedOptions[0].textContent)+'</small>'
          fieldset.value.placeholder=({qr:'上传下方二维码，或填写二维码图片地址',copy:'填写账号或电话号码',info:'填写账号或说明',same:'https://',link:'https://'})[v.action]
        }
        fieldset.preset.onchange=()=>{
          const name=fieldset.preset.value,def=brand({name})
          if(!def)return
          fieldset.name.value=name
          fieldset.color.value='#'+def[0]
          fieldset.action.value=fieldset.group.value==='reward'&&name!=='PayPal'?'qr':def[1]
          show()
        }
        el.addEventListener('input',show)
        el.addEventListener('change',show)
        show()
        submit(el, async (d) => {
          const arr = [...(c[d.group] || [])]
          if(!d.picture.size&&d.value&&['same','link','qr'].includes(d.action)&&!safe(d.value))throw Error('请填写有效链接或改用复制、信息弹窗')
          if(!d.logo.size&&d.icon&&!safe(d.icon))throw Error('图标地址无效')
          const { name, mark, color, device, empty } = d
          arr[d.index] = {
            name,preset:d.preset,
            mark,
            color,
            device,
            empty,
            visible: d.hide ? 'no' : 'yes',
            action: d.picture.size ? 'qr' : d.action,
            icon: d.logo.size ? await files(d.logo) : d.icon,
            value: d.picture.size ? await files(d.picture) : d.value,
          }
          await settings({ [d.group]: arr })
          await again()
        })
      }
      listen(root, async (a, _, btn) => {
        const e = $('form', btn.closest('details')).elements,
          g = e.group.value,
          i = +e.index.value,
          arr = [...c[g]]
        if (a === 'del') {
          if (!confirm('删除此渠道？')) return
          arr.splice(i, 1)
        } else {
          const j = i + (a === 'up' ? -1 : 1)
          if (!arr[j]) return
          ;[arr[i], arr[j]] = [arr[j], arr[i]]
        }
        await settings({ [g]: arr })
        await again()
      })
      return
    }
    if (k === 'support') {
      const arr = (c.reward || []).filter(
        (x) =>
          x.visible !== 'no' &&
          (x.value || x.empty === 'show') &&
          x.device !== (innerWidth <= 760 ? 'desktop' : 'mobile'),
      )
      root.innerHTML =
        '<div class="hero40"><b>THANK YOU</b><h2>谢谢你的支持</h2><p>每份心意都很珍贵。</p></div>' +
        ('<div class="cards40">' +
          (arr
            .map((x, i) =>
              box(
                (safe(x.icon)?'<img width="42" alt="" src="'+esc(safe(x.icon))+'">':badge(x))+'<h2>' +
                  esc(x.name) +
                  '</h2>' +
                  (x.action === 'qr' && safe(x.value)
                    ? '<img alt="收款码" src="' + esc(safe(x.value)) + '">'
                    : '') +
                  (x.value && ['same', 'link'].includes(x.action)
                    ? '<a class="primary" target="'+(x.action==='same'?'_self':'_blank')+'" rel="noopener" href="' +
                      esc(safe(x.value)) +
                      '">前往赞赏</a>'
                    : b('show:' + i, x.value ? '查看详情' : '暂未配置')),
              ),
            )
            .join('') || blank('暂未开放赞赏')) +
          '</div>') +
        (S.admin ? go('social40') : '')
      listen(root, (_, i) => {
        const x = arr[i]
        if (!x.value) return toast('暂未配置')
        if (x.action === 'copy') return copy(x.value)
        modal(
          x.name,
          x.action === 'qr'
            ? '<img style="width:100%" alt="收款码" src="' +
                esc(safe(x.value)) +
                '">'
            : esc(x.value),
        )
      })
      return
    }
    if (k === 'create40') {
      const types = [
        'blog',
        'firmware',
        'hardware',
        'models',
        'works',
        'games',
        'photos',
        'cinema',
        'projects',
        'notice',
        'music',
        'moments',
        'updates',
        'roadmap',
        'experiments',
      ]
      root.innerHTML =
        nav('posts', 'library', 'load40', 'memo40', 'admin/web') +
        box(
          '<h2>发布新内容</h2><div class="cards40">' +
            types
              .map((t) =>
                go(
                  ['games', 'photos', 'cinema', 'projects', 'music'].includes(t)
                    ? 'admin/' + t
                    : 'publish/' + crypto.randomUUID() + '?kind=' + t,
                  names[t],
                ),
              )
              .join('') +
            '</div>',
        ) +
        box(
          '<h2>最近更新</h2>' +
            S.c.items
              .filter((x) => types.includes(x.type))
              .slice()
              .sort((a, b) => (b.updated || 0) - (a.updated || 0))
              .slice(0, 12)
              .map((x) =>
                go(
                  ['games', 'photos', 'cinema', 'projects', 'music'].includes(
                    x.type,
                  )
                    ? 'admin/' + x.type
                    : 'publish/' + x.id,
                  x.title,
                ),
              )
              .join(''),
        )
      return
    }
    if (k === 'auth40') {
      const x = await api('next/googleConfig')
      root.innerHTML =
        nav('admin/security', 'users') +
        box(
          '<h2>Google 快捷登录</h2><small>授权回调地址</small><code>' +
            esc(x.redirect_uri) +
            '</code>' +
            b('copy', '复制地址') +
            form(
              f('客户端 ID', 'client', x.client) +
                f(
                  '客户端密钥 · 留空保留',
                  'secret',
                  '',
                  'password',
                  'autocomplete=new-password',
                ) +
                check('enabled', '允许已绑定用户登录', x.enabled)+check('signup','允许 Google 创建普通账号（遵循注册、邀请码和审核设置）',x.signup),
            ),
        )
      submit(root, async (d) => {
        await api('next/googleConfig', {
          ...d,
          enabled: !!d.enabled,signup:!!d.signup,
          rev: x.rev,
        })
        await again()
      })
      listen(root, a => {if(a==='copy')return copy(x.redirect_uri)})
      await google(root, true)
      return
    }
    if (k === 'rank') {
      const stats = await api('next/rank')
      root.innerHTML =
        nav('games', 'recent') +
        f('游戏搜索','gameQuery','','search','placeholder="按名称筛选"')+
        sel('按启动次数排序', 'period', 'week', {
          today: '今日',
          week: '近七日',
          total: '累计',
        }) +
        '<div class="stack"></div>'
      const draw = () => {
        const p = $('select', root).value
        $('.stack', root).innerHTML =
          list('games').filter(x=>x.title.toLowerCase().includes($('[name=gameQuery]',root).value.trim().toLowerCase()))
            .map((x) => ({
              ...x,
              n: stats.find((y) => y.id === x.id)?.[p] || 0,
            }))
            .sort((a, b) => b.n - a.n)
            .map((x, i) =>
              box(
                '<div class="spread">' +
                  go('item/' + x.id, i + 1 + '　' + x.title) +
                  '<strong>' +
                  x.n +
                  ' 次</strong></div><progress value="' +
                  x.n +
                  '" max="' +
                  Math.max(1, ...stats.map((t) => t[p])) +
                  '"></progress>',
              ),
            )
            .join('') || blank('暂时没有公开游戏')
      }
      $('select', root).onchange = draw
      $('[name=gameQuery]',root).oninput=draw
      draw()
      return
    }
    const notices = k === 'inbox40',
      arr = notices
        ? [...(S.popups || []), ...list('notice')]
        : k === 'channel40'
          ? list('firmware')
          : S.c.items.filter(x=>!S.c.hidden.includes(x.type)&&!x.draft&&!x.trash)
    root.innerHTML =
      nav('recent', 'inbox40', 'channel40', 'updates') +
      (k === 'recent'
        ? '<div class="hero40"><b>RELEASE</b><h2>v4.0.0_Alpha_Ultra</h2>聊天外观与输入、Google 绑定、条件表单和纪念册放映</div>'
        : '') +
      f('查找记录','historyQuery','','search','placeholder="标题、版本、平台或分类"')+
      sel('筛选', 'filter', '', {
        '': '所有分类',
        ...Object.fromEntries(
          arr.map((x) => [x.type, names[x.type] || '公告']),
        ),
      }) +
      '<div class="stack"></div>'
    const draw = () => {
      $('.stack', root).innerHTML =
        arr.filter(x=>[x.title,x.version,x.platform,names[x.type]].join(' ').toLowerCase().includes($('[name=historyQuery]',root).value.trim().toLowerCase()))
          .filter(
            (x) =>
              !$('select', root).value || x.type === $('select', root).value,
          )
          .sort(
            (a, b) => (b.updated || b.start || 0) - (a.updated || a.start || 0),
          )
          .map((x) =>
            box(
              '<small>' +
                esc(names[x.type] || '公告') +
                ' · ' +
                (x.updated||x.start||x.publishAt||x.created?showDate(x.updated||x.start||x.publishAt||x.created):'早期记录') +
                '</small>' +
                (notices
                  ? '<details><summary>' +
                    esc(x.title) +
                    '</summary><p class="copy">' +
                    esc(x.body) +
                    '</p></details>'
                  : go(
                      'item/' + x.id,
                      [x.title, x.version].filter(Boolean).join(' · '),
                    )),
            ),
          )
          .join('') || blank('暂无记录')
    }
    $('select', root).onchange = draw
    $('[name=historyQuery]',root).oninput=draw
    draw()
  })
}
