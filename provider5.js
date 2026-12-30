import {protect} from './seal.js'
export async function ask(env, p, body, timeout = 90000) {
  const key = await protect(env, p.key, true)
  const r = await fetch(p.base + (body ? '/chat/completions' : '/models'), {
    method: body ? 'POST' : 'GET',
    redirect: 'error',
    headers: {
      Authorization: 'Bearer ' + key,
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify({ ...body, model: p.model }) : undefined,
    signal: AbortSignal.timeout(timeout),
  })
  if (r.ok && r.headers.get('content-type')?.includes('text/html')) {
    await r.body?.cancel().catch(()=>{})
    throw Error('upstream-html')
  }
  if (!r.ok) {
    const retry = Number(r.headers.get('retry-after'))
    await r.body?.cancel().catch(()=>{})
    throw Object.assign(Error(String(r.status)), { retry: retry > 0 && retry < 86400 ? Math.ceil(retry) : 0 })
  }
  return r
}
