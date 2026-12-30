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
export function sandboxGame() {
  const notify = (state) => {
    if (window.parent !== window)
      window.parent.postMessage({ spaceGame: state }, '*')
  }
  // On an opaque origin the getter itself can throw before loaders reach
  // their offline fallback. Expose unsupported APIs as absent, never grant access.
  for(const k of ['serviceWorker','storage']){
    try{void navigator[k]}catch{
      try{Object.defineProperty(navigator,k,{value:undefined,configurable:true})}catch{}
    }
  }
  // A classic worker in a sandbox has an opaque origin. Load package files
  // through a local bootstrap, preserving CSP, worker options and message order.
  if(typeof Worker==='function'&&location.pathname.startsWith('/api/play/')){
    const NativeWorker=Worker
    const root=location.pathname.split('/').slice(0,4).join('/')+'/'
    window.Worker=class extends NativeWorker{
      constructor(script,options){
        const file=new URL(script,location.href)
        if(file.origin!==location.origin||!file.pathname.startsWith(root)||options?.type==='module'){
          super(script,options)
          return
        }
        const source='importScripts('+JSON.stringify(file.href)+')'
        const objectURL=URL.createObjectURL(new Blob([source],{type:'application/javascript'}))
        try{super(objectURL,options)}
        finally{setTimeout(()=>URL.revokeObjectURL(objectURL),45000)}
      }
    }
  }
  // Procedural terrain and train textures use many synchronous pixel reads.
  // Only opt the rollercoaster's off-screen 2D drawing surfaces into CPU reads.
  if(location.pathname.endsWith('/rollercoaster-main/index.html')){
    const getContext=HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext=function(kind,opts){
      if(kind==='2d'&&!this.isConnected)opts={willReadFrequently:true,...opts}
      return getContext.call(this,kind,opts)
    }
  }
  let seed
  try {
    if(parent!==window&&location.hash.startsWith('#esSave5=')){
      seed=JSON.parse(decodeURIComponent(location.hash.slice(9)))
      try{history.replaceState(null,'',location.pathname+location.search)}catch{}
    }
  } catch {}
  for (const key of ['localStorage','sessionStorage']) {
    try { if (window[key]) continue } catch {}
    const disk=key==='localStorage'&&seed?.channel
    const entries=new Map(disk?seed.rows:[])
    let dirty=false,timer
    function flush(){
      if(!dirty)return
      dirty=false
      const raw=JSON.stringify([...entries])
      if(raw.length<=524288&&entries.size<=1024)
        parent.postMessage({channel:disk,spaceSave5:raw},'*')
    }
    const changed=()=>{
      if(!disk)return
      dirty=true
      if(timer)return
      flush()
      timer=setTimeout(()=>{timer=null;flush()},220)
    }
    if(disk){
      window.addEventListener('pagehide',flush)
      document.addEventListener('visibilitychange',flush)
    }
    const methods={
      get length(){return entries.size},
      key(i){return Array.from(entries.keys())[Number(i)]??null},
      getItem(k){return entries.get(String(k))??null},
      setItem(k,v){k=String(k);v=String(v);if(entries.get(k)!==v){entries.set(k,v);changed()}},
      removeItem(k){if(entries.delete(String(k)))changed()},
      clear(){if(entries.size){entries.clear();changed()}}
    }
    const local=new Proxy(methods,{
      get(t,k){return k in t?t[k]:entries.get(k)},
      set(t,k,v){methods.setItem(k,v);return true},
      deleteProperty(t,k){methods.removeItem(k);return true},
      ownKeys(){return [...entries.keys()]},
      getOwnPropertyDescriptor(t,k){if(entries.has(k))return {configurable:true,enumerable:true,value:entries.get(k),writable:true}}
    })
    try{Object.defineProperty(window,key,{configurable:true,value:local})}catch{}
    if(key==='localStorage'){
      const slot='Eugene.checkpoint.v1'
      window.EugeneGame={
        save:value=>methods.setItem(slot,JSON.stringify(value)),
        load(){try{return JSON.parse(methods.getItem(slot))}catch{return null}},
        clear:()=>methods.removeItem(slot)
      }
    }
  }
  if(location.pathname.includes('~')){
    const inPackage=url=>{try{return new URL(url).pathname.startsWith(location.pathname.split('~')[0]+'~')}catch{return false}}
    window.addEventListener('securitypolicyviolation',e=>{
      if(/^(script|connect|worker)-src/.test(e.effectiveDirective)&&!/(?:51\.la|google(?:syndication|analytics)|hm\.baidu)/i.test(e.blockedURI))notify('restricted-dependency')
    })
    window.addEventListener('error',e=>{
      if(e.target?.tagName==='SCRIPT'&&inPackage(e.target.src))notify('script-missing')
      else if(e.target===window&&!/LA is not defined|cross-origin frame|chrome is not defined/.test(e.message||''))notify('runtime-error')
    },true)
    window.addEventListener('unhandledrejection',()=>notify('runtime-error'))
  }
  // This legacy board saves only the high score. Restore tiles after its own init.
  if(/\/2048\/index\.html$/i.test(location.pathname)){
    addEventListener('DOMContentLoaded',()=>{
      const w=window,slot=w.EugeneGame
      if(!slot||!Array.isArray(w.game)||w.game.length!==16||typeof w.updateDOM!=='function'||!w.scoreDiv)return
      const old=slot.load()
      if(old?.kind==='tiles1'&&Array.isArray(old.tiles)&&old.tiles.length===16&&old.tiles.every(n=>Number.isSafeInteger(n)&&n>=0)&&Number.isSafeInteger(old.score)){
        document.getElementById('tile-container').replaceChildren()
        w.game=old.tiles.map((value,index)=>value?{id:w.nextId++,index,value}:null)
        w.score=old.score;w.scoreDiv.textContent=String(w.score)
        w.updateDOM(Array(16).fill(null),w.game)
      }
      const store=()=>{
        if(w.gameOver())slot.clear()
        else slot.save({kind:'tiles1',score:w.score,tiles:w.game.map(t=>t?.value||0)})
      }
      const paint=w.updateDOM
      w.updateDOM=function(...args){paint.apply(this,args);store()}
      store()
    },{once:true})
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
export async function gameDocument(response, base='') {
  let prefix=bootstrap
  if(base&&response.headers.get('Content-Type')?.startsWith('text/html')){
    const imports={three:base+'_runtime/r170.js'}
    for(const name of ['utils/BufferGeometryUtils','geometries/RoundedBoxGeometry','postprocessing/EffectComposer','postprocessing/RenderPass','postprocessing/OutputPass','postprocessing/UnrealBloomPass'])
      imports['three/addons/'+name+'.js']=imports.three
    const map='<script type="importmap">'+JSON.stringify({imports})+'</script>'
    if(base.startsWith('/api/play/'))prefix+=map
  }
  // Cloudflare can stream even a large single-file HTML package.
  if (typeof HTMLRewriter !== 'undefined') {
    let inserted = false
    const insert = (el) => {
      if (!inserted) {
        el.before(prefix, { html: true })
        inserted = true
      }
    }
    return new HTMLRewriter()
      .on('script', { element: insert })
      .on('body', {
        element(el) {
          if (!inserted) {
            el.prepend(prefix, { html: true })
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
  return new Response(start + prefix + html.slice(start.length), { headers })
}
