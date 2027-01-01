import {expressed,badge} from './emotes61.js'
import {initial} from './avatar-data.js'
import { esc } from './ui.js'

export function mentionText(m, me) {
  let start = 0,
    html = ''
  for (const { at, uid, nick } of m.mentions || []) {
    const end = at + nick.length + 1
    if (at < start || m.text.slice(at, end) !== '@' + nick) continue
    html +=
      expressed(m.text.slice(start, at)) +
      '<mark class="at4 ' +
      (me === uid ? 'mine4' : '') +
      '">' +
      esc('@' + nick) +
      '</mark>'
    start = end
  }
  return html + expressed((m.text || '').slice(start))
}
export function picker(input, source) {
  const panel = document.createElement('div')
  panel.className = 'atList4'
  panel.id = 'atList4'
  panel.hidden = true
  panel.setAttribute('role', 'listbox')
  panel.setAttribute('aria-label', '选择要提及的成员')
  input.closest('footer').append(panel)
  input.setAttribute('aria-controls', panel.id)
  input.setAttribute('aria-autocomplete', 'list')
  let items = [],
    active = 0,
    token,
    composing = false,
    ranges = [],
    old = input.value
  const close = () => {
    panel.hidden = true
    token = null
    input.removeAttribute('aria-activedescendant')
  }
  function reset(mentions = []) {
    old = input.value
    ranges = mentions.map((m) => ({ ...m }))
    close()
  }
  function sync() {
    const v = input.value
    if (v === old) return
    let a = 0,
      b = 0
    while (a < v.length && a < old.length && v[a] === old[a]) a++
    while (
      b < Math.min(v.length, old.length) - a &&
      v[v.length - 1 - b] === old[old.length - 1 - b]
    )
      b++
    const next = []
    for (const m of ranges) {
      if (m.at + m.nick.length + 1 <= a) next.push(m)
      else if (m.at >= old.length - b)
        next.push({ ...m, at: m.at + v.length - old.length })
    }
    ranges = next
    old = v
  }
  function highlight() {
    for (const [i, node] of [...panel.children].entries())
      node.setAttribute('aria-selected', String(i === active))
    const node = panel.children[active]
    if (!node) return
    input.setAttribute('aria-activedescendant', node.id)
    if (node.offsetTop < panel.scrollTop) panel.scrollTop = node.offsetTop
    if (
      node.offsetTop + node.offsetHeight >
      panel.scrollTop + panel.clientHeight
    )
      panel.scrollTop = node.offsetTop + node.offsetHeight - panel.clientHeight
  }
  function refresh() {
    sync()
    const pos = input.selectionStart
    if (
      composing ||
      document.activeElement !== input ||
      pos !== input.selectionEnd
    )
      return close()
    const match = input.value
      .slice(0, pos)
      .match(/(?:^|[^a-zA-Z0-9_@＠.+-])[@＠]([^@＠\r\n]{0,32})$/u)
    if (!match) return close()
    const query = match[1].toLocaleLowerCase(),
      at = pos - match[1].length - 1
    if (ranges.some((m) => m.at === at) || /\s$/.test(query)) return close()
    const list = source()
    if (!list) return close()
    const previous =
      token?.at === at && token.query === query ? items[active]?.uid : null
    token = { at, pos, query }
    items = list.filter(
      (m) =>
        m.nick.toLocaleLowerCase().includes(query) ||
        m.uid.slice(0, 8).toLowerCase().startsWith(query),
    )
    active = Math.max(
      0,
      items.findIndex((m) => m.uid === previous),
    )
    panel.innerHTML =
      items
        .map(
          (m, i) =>
            '<button type="button" role="option" tabindex="-1" id="at4-' +
            i +
            '" data-i="' +
            i +
            '"><span>' +
            (badge(m.avatar) || esc(initial(m.nick))) +
            '</span><b>' +
            esc(m.nick) +
            '</b><small>' +
            esc(m.status) +
            '</small></button>',
        )
        .join('') ||
      '<small>' + (list.length ? '没有匹配成员' : '暂无其他成员') + '</small>'
    panel.hidden = false
    highlight()
  }
  function insert(m, replace = false) {
    if (!m) return
    sync()
    const at = replace ? token.at : input.selectionStart,
      end = replace ? token.pos : input.selectionEnd
    const prefix = at && /[a-zA-Z0-9_.+-]/.test(input.value[at - 1]) ? ' ' : ''
    input.focus({ preventScroll: true })
    input.setRangeText(prefix + '@' + m.nick + ' ', at, end, 'end')
    sync()
    ranges.push({
      at: at + prefix.length,
      nick: m.nick,
      uid: m.uid,
      source: m.id,
    })
    ranges.sort((a, b) => a.at - b.at)
    input.oninput()
    close()
  }
  panel.onmousedown = (e) => e.preventDefault()
  panel.onclick = (e) => {
    const btn = e.target.closest('button')
    if (btn && token) insert(items[+btn.dataset.i], true)
  }
  input.addEventListener('compositionstart', () => {
    composing = true
    close()
  })
  input.addEventListener('compositionend', () => {
    composing = false
    refresh()
  })
  for (const event of ['input', 'click', 'focus'])
    input.addEventListener(event, refresh)
  input.addEventListener('blur', () =>
    setTimeout(() => {
      if (
        !panel.contains(document.activeElement) &&
        document.activeElement !== input
      )
        close()
    }, 150),
  )
  input.addEventListener(
    'keydown',
    (e) => {
      if (!token || e.isComposing || composing || e.keyCode === 229) return
      if (e.key === 'Escape') {
        e.preventDefault()
        return close()
      }
      if (!items.length || e.shiftKey) return
      if (['Enter', 'Tab', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
        e.preventDefault()
        e.stopImmediatePropagation()
        if (e.key === 'Tab' || e.key === 'Enter') insert(items[active], true)
        else {
          active =
            (active + (e.key === 'ArrowUp' ? -1 : 1) + items.length) %
            items.length
          highlight()
        }
      } else if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key))
        close()
    },
    true,
  )
  return {
    insert,
    reset,
    refresh,
    close,
    selected() {
      sync()
      const removed = input.value.length - input.value.trimStart().length
      return ranges
        .map((m) => ({ ...m, at: m.at - removed }))
        .filter(
          (m) => m.at >= 0 && input.value.trim().startsWith('@' + m.nick, m.at),
        )
    },
  }
}
