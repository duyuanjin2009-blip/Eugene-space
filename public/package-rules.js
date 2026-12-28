import {installFrameClock} from './frame-clock.js'
// The same publication rules apply to drag and drop, ZIPs and the server index.
export function excludedPath(name) {
  return (
    typeof name !== 'string' ||
    name.length > 400 ||
    /[\\\x00-\x1f]|(^|\/)(\.|__MACOSX(?:\/|$)|node_modules(?:\/|$)|Thumbs\.db$|desktop\.ini$|id_(rsa|ed25519|ecdsa|dsa)(\.|$)|credentials(\.|$)|service[-_]?account.*\.json$)|\.(pem|key|p12|pfx|jks|keystore|sql|sqlite3?|bak|log|tmp|psd|map)$/i.test(
      name,
    ) ||
    name.split('/').some((p) => !p)
  )
}

// A sandboxed third-party game can fail on a simple cookie feature probe.
// Provide only ephemeral values inside this document. Never read or send real cookies.
function sandboxGame() {
  const notify = (state) => {
    if (window.parent !== window)
      window.parent.postMessage({ spaceGame: state }, '*')
  }
  // An engine can hide its progress bar even when there is no GPU context.
  // Ignore detached feature probes and WebGL 2 failures with a WebGL 1 fallback.
  let failedCanvas
  window.addEventListener(
    'webglcontextcreationerror',
    (event) => {
      if (event.target instanceof HTMLCanvasElement) failedCanvas = event.target
    },
    true,
  )
  const loaded = () => {
    if (failedCanvas?.isConnected && failedCanvas.getClientRects().length) {
      const probe = document.createElement('canvas')
      const gl = probe.getContext('webgl') || probe.getContext('webgl2')
      if (!gl) return notify('webgl-unavailable')
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    }
    notify('loaded')
  }
  // Do not expose filenames, private preview tokens or exception strings to the parent.
  window.addEventListener(
    'load',
    () => {
      const progress = document.querySelector('progress')
      if (!progress || !progress.getClientRects().length) return loaded()
      const until = Date.now() + 60000
      const check = setInterval(() => {
        if (
          !progress.isConnected ||
          !progress.getClientRects().length ||
          progress.position >= 1
        ) {
          clearInterval(check)
          loaded()
        } else if (Date.now() > until) clearInterval(check)
      }, 500)
    },
    { once: true },
  )
  window.addEventListener(
    'error',
    (e) => {
      if (
        e.target === window &&
        /wasm|WebAssembly|WebGL|SecurityError/i.test(e.message || '')
      )
        notify('runtime-error')
    },
    true,
  )

  try {
    void document.cookie
  } catch {
    const jar = new Map()
    Object.defineProperty(document, 'cookie', {
      configurable: true,
      get: () => Array.from(jar, ([k, v]) => k + '=' + v).join('; '),
      set(value) {
        const [item, ...attrs] = String(value).split(';'),
          i = item.indexOf('=')
        if (i < 1 || item.length > 4096) return
        const k = item.slice(0, i).trim()
        if (attrs.some((a) => /^\s*max-age\s*=\s*0\s*$/i.test(a))) jar.delete(k)
        else if (jar.size < 64 || jar.has(k)) jar.set(k, item.slice(i + 1))
      },
    })
  }
}
export const bootstrap = '<script>(' + installFrameClock.toString() + ')();(' + sandboxGame.toString() + ')()</script>'
export async function gameDocument(response) {
  // Cloudflare can stream even a large single-file HTML package.
  if (typeof HTMLRewriter !== 'undefined') {
    let inserted = false
    const insert = (el) => {
      if (!inserted) {
        el.before(bootstrap, { html: true })
        inserted = true
      }
    }
    return new HTMLRewriter()
      .on('script', { element: insert })
      .on('body', {
        element(el) {
          if (!inserted) {
            el.prepend(bootstrap, { html: true })
            inserted = true
          }
        },
      })
      .transform(response)
  }
  const html = await response.text()
  const headers = new Headers(response.headers)
  headers.delete('Content-Length')
  headers.delete('Accept-Ranges')
  const start = html.match(/^(?:\uFEFF?\s*<!doctype[^>]*>)?/i)[0]
  return new Response(start + bootstrap + html.slice(start.length), { headers })
}
