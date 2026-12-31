import { esc } from './ui.js'
export function face(a) {
  const p = a?.picture || ''
  const src =
    a?.useGoogle !== false &&
    a?.photo &&
    (a?.useGoogle || !a?.avatar) &&
    /^https:\/\/[a-z0-9.-]+\.googleusercontent\.com\//i.test(a.photo)
      ? a.photo
      : /^preset[0-7]$/.test(p)
        ? '/pet/' +
          [
            'daily0',
            'daily1',
            'spring0',
            'spring1',
            'autumn0',
            'winter0',
            'winter1',
            'newyear1',
          ][+p.at(-1)] +
          '.webp'
        : p.startsWith('data:image/webp;base64,')
          ? p
          : '/pet/daily0.webp'
  return (
    '<img style="width:100%;height:100%;border-radius:inherit;object-fit:cover" src="' +
    esc(src) +
    '" alt="" referrerpolicy="no-referrer">'
  )
}
