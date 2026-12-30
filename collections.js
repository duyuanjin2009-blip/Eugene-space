// Keep scheduled/private content out of the public site payload.
export async function collections(a,admin,d,put,log){
 const {env,q,post,check,now,json,all,get,uuid,throttle}=a
 const manage=q.has('manage')
 if(manage||post) check(admin,'需要管理员权限',401)
 const kind=post?d.kind:q.get('kind')
 check(['videos','cabinet5'].includes(kind))
 const prefix='collection5:'+kind+':'
 if(!post){
   const rows=await all("SELECT data,rev FROM config WHERE id GLOB ? ORDER BY json_extract(data,'$.updated') DESC",prefix+'*')
   return json(rows.map(r=>({...JSON.parse(r.data),rev:r.rev})).filter(v=>manage || (v.live&&v.start<=now&&(!v.end||v.end>now))))
 }
 await throttle('collection-edit',45)
 const id=d.id||uuid()
 check(/^[a-f0-9-]{36}$/.test(id))
 const key=prefix+id
 const text=(v,n)=>String(v||'').trim().slice(0,n)
 const url=v=>{
   if(!v)return ''
   check(/^\/api\/file\/[\w-]+$/.test(v)||/^https:\/\/[^\s]+$/i.test(v),'请使用 HTTPS 或站内资源地址')
   check(v.length<=2048,'网址过长')
   return v
 }
 const prev=(await get(key)).data
 check(!d.id||prev,'记录已不存在',404)
 const x={id,title:text(d.title,150),body:text(d.body,6000),category:text(d.category,60),
   cover:url(d.cover),src:url(d.src),live:!!d.live,start:+d.start||0,end:+d.end||0,
   created:prev?.created||now,updated:now,pinned:!!d.pinned}
 check(x.title && (kind!=='videos'||x.src),'标题或视频来源为空')
 check(!x.end||x.end>Math.max(0,x.start),'结束时间应晚于开始时间')
 if(x.category==='时光胶囊')check(x.start>0,'请选择开启时间')
 const result=await put(key,x,Number(d.rev)||0)
 log((prev?'编辑':'新增')+' · '+(kind==='videos'?'视频库':'个人展柜')+' · '+x.title+' · '+(x.live?'公开或定时':'草稿'),'settings')
 return result
}
