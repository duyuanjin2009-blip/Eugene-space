import {detail as noticeDetail,describe,describeInput,fileInfo,cleanLabel} from './details40.js'
// Capability links are stored outside the public site document.
export async function services({req,env,path,post,q,now,one,all,run,get,isAdmin,throttle,check,json,parse,clean,uuid,visitor,verify,cap,safeTypes,inc,hash,enc}) {
 const [,op,key='',file='']=path.split('/'), admin=await isAdmin(), day=86400000
 const write=async (id,v)=>run('INSERT INTO config(id,data) VALUES(?,?)',id,JSON.stringify(v))
 const audit=async (kind,target,info='')=>write('audit:'+uuid(),{kind,target,info,at:now})
 const live="access IN ('private','public','listed','attached') AND (expiry=0 OR expiry>?) AND coalesce(folder,'') NOT IN ('游戏包','放映厅','网页包')"
 const required=()=>check(admin,'请先登录后台',401)
 const int=(n,max,min=1)=>{check(Number.isSafeInteger(n)&&n>=min&&n<=max,'数值超出范围');return n}
 const item=async id=>(await get('link:'+id)).data
 if(op==='links'){
  required()
  if(!post)return json((await all("SELECT data FROM config WHERE id LIKE 'link:%' ORDER BY json_extract(data,'$.at') DESC LIMIT 300")).map(x=>{const v=JSON.parse(x.data);return {...v,pin:!!v.pin}}))
  const d=await parse(req,32000)
  if(d.revoke){
   check(await item(d.revoke),'链接不存在')
   await run("UPDATE config SET data=json_set(data,'$.revoked',1) WHERE id=?",'link:'+d.revoke)
   await audit('撤销',d.revoke)
   return json({ok:true})
  }
  const type=d.type
  check(['share','collect','form','poll','ranking','draw','short'].includes(type))
  const id=uuid(),v={id,type,title:clean(d.title),at:now,expires:now+int(d.days,3650)*day,limit:int(d.limit,100000),hits:0}
  check(v.title,'请填写标题')
  if(type==='share'){
   check(Array.isArray(d.files)&&d.files.length>0&&d.files.length<=300,'请选择 1–300 个文件')
   const f=await all("SELECT id FROM files WHERE "+live+" AND id IN (SELECT value FROM json_each(?))",now,JSON.stringify(d.files))
   check(f.length===d.files.length,'存在过期或受保护的文件')
   v.files=d.files;v.preview=!!d.preview;v.freePreview=!v.preview&&!!d.freePreview
  }else if(type==='collect'){
   v.max=int(d.max,90)*1000000
   v.ext=clean(d.ext,150).toLowerCase().split(/[,，\s]+/).filter(t=>/^[a-z0-9]{1,10}$/.test(t))
   check(v.ext.length,'请指定扩展名')
  }else if(type==='short'){
   check(/^https:\/\/[^\s]+$/i.test(d.url),'仅支持 HTTPS')
   v.url=clean(d.url,1600)
  }else{
   v.fields=clean(d.fields,500).split(/\n/).map(x=>x.trim()).filter(Boolean).slice(0,12)
   if(type==='poll')check(v.fields.length>=2,'请填写至少两个选项')
  }
  if(d.pin){
   check(/^[A-Za-z0-9]{6,32}$/.test(d.pin),'提取码需为 6–32 位字母或数字')
   v.pin=await hash(env.PEPPER+id+d.pin)
  }
  await write('link:'+id,v);await audit('创建',id,v.title)
  return json({id})
 }
 if(op==='log'){
   required()
   return json((await all("SELECT data FROM config WHERE id LIKE 'audit:%' ORDER BY json_extract(data,'$.at') DESC LIMIT 500")).map(r=>JSON.parse(r.data)))
 }
 if(op==='report'&&post){
  await throttle('feedback',5,3600000)
  const d=await parse(req,6000)
  if(!admin)await verify(d)
  check(clean(d.body),'请描述问题')
  await audit('反馈',clean(d.page),clean(d.body,1200))
  return json({ok:true})
 }
 if(op==='open'){
  check(/^[a-f0-9-]{36}$/.test(key),'链接无效',404)
  await throttle('open',90)
  const v=await item(key)
  check(v&&!v.revoked&&v.expires>now,'链接已失效',410)
  check(v.hits<v.limit,'已达次数上限',410)
  const {pin,files,...publicInfo}=v
  if(pin){
    const cookie=req.headers.get('Cookie')?.match(new RegExp('(?:^|; *)__Host-link-'+v.id+'=([a-f0-9]+)'))?.[1]
    const ticket=await hash(env.PEPPER+'open:'+pin)
    if(ticket!==cookie){
     if(!post)return json({locked:true})
     await throttle('linkpin',10,600000)
     const d=await parse(req,500)
     check(await hash(env.PEPPER+key+d.pin)===pin,'提取码错误',403)
     return json({ok:true},200,{'Set-Cookie':`__Host-link-${key}=${ticket}; Secure; HttpOnly; Path=/; Max-Age=1800; SameSite=Strict`})
    }
  }
  async function count(){
    const r=await run("UPDATE config SET data=json_set(data,'$.hits',json_extract(data,'$.hits')+1) WHERE id=? AND json_extract(data,'$.hits')<? AND coalesce(json_extract(data,'$.revoked'),0)=0 AND json_extract(data,'$.expires')>?",'link:'+key,v.limit,Date.now())
    check(r.meta.changes,'链接已失效或达到次数上限',410)
  }
  if(v.type==='share'){
    const rows=await all('SELECT id,name,mime,bytes FROM files WHERE '+live+' AND id IN (SELECT value FROM json_each(?))',now,JSON.stringify(files))
    if(!file)return json({...publicInfo,files:rows})
    const f=rows.find(x=>x.id===file)
    check(f,'文件已移除',404)
    if(/\.pdf$/i.test(f.name))f.mime='application/pdf'
    if(/\.(txt|md)$/i.test(f.name))f.mime='text/plain'
    const inline=q.has('preview')&&/^(image\/(png|jpeg|gif|webp|avif)|audio\/[\w-]+|video\/[\w-]+|application\/pdf|text\/plain)$/.test(f.mime)
    check(!v.preview||inline,'仅允许在线预览支持的格式',403)
    const obj=await env.MEDIA.get(file)
    check(obj,'文件暂不可用',404)
    if(!inline||!v.freePreview)await count()
    await Promise.all([audit(inline?'预览':'下载',key,f.name),inc('r2:get')])
    return new Response(obj.body,{headers:{'Content-Type':f.mime,'Content-Length':String(f.bytes),'Cache-Control':'private, no-store','Content-Security-Policy':"default-src 'none'; sandbox",'X-Content-Type-Options':'nosniff','Content-Disposition':(inline?'inline':'attachment')+"; filename*=UTF-8''"+encodeURIComponent(f.name)}})
  }
  if(!post){
    if(v.type==='short'){await count();await audit('访问',key)}
    if(['ranking','poll'].includes(v.type)){
      const query=" FROM config WHERE id LIKE ?"
      if(v.type==='poll'){
        const counts=await all("SELECT json_extract(data,'$.answer') answer,count(*) n"+query+" GROUP BY answer",'reply:'+key+':%')
        publicInfo.results=v.fields.map((x,i)=>[x,counts.find(v=>v.answer===i)?.n||0])
      }else publicInfo.results=(await all("SELECT data"+query+" ORDER BY json_extract(data,'$.score') DESC LIMIT 30",'reply:'+key+':%')).map(r=>{const x=JSON.parse(r.data);return [x.name,x.score]})
    }
    return json(publicInfo)
  }
  await throttle('inbox',10,3600000)
  if(v.type==='collect'){
    if(!admin)await verify({token:req.headers.get('X-Verification')})
    const name=clean(q.get('name'),150).replace(/[\\/\x00-\x1f]/g,'_'),ext=name.split('.').pop().toLowerCase()
    check(name.includes('.')&&v.ext.includes(ext),'文件类型不符合要求')
    const id=uuid(),bytes=int(Number(req.headers.get('content-length')),v.max)
    const reserved=await run("INSERT INTO files(id,name,folder,mime,bytes,access,pin,expiry,created) SELECT ?,?,?,?,?,'pending','',0,? WHERE (SELECT coalesce(sum(bytes),0) FROM files)+?<=?",id,name,'收件箱/'+key,safeTypes[ext]||'application/octet-stream',bytes,now,bytes,cap)
    check(reserved.meta.changes,'剩余容量不足')
    let charged=false
    try{
      await count();charged=true
      await env.MEDIA.put(id,req.body)
      await run("UPDATE files SET access='private' WHERE id=?",id)
    }catch(e){
      await run('DELETE FROM files WHERE id=?',id)
      if(charged){await env.MEDIA.delete(id);await run("UPDATE config SET data=json_set(data,'$.hits',json_extract(data,'$.hits')-1) WHERE id=?",'link:'+key)}
      throw e
    }
    describe(req,fileInfo({name,folder:'收件箱/'+cleanLabel(v.title||'未命名'),bytes,access:'private'}))
    await Promise.all([inc('r2:put'),audit('收件',key,name)])
    return json({ok:true})
  }
  check(['form','poll','ranking','draw'].includes(v.type))
  const d=await parse(req,12000)
  if(!admin)await verify(d)
  const reply={name:clean(d.name,48),at:now}
  check(reply.name,'请填写昵称')
  if(v.type==='poll')reply.answer=int(d.answer,v.fields.length-1,0)
  else if(v.type==='ranking')reply.score=int(d.score,1000000000,0)
  else reply.values=v.fields.map((_,i)=>clean(d.values?.[i],300))
  const rid='reply:'+key+':'+visitor
  const r=await run('INSERT OR IGNORE INTO config(id,data) VALUES(?,?)',rid,JSON.stringify(reply))
  check(r.meta.changes,'当前网络已提交')
  try{await count()}catch(e){await run('DELETE FROM config WHERE id=?',rid);throw e}
  await audit('提交',key)
  return json({ok:true})
 }
 required()
 if(op==='responses'){
   const v=await item(key)
   check(v&&v.fields)
   const rows=(await all("SELECT data FROM config WHERE id LIKE ?",'reply:'+key+':%')).map(r=>JSON.parse(r.data))
   if(!post)return json(rows)
   check(v.type==='draw'&&rows.length,'没有报名信息')
   const winner=rows[crypto.getRandomValues(new Uint32Array(1))[0]%rows.length]
   await run("INSERT OR IGNORE INTO config(id,data) VALUES(?,?)",'winner:'+key,JSON.stringify(winner))
   return json((await get('winner:'+key)).data)
 }
 if(op==='projects'){
   if(!key&&!post)return json(await all("SELECT substr(id,9) id,rev,json_extract(data,'$.name') name,json_extract(data,'$.at') at FROM config WHERE id LIKE 'project:%' ORDER BY at DESC LIMIT 100"))
   check(/^[a-f0-9-]{36}$/.test(key))
   const id='project:'+key
   if(!post)return json(await get(id))
   const d=await parse(req,1250000)
   check(clean(d.name)&&Array.isArray(d.files))
   const data=JSON.stringify({name:clean(d.name),files:d.files,history:d.history||[],at:now})
   check(enc.encode(data).length<=1200000,'项目过大，请导出 ZIP')
   const r=d.rev?await run("UPDATE config SET data=?,rev=rev+1 WHERE id=? AND rev=?",data,id,d.rev):await run('INSERT OR IGNORE INTO config(id,data) VALUES(?,?)',id,data)
   check(r.meta.changes,'已有新版本，请另存或重新打开',409)
   await audit('保存项目',key,clean(d.name))
   return json({rev:(d.rev||0)+1})
 }
 if(op==='integrations'){
    const kinds=['image','search','runner','mcp']
    if(!post)return json(kinds.filter(k=>env['STUDIO_'+k.toUpperCase()+'_URL']&&env['STUDIO_'+k.toUpperCase()+'_KEY']))
    check(kinds.includes(key))
    const base='STUDIO_'+key.toUpperCase()
    const url=env[base+'_URL'],token=env[base+'_KEY']
    check(url&&token&&/^https:\/\//.test(url),'未配置此服务')
    const body=await parse(req,120000)
    await throttle('external',10,86400000)
    const input=clean(body.input,100000)
    const payload=key==='mcp'?{jsonrpc:'2.0',id:uuid(),method:'tools/call',params:{name:'search',arguments:{query:input}}}:key==='image'?{prompt:input,n:1}:{input}
    const r=await fetch(url,{method:'POST',redirect:'error',signal:AbortSignal.timeout(45000),headers:{Authorization:'Bearer '+token,'Content-Type':'application/json',Accept:'application/json, text/event-stream'},body:JSON.stringify(payload)})
    check(r.ok,'服务返回 '+r.status,502)
    return json(await parse(r,6000000))
 }
 if(op==='tasks'){
   if(!post)return json(await get('studioTasks'))
   const d=await parse(req,2000)
   await run("INSERT INTO config(id,data) VALUES('studioTasks',?) ON CONFLICT(id) DO UPDATE SET data=excluded.data,rev=rev+1",JSON.stringify({enabled:!!d.enabled,hour:int(d.hour,23,0)}))
   return json({ok:true})
 }
 check(false,'无此操作',404)
}
export async function dailyReport(env,now){
 const query=env.DB.prepare('SELECT data FROM config WHERE id=?')
 const task=JSON.parse((await query.bind('studioTasks').first())?.data||'{}')
 const time=new Date(now+28800000)
 if(task.enabled&&task.hour===time.getUTCHours()){
   const row=await env.DB.prepare("SELECT sum(bytes) bytes,count(*) files,sum(CASE WHEN expiry>0 AND expiry<? THEN 1 ELSE 0 END) expiring FROM files").bind(now+604800000).first()
   await env.DB.prepare('INSERT OR IGNORE INTO config(id,data) VALUES(?,?)').bind('audit:daily:'+time.toISOString().slice(0,10),JSON.stringify({kind:'每日检查',target:'R2',at:now,info:JSON.stringify(row)})).run()
 }
 await env.DB.prepare("DELETE FROM config WHERE id LIKE 'audit:%' AND json_extract(data,'$.at')<?").bind(now-90*86400000).run()
}
