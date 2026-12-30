// Decorative layers never receive pointer events or change the active theme.
const glyph={
 star:'<path fill="currentColor" d="M12 0Q13 11 23 12Q13 13 12 24Q11 13 1 12Q11 11 12 0"/>',
 heart:'<path fill="currentColor" d="M12 22Q-2 13 2 6Q6 0 12 7Q18 0 22 6Q26 13 12 22"/>',
 leaf:'<path fill="currentColor" d="M2 21Q0 5 21 2Q22 22 2 21"/><path stroke="#fff9" d="M2 21L17 7"/>',
 petal:'<path fill="currentColor" d="M7 2Q0 12 12 22Q24 12 17 2L12 5Z"/>',
 snow:Array.from({length:6},(_,i)=>'<path transform="rotate('+i*60+' 12 12)" stroke="currentColor" stroke-width="1.5" fill="none" d="M12 12V1M8 4L12 8L16 4"/>').join(''),
 lamp:'<ellipse cx="12" cy="10" rx="9" ry="7.6" fill="#ea3d30"/><ellipse cx="12" cy="10" rx="4.6" ry="7.6" fill="#ff7742" stroke="#fbc354"/><path stroke="#ffcd67" stroke-width="2" d="M8 2.5H16M8 17.5H16M12 18V24"/>',
 moon:'<path fill="currentColor" d="M16 1A11 11 0 1 0 23 16A10 10 0 0 1 16 1"/>',
 dot:'<circle cx="12" cy="12" r="5" fill="currentColor"/>'
}
const motifs={
 spring:['petal','#fc98b9','#ffceda'],summer:['dot','#f0fd85','#58eece'],autumn:['leaf','#f78637','#ffca51'],
 moon:['moon','#ffc671','#fff0ab'],lantern:['lamp','#fe8b4c','#ffdc84'],winter:['snow','#80bfff','#deefff'],
 heart:['heart','#ff7b9f','#ffbbca'],stars:['star','#a19dfd','#65cfff'],newyear:['lamp','#ffbf43','#ff8750'],fireworks:['star','#ff9671','#a899ff']
}
function automatic(){
 const now=new Date(),day=now.getDate(),month=now.getMonth()+1
 if(month===1&&day===1||month===12&&day===31)return 'fireworks'
 try{
   const parts=new Intl.DateTimeFormat('en-u-ca-chinese',{month:'numeric',day:'numeric'}).formatToParts(now)
   const lunar=k=>Number(parts.find(p=>p.type===k)?.value)
   const m=lunar('month'),d=lunar('day')
   if(m===1&&d<=14)return 'newyear'
   if(m===1&&d===15)return 'lantern'
   if(m===7&&d===7)return 'heart'
   if(m===8&&d===15)return 'moon'
 }catch{}
 if(month===12&&[24,25].includes(day))return 'winter'
 if(month===4&&day<=7)return 'spring'
 if(month===10&&day<=7)return 'autumn'
 return 'off'
}
let tap,prev=0
const reduce=matchMedia('(prefers-reduced-motion:reduce)')
function particle(shape,size,color){
 const node=document.createElement('span')
 node.style.cssText='position:absolute;width:'+size+'px;height:'+size+'px;color:'+color+';pointer-events:none'
 node.innerHTML='<svg width="100%" height="100%" viewBox="0 0 24 24">'+glyph[shape]+'</svg>'
 return node
}
document.addEventListener('click',e=>{
 if(!tap||reduce.matches||localStorage.still40==='yes'||!e.detail||performance.now()-prev<95||
 e.target.closest('input,textarea,select,[contenteditable],video,iframe,canvas')||document.body.dataset.page==='play')return
 prev=performance.now()
 const aura=document.createElement('div')
 aura.ariaHidden='true'
 aura.style.cssText='position:fixed;pointer-events:none;z-index:10001;left:'+e.clientX+'px;top:'+e.clientY+'px;width:0;height:0'
 document.body.append(aura)
 if(tap==='wave'){
   const wave=document.createElement('span')
   wave.style.cssText='position:absolute;inset:-20px;border-radius:50%;border:2px solid var(--accent,#36c8af)'
   aura.append(wave);wave.animate([{transform:'scale(.25)'},{transform:'scale(1.6)',opacity:0}],500)
 }else for(let i=0;i<8;i++){
   const a=i*Math.PI/4+prev/1000,r=20+Math.random()*22
   const p=particle(tap==='flower'?'petal':tap==='heart'?'heart':'star',6+Math.random()*7,tap==='spark'?['#ffbd54','#56c6e8','#a794ff'][i%3]:i%2?'#ff83a6':'#ffb6a8')
   aura.append(p)
   p.animate([{transform:'translate(-50%,-50%)'},{transform:'translate('+Math.cos(a)*r+'px,'+(Math.sin(a)*r-8)+'px) rotate(66deg) scale(.36)',opacity:0}],{duration:560,easing:'ease-out',fill:'forwards'})
 }
 setTimeout(()=>aura.remove(),590)
},true)
export function effects(c){
 document.getElementById('holiday')?.remove()
 tap=c.tapStyle&&c.tapStyle!=='off'?c.tapStyle:null
 const kind=c.holiday==='auto'?automatic():c.holiday
 document.body.dataset.season5=kind||'off'
 if(!c.motion||localStorage.still40==='yes'||reduce.matches||!Object.hasOwn(motifs,kind))return
 const [shape,a,b]=motifs[kind],layer=document.createElement('div')
 layer.id='holiday';layer.ariaHidden='true';layer.dataset.season=kind
 document.body.append(layer)
 const up=['lantern','summer','heart'].includes(kind)
 const n=(innerWidth<680?14:28)*({light:.55,rich:1.6}[c.seasonPower]||1)
 for(let i=0;i<n;i++){
   const bright=['moon','lamp'].includes(shape),special=bright&&i%5===0
   const p=particle(bright&&!special?'star':shape,special?25:7+Math.random()*10,i%2?a:b)
   p.style.left=(i+Math.random())/n*100+'%'
   p.style.opacity=special?'.76':'.5'
   layer.append(p)
   const duration=12500+Math.random()*13600
   const frames=[{transform:'translate3d(0,-5vh,0) rotate(-12deg)'},{transform:'translate3d(4vw,48vh,0) rotate('+(special?12:150)+'deg)'},{transform:'translate3d(-1vw,108vh,0) rotate('+(special?-8:310)+'deg)'}]
   p.animate(up?frames.reverse():frames,{duration,delay:-Math.random()*duration,iterations:Infinity})
 }
 if(['newyear','fireworks'].includes(kind)){
   for(let j=0;j<(c.seasonPower==='light'?1:3);j++){
     for(let i=0;i<16;i++){
       const p=particle('dot',7,[a,b,'#ffda74','#ff8cb5'][i%4])
       p.style.left=[19,80,56][j]+'%';p.style.top=[22,36,15][j]+'%';layer.append(p)
       const angle=i*Math.PI/8,r=i%2?5:10
       const end='translate('+Math.cos(angle)*r+'vmin,'+Math.sin(angle)*r+'vmin)'
       p.animate([{opacity:0},{opacity:.95,offset:.03},{transform:end,opacity:.6,offset:.16},{transform:end+' translateY(3vmin)',opacity:0,offset:.25},{opacity:0}],{duration:8500,delay:-j*2900,iterations:Infinity})
     }
   }
 }
}
