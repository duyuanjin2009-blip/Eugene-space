import assert from 'node:assert/strict'
process.env.IN_MEMORY_ONLY='1'
const {DB}=await import('./server.mjs')
const {put,read,discover,origin}=await import('../discover.js')
const {notifySearch,searchAdmin}=await import('../search-admin.js')
const env={DB}, log=[]
const protect=(_,x)=>x
const send=(...args)=>notifySearch(env,protect,...args)
const site={items:[
 {id:'a',type:'blog',title:'Article',body:'Read <b>article</b>'},
 {id:'b',type:'games',title:'Game'},
 ...['password','draft','private','hidden','trash','endAt'].map(key=>({type:'games',id:key,title:'EXCLUDED', [key]:1})),
 {type:'games',id:'nomap',title:'No sitemap'},
 {type:'games',id:'noindex',title:'No index'}
]}
await put(env,'site',site)
await put(env,'seo35',{key:'examplekey',bingKey:'sample',pages:{'/games/nomap':{map:false},'/games/noindex':{index:false}}})
await put(env,'u33:u',{status:'active',private6:true})
for(const status of ['published','pending','draft','returned'])await put(env,'six:post:'+status,{id:status,uid:'u',status,title:'Member '+status,body:'Line '.repeat(150)+'Last line',nick:'PRIVATE',feedback:'SECRET',at:Date.now()})
const get=path=>discover(new Request(origin+path),env,{waitUntil(){}})
const map=await (await get('/sitemap.xml')).text()
assert.match(map,/community\/published/)
assert.doesNotMatch(map,/pending|draft|returned|private|hidden|noindex|nomap|endAt|password|trash/)
const article=await (await get('/community/published')).text()
assert.match(article,/Last line/)
assert.match(article,/six\/article\/published/)
assert.doesNotMatch(article,/PRIVATE|SECRET/)
assert.match(article,/BreadcrumbList/)
assert.match(await (await get('/blog')).text(),/href="\/community\/published"/)
assert.equal((await get('/community/draft')).status,404)
assert.match((await get('/games/noindex')).headers.get('X-Robots-Tag'),/noindex/)
let quota=2
global.fetch=async(url,init)=>{
 const u=new URL(url),op=u.pathname.split('/').at(-1)
 const payload=init.body?JSON.parse(init.body):null
 log.push({op,payload})
 if(op==='indexnow')return new Response(null,{status:429,headers:{'Retry-After':'18000'}})
 assert.equal(u.searchParams.get('apikey'),'sample')
 if(op==='GetUrlSubmissionQuota')return Response.json({d:{DailyQuota:5,MonthlyQuota:quota}})
 if(op==='GetFeeds')return Response.json({d:[{Url:origin+'/sitemap.xml',Status:'Success',UrlCount:28,LastCrawled:'/Date(1770000000000-0700)/'}]})
 if(op==='GetUrlInfo'){
   assert.equal(u.searchParams.get('url'),origin+'/games/b')
   return Response.json({d:{HttpStatus:200,LastCrawledDate:'/Date(1770000000000-0700)/'}})
 }
 assert.ok(['SubmitUrlBatch','SubmitFeed'].includes(op))
 assert.equal(payload.siteUrl,origin+'/')
 return Response.json({d:null})
}
const result=await Promise.all([send(),send()])
const r=result.find(v=>v.at)
assert.equal(result.filter(v=>!v.at).length,1)
assert.equal(r.mapBing.count,28)
assert.equal(r.mapBing.read,1770000000000)
assert.equal(r.bing,'已提交站点地图')
assert.equal(r.bingUrls,'已提交 2 个网址')
assert.equal(r.retryAt.indexNow-r.at,18000000)
const batch=log.filter(x=>x.op==='SubmitUrlBatch')
assert.equal(batch.length,1)
assert.equal(batch[0].payload.urlList.length,2)
assert.ok(batch[0].payload.urlList.every(v=>/^\/(blog|games|community)\//.test(new URL(v).pathname)))
log.length=0
await send()
assert.equal(log.length,0)
const resume=async()=>{const data=await read(env,'seo35:last');delete data.retryAt.bingUrls;await put(env,'seo35:last',data)}
await resume()
quota=0
assert.ok((await send()).bingUrls.error)
assert.ok(!log.some(x=>x.op==='SubmitUrlBatch'))
quota=50
await resume()
let final=await send()
assert.equal(final.pending.bingUrls,r.pending.bingUrls-5)
for(let turn=0;turn<10&&final.pending.bingUrls;turn++){
  await resume()
  final=await send()
}
assert.equal(final.pending.bingUrls,0)
const urls=[...batch,...log.filter(x=>x.op==='SubmitUrlBatch')].flatMap(x=>x.payload.urlList)
assert.equal(new Set(urls).size,urls.length)
assert.ok(!log.find(x=>x.op==='SubmitUrlBatch').payload.urlList.some(v=>batch[0].payload.urlList.includes(v)))
const query=body=>searchAdmin({env,protect,post:true,check:assert.ok,json:v=>v,get:async k=>({data:await read(env,k)}),isAdmin:async()=>true,parse:async()=>body})
assert.equal((await query({op:'bingStatus'})).quota.available,5)
assert.equal((await query({op:'bingProbe',path:'/games/b'})).http,200)
await assert.rejects(query({op:'bingProbe',path:'/games/draft'}))
await put(env,'u33:u',{status:'disabled'})
assert.equal((await get('/community/published')).status,404)
console.log('PASS Bing quota, receipt, lock, no repeats, 429, single URL, public visibility, community, structured data')
