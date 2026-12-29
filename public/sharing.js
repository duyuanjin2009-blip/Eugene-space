import {$,$$,S,esc,api,names,link,field,select,toast,date,copy,fileUrl,size,blobDownload,modal,sheet,urlFor} from './ui.js'
import {box,row,b,form,submit,bind,dashboard,digest,saveFile} from './portal.js'
import {challenges} from './pages.js'
const kinds={share:'文件分享',collect:'收件箱',short:'短链接',form:'表单',poll:'投票',ranking:'排行榜',draw:'抽奖报名'}
const previewable=/^(image\/(png|jpeg|gif|webp|avif)|audio\/[\w-]+|video\/[\w-]+|application\/pdf|text\/plain)$/
export async function sharing(root,k,id){
 if(k==='share'){
   if(!/^[a-f0-9-]{36}$/.test(id))throw Error('无效链接')
   const path='v3/open/'+id
   const v=await api(path)
   if(v.locked){
    root.innerHTML=box(form(field('提取码','pin','','password','required'),'打开'))
    submit(root,async d=>{await api(path,d);await sharing(root,k,id)});return
   }
   const head=`<small>${kinds[v.type]}　/　有效至 ${date(v.expires)}　/　剩余 ${v.limit-v.hits} 次</small><h2>${esc(v.title)}</h2>`
   if(v.type==='short'){
    root.innerHTML=box(head+'<p>'+esc(v.url)+'</p><a class="primary" rel="noopener noreferrer" href="'+esc(v.url)+'">继续访问 ↗</a>');return
   }
   if(v.type==='share'){
    root.innerHTML=box(head+'<small>'+(v.freePreview?'在线预览不消耗下载次数。':'每次获取文件都会占用次数，包括预览。')+'</small>'+v.files.map(x=>{
      const url='/api/'+path+'/'+x.id
      return `<div class="spread"><span>${esc(x.name)} · ${size(x.bytes)}</span>${row((previewable.test(x.mime)||/\.(pdf|txt|md)$/i.test(x.name)?'<a class="soft" target="_blank" rel="noopener" href="'+url+'?preview">预览</a>':v.preview?'不支持预览':'')+(v.preview?'':'<a class="primary" href="'+url+'" download>下载</a>'))}</div>`
    }).join(''));return
   }
   let input=field('昵称 · 排名将公开','name','','text','required maxlength=48')
   if(v.type==='collect')input=`<small>允许 ${esc(v.ext.join(', '))}，单文件 ≤ ${size(v.max)}，仅站主可见</small>`+field('文件','file','','file','required')
   else if(v.type==='poll')input+=select('投票','answer','0',v.fields)
   else if(v.type==='ranking')input+=field('自报分数','score','','number','required min=0')
   else input+=v.fields.map((name,i)=>field(name,'v'+i,'','text','maxlength=300')).join('')
   root.innerHTML=box(head+form(input+(S.admin?'':'<div class="turn"></div>'),'提交')+(v.results||[]).map(([name,n])=>`<div class="spread"><span>${esc(name)}</span><strong>${n}</strong></div>`).join(''))
   challenges()
   submit(root,async d=>{
     const token=d['cf-turnstile-response']||''
     if(v.type==='collect'){
       if(d.file.size>v.max)throw Error('文件过大')
       await api(path+'?name='+encodeURIComponent(d.file.name),undefined,{method:'POST',body:d.file,headers:{'X-Space':'1','X-Verification':token}})
     }else await api(path,{name:d.name,token,answer:+d.answer,score:+d.score,values:v.fields.map((_,i)=>d['v'+i])})
     root.innerHTML=box(head+'<h3>已提交</h3>')
   });return
 }
 const data=await dashboard()
 if(k==='storage')return storage(root,data)
 const links=await api('v3/links'),files=data.files.filter(x=>['public','private','listed','attached'].includes(x.access)&&!['游戏包','网页包','放映厅'].includes(x.folder)&&(!x.expiry||x.expiry>Date.now()))
 const chosen=JSON.parse(sessionStorage.sharedFiles||'[]');delete sessionStorage.sharedFiles
 root.innerHTML=box(form(select('类型','type','share',kinds)+field('标题','title','','text','required maxlength=120')+'<div class="stack" id="linkOptions"></div><div class="vgrid">'+field('有效天数','days',7,'number','required min=1 max=3650')+field('次数上限','limit',50,'number','required min=1 max=100000')+'</div>'+field('提取码 · 可选，6–32 位字母或数字','pin','','password','autocomplete=new-password')+'<small>分享会向持有链接和提取码的人授予所选文件的读取权。请核对私有文件。</small>','创建'))+`<div class="stack">${links.map(v=>box(`<small>${kinds[v.type]} · ${v.revoked?'已撤销':v.expires<Date.now()?'已过期':date(v.expires)+' 到期'} · ${v.hits}/${v.limit} ${v.pin?'· 有提取码':''}</small><strong>${esc(v.title)}</strong>${row(b('copy:'+v.id,'复制链接')+b('logs:'+v.id,'访问记录')+(v.fields?b('responses:'+v.id,'导出表单'):'')+(v.type==='draw'?b('draw:'+v.id,'抽取一人'):'')+(!v.revoked?b('revoke:'+v.id,'撤销'):''))}`)).join('')}</div>`
 const f=submit(root,async(d,f)=>{
   const values={...d,days:+d.days,limit:+d.limit,max:+d.max,files:new FormData(f).getAll('files')}
   const r=await api('v3/links',values)
   await sharing(root,k)
   modal('已创建',field('链接','shareURL',urlFor('share/'+r.id),'text','readonly')+b('copy','复制链接','primary'))
   bind($('.sheetbody'),()=>copy(urlFor('share/'+r.id)))
 })
 const type=f.elements.type
 type.onchange=()=>{
   const o=$('#linkOptions')
   o.innerHTML=type.value==='share'?select('按目录选择','folder','',{'':'全部目录',...Object.fromEntries([...new Set(files.map(x=>x.folder).filter(Boolean))].map(k=>[k,k]))})+row(b('folder','选中此目录及子目录')+b('clear','清除选择'))+'<div class="vscroll stack">'+files.map((x,i)=>`<label><input name=files type=checkbox value="${x.id}" data-index="${i}" ${chosen.includes(x.id)?'checked':''}> ${esc((x.folder||'根目录')+' / '+x.name)} · ${size(x.bytes)} · ${esc(x.access)}</label>`).join('')+'</div><small id="selection"></small><label><input type=checkbox name=preview> 仅预览 · 无法防止另存或截图</label><label><input type=checkbox name=freePreview> 预览不计次（仅允许下载时生效，可能被另存）</label>':type.value==='short'?field('HTTPS 目标网址','url','','url','required'):type.value==='collect'?field('允许扩展名','ext','jpg,png,pdf,zip')+field('单文件上限 MB','max',20,'number','min=1 max=90 required'):type.value==='ranking'?'<small>分数由参与者自行填写，每个网络限一次。</small>':field(type.value==='poll'?'选项，每行一个':'自定义问题，每行一个','fields','','area')
   if(type.value==='share'){
     f.elements.folder.onchange=()=>$$('[name=files]',o).forEach(el=>{const folder=f.elements.folder.value,x=files[+el.dataset.index];el.parentNode.hidden=!!folder&&x.folder!==folder&&!x.folder?.startsWith(folder+'/')})
     o.onchange=()=>{
      f.elements.freePreview.disabled=f.elements.preview.checked
      const picked=$$('[name=files]:checked',o)
      $('#selection').textContent='已选 '+picked.length+' 个文件 · 含 '+picked.filter(e=>e.parentNode.hidden).length+' 个其他目录文件 · 私有 '+picked.filter(e=>files[+e.dataset.index].access==='private').length+' 个'
     }
     o.onchange()
   }else o.onchange=null
 }
 type.onchange()
 bind(root,async(a,key)=>{
   if(a==='folder'||a==='clear'){
    $$('[name=files]',root).forEach(el=>el.checked=a==='folder'&&!el.parentNode.hidden)
    $('#linkOptions').onchange();return
   }
   if(a==='copy')await copy(urlFor('share/'+key))
   if(a==='revoke'&&confirm('撤销后原链接立即失效，继续？')){await api('v3/links',{revoke:key});await sharing(root,k)}
   if(a==='logs')modal('访问记录',(await api('v3/log')).filter(x=>x.target===key).map(x=>'<p>'+esc([new Date(x.at).toLocaleString(),x.kind,x.info].join(' · '))+'</p>').join('')||'暂无记录')
   if(a==='responses')saveFile(JSON.stringify(await api('v3/responses/'+key),null,2),'responses.json')
   if(a==='draw'&&confirm('结果会保存，重复抽取返回同一结果。继续？'))modal('中奖者',esc((await api('v3/responses/'+key,{})).name))
 })
}
async function readFile(f){
 const r=await fetch(fileUrl(f.id),{cache:'no-store'})
 if(!r.ok)throw Error('文件不可用')
 return r.blob()
}
export async function archive(files){
 if(files.reduce((n,x)=>n+x.bytes,0)>120000000)throw Error('批量下载请控制在 120 MB 内')
 const entries=Object.create(null)
 for(const x of files){
   let path=[x.folder,x.name].filter(Boolean).join('/').replaceAll('\\','/').split('/').filter(x=>x&&x!=='.'&&x!=='..').join('/')
   if(entries[path])path=x.id+'/'+path
   entries[path]=new Uint8Array(await (await readFile(x)).arrayBuffer())
 }
 const {zipSync}=await import('./zip.js')
 blobDownload(new Blob([zipSync(entries,{level:0})]),'Drive.zip')
}
async function storage(root,{files,used,site}){
 const active=files.filter(x=>['private','public','attached','listed','code'].includes(x.access))
 const folders=new Map(),versions=new Map(),bytes=new Map()
 for(const x of active){
   const key=x.folder+'/'+x.name
   folders.set(x.folder,(folders.get(x.folder)||0)+x.bytes)
   if(!versions.has(key))versions.set(key,[])
   versions.get(key).push(x)
   if(!bytes.has(x.bytes))bytes.set(x.bytes,[])
   bytes.get(x.bytes).push(x)
 }
 const summary=x=>`<div class="spread"><span>${esc(x.folder)} / ${esc(x.name)}</span>${row('<small>'+size(x.bytes)+' · '+date(x.created)+'</small><a class="soft" href="'+fileUrl(x.id)+'" download>下载</a>'+(/\.(zip|txt|md|css|js|html?|json)$/i.test(x.name)?b('inspect:'+x.id,'查看'):''))}</div>`
 root.innerHTML=box(`<small>R2 · 站内保守上限</small><h2>${size(used)} / 9 GB</h2><progress value="${used}" max="9000000000"></progress><p>${used>=8e9?'容量紧张，请先检查大文件与回收站':used>=7e9?'接近预警线':'可用 '+size(9e9-used)} · 含临时文件及回收站</p>`+row(link('admin/files','我的云盘','soft')+link('admin/system','用量明细','soft')+b('dedup','同大小文件校验')+b('folder','上传文件夹'))+'<input type=file hidden webkitdirectory multiple id="folderFiles"><div id="dupes"></div>')+box('<h3>目录用量</h3>'+[...folders].sort((a,b)=>b[1]-a[1]).map(([name,n])=>'<div class="spread"><span>'+esc(name||'根目录')+'</span>'+size(n)+'</div>').join(''))+box('<h3>同名历史文件</h3>'+[...versions.values()].filter(a=>a.length>1).flat().map(summary).join(''))+box('<h3>文件 · 按体积降序</h3>'+active.sort((a,b)=>b.bytes-a.bytes).map(summary).join(''))
 const picker=$('#folderFiles'),out=$('#dupes')
 picker.onchange=async()=>{
  const {upload}=await import('./importer.js')
  try{
   for(const x of picker.files){out.textContent=x.webkitRelativePath;await upload(x,{folder:x.webkitRelativePath.split('/').slice(0,-1).join('/'),access:'private'})}
   await sharing(root,'storage')
  }catch(e){out.textContent=e.message}
 }
 bind(root,async(a,key)=>{
   if(a==='folder')picker.click()
   if(a==='dedup'){
    const groups=new Map()
    const candidates=[...bytes.values()].filter(a=>a.length>1).flat().filter(x=>x.bytes<=50000000)
    if(!confirm('将在本机读取 '+candidates.length+' 个候选文件，共 '+size(candidates.reduce((n,f)=>n+f.bytes,0))+'。跳过单个 50 MB 以上文件。继续？'))return
    for(const x of candidates){out.textContent='校验 '+x.name;const hash=await digest(await readFile(x));if(!groups.has(hash))groups.set(hash,[]);groups.get(hash).push(x)}
    out.innerHTML=[...groups.values()].filter(a=>a.length>1).map(a=>box(a.map(summary).join(''))).join('')||'未发现相同文件'
   }
   if(a==='inspect'){
     const x=files.find(f=>f.id===key)
     if(x.bytes>40000000)throw Error('在线查看支持 40 MB 内文件')
     const blob=await readFile(x)
     const {upload}=await import('./importer.js')
     if(/\.zip$/i.test(x.name)){
       const {unzipSync}=await import('./zip.js')
       let bytes=0,n=0
       const data=unzipSync(new Uint8Array(await blob.arrayBuffer()),{filter:f=>{
        bytes+=f.originalSize
        if(bytes>80000000||++n>1000)throw Error('展开体积或文件数量超限')
        return !/(^\/|\\|(^|\/)\.\.(\/|$)|\/$|__proto__)/.test(f.name)
       }})
       modal(x.name,form(Object.entries(data).map(([path,v],i)=>`<label><input type=checkbox name=idx value="${i}"> ${esc(path)} · ${size(v.length)}</label>`).join(''),'解压选中项到私有目录'))
       submit($('.sheetbody'),async(d,f)=>{
        for(const i of new FormData(f).getAll('idx')){
         const [path,v]=Object.entries(data)[i],p=path.split('/')
         await upload(new File([v],p.pop()),{folder:['解压',x.name,...p].join('/'),access:'private'})
        }
        sheet.close();await sharing(root,'storage')
       })
     }else{
       if(blob.size>2000000)throw Error('文本编辑限制 2 MB')
       modal(x.name,form(field('另存为私有副本，保留原件','text',await blob.text(),'area','rows=16'),'另存'))
       submit($('.sheetbody'),async d=>{await upload(new File([d.text],x.name),{folder:x.folder,access:'private'});sheet.close();await sharing(root,'storage')})
     }
   }
 })
}
