// Data is scoped by the authenticated player, published game and package version.
export async function gameState({accounts,isAdmin,get,req,q,post,run,all,throttle,parse,check,json,visible,now}){
  const user=(await accounts.current()).user||(await isAdmin()?{uid:'@owner'}:null)
  check(user,'请先登录',401)
  const site=(await get('site',true)).data
  const published=(site?.items||[]).filter(g=>g.type==='games'&&visible(g,now)&&(g.package||g.id==='slick'))
  const prefix='gameSave5:'+user.uid+':'
  const keyFor=g=>prefix+g.id+':'+(g.package||'builtin')
  if(!post&&q.get('list')==='1'){
    const allowed=new Map(published.map(g=>[keyFor(g),g.id]))
    const rows=await all("SELECT id,rev,json_extract(data,'$.at') atTime,json_array_length(data,'$.rows') n FROM config WHERE id GLOB ?",prefix+'*')
    return json({player:user.uid,saves:rows.filter(r=>allowed.has(r.id)&&r.n>0).map(r=>({id:allowed.get(r.id),rev:r.rev,at:r.atTime}))})
  }
  const item=published.find(g=>g.id===q.get('id'))
  check(item,'游戏未公开',404)
  const build=item.package||'builtin'
  check(build===q.get('build')&&user.uid===q.get('player'),'游戏版本或账号已变化，请刷新',409)
  const key=keyFor(item)
  if(!post)return json(await get(key))
  await throttle('save5:'+user.uid,32)
  const {rev,rows}=await parse(req,136000)
  check(Number.isSafeInteger(rev)&&rev>=0&&Array.isArray(rows)&&rows.length<=1024&&rows.every(r=>Array.isArray(r)&&r.length===2&&r.every(t=>typeof t==='string')),'游戏存档格式不正确')
  const data=JSON.stringify({rows,at:now})
  check(new TextEncoder().encode(data).length<=131072,'游戏存档超过云端容量',413)
  // The compare-and-swap keeps the previous snapshot in the same atomic write.
  const changed=rev===0
    ?await run('INSERT OR IGNORE INTO config(id,data,rev) VALUES(?,?,1)',key,data)
    :await run("UPDATE config SET data=json_set(?,'$.previous',json_remove(data,'$.previous')),rev=rev+1 WHERE id=? AND rev=?",data,key,rev)
  check(changed.meta.changes===1,'其他设备已更新存档，请选择要继续的进度',409)
  return json({rev:rev+1,at:now})
}
