import assert from 'node:assert/strict'
process.env.IN_MEMORY_ONLY='1'
const {DB,db}=await import('./server.mjs')
const {put,read,origin,discover}=await import('../discover.js')
const {checkGoogle,drainSearch,notifySearch}=await import('../search-admin.js')
const env={DB},protect=(_,v)=>v
const cfg={token:'sample',pages:{'/firmware':{desc:'独立说明'},'/games/no':{index:false}}}
const site={items:[
 {id:'game',type:'games',title:'Keyboard Skies'},
 {id:'no',type:'games',title:'not discoverable'},
 {id:'post',type:'blog',title:'Inkeys 教学笔记',body:'让 <em>屏幕批注</em> 更轻松'},
 {id:'repo',type:'projects',title:'Inkeys'},
 {id:'draft',type:'projects',draft:true,title:'unpublished'},
 {id:'secret',type:'blog',password:'private',title:'locked article'}
]}
await put(env,'site',site)
await put(env,'seo35',cfg)
const html=async path=>{
 const r=await discover(new Request(origin+path),env,{waitUntil(){}})
 assert.equal(r.status,200)
 const text=await r.text()
 assert.doesNotMatch(text,/unpublished|locked article|not discoverable/)
 return text
}
const map=await html('/sitemap.xml')
assert.match(map,/\/firmware</)
assert.match(map,/\/hardware</)
assert.doesNotMatch(map,/\/games\/no</)
assert.match(await html('/firmware'),/独立说明/)
assert.match(await html('/firmware'),/硬件修订号/)
assert.match(await html('/games/game'),/键盘平台/)
assert.match(await html('/projects/repo'),/Windows 桌面批注/)
assert.match(await html('/tools/dates'),/相隔两天/)
assert.match(await html('/blog/post'),/继续浏览[\s\S]*?href="\/projects\/repo"/)
assert.match(await html('/projects'),/开源项目目录/)
console.log('PASS public SSR, guides, links, privacy and empty sections')
await put(env,'alert354',{enabled:true,to:'test@example.com',modes:{index:'30',seo:'30'}})
const calls=[]
let denied=false,verdict='PASS'
globalThis.fetch=async(url,opts)=>{
 if(opts.method==='GET')return Response.json({path:origin+'/sitemap.xml',contents:[{submitted:30}]})
 const u=JSON.parse(opts.body).inspectionUrl
 assert.ok(u.startsWith(origin+'/')&&!u.endsWith('/games/no'))
 calls.push(u)
 if(denied)return new Response(null,{status:429,headers:{'Retry-After':'16000'}})
 return Response.json({inspectionResult:{indexStatusResult:{verdict,coverageState:verdict==='PASS'?'已编入索引':'待发现',sitemap:[origin+'/sitemap.xml'],lastCrawlTime:'2026-12-20T10:00:00Z'}}})
}
const check=(...args)=>checkGoogle(env,protect,...args)
await Promise.all([check(),check()])
assert.equal(calls.length,4)
const audit=await read(env,'seo35:googleAudit')
assert.equal(audit.map.urls,30)
assert.ok(audit.next>Date.now())
await check()
assert.equal(calls.length,4)
const notices=()=>db.prepare("SELECT body FROM events354 WHERE kind='index'").all()
assert.equal(notices().length,1)
assert.match(notices()[0].body,/规范网址/)
assert.equal(db.prepare("SELECT count(*) n FROM queue354 WHERE kind='index'").get().n,1)
await check(true,'/games/game')
assert.equal(notices().length,1)
verdict='NEUTRAL'
await check(true,'/games/game')
assert.equal(notices().length,2)
assert.match(notices()[1].body,/已编入索引 → 待发现/)
denied=true
await check(true,'/games/game')
const failed=await read(env,'seo35:googleAudit')
assert.ok(failed.retryAt>=failed.at+16000000)
assert.equal((await read(env,'seo35:index'))['/games/game'].verdict,'NEUTRAL')
const n=calls.length
assert.ok((await check(true)).error)
assert.equal(calls.length,n)
await put(env,'seo35:googleAudit',{})
await put(env,'seo35',{...cfg,autoInspect:false})
await check()
assert.equal(calls.length,n)
console.log('PASS scheduled search, lease, opt-out, change alerts, email queue, quota and last known results')
await put(env,'seo35',{key:'testkey'})
let request
globalThis.fetch=async(url,opts)=>{
 request=JSON.parse(opts.body)
 return denied?new Response(null,{status:429,headers:{'Retry-After':'600'}}):new Response(null,{status:200})
}
await notifySearch(env,protect)
for(const limit of [3,1]){
 const last=await read(env,'seo35:last')
 assert.ok(last.pending.indexNow>0)
 assert.ok(last.retryAt.indexNow>last.at)
 delete last.retryAt.indexNow
 await put(env,'seo35:last',last)
 await notifySearch(env,protect)
 assert.equal(request.urlList.length,limit)
}
denied=false
const last=await read(env,'seo35:last')
delete last.retryAt.indexNow
await put(env,'seo35:last',last)
await put(env,'seo35:next',{})
await drainSearch(env,protect)
const done=await read(env,'seo35:last')
assert.equal(done.pending.indexNow,last.pending.indexNow-1)
assert.equal(done.failures.indexNow,0)
console.log('PASS adaptive IndexNow batches, cooldown and scheduled recovery')
