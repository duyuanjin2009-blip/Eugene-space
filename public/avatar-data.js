// Shared by the Worker and the browser. Only expose an external photo when selected.
export const avatarIcons = [
  '',
  '🌙',
  '🐳',
  '🦊',
  '🐼',
  '🌱',
  '🪐',
  '☕',
  '🎧',
  '🍀',
  '⭐',
]
export const avatarPresets = [
  'daily0',
  'daily1',
  'spring0',
  'spring1',
  'autumn0',
  'winter0',
  'winter1',
  'newyear1',
]
export const isPreset = (value) =>
  typeof value === 'string' && /^preset[0-7]$/.test(value)
export const isAvatarImage = (value) =>
  typeof value === 'string' &&
  value.length < 48000 &&
  /^data:image\/(?:webp;base64,UklGR|jpeg;base64,\/9j\/)[A-Za-z0-9+/=]+$/.test(
    value,
  )

export function avatarFields(user) {
  const photo =
    user?.useGoogle === true &&
    /^https:\/\/[a-z0-9.-]+\.googleusercontent\.com\//i.test(user.photo || '')
      ? user.photo
      : ''
  const picture =
    !photo && (isPreset(user?.picture) || isAvatarImage(user?.picture))
      ? user.picture
      : ''
  const avatar =
    !photo && !picture && avatarIcons.includes(user?.avatar) ? user.avatar : ''
  return { avatar, picture, useGoogle: !!photo, photo }
}
export function initial(nick) {
  const text = String(nick || '').trim()
  if (!text) return '？'
  if (typeof Intl.Segmenter === 'function') {
    return new Intl.Segmenter(undefined, { granularity: 'grapheme' })
      .segment(text)
      [Symbol.iterator]()
      .next().value.segment
  }
  return [...text][0]
}
