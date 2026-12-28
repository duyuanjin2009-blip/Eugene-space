// Serialized into sandboxed game HTML before the first game script.
// Keep self-contained. No DOM, input, score, clock or storage data leaves the frame.
export function installFrameClock() {
  if (window === parent || !window.requestAnimationFrame) return
  const request = window.requestAnimationFrame.bind(window)
  const cancel = window.cancelAnimationFrame.bind(window)
  const queue = new Map()
  let serial = 0,
    pending = null,
    limit = 0,
    due = 0,
    start = 0,
    frames = 0,
    connected = false
  function reset() {
    due = 0
    start = 0
    frames = 0
  }
  function send(fps) {
    parent.postMessage({ spacePace: 'status', limit, fps }, '*')
  }
  function tick(time) {
    pending = null
    if (!queue.size) return
    if (limit && time + 1 < due) {
      pending = request(tick)
      return
    }
    if (limit) {
      const step = 1000 / limit
      // Carry fractional refresh intervals, but never replay frames after a stall.
      due = due && time - due < step ? due + step : time + step
    }
    if (connected) {
      if (!start) start = time
      else frames++
      if (time - start >= 950) {
        send(Math.round((frames * 1000) / (time - start)))
        start = time
        frames = 0
      }
    }
    // Snapshot IDs so requeues run on a later frame and one callback can cancel another.
    for (const id of Array.from(queue.keys())) {
      const fn = queue.get(id)
      if (!fn) continue
      queue.delete(id)
      try {
        fn.call(window, time)
      } catch (e) {
        if (typeof reportError === 'function') reportError(e)
        else
          setTimeout(() => {
            throw e
          })
      }
    }
  }
  window.requestAnimationFrame = function (fn) {
    if (typeof fn !== 'function')
      throw new TypeError('Expected a frame callback')
    const id = ++serial
    queue.set(id, fn)
    if (pending === null) pending = request(tick)
    return id
  }
  window.cancelAnimationFrame = function (id) {
    queue.delete(Number(id))
    if (!queue.size && pending !== null) {
      cancel(pending)
      pending = null
    }
  }
  document.addEventListener('visibilitychange', reset)
  window.addEventListener('message', (e) => {
    if (
      e.source !== parent ||
      e.data?.spacePace !== 'set' ||
      ![0, 20, 30].includes(e.data.limit)
    )
      return
    connected = true
    limit = e.data.limit
    reset()
    send(null)
  })
  parent.postMessage({ spacePace: 'ready' }, '*')
}
