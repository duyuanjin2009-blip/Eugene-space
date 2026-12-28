// Runs only inside an opaque, network-restricted game preview.
import { toBlob } from 'html-to-image'
const native = HTMLCanvasElement.prototype.getContext
HTMLCanvasElement.prototype.getContext = function (kind, opts, ...rest) {
  if (['webgl', 'webgl2', 'experimental-webgl'].includes(kind))
    opts = { ...opts, preserveDrawingBuffer: true }
  return native.call(this, kind, opts, ...rest)
}
function canvasImage() {
  const visible = [...document.querySelectorAll('canvas')]
    .map((c) => [c, c.getBoundingClientRect()])
    .filter(
      ([c, r]) =>
        r.width &&
        r.height &&
        r.bottom > 0 &&
        r.right > 0 &&
        r.left < innerWidth &&
        r.top < innerHeight &&
        getComputedStyle(c).visibility !== 'hidden',
    )
    .sort((a, b) => b[1].width * b[1].height - a[1].width * a[1].height)
  const canvas = visible[0]?.[0]
  if (!canvas) throw Error('no canvas')
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
}
addEventListener('message', async (e) => {
  if (e.source !== parent || e.data?.kind !== 'cover34' || !e.ports[0]) return
  const port = e.ports[0]
  try {
    let blob
    if (e.data.canvas) blob = await canvasImage()
    else {
      const bg = getComputedStyle(document.body).backgroundColor
      blob = await toBlob(document.documentElement, {
        width: innerWidth,
        height: innerHeight,
        pixelRatio: 2,
        skipFonts: true,
        backgroundColor: bg === 'rgba(0, 0, 0, 0)' ? '#10131a' : bg,
      })
    }
    port.postMessage(blob)
  } catch {
    port.postMessage(null)
  } finally {
    port.close()
  }
})
