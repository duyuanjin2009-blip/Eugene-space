import {
  q,
  read,
  conf,
  signal,
  kindMode,
  recipients,
  format,
  deliver,
} from './events.js'
import { protect } from './seal.js'
import { monitors, labels } from './public/signals.js'
const box = (e) => ({ PEPPER: e.ALERT_BRIDGE })
const get = async (e, id) =>
  JSON.parse(
    (
      await e.STATUS.prepare('SELECT body FROM monitor WHERE id=?')
        .bind(id)
        .first()
    )?.body || '{}',
  )
const save = (e, id, data) =>
  e.STATUS.prepare('INSERT OR REPLACE INTO monitor(id,body) VALUES(?,?)')
    .bind(id, JSON.stringify(data))
    .run()
export async function mirror(e, c) {
  if (!e.ALERT_BRIDGE) return
  if (
    !c.enabled ||
    !monitors.some((k) => recipients(c, k).length && kindMode(c, k) !== 'off')
  )
    return save(e, 'notify354', {})
  const mail = await read(e, 'service33')
  for (const ch of [mail.primary, mail.backup].filter(Boolean))
    ch.secret = await protect(box(e), await protect(e, ch.secret, true))
  const snapshot = {
    mail: { primary: mail.primary, backup: mail.backup, sender: mail.sender },
    to: c.to,
    modes: c.modes,
    routes: c.routes,
    templates: c.templates,
    template: c.template,
  }
  await save(e, 'notify354', await protect(box(e), JSON.stringify(snapshot)))
}
export async function watch(e, items, readings, t) {
  const state = await get(e, 'watch354'),
    snapshot = await get(e, 'notify354')
  if (state.at >= t) return
  const c =
    snapshot.box && e.ALERT_BRIDGE
      ? JSON.parse(await protect(box(e), snapshot, true))
      : null
  const pending = c ? state.pending || [] : []
  for (const [id, ms, v] of readings) {
    const old = state.values?.[id] ?? 0
    if (old === v) continue
    const k = v === 2 ? 'outage' : v === 1 ? 'slow' : 'recover',
      body =
        (items.find((x) => x.key === id)?.name || id) +
        ' · ' +
        labels[k] +
        (ms != null ? ' · ' + ms + ' ms' : '')
    await q(e, 'INSERT INTO events354(at,kind,body) VALUES(?,?,?)', t, k, body)
      .run()
      .catch(() => {})
    if (!c || kindMode(c, k) === 'off') continue
    for (const addr of recipients(c, k)) {
      const mode = kindMode(c, k),
        due = mode === 'now' ? t : t + Number(mode) * 60000
      const same = pending.find(
        (a) => a.addr === addr && a.k === k && a.due > t && !a.tries,
      )
      if (same) same.body = (same.body + '\n' + body).slice(-2000)
      else pending.push({ addr, k, body, due, tries: 0 })
    }
  }
  const values = Object.fromEntries(readings.map(([id, , v]) => [id, v]))
  const out = []
  let sent = 0
  for (const x of pending) {
    if (!recipients(c, x.k).includes(x.addr) || kindMode(c, x.k) === 'off')
      continue
    if (x.due > t || sent >= 5) {
      out.push(x)
      continue
    }
    sent++
    try {
      await deliver(e, c.mail, x.addr, format(c, x.k, x.body, t), (_, secret) =>
        protect(box(e), secret, true),
      )
    } catch {
      if (++x.tries < 3) out.push(x)
    }
  }
  await save(e, 'watch354', { values, at: t, pending: out.slice(-150) })
}
