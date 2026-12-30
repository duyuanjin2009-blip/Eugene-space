// One document per signed-in player and published game. Never trust the client for identity.
export async function gameState({accounts,get,req,q,post,run,throttle,parse,check,json,visible,now}){
  const {user}=await accounts.current()
  check(user,'请先登录',401)
  const site=(await get('site',true)).data
  const item=site?.items?.find(g=>g.id===q.get('id')&&g.type==='games'&&visible(g,now))
  check(item&&(item.package||item.id==='slick'),'游戏未公开',404)
  const build=item.package||'builtin'
  check(build===q.get('build')&&user.uid===q.get('player'),'游戏版本或账号已变化，请刷新',409)
  const key='gameSave5:'+user.uid+':'+item.id+':'+build
  if(!post)return json(await get(key))
  await throttle('save5:'+user.uid,32)
  const {rev,rows}=await parse(req,136000)
  check(Number.isSafeInteger(rev)&&rev>=0&&Array.isArray(rows)&&rows.length<=1024&&rows.every(r=>Array.isArray(r)&&r.length===2&&r.every(t=>typeof t==='string')),'游戏存档格式不正确')
  const data=JSON.stringify({rows,at:now})
  check(new TextEncoder().encode(data).length<=131072,'游戏存档超过云端容量',413)
  const changed=rev===0
    ?await run('INSERT OR IGNORE INTO config(id,data,rev) VALUES(?,?,1)',key,data)
    :await run('UPDATE config SET data=?,rev=rev+1 WHERE id=? AND rev=?',data,key,rev)
  check(changed.meta.changes===1,'其他设备已更新存档，请刷新',409)
  return json({rev:rev+1,at:now})
}
