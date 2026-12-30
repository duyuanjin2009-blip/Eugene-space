import {api,esc,toast,link} from './ui.js'
const verdict=r=>r?'<b>'+esc(r.verdict)+'</b> · '+esc(r.reason):'暂无建议，可直接人工处理'
export function start(root){
 if(!root)return
 async function load(body){
  const d=await api('admin/review5',body)
  if(!root.isConnected)return
  const available=d.enabled&&d.ready&&d.used<d.limit
  root.innerHTML='<h2>AI 初审</h2><small>先筛查新评论、留言、投稿、注册昵称、友链理由和聊天举报，再由管理员决定。仅向已配置的模型提交处理过的文本，长文取前 5000 字，图片和附件请人工核对。</small>'+
    '<div class="flow"><label><input type="checkbox" name="reviewMode" '+(d.enabled?'checked':'')+'> 优先使用 AI</label><label>每日上限 <input type="number" name="reviewLimit" value="'+d.limit+'" min="1" max="1000"></label>'+
    '<button type="button" class="primary" data-review="save">保存</button><button type="button" class="soft" data-review="refresh">刷新</button></div>'+
    '<p>'+(d.ready?(d.enabled?'已启用':'已暂停'):link('admin/assistant','请先配置并启用管理员 AI'))+' · 今日已请求 '+d.used+' / '+d.limit+'</p>'+
    '<details><summary>待处理 · 最近 '+d.rows.length+' 条</summary>'+d.rows.map((r,i)=>{
      const [type,id]=r.id.split(':')
      const note=document.getElementById('note5-'+id)
      if(type==='board'&&note)note.innerHTML=verdict(r.result)
      return '<section class="stack box"><b>'+esc(r.kind)+'</b><span>'+esc(r.text)+'</span><div>'+verdict(r.result)+'</div><div class="flow">'+
        (available?'<button type="button" class="soft" data-review="run" data-i="'+i+'">'+(r.result?'重新初审':'立即初审')+'</button>':'')+
        (type==='board'?'<button type="button" class="soft" data-review="jump" data-i="'+i+'">查看原文</button>':link(({u33:'users',submit33:'users/posts',friendReq:'friendAdmin'})[type],'前往审核'))+'</div></section>'
    }).join('')+'</details>'
  if(body?.op==='run'||body?.op==='refresh')root.querySelector('details').open=true
  if(d.status)toast(d.status.verdict+' · '+d.status.reason)
  if(body?.op==='save')toast('审核设置已保存')
  root.onclick=async e=>{
   const b=e.target.closest('[data-review]')
   if(!b)return
   const op=b.dataset.review,id=d.rows[b.dataset.i]?.id
   if(op==='jump')return document.getElementById('note5-'+id.split(':')[1])?.scrollIntoView({block:'center'})
   b.disabled=true
   try{await load({op,id,enabled:root.querySelector('[name=reviewMode]').checked,limit:Number(root.querySelector('[name=reviewLimit]').value)})}
   catch(err){toast(err.message)}finally{b.disabled=false}
  }
 }
 return load().catch(()=>{root.textContent='初审队列暂不可用，可继续人工审核。'})
}
