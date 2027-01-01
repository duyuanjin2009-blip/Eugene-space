import { esc } from './ui.js'
import { avatarIcons } from './avatar-data.js'

export const badgeNames = [
  '昵称首字',
  '弦月',
  '云鲸',
  '赤狐',
  '熊猫',
  '新芽',
  '环星',
  '拿铁',
  '耳机',
  '四叶草',
  '星光',
]
const moods = [
  '开心',
  '笑哭',
  '感动',
  '大笑',
  '微笑',
  '庆祝',
  '喜欢',
  '飞吻',
  '思考',
  '酷',
  '敬礼',
  '大哭',
  '苦笑',
  '倒过来',
  '汗',
  '惊喜',
  '拥抱',
  '融化',
  '晚安',
  '惊讶',
  '天使',
  '得意',
  '心动',
  '笑眯眼',
]
const pack = new Map([
  ...'😀 😂 🥹 🤣 😊 🥳 🥰 😘 🤔 😎 🫡 😭 🥲 🙃 😅 🤩 🤗 🫠 😴 😮 😇 😏 😍 😆'
    .split(' ')
    .map((key, i) => [key, ['e' + i, moods[i]]]),
  ['🤝', ['hands', '握手']],
  ['🙏', ['thanks', '感谢']],
  ['👌', ['okay', '好的']],
  ['👏', ['clap', '鼓掌']],
  ['💪', ['strong', '加油']],
  ['🤞', ['fingers', '好运']],
  ['🫶', ['care', '比心']],
  ['🌹', ['rosebud', '玫瑰']],
  ['🍉', ['melon', '西瓜']],
  ['💬', ['bubble', '消息']],
  ['❤️', ['heart', '爱心']],
  ['💔', ['broken', '心碎']],
  ['👍', ['thumb', '赞']],
  ['🎉', ['party', '礼花']],
  ['🎁', ['gift', '礼物']],
  ['🎂', ['cake', '蛋糕']],
  ['💡', ['bulb', '灵感']],
  ['🚀', ['rocket', '火箭']],
  ['🐱', ['cat', '小猫']],
  ...avatarIcons
    .slice(1)
    .map((key, i) => [key, ['badge' + (i + 1), badgeNames[i + 1]]]),
])
export function art(id, label) {
  return (
    '<svg class="orbitArt61" viewBox="0 0 96 96" role="img" aria-label="' +
    esc(label) +
    '" focusable="false"><use href="/orbit61.svg#' +
    id +
    '"/></svg>'
  )
}
export const badge = (key) => {
  const i = avatarIcons.indexOf(key)
  return i > 0 ? art('badge' + i, badgeNames[i]) : ''
}
export function palette(action) {
  return [...pack]
    .map(
      ([key, [id, label]]) =>
        '<button type="button" ' +
        action +
        ' data-symbol="' +
        key +
        '" title="' +
        label +
        '" aria-label="' +
        label +
        '">' +
        art(id, label) +
        '</button>',
    )
    .join('')
}
// Keep message text portable, including combined emoji, mentions and skin tones.
const segments =
  typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    : null
export function expressed(s) {
  const text = String(s ?? '')
  if (!segments || !/[\u2600-\u27bf\ud83c-\ud83e]/.test(text)) return esc(text)
  let result = '',
    start = 0
  for (const { index, segment } of segments.segment(text)) {
    const item = pack.get(segment)
    if (!item) continue
    result +=
      esc(text.slice(start, index)) +
      '<span class="emote61">' +
      art(...item) +
      '<span>' +
      segment +
      '</span></span>'
    start = index + segment.length
  }
  return result + esc(text.slice(start))
}
