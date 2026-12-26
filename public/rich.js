import {probe} from './preview3.js'
import {$,$$,esc,copy,blobDownload,toast,modal} from './ui.js'
let renderer
export function frame(el,html){
 const f=document.createElement('iframe')
 f.title='隔离预览'
 f.className='sandbox3'
 f.setAttribute('sandbox','allow-scripts')
 f.referrerPolicy='no-referrer'
 f.srcdoc=`<!doctype html><meta charset=utf-8><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data:; form-action 'none'; base-uri 'none'"><script>(${probe.toString()})()</script>`+html
 el.replaceChildren(f)
 return f
}
export async function markdown(root,text){
 if(!root)return
 root.textContent=text
 const id=crypto.randomUUID()
 root.dataset.job=id
 if(!$('#richCSS')){
  const l=document.createElement('link'); l.rel='stylesheet';l.href='/vendor/rich.css';l.id='richCSS';document.head.append(l)
 }
 try{
  const {marked,clean,hl,math}=await import('./vendor/rich.js')
  if(root.dataset.job!==id)return
  root.classList.add('rich')
  const parsed=marked.parse(String(text).slice(0,160000),{breaks:true})
  root.innerHTML=clean.sanitize(parsed,{ALLOWED_TAGS:'h1 h2 h3 h4 h5 h6 p strong em b i del u br hr a img ul ol li pre code blockquote table thead tbody th td tr details summary input'.split(' '),ALLOWED_ATTR:['href','alt','src','class','title','checked','disabled','type'],ALLOW_DATA_ATTR:false,FORBID_ATTR:['id','name','style'],RETURN_DOM_FRAGMENT:false})
  for(const el of $$('*',root)){
   if(el.tagName!=='CODE')el.removeAttribute('class')
   if(el.tagName==='INPUT'){el.type='checkbox';el.disabled=true}
   if(el.tagName==='A'){el.target='_blank';el.rel='noopener noreferrer';if(!/^https?:|^#/i.test(el.getAttribute('href')||''))el.removeAttribute('href')}
   if(el.tagName==='IMG'){el.loading='lazy';el.referrerPolicy='no-referrer';if(!/^(https:|data:image\/(?:jpeg|png|gif|webp);)/i.test(el.src))el.remove()}
   if(el.tagName==='TABLE'){const div=document.createElement('div');div.className='wide3';el.replaceWith(div);div.append(el)}
  }
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT),nodes=[]
  while(walker.nextNode())if(!walker.currentNode.parentElement.closest('code,pre')&&walker.currentNode.data.includes('$'))nodes.push(walker.currentNode)
  for(const node of nodes.slice(0,100)){
    const pieces=node.data.split(/(\$\$[^$]{1,2000}\$\$|\$[^$\n]{1,500}\$)/)
    node.replaceWith(...pieces.map((s,i)=>{if(!(i%2))return s;const el=document.createElement('span');math.render(s.replace(/^\$+|\$+$/g,''),el,{throwOnError:false,trust:false,displayMode:s.startsWith('$$'),maxSize:10,maxExpand:100});return el}))
  }
  for (const code of $$('pre code',root)){
    const src=code.textContent,lang=/language-([\w+-]+)/.exec(code.className)?.[1]||'txt',pre=code.parentElement
    code.className='hljs'
    if(hl.getLanguage(lang)&&src.length<60000)code.innerHTML=hl.highlight(src,{language:lang,ignoreIllegals:true}).value
    const bar=document.createElement('div');bar.className='flow codebar';bar.textContent=lang;pre.prepend(bar)
    function button(label,action){const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=action;bar.append(b)}
    button('复制',()=>copy(src));button('下载',()=>blobDownload(new Blob([src]),'snippet.'+lang))
    if(lang==='html')button('预览',()=>{modal('隔离预览','<div id="isolated"></div>');frame($('#isolated'),src)})
    if(lang==='mermaid'&&src.length<8000){
      button('查看图表',async()=>{
       try{
        if(/%%|^\s*---|click\s/i.test(src))throw Error('不支持图表指令')
        if(!renderer){renderer=(await import('./vendor/graph.js')).default;renderer.initialize({startOnLoad:false,securityLevel:'strict',htmlLabels:false,suppressErrorRendering:true})}
        const {svg}=await renderer.render('graph'+crypto.randomUUID().replaceAll('-',''),src)
        const img=new Image();img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);img.alt='Mermaid';pre.after(img)
       }catch{toast('无法渲染图表，请检查语法')}
      })
    }
  }
 }catch{if(root.dataset.job===id)root.textContent=text}
}
