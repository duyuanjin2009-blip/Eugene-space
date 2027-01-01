import { badge } from './emotes61.js'
import { esc } from './ui.js'
import {
  avatarFields,
  avatarPresets,
  isPreset,
  initial,
} from './avatar-data.js'

// Let the text underneath appear if an uploaded or external image cannot load.
document.addEventListener(
  'error',
  (event) => {
    if (event.target?.matches?.('.memberFace61 > img')) event.target.remove()
  },
  true,
)
export function face(a) {
  const { avatar, picture, photo } = avatarFields(a)
  const src =
    photo ||
    (isPreset(picture)
      ? '/pet/puppy/' + avatarPresets[Number(picture.at(-1))] + '.webp'
      : picture)
  const glyph = badge(avatar) || esc(initial(a?.nick))
  return (
    '<span class="memberFace61" aria-hidden="true">' +
    (src
      ? '<img alt="" referrerpolicy="no-referrer" src="' + esc(src) + '">'
      : '') +
    '<span>' +
    glyph +
    '</span></span>'
  )
}
