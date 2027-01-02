;(()=>{
const launch=document.querySelector('#launch')
for(const node of document.querySelectorAll('[data-late63]'))node.media='all'
let loaded=false,done=false,visible=0,prev,finished,staticOnly=false
// Storage can be unavailable in private windows or full on older devices.
function storage(key){
 try{const s=window[key];s.setItem('esProbe','1');s.removeItem('esProbe');return s}catch{return {}}
}
const localStorage=storage('localStorage'),sessionStorage=storage('sessionStorage')
let reported=false,raf,backup
function record(result){
 if(reported)return
 reported=true
 const info={result,mode:staticOnly?'SVG':'Canvas',ms:Math.round(visible),hold:finished==null?0:Math.round(visible-finished),date:Date.now()}
 try{localStorage.introStats=JSON.stringify(info)}catch{}
 window.esIntro=info
 window.dispatchEvent(new CustomEvent('introResult63',{detail:info}))
 if(navigator.doNotTrack!=='1'&&!navigator.globalPrivacyControl&&localStorage.esPrivate!=='1'&&localStorage.es354Consent!=='no')fetch('/api/metrics',{method:'POST',keepalive:true,headers:{'X-Space':'1','Content-Type':'application/json'},body:JSON.stringify({item:'intro:'+result})}).catch(()=>{})
}
const setting=localStorage.introMode||'session',today=new Date().toDateString()
const replay=sessionStorage.replay;delete sessionStorage.replay
const front=window===parent&&location.pathname==="/"&&(!location.hash||/^#\/?home\/?$/.test(location.hash))
const light=localStorage.light63==='on'||(localStorage.light63!=='off'&&navigator.connection?.saveData)
document.documentElement.classList.toggle('light63',!!light)
const quick=!replay&&(light||((front||location.pathname!=="/")&&!localStorage.introMode)||window.parent!==window||localStorage.fastIntro==='1'||setting==='off'||(setting==='session'&&sessionStorage.esLaunched==='3')||(setting==='day'&&localStorage.lastIntro===today))
if(front&&quick)launch.classList.add('frontWait')
const speed=setting==='compact'?2:Number(localStorage.introSpeed)||1
// A fixed element follows the layout viewport. The visible rectangle may be
// much smaller and offset during browser zoom or a chrome/orientation change.
const viewport=window.visualViewport
let resizeFrame
function fit(){
 const width=viewport?.width||document.documentElement.clientWidth
 const height=viewport?.height||innerHeight
 if(!width||!height||done)return
 Object.assign(launch.style,{
   inset:'auto',left:(viewport?.offsetLeft||0)+'px',top:(viewport?.offsetTop||0)+'px',
   width:width+'px',height:height+'px'
 })
 const space=Math.max(16,height-116)
 launch.style.setProperty('--logo-height',space+'px')
 launch.style.setProperty('--logo-width',Math.floor(space*1080/456)+'px')
}
function resize(){
 cancelAnimationFrame(resizeFrame)
 resizeFrame=requestAnimationFrame(fit)
}
function watch(on){
 const method=on?'addEventListener':'removeEventListener'
 for(const name of ['resize','orientationchange','pageshow'])window[method](name,resize)
 for(const name of ['resize','scroll'])viewport?.[method](name,resize)
}
fit()
watch(true)
function exit(){
 if(done)return
 done=true
 watch(false)
 cancelAnimationFrame(resizeFrame)
 cancelAnimationFrame(raf)
 clearTimeout(backup)
 document.removeEventListener('visibilitychange',visibility)
 launch.classList.add('end')
 setTimeout(()=>{launch.remove();window.dispatchEvent(new Event('esIntroEnd'))},quick?100:520)
}
window.readyIntro=()=>{loaded=true;if(quick)exit()}
if(quick){
 launch.classList.add('short')
 // The public Worker has already rendered the article, so do not hide it behind an API request.
 if(!location.hash&&document.querySelector('.static516'))setTimeout(exit,light?100:850)
 else setTimeout(exit,9600)
 return
}
launch.insertAdjacentHTML('beforeend','<button type=button class="skipIntro">跳过</button>')
launch.querySelector('button').onclick=()=>{record('skipped');exit()}
addEventListener('pagehide',e=>{if(!e.persisted&&!done)record('interrupted')},{once:true})
let draw
try{
if(matchMedia('(prefers-reduced-motion: reduce)').matches)throw Error()
   const w=1080,h=456,d=Math.min(2,Math.max(1,Math.ceil(Math.min(900,innerWidth)*devicePixelRatio/1080))),canvas=(n)=>{let cv=document.createElement('canvas');cv.width=w*n;cv.height=h*n;return cv.getContext('2d')},c=canvas(d)
   const u='M0 29 V69 C0 89 11 101 31 101 C51 101 66 86 66 66 V29 M66 66 V100'
   const e='M3 63 H62 Q70 63 69 56 C67 39 54 27 35 27 C14 27 0 43 0 64 C0 85 15 101 37 101 C49 101 58 97 65 91'
   const shapes=[
   [0,0,'M63 0 H16 Q0 0 0 16 V84 Q0 100 16 100 H64 M1 49 H52'],
   [94,.29,u],
   [189,.53,'M71 64 C71 43.6 56 27 36 27 C15.5 27 0 43.6 0 64 C0 84.4 15.5 100 36 100 C56 100 71 84 71 64 M71 29 V99 C71 123 58 137 34 137 C21 137 11 133 5 128'],
   [288,.84,e],
   [386,1.10,'M0 29 V100 M0 62 C0 41 15 27 35 27 C55 27 66 39 66 59 V100'],
   [480,1.33,e],
   [619,1.68,'M0 86 V14 Q0 0 14 0 H33 C66 0 85 20 85 50 C85 80 66 100 33 100 H14 Q0 100 0 86'],
   [733,1.99,u]]
   const strokes=[]
   for(let [x,t,s] of shapes){
     let prefix=0
     for(let a of s.split('M').slice(1)){
       let el=document.createElementNS('http://www.w3.org/2000/svg','path')
       el.setAttribute('d','M'+a)
       let len=el.getTotalLength(),dur=len/485;if(!Number.isFinite(len)||len<=0)throw Error()
       strokes.push({x,t:t+prefix,p:new Path2D('M'+a),el,len,dur})
       prefix+=dur+.01
     }
   }
   const clip=x=>Math.max(0,Math.min(1,x)),smooth=x=>clip(x)**2*(3-2*clip(x))
   function render(t){
     c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,w*d,h*d);c.scale(d,d)
     c.translate(540,226);c.scale(1.092,1.092);c.translate(-418,-61)
     c.lineCap=c.lineJoin='round'
     function color(x){const fill=c.createLinearGradient(-x,0,807-x,60)
     fill.addColorStop(0,'#b4f4ff');fill.addColorStop(.46,'#76d7ff');fill.addColorStop(1,'#639eff');return fill}
     const tips=[]
     for(let {x,t:start,p,el,len,dur} of strokes){
       if(t<start)continue
       const q=(t-start)/dur,lead=clip(q+.055*Math.sin(Math.PI*clip(q)*2)),widen=smooth((t-start-.11)/.44)
       c.save();c.translate(x,0)
       c.setLineDash(lead===1?[]:[Math.max(.01,len*lead+0.1),len+5])
       c.strokeStyle=color(x);c.lineWidth=2.35+13.7*widen;c.stroke(p)
       if(lead<1){
         let a=el.getPointAtLength(len*lead)
         tips.push([x+a.x,a.y,1-smooth((lead-.86)/.14)])
       }
       c.restore()
     }
     function circle(x,y,r,color){c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()}
     function light(x,y,r,alpha){
       let grad=c.createRadialGradient(x,y,0,x,y,r)
       grad.addColorStop(0,'rgba(123,239,255,'+alpha+')');grad.addColorStop(.33,'rgba(79,211,255,'+alpha*.38+')');grad.addColorStop(1,'rgba(40,150,255,0)')
       circle(x,y,r,grad)
     }
     for(let [x,y,a] of tips){light(x,y,21,.6*a);circle(x,y,3.45*a,'#effdff')}
     let mark=clip((t-2.56)/.39)
     if(mark>0){
       const r=11.8*(1+2.6*(mark-1)**3+1.6*(mark-1)**2)
       const flash=Math.sin(mark*Math.PI)
       light(837,96,38,.46*flash)
       circle(837,96,r,'#63f0e1')
       c.globalAlpha=flash*.93;circle(837,96,r,'#ddfffb');c.globalAlpha=1
       const phase=clip((t-2.64)/.58)
       if(phase>0&&phase<1){
         c.strokeStyle='rgba(112,251,236,'+(.6*(1-phase)**2)+')';c.lineWidth=1.5;c.beginPath();c.arc(837,96,12+26*(1-(1-phase)**2),0,Math.PI*2);c.stroke()
       }
     }

}
draw=render
c.canvas.className='launch-logo'
c.canvas.setAttribute('aria-label','Eugene Du.')
draw(0)
c.canvas.addEventListener('contextlost',fallback,{once:true})
launch.prepend(c.canvas)
launch.querySelector('svg').style.display='none'
}catch{fallback()}
function fallback(){
 if(staticOnly||done)return
 staticOnly=true
 launch.querySelector('canvas')?.remove()
 launch.querySelector('svg').style.display=''
 launch.classList.add('still')
}
// A throttled browser can deliver fewer than one animation frame per second.
// Race the frame with a timer, keeping only one outstanding pair. Count
// foreground time only. The final hold starts AFTER drawing the entire logo.
function visibility(){
 cancelAnimationFrame(raf)
 clearTimeout(backup)
 prev=null
 if(!document.hidden)tick()
}
function tick(){
 cancelAnimationFrame(raf)
 clearTimeout(backup)
 if(done||document.hidden)return
 const now=performance.now()
 if(prev!=null)visible+=Math.max(0,now-prev)
 prev=now
 const elapsed=visible*Math.max(.5,Math.min(speed,2))
 if(finished==null){
  if(!staticOnly)try{draw(Math.min(3.22,elapsed/1000))}catch{fallback()}
  if(staticOnly||elapsed>=3220){
   finished=visible
   prev=performance.now()
  }
 }
 if(finished!=null&&visible-finished>=(staticOnly?450:setting==='compact'?250:800)){
  if(loaded||visible>=9600){
   try{sessionStorage.esLaunched='3';localStorage.lastIntro=today}catch{}
   record(!loaded?'timeout':staticOnly?'static':'complete')
   return exit()
  }
 }
 if(finished==null)raf=requestAnimationFrame(tick)
 backup=setTimeout(tick,finished==null?80:40)
}
document.addEventListener('visibilitychange',visibility)
visibility()
})()
