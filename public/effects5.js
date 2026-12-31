// Decorative layers never receive pointer events or change the active theme.
const glyph={
 star:'<path fill="currentColor" d="M12 0Q13 11 23 12Q13 13 12 24Q11 13 1 12Q11 11 12 0"/>',
 heart:'<path fill="currentColor" d="M12 22Q-2 13 2 6Q6 0 12 7Q18 0 22 6Q26 13 12 22"/>',
 leaf:'<path fill="currentColor" d="M2 21Q0 5 21 2Q22 22 2 21"/><path stroke="#fff9" d="M2 21L17 7"/>',
 petal:'<path fill="currentColor" d="M7 2Q0 12 12 22Q24 12 17 2L12 5Z"/>',
 snow:Array.from({length:6},(_,i)=>'<path transform="rotate('+i*60+' 12 12)" stroke="currentColor" stroke-width="1.5" fill="none" d="M12 12V1M8 4L12 8L16 4"/>').join(''),
 lamp:'<path stroke="#ffb531" d="M12 0V4M12 17V24M10 19V23M14 19V23"/><ellipse cx="12" cy="10" rx="10" ry="7.8" fill="#af2028"/><ellipse cx="12" cy="9.6" rx="9" ry="6.9" fill="#f53823"/><ellipse cx="12" cy="9.6" rx="5.7" ry="7" fill="#ff5730" stroke="#ffac48" stroke-width=".55"/><ellipse cx="12" cy="10" rx="2" ry="7" fill="#ff9439"/><path fill="#fff2a0" d="M12 6L15 10L12 14L9 10Z"/><path stroke="#ffcd67" stroke-linecap="round" stroke-width="2.2" d="M8 2.5H16M8 17.5H16M12 19V21"/>',
 plum:'<g fill="currentColor">'+Array.from({length:5},(_,i)=>'<ellipse cx="12" cy="6.6" rx="4.3" ry="5.8" transform="rotate('+i*72+' 12 12)"/>').join('')+'</g><circle cx="12" cy="12" r="3.6" fill="#ffdd76"/><circle cx="11" cy="11" r="1.4" fill="white"/>',
 ribbon:'<path d="M5 0C3 11 23 3 15 14Q10 21 19 22" stroke="currentColor" stroke-width="3" fill="none"/>',
 cloud:'<path d="M8 17C0 18 1 9 6 10C7 2 18 2 18 10C25 8 26 18 17 17Z" fill="currentColor"/><path d="M8 13C15 14 10 9 11 10" stroke="white" fill="none"/>',
 rice:'<path d="M3 17Q12 -9 21 17Q22 24 3 21Z" fill="#fdf0bb"/><path d="M2 11Q6 12 21 20L19 22H4Z" fill="#86bb66"/><path d="M22 11Q15 15 3 21L19 22Z" fill="#289966"/><path stroke="#ffcb64" d="M3 17L21 16M12 14V23"/>',
 tree:'<path fill="#2d9f72" d="M12 1L3 14H6L1 21H23L18 14H21Z"/><path fill="#ffe58e" d="M12 0L13 3H17L14 5L15 9L12 7L9 9L10 5L7 3H11Z"/><circle cx="9" cy="13" r="1.6" fill="#ff7865"/><circle cx="15" cy="17" r="1.5" fill="#ffe58e"/>',
 gift:'<rect x="3" y="10" width="18" height="12" rx="2.4" fill="#b63338"/><rect x="3" y="10" width="18" height="10" rx="2" fill="#fb5241"/><rect x="1" y="7" width="22" height="5" rx="1.5" fill="#ff8066"/><path stroke="#ffd562" stroke-width="3" d="M12 7V22"/><path d="M12 7Q1 7 5 2Q8 -1 12 7Q16 -1 19 2Q23 7 12 7Z" stroke="#ffe899" stroke-width="1.7" fill="#ef9b36"/>',
 moon:'<path fill="currentColor" d="M16 1A11 11 0 1 0 23 16A10 10 0 0 1 16 1"/>',
 dot:'<circle cx="12" cy="12" r="5" fill="currentColor"/>'
}
const motifs={
 dragon:['rice','#67c899','#fcd876'],christmas:['tree','#f59272','#d7eafc'],
 spring:['petal','#fc98b9','#ffceda'],summer:['dot','#f0fd85','#58eece'],autumn:['leaf','#f78637','#ffca51'],
 moon:['moon','#ffc671','#fff0ab'],lantern:['lamp','#fe8b4c','#ffdc84'],winter:['snow','#80bfff','#deefff'],
 heart:['heart','#ff7b9f','#ffbbca'],stars:['star','#a19dfd','#65cfff'],newyear:['lamp','#ffbf43','#ff8750'],fireworks:['lamp','#ffb734','#ffe1a8']
}
export function automatic(now=new Date()){
 const day=now.getDate(),month=now.getMonth()+1
 if(month===1&&day===1||month===12&&day===31)return 'fireworks'
 try{
   const parts=new Intl.DateTimeFormat('en-u-ca-chinese',{month:'numeric',day:'numeric'}).formatToParts(now)
   const lunar=k=>Number(parts.find(p=>p.type===k)?.value)
   const m=lunar('month'),d=lunar('day')
   if(m===1&&d<=14)return 'newyear'
   if(m===1&&d===15)return 'lantern'
   if(m===5&&d===5)return 'dragon'
   if(m===7&&d===7)return 'heart'
   if(m===8&&d===15)return 'moon'
 }catch{}
 if(month===12&&[24,25].includes(day))return 'christmas'
 if(month===2&&day===14)return 'heart'
 if(month===4&&day<=7)return 'spring'
 if(month===10&&day<=7)return 'autumn'
 return month===12||month<=2?'winter':month<=5?'spring':month<=8?'summer':'autumn'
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
 if(tap==='halo'||tap==='prism'){
   for(let i=0;i<(tap==='halo'?2:12);i++){
    const p=document.createElement('i'),a=i*Math.PI/6
    p.style.cssText='position:absolute;'+(tap==='halo'?'inset:-16px;border:2px solid #39daca;border-radius:50%':'width:4px;height:9px;border-radius:2px;background:hsl('+i*30+' 80% 66%)')
    aura.append(p)
    p.animate([{transform:'scale(.2)'},{transform:tap==='halo'?'scale('+(1.5+i)+')':'translate('+Math.cos(a)*42+'px,'+Math.sin(a)*42+'px) rotate('+i*70+'deg)',opacity:0}],{duration:510,fill:'forwards'})
   }
 }else if(tap==='wave'){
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
const scenes={
 spring:['petal','plum','petal','leaf','star'],summer:['dot','star','dot','leaf','dot'],
 autumn:['leaf','leaf','star','ribbon'],winter:['snow','dot','snow','star'],
 moon:['moon','star','cloud','plum','star'],newyear:['lamp','star','plum','dot','ribbon'],
 fireworks:['lamp','star','ribbon','dot','star'],lantern:['lamp','dot','star','moon'],
 heart:['heart','star','petal','heart'],stars:['star','dot','moon','star'],
 dragon:['rice','leaf','dot','ribbon'],christmas:['tree','snow','star','gift','dot']
}
const wishes={
 fireworks:['新年快乐！愿你想做的事，都有好开头。','接住了第一束烟花，许个愿吧！'],
 newyear:['小河马送你一盏灯，祝你新春顺意。','接福啦！新的一年，常有好事发生。'],
 moon:['捡到一枚小月亮，愿你常和喜欢的人团聚。'],heart:['喜欢的事，今天就去做吧。'],
 lantern:['愿你抬头见灯，回头见人。'],dragon:['端午安康！送你一只带着竹叶香的小粽子。'],
 christmas:['圣诞快乐！礼盒里装着一场小雪。'],spring:['春天捎来一封花信，祝你今天有好消息。'],
 summer:['你捉到了一只萤火虫！'],autumn:['这一片叶子，送给正在努力的你。'],
 winter:['小河马送来了一杯热可可。'],stars:['你接住了一颗星星。']
}
const pick=list=>list[Math.floor(Math.random()*list.length)]
let timer,egg,config,dayKey
const allowed=()=>!document.hidden&&!reduce.matches&&localStorage.still40!=='yes'&&
 window.parent===window&&['home','blog','works','games','videos','journal5','photos','friends','about','music','links'].includes(document.body.dataset.page)&&
 !document.querySelector('dialog[open],#launch,.newsLayer,[contenteditable]:focus,input:focus,textarea:focus,.maxgame')
function removeEgg(){
 if(egg){egg.remove();egg=null}
}
function drop(kind){
 if(!allowed()||egg)return
 const b=document.createElement('button')
 const right=Math.random()<.5
 b.className='gift513';b.type='button';b.ariaLabel='打开节日彩蛋'
 b.style[right?'right':'left']=(innerWidth<600?right?10:24:18+Math.random()*innerWidth*.11)+'px'
 b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">'+glyph.gift+'</svg>'
 document.body.append(b);egg=b
 const end=innerHeight*(.23+Math.random()*.29)
 const fall=b.animate([{transform:'translateY(-60px) rotate(-14deg)',opacity:0},{opacity:1,offset:.1},
  {transform:'translateY('+end+'px) rotate(7deg)',opacity:1,offset:.49},
  {transform:'translateY('+(end-9)+'px) rotate(-6deg)',opacity:1,offset:.91},
  {transform:'translateY('+(end+16)+'px) scale(.6)',opacity:0}],{duration:10500,fill:'both',easing:'ease-in-out'})
 const pause=()=>fall.pause()
 const resume=()=>{if(!b.matches(':hover,:focus-visible'))fall.play()}
 b.onfocus=pause;b.onpointerenter=e=>{if(e.pointerType!=='touch')pause()}
 b.onblur=b.onpointerleave=resume
 fall.onfinish=()=>{if(egg===b)removeEgg()}
 b.onclick=e=>{
   if(!allowed())return removeEgg()
   const rect=b.getBoundingClientRect()
   removeEgg()
   const note=document.createElement('div')
   note.className='wish513';note.role='status'
   note.textContent=pick(wishes[kind]);document.body.append(note)
   setTimeout(()=>note.remove(),3600)
   for(let j=0;j<13;j++){
     const spark=particle(j%3?'star':'heart',9+j%4,['#ffc44e','#f98182','#4dc7ac'][j%3])
     spark.className='spark513';spark.style.position='fixed';spark.style.left=rect.left+16+'px';spark.style.top=rect.top+16+'px'
     document.body.append(spark)
     const angle=Math.PI*2*j/13,r=40+Math.random()*65
     spark.animate([{opacity:1},{opacity:0,transform:'translate('+Math.cos(angle)*r+'px,'+(Math.sin(angle)*r+20)+'px) rotate(120deg)'}],{duration:850,easing:'ease-out'}).onfinish=()=>spark.remove()
   }
 }
}
function schedule(kind,first=true){
 const period=config.giftRate==='often'?28:config.giftRate==='rare'?150:70
 timer=setTimeout(()=>{drop(kind);schedule(kind,false)},first?11000+Math.random()*12000:period*(.65+Math.random()*.85)*1000)
}
function renew(){
 if(config&&dayKey!==new Date().toDateString())effects(config)
}
setInterval(renew,60000)
document.addEventListener('visibilitychange',()=>{if(document.hidden)removeEgg();else renew()})
window.addEventListener('hashchange',()=>{removeEgg();document.querySelector('.wish513')?.remove()})
reduce.addEventListener('change',()=>{if(config)effects(config)})
export function effects(c){
 config=c;dayKey=new Date().toDateString()
 clearTimeout(timer);removeEgg()
 document.querySelector('.wish513')?.remove()
 document.getElementById('holiday')?.remove()
 tap=c.tapStyle&&c.tapStyle!=='off'?c.tapStyle:null
 const kind=!c.holiday||c.holiday==='auto'?automatic():c.holiday
 document.body.dataset.season5=kind||'off'
 if(!c.motion||localStorage.still40==='yes'||reduce.matches||!Object.hasOwn(motifs,kind))return
 if(c.giftRate!=='off')schedule(kind)
 const [,a,b]=motifs[kind],layer=document.createElement('div')
 layer.id='holiday';layer.ariaHidden='true';layer.dataset.season=kind
 document.body.append(layer)
 const up=['lantern','summer','heart'].includes(kind)
 const n=(innerWidth<680?14:28)*({light:.55,rich:1.6}[c.seasonPower]||1)
 for(let i=0;i<n;i++){
   const sequence=scenes[kind],shape=sequence[i%sequence.length]
   const special=['lamp','rice','moon','tree','gift','cloud'].includes(shape)
   const shade=kind==='spring'&&shape==='leaf'?'#62b68b':i%2?a:b
   const p=particle(shape,special?(innerWidth<680?25:32):7+Math.random()*10,shade)
   p.style.left=(i+Math.random())/n*100+'%'
   p.style.opacity=special?'.76':'.5'
   layer.append(p)
   const duration=12500+Math.random()*13600
   const frames=[{transform:'translate3d(0,-5vh,0) rotate(-12deg)'},{transform:'translate3d(4vw,48vh,0) rotate('+(special?12:150)+'deg)'},{transform:'translate3d(-1vw,108vh,0) rotate('+(special?-8:310)+'deg)'}]
   p.dataset.shape=shape
   p.animate(up?frames.reverse():frames,{duration,delay:-(i*.618+Math.random()*.16)%1*duration,iterations:Infinity})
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
