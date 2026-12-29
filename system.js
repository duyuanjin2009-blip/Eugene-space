import { manifest } from './manifest.js'
const repo = 'duyuanjin2009-blip/Eugene-space'
export async function systemInfo({
  env,
  q,
  all,
  one,
  cap,
  githubToken,
  get,
  githubHeaders,
}) {
  const sha = env.RELEASE_SHA || '',
    day = new Date().toISOString().slice(0, 10)
  const local = await all(
    "SELECT item,sum(n) n FROM stats WHERE day>=? AND item LIKE 'r2:%' GROUP BY item",
    day.slice(0, 7) + '-01',
  )
  const data = {
    sha,
    version: '4.0.0_Alpha_Ultra',
    released: env.RELEASE_DATE,
    cap,
    used: (await one('SELECT COALESCE(sum(bytes),0) n FROM files')).n,
    local,
    history: env.RELEASE_HISTORY ? JSON.parse(env.RELEASE_HISTORY) : [],
    files: Object.keys(manifest).length,
  }
  if (env.USAGE_SNAPSHOT) data.snapshot = JSON.parse(env.USAGE_SNAPSHOT)
  if (!q.has('check')) return data
  const read = async (url, opts = {}) => {
    const r = await fetch(url, {
      ...opts,
      redirect: 'error',
      signal: AbortSignal.timeout(9000),
    })
    if (!r.ok) throw Error('HTTP ' + r.status)
    return r.json()
  }
  try {
    const token = (await githubToken(env, get)).token
    const gh = (p) =>
      read('https://api.github.com/repos/' + repo + p, {
        headers: githubHeaders(token),
      })
    const commit = await gh('/commits/main')
    data.latest = commit.sha
    data.summary = commit.commit.message
    const tree = await gh(
      '/git/trees/' + commit.commit.tree.sha + '?recursive=1',
    )
    if (tree.truncated) throw Error('清单不完整')
    const blobs = Object.fromEntries(
      tree.tree
        .filter(
          (t) =>
            t.type === 'blob' &&
            (t.path.startsWith('public/') ||
              /^[^/]+\.js$/.test(t.path) ||
              ['package.json', 'package-lock.json'].includes(t.path)) &&
            t.path !== 'manifest.js',
        )
        .map((t) => [t.path, t.sha]),
    )
    data.changes = [
      ...new Set([...Object.keys(blobs), ...Object.keys(manifest)]),
    ]
      .filter((k) => manifest[k] !== blobs[k])
      .map((k) => (!blobs[k] ? '删除 ' : !manifest[k] ? '新增 ' : '修改 ') + k)
  } catch (err) {
    data.gitError = '无法验证仓库，请检查令牌权限、网络或配额'
  }
  if (env.CF_READ_TOKEN && env.CF_ACCOUNT_ID) {
    try {
      const headers = {
        Authorization: 'Bearer ' + env.CF_READ_TOKEN,
        'Content-Type': 'application/json',
      }
      const end = new Date().toISOString().slice(0, 19) + 'Z'
      const r = await read('https://api.cloudflare.com/client/v4/graphql', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          query:
            'query($accountTag: string!, $month: Time, $day: Time, $end: Time){viewer{accounts(filter:{accountTag:$accountTag}){r2OperationsAdaptiveGroups(limit:100,filter:{datetime_geq:$month,datetime_leq:$end}){sum{requests} dimensions{actionType}} workersInvocationsAdaptive(limit:1000,filter:{datetime_geq:$day,datetime_leq:$end}){sum{requests}}}}}',
          variables: {
            accountTag: env.CF_ACCOUNT_ID,
            day: day + 'T00:00:00Z',
            month: day.slice(0, 7) + '-01T00:00:00Z',
            end,
          },
        }),
      })
      const a = r.data.viewer.accounts[0]
      const ops = (re) =>
        a.r2OperationsAdaptiveGroups.reduce(
          (n, row) =>
            n + (re.test(row.dimensions.actionType) ? row.sum.requests : 0),
          0,
        )
      data.snapshot = {
        end,
        A: ops(/^(Put|Create|List|Complete|Upload|Copy)/),
        B: ops(/^(Head|Get|ReportUsage)/),
        workers: a.workersInvocationsAdaptive.reduce(
          (n, x) => n + x.sum.requests,
          0,
        ),
      }
    } catch {
      data.analyticsError = true
    }
  }
  return data
}
