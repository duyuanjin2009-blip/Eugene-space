// All motion is attached to the skeleton pivots. The flat pet remains the fallback.
import * as T from './vendor/model.js'
export function mountDog(host, skin, wear, resting) {
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('webgl2', {
    alpha: true,
    antialias: true,
    powerPreference: 'low-power',
  })
  if (!context || !host.isConnected) return
  const renderer = new T.WebGLRenderer({
    canvas,
    context,
    alpha: true,
    antialias: true,
  })
  renderer.setSize(440, 440, false)
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-1.78, 1.78, 1.78, -1.78, 0.1, 20)
  cam.position.set(0, 1.76, 7)
  cam.lookAt(0, 1.52, 0)
  const group = (parent, x = 0, y = 0, z = 0) => {
    const g = new T.Group()
    parent.add(g)
    g.position.set(x, y, z)
    return g
  }
  const sphere = new T.SphereGeometry(1, 32, 24)
  const materials = new Map()
  const cream = 0xfff9ec,
    caramel = 0xba8662,
    ink = 0x301f21
  const ball = (parent, color, x, y, z, w, h = w, d = w) => {
    if (!materials.has(color))
      materials.set(
        color,
        new T.MeshStandardMaterial({
          color,
          roughness: color === ink ? 0.18 : 0.8,
        }),
      )
    const part = new T.Mesh(sphere, materials.get(color))
    part.position.set(x, y, z)
    part.scale.set(w, h, d)
    parent.add(part)
    return part
  }
  const root = group(scene, 0, 1.28),
    body = group(root, 0, -0.49),
    head = group(root, 0, 0.65, 0.29)
  const tail = group(body, 0.38, 0.04, -0.26),
    ears = [],
    eyes = [],
    front = []
  ball(body, cream, 0, 0.04, 0, 0.66, 0.61, 0.73)
  ball(body, 0xf5ebde, 0, 0.09, 0.37, 0.56, 0.52, 0.42)
  ball(head, cream, 0, 0.04, 0, 1.02, 0.91, 0.83)
  for (const side of [-1, 1]) {
    const ear = group(head, 0.66 * side, 0.57, -0.09)
    ears.push(ear)
    ear.rotation.z = -side * 0.51
    ball(ear, caramel, 0, 0.13, 0, 0.32, 0.45, 0.26)
    ball(ear, 0xf6b198, 0, 0.16, 0.1, 0.25, 0.32, 0.18)
    ball(head, cream, 0.58 * side, -0.19, 0.12, 0.45, 0.49, 0.58)
    ball(body, cream, side * 0.44, -0.28, -0.15, 0.25, 0.42, 0.31)
    const paw = group(body, side * 0.31, -0.12, 0.39)
    front.push(paw)
    ball(paw, cream, 0, -0.23, 0, 0.22, 0.39, 0.24)
    ball(paw, 0xfffdf6, 0, -0.47, 0.09, 0.24, 0.18, 0.31)
    ball(head, 0xf5aa95, side * 0.55, -0.23, 0.686, 0.13, 0.054, 0.046)
  }
  ball(head, caramel, -0.38, 0.025, 0.702, 0.306, 0.31, 0.117)
  for (const side of [-1, 1]) {
    const socket = group(head, side * 0.315, 0.013, 0.817)
    eyes.push(socket)
    ball(socket, ink, 0, 0, 0, 0.098, 0.119, 0.079)
    ball(socket, 0xffffff, -0.028, 0.043, 0.073, 0.032)
    ball(socket, 0xffdab1, 0.043, -0.034, 0.067, 0.012)
    ball(head, cream, side * 0.123, -0.244, 0.8, 0.192, 0.15, 0.144)
    ball(head, ink, side * 0.06, -0.32, 0.912, 0.077, 0.016, 0.017).rotation.z =
      side * 0.34
  }
  ball(head, ink, 0, -0.159, 0.938, 0.13, 0.091, 0.082)
  const tongue = ball(head, 0xee7b87, 0, -0.35, 0.902, 0.082, 0.136, 0.043)
  for (let j = 0; j < 5; j++)
    ball(
      tail,
      j > 2 ? cream : caramel,
      0.14 * j,
      0.041 * j * j,
      0,
      0.23,
      0.23,
      0.24,
    )
  // Soft, layered tufts. A single instanced mesh keeps the coat cheap to draw.
  const fur = new T.InstancedMesh(
    new T.SphereGeometry(1, 7, 5),
    materials.get(cream),
    1200,
  )
  const tuft = new T.Object3D()
  for (let i = 0; i < 1200; i++) {
    const a = i * 2.39996,
      y = 1 - (2 * (i + 0.5)) / 1200,
      r = Math.sqrt(1 - y * y)
    tuft.position.set(
      0.955 * r * Math.cos(a),
      0.04 + 0.86 * y,
      0.712 * r * Math.sin(a),
    )
    tuft.scale.set(0.042, 0.118 + 0.035 * Math.sin(5 * a), 0.044)
    tuft.rotation.z = 0.6 * Math.cos(a) + 0.2 * Math.sin(i)
    tuft.updateMatrix()
    fur.setMatrixAt(i, tuft.matrix)
  }
  head.add(fur)
  const accent =
    { spring: 0xf692aa, winter: 0x4b9ada, autumn: 0xff9934, newyear: 0xd33434 }[
      skin
    ] || 0x26a595
  if (wear !== 'none' || skin !== 'daily') {
    ball(body, accent, 0, 0.35, 0.32, 0.67, 0.14, 0.55)
    if (wear === 'bow')
      for (const s of [-1, 1])
        ball(body, accent, s * 0.16, 0.27, 0.878, 0.175, 0.153, 0.085)
    if (wear === 'scarf')
      ball(body, accent, 0.26, 0.04, 0.78, 0.12, 0.28, 0.08).rotation.z = 0.4
    ball(body, 0xffb52e, 0, 0.24, 0.928, 0.101)
  }
  if (skin === 'winter' || skin === 'newyear') {
    ball(head, accent, 0, 0.84, 0.04, 0.685, 0.323, 0.52)
    ball(head, 0xfffcf1, 0, 1.133, 0.04, 0.155)
    ball(head, 0xfffcf1, 0, 0.736, 0.12, 0.755, 0.127, 0.585)
  }
  if (skin === 'spring' || skin === 'autumn') {
    for (let i = 0; i < 5; i++)
      ball(
        head,
        accent,
        0.66 + 0.141 * Math.sin(i * 1.257),
        0.55 + 0.141 * Math.cos(i * 1.257),
        0.53,
        0.102,
      )
    ball(head, 0xffdf73, 0.66, 0.55, 0.586, 0.096)
  }
  scene.add(new T.HemisphereLight(0xfffbf2, 0xe4c1b8, 2.17))
  const key = new T.DirectionalLight(0xfff8ec, 2.22)
  key.position.set(-3, 5, 4)
  scene.add(key)
  const rim = new T.DirectionalLight(0xb2dcff, 2.7)
  rim.position.set(4, 2, -2)
  scene.add(rim)
  let raf,
    last = 0,
    gesture = '',
    start = 0,
    dead = false,
    visible = true
  function play(k) {
    gesture = k
    start = performance.now()
  }
  function frame(ms) {
    if (dead) return
    if (!host.isConnected) return dispose()
    raf = requestAnimationFrame(frame)
    if (!visible || document.hidden || ms - last < 40) return
    last = ms
    const t = ms / 1000,
      q = Math.min(1, Math.max(0, (ms - start) / 1600)),
      pulse = Math.sin(q * Math.PI),
      active = q < 1 && gesture
    const asleep = resting() && !active
    const roll = gesture === 'roll' ? q * q * (3 - 2 * q) * Math.PI * 2 : 0
    const lick = gesture === 'touch' || gesture === 'cuddle'
    root.rotation.z = roll
    root.rotation.y = -0.28 + 0.09 * Math.sin(t * 1.6)
    root.position.y =
      1.21 +
      0.017 * Math.sin(3 * t) +
      (active === 'roll' ? 0.25 * pulse : 0) -
      (asleep ? 0.12 : 0)
    head.rotation.z = asleep
      ? -0.26
      : 0.045 * Math.sin(t * 1.7) + (lick ? 0.32 * pulse : 0)
    head.rotation.x = asleep
      ? 0.21
      : gesture === 'food'
        ? 0.35 * pulse
        : -0.145 * pulse
    head.rotation.y =
      gesture === 'bath'
        ? 0.49 * Math.sin(23 * t) * pulse
        : 0.12 * Math.sin(t * 1.5)
    for (const [i, ear] of ears.entries())
      ear.rotation.z =
        (i === 0 ? 1 : -1) * (0.54 + 0.19 * pulse * Math.cos(16 * t))
    for (const eye of eyes) eye.scale.y = asleep || t % 4 < 0.13 ? 0.09 : 1
    tongue.visible = !asleep && pulse > 0.08 && !!active
    front[0].rotation.x = gesture === 'cuddle' ? -1.33 * pulse : 0
    tail.rotation.z = asleep
      ? -0.5
      : 0.27 * Math.sin(t * 6) + 0.42 * Math.sin(t * 21) * pulse
    tail.rotation.y = 0.45 * Math.cos(t * (active ? 15 : 5))
    renderer.render(scene, cam)
  }
  function dispose() {
    if (dead) return
    dead = true
    cancelAnimationFrame(raf)
    observer.disconnect()
    host.classList.remove('render63')
    canvas.remove()
    fur.dispose()
    fur.geometry.dispose()
    sphere.dispose()
    for (const m of materials.values()) m.dispose()
    renderer.dispose()
  }
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
  })
  observer.observe(host)
  host.append(canvas)
  host.classList.add('render63')
  canvas.addEventListener('webglcontextlost', dispose, { once: true })
  raf = requestAnimationFrame(frame)
  return { play, dispose }
}
