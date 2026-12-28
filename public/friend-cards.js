import { esc, link } from './ui.js'
const media = (u) => /^\/api\/friend\/image\/[a-f0-9]{64}$/.test(u)
export function card(x, mode = 'card', preview = false) {
  let host = ''
  try {
    const u = new URL(x.url)
    if (!/^https?:$/.test(u.protocol) || u.username || u.password) return ''
    host = u.hostname
  } catch {
    return ''
  }
  const mini = mode === 'mini',
    cover = mode === 'cover'
  const color = /^#[a-f0-9]{6}$/i.test(x.color) ? x.color : 'var(--accent)'
  const tag = preview ? 'div' : 'a',
    attr = preview
      ? ''
      : ' data-friend href="' +
        esc(x.url) +
        '" target="_blank" rel="noopener' +
        (x.nofollow ? ' nofollow' : '') +
        '" referrerpolicy="strict-origin-when-cross-origin"'
  return (
    '<' +
    tag +
    attr +
    ' class="friend36 ' +
    (mini ? 'tiny36' : cover ? 'large36' : '') +
    '" style="--tint:' +
    color +
    '">' +
    (cover
      ? '<div class="banner36">' +
        (media(x.cover)
          ? '<img alt="" loading="lazy" src="' + esc(x.cover) + '">'
          : '') +
        '</div>'
      : '') +
    '<div class="line36"><span class="avatar36">' +
    esc(Array.from(x.name || host)[0]) +
    (media(x.icon)
      ? '<img loading="lazy" alt="" src="' + esc(x.icon) + '">'
      : '') +
    '</span><span><strong>' +
    esc(x.name || host) +
    '</strong>' +
    (mini ? '' : '<small>' + esc(host) + '</small>') +
    '</span>' +
    (mini ? '' : '<span aria-hidden="true">↗</span>') +
    '</div>' +
    (!mini && x.description ? '<p>' + esc(x.description) + '</p>' : '') +
    '</' +
    tag +
    '>'
  )
}
export const visible = (c) =>
  (c.friends || [])
    .filter((v) => v.name && !v.hidden && /^https?:\/\//i.test(v.url))
    .sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned))
export function friendFoot(c, k) {
  if (['friends', 'friendAdmin'].includes(k)) return ''
  const links = visible(c),
    o = c.friendOptions || {}
  if (!links.length && !o.applications) return ''
  const mode = o.footer || 'mini'
  return (
    '<aside class="friendFoot36" aria-label="友情链接"><div class="spread"><strong>友情链接</strong>' +
    link('friends', o.applications ? '全部友链与申请 ↗' : '全部友链 ↗') +
    '</div><div class="' +
    (mode === 'mini' ? 'flow' : 'grid36') +
    '">' +
    links
      .slice(0, mode === 'mini' ? 12 : 6)
      .map((x) => card(x, mode))
      .join('') +
    '</div></aside>'
  )
}
document.addEventListener(
  'error',
  (e) => {
    if (e.target.matches?.('.friend36 img')) e.target.remove()
  },
  true,
)
