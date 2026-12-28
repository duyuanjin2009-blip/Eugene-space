import { api, esc, toast, field, select } from './ui.js'
import { box, row, form, submit } from './portal.js'
import { letter, markdown } from './letter.js'
const call = (d) => api('account/bulletin', d)
const btn = (k, t) =>
  '<button type="button" class="soft" data-action="' +
  k +
  '">' +
  t +
  '</button>'
export async function bulletin(main) {
  const { users } = await call()
  const tools = {
    bold: ['**', '**', '粗体'],
    italic: ['*', '*', '斜体'],
    heading: ['\n## ', '\n', '标题'],
    link: ['[', '](https://)', '链接'],
    image: ['![', '](https://)', '图片'],
    name: ['{{name}}', '', '用户名'],
  }
  main.innerHTML =
    box(
      '<h2>邮件中心</h2><small>公告只发给已绑定邮箱、状态正常且未退订的用户。每人独立收件。</small>' +
        form(
          select('收件范围', 'group', 'all', {
            all: '全部订阅用户',
            pick: '选择用户',
            member: '普通用户',
            editor: '编辑',
            moderator: '社区管理员',
          }) +
            '<div id="pick" style="max-height:180px;overflow:auto">' +
            users
              .map(
                (u) =>
                  '<label style="display:block"><input type="checkbox" name="uid" value="' +
                  esc(u.id) +
                  '"> ' +
                  esc(u.nick) +
                  ' · ' +
                  esc(u.name) +
                  '</label>',
              )
              .join('') +
            '</div><strong id="size"></strong>' +
            field('邮件主题', 'title', '', 'text', 'required maxlength=90') +
            row(
              btn('rich', '可视化编辑') +
                Object.entries(tools)
                  .map(([k, v]) => btn(k, v[2]))
                  .join(''),
            ) +
            '<div id="visual" hidden contenteditable="true" role="textbox" style="padding:16px;min-height:160px;overflow:auto;border:1px solid #8886;border-radius:12px"></div>' +
            field(
              '正文 · Markdown 排版，图片和链接请填写 HTTPS 地址',
              'body',
              '',
              'area',
              'required rows=9 maxlength=12000',
            ) +
            row(btn('mobile', '手机预览') + btn('desktop', '电脑预览')) +
            '<iframe sandbox="" title="公告预览" style="width:100%;height:430px;margin:auto;border:0;border-radius:14px"></iframe>' +
            field('试发地址', 'email', '', 'email') +
            btn('sample', '仅发送测试邮件') +
            field(
              '定时发送 · 本地时间，留空立即排队，每 5 分钟处理一批',
              'due',
              '',
              'datetime-local',
            ),
          '创建发送任务',
        ),
    ) +
    box(
      row('<h2>发送任务</h2>' + btn('reload', '刷新')) +
        '<div id="jobs" class="stack"></div>',
    )
  const f = main.querySelector('form'),
    e = f.elements,
    frame = f.querySelector('iframe')
  const data = () => ({
    group: e.group.value,
    title: e.title.value,
    body: e.body.value,
    email: e.email.value.trim(),
    due: e.due.value ? new Date(e.due.value).getTime() : 0,
    ids: [...f.querySelectorAll(':checked[name=uid]')].map((i) => i.value),
  })
  const preview = () => {
    const d = data()
    main.querySelector('#pick').hidden = d.group !== 'pick'
    const n = users.filter(
      (u) =>
        d.group === 'all' ||
        (d.group === 'pick' ? d.ids.includes(u.id) : u.role === d.group),
    ).length
    main.querySelector('#size').textContent = '预计收件 ' + n + ' 人'
    frame.srcdoc = letter(
      d.title.replaceAll('{{name}}', '预览用户') || '公告标题',
      markdown(d.body).replaceAll('{{name}}', '预览用户'),
      '',
      true,
    ).replace(
      '<head>',
      `<head><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src https:">`,
    )
    return n
  }
  const visual = f.querySelector('#visual')
  let convert
  visual.onpaste = (evt) => {
    evt.preventDefault()
    document.execCommand(
      'insertText',
      false,
      evt.clipboardData.getData('text/plain'),
    )
  }
  visual.ondrop = (evt) => evt.preventDefault()
  f.oninput = () => {
    if (!visual.hidden) e.body.value = convert.turndown(visual.innerHTML)
    preview()
  }
  preview()
  const reload = async () => {
    const { jobs, counts } = await call()
    main.querySelector('#jobs').innerHTML =
      jobs
        .map((j) => {
          const c = Object.fromEntries(
            counts.filter((v) => v.job === j.id).map((v) => [v.state, v.n]),
          )
          const end = j.state === 'cancelled',
            pause = j.state === 'paused'
          return (
            '<article class="stack" data-job="' +
            esc(j.id) +
            '"><strong>' +
            esc(j.title) +
            '</strong><small>' +
            new Date(j.due).toLocaleString() +
            ' · ' +
            (end
              ? '已取消'
              : pause
                ? '暂停中'
                : c.waiting || c.sending
                  ? '进行中'
                  : '已结束') +
            '</small><p>已受理 ' +
            (c.accepted || 0) +
            ' · 失败 ' +
            (c.failed || 0) +
            ' · 待发 ' +
            (end ? 0 : c.waiting || 0) +
            ' · 处理中 ' +
            (c.sending || 0) +
            ' · 跳过 ' +
            (c.skipped || 0) +
            '</p>' +
            (!end
              ? row(
                  (c.waiting || pause
                    ? btn(
                        pause ? 'running' : 'paused',
                        pause ? '继续' : '暂停',
                      ) + btn('cancelled', '取消任务')
                    : '') +
                    (c.failed && !pause ? btn('retry', '补发失败邮件') : ''),
                )
              : '') +
            '</article>'
          )
        })
        .join('') || '暂无任务'
  }
  main.onclick = async (ev) => {
    const b = ev.target.closest('[data-action]')
    if (!b) return
    const k = b.dataset.action
    b.disabled = true
    try {
      if (k === 'rich') {
        if (!convert) {
          const { Turndown } = await import('./vendor/convertmd.js')
          convert = new Turndown({ headingStyle: 'atx', emDelimiter: '*' })
        }
        visual.hidden = !visual.hidden
        e.body.closest('label').hidden = !visual.hidden
        b.textContent = visual.hidden ? '可视化编辑' : 'Markdown 编辑'
        if (!visual.hidden) {
          visual.innerHTML = markdown(e.body.value).replaceAll('\n', '<br>')
          visual.focus()
        }
      } else if (!visual.hidden && Object.hasOwn(tools, k)) {
        visual.focus()
        if (k === 'name') document.execCommand('insertText', false, '{{name}}')
        else if (k === 'link' || k === 'image') {
          const url = prompt('HTTPS 地址')
          if (/^https:\/\//i.test(url))
            document.execCommand(
              k === 'link' ? 'createLink' : 'insertImage',
              false,
              url,
            )
        } else
          document.execCommand(
            k === 'heading' ? 'formatBlock' : k,
            false,
            k === 'heading' ? 'h2' : null,
          )
        e.body.value = convert.turndown(visual.innerHTML)
        preview()
      } else if (Object.hasOwn(tools, k)) {
        const [a, z, t] = tools[k],
          el = e.body
        el.setRangeText(
          a +
            (k === 'name'
              ? ''
              : el.value.slice(el.selectionStart, el.selectionEnd) || t) +
            z,
          el.selectionStart,
          el.selectionEnd,
          'end',
        )
        el.focus()
        preview()
      } else if (k === 'mobile' || k === 'desktop')
        frame.style.maxWidth = k === 'mobile' ? '375px' : '100%'
      else if (k === 'sample') {
        await call({ ...data(), op: k })
        toast('测试邮件已受理')
      } else {
        if (k !== 'reload') {
          if (k === 'cancelled' && !confirm('取消剩余发送？')) return
          await call({ op: k, id: b.closest('[data-job]').dataset.job })
        }
        await reload()
      }
    } catch (err) {
      toast(err.message)
    } finally {
      b.disabled = false
    }
  }
  submit(f, async () => {
    const n = preview()
    if (!n) throw Error('请选择收件用户')
    if (!confirm('确定为 ' + n + ' 位订阅用户创建发送任务？'))
      throw Error('已取消')
    await call({ ...data(), op: 'create' })
    f.reset()
    visual.innerHTML = ''
    preview()
    await reload()
  })
  await reload()
}
