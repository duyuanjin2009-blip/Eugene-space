import { avatarFields } from './public/avatar-data.js'
import { read, put } from './discover.js'

export async function rememberFace(env, user, next) {
  const before = avatarFields(user),
    after = avatarFields({ ...user, ...next })
  if (!user.uid || JSON.stringify(before) === JSON.stringify(after)) return
  const key = '61:faces:' + user.uid
  const history = await read(env, key)
  const { picture, avatar, useGoogle } = before
  const data = { picture, avatar, useGoogle, at: Date.now() }
  await put(env, key, {
    items: [
      data,
      ...(history.items || []).filter(
        (x) =>
          x.picture !== picture ||
          x.avatar !== avatar ||
          x.useGoogle !== useGoogle,
      ),
    ].slice(0, 5),
  })
}
export async function overview({ one, all, get, now }) {
  const start = Math.floor((now + 28800000) / 86400000) * 86400000 - 28800000
  const since = now - 7 * 86400000
  const [joins, mail, sources, speed, regions, search, bing, trend, last] =
    await Promise.all([
      one(
        "SELECT count(*) n FROM config WHERE id GLOB 'u33:*' AND data->>'$.created'>=?",
        start,
      ),
      all(
        'SELECT status,count(*) n FROM queue354 WHERE due>=? GROUP BY status',
        since,
      ),
      all(
        "SELECT info->>'$.source' name,count(*) n FROM visits354 WHERE at>=? GROUP BY 1 ORDER BY 2 DESC LIMIT 6",
        since,
      ),
      all(
        "SELECT info->>'$.ready63' ms FROM visits354 WHERE at>=? AND info->>'$.ready63'>0 ORDER BY at DESC LIMIT 500",
        since,
      ),
      all(
        "SELECT info->>'$.browser' browser,info->>'$.viewport' viewport,info->>'$.intro63' intro,count(*) n FROM visits354 WHERE at>=? AND info->>'$.intro63' IS NOT NULL GROUP BY 1,2,3 ORDER BY 4 DESC LIMIT 15",
        since,
      ),
      get('seo35:sync'),
      get('seo35:bingAudit'),
      get('63:trend'),
      get('seo35:last'),
    ])
  const durations = speed.map((x) => Number(x.ms)).sort((a, b) => a - b)
  const terms = Object.entries(search.data?.results || {}).flatMap(
    ([provider, x]) =>
      (x.terms || [])
        .slice(0, 6)
        .map((t) => ({
          provider,
          term: t.keys?.[0] || t.Query,
          clicks: t.clicks ?? t.Clicks ?? 0,
        })),
  )
  return {
    joins: joins.n,
    mail,
    sources,
    terms,
    regions,
    trend: Object.values(trend.data || {}).at(-1),
    queue: last.data?.pending,
    crawled: Object.values(bing.data?.info || {}).filter((v) => v.crawl).length,
    samples: durations.length,
    p75: durations[Math.ceil(durations.length * 0.75) - 1],
  }
}
export function dogState(v, clean) {
  const style = (k) =>
    ['daily', 'spring', 'winter', 'autumn', 'newyear'].includes(k)
  const number = (n) => Math.max(0, Math.min(Date.now(), Math.floor(+n || 0)))
  const owned = [
    ...new Set([
      'daily',
      ...(Array.isArray(v.owned) ? v.owned.filter(style) : []),
    ]),
  ]
  return {
    name: clean(v.name, 12) || '嘻嘻',
    xp: Math.min(1e6, number(v.xp)),
    points: Math.min(1e6, number(v.points)),
    skin: owned.includes(v.skin) ? v.skin : 'daily',
    owned,
    feed: number(v.feed),
    bath: number(v.bath),
    den: ['mint', 'berry', 'gold'].includes(v.den) ? v.den : 'gold',
    accessory: ['bow', 'scarf', 'bell'].includes(v.accessory)
      ? v.accessory
      : 'none',
    scene: ['rain', 'snow', 'sun'].includes(v.scene) ? v.scene : 'auto',
    last: Object.fromEntries(
      ['touch', 'food', 'bath'].map((k) => [k, clean(v.last?.[k], 10)]),
    ),
  }
}
