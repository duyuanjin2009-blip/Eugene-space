// Observations come from the isolated preview and are only displayed as text.
export function probe() {
 const send=(kind,value)=>parent.postMessage({studioSignal:kind,value:String(value).slice(0,750)},'*')
 for(const level of ['log','warn','error']){
   const original=console[level].bind(console)
   console[level]=(...args)=>{original(...args);send(level,args.map(x=>typeof x==='string'?x:JSON.stringify(x)).join(' '))}
 }
 addEventListener('error',e=>send('error',e.message||'资源加载失败 · '+e.target?.tagName),true)
 addEventListener('unhandledrejection',e=>send('error',e.reason))
 addEventListener('load',()=>setTimeout(()=>{
   const issues=[]
   const w=innerWidth,h=innerHeight
   if(document.documentElement.scrollWidth>w+2)issues.push('横向溢出')
   const controls=Array.from(document.querySelectorAll('button,a[href],input,select,textarea,[role=button]')).slice(0,100)
   const rects=controls.map(el=>el.getBoundingClientRect()).filter(r=>r.width&&r.height)
   let overlap=false
   for(const [i,r] of rects.entries()){
     if(rects.slice(i+1).some(t=>Math.min(t.right,r.right)-Math.max(t.left,r.left)>4&&Math.min(t.bottom,r.bottom)-Math.max(t.top,r.top)>4))overlap=true
   }
   if(overlap)issues.push('控件可能重叠')
   if(rects.some(r=>r.left< -2||r.right>w+2))issues.push('控件超出屏幕')
   if([...document.images].some(x=>x.complete&&!x.naturalWidth))issues.push('图片加载失败')
   if([...document.querySelectorAll('canvas')].some(x=>!x.width||!x.height||!x.clientWidth))issues.push('画布尺寸异常')
   send('check',w+' × '+h+' · '+(issues.join('、')||'未发现明显布局问题'))
 },400))
}
export function setupViewport(root,out,term,refresh){
 const stage=root.querySelector('.stage3')
 const selector=root.querySelector('[name=viewport3]')
 let rotate=false,actual=false
 function layout(){
  const f=out.querySelector('iframe')
  if(!f)return
  if(!selector.value){
   out.style.cssText='';f.style.cssText='';return
  }
  let [w,h]=selector.value.split('x').map(Number)
  if(rotate)[w,h]=[h,w]
  const scale=actual?1:Math.min(1,Math.max(1,stage.clientWidth)/w,innerHeight*.67/h)
  out.style.cssText='width:'+Math.floor(w*scale)+'px;height:'+Math.floor(h*scale)+'px;margin:auto;overflow:hidden'
  f.style.cssText='width:'+w+'px;height:'+h+'px;transform:scale('+scale+');transform-origin:top left'
 }
 const observer=new ResizeObserver(layout)
 observer.observe(stage)
 const receive=e=>{
  if(e.source!==out.querySelector('iframe')?.contentWindow||!['log','warn','error','check'].includes(e.data?.studioSignal))return
  term.textContent=(term.textContent+'\n'+e.data.studioSignal+' › '+String(e.data.value).slice(0,750)).slice(-4000)
 }
 addEventListener('message',receive)
 addEventListener('hashchange',()=>{observer.disconnect();removeEventListener('message',receive)},{once:true})
 selector.onchange=()=>refresh()
 return {layout,rotate(){if(!selector.value)selector.value='390x844';rotate=!rotate;refresh()},zoom(button){actual=!actual;button.textContent=actual?'适应窗口':'原尺寸';layout()}}
}
