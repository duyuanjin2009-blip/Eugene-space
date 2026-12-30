import {S,esc} from './ui.js'
export function deviceClock(c,width=window.innerWidth){
  const mode=width<761?c.clockPhone:width<1060?c.clockTablet:c.clockPC
  return mode?{...c,clock:mode==='off'?'off':c.clock==='off'?'dial':c.clock,clockCount:Number(mode)||1}:c
}
export function clocks(container,c){
  const count=Math.max(1,Math.min(3,+c.clockCount||(c.clock?1:2)))
  const dial=(c.clock||'dial')==='dial'
  const zone=c.zoneCustom||'Europe/London'
  const spec=count===1?[c.zone==='device'?0:c.zone==='custom'?2:1]:Array.from({length:count},(_,i)=>i)
  const children=spec.map(k=>{
    const opt={timeZone:[undefined,c.serverZone||'Asia/Shanghai',zone][k]}
    const fmt=options=>new Intl.DateTimeFormat('zh-CN',{...opt,...options})
    let clock
    try{clock=fmt({hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'})}
    catch{opt.timeZone='UTC';clock=fmt({hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'})}
    const title=['本地时间','服务器 · '+(opt.timeZone==='Asia/Shanghai'?'北京':opt.timeZone||'UTC'),c.zoneName||opt.timeZone][k]
    const date=fmt({month:'numeric',day:'numeric',weekday:'short'})
    const label=fmt({hour:'2-digit',minute:'2-digit',second:c.seconds===false?undefined:'2-digit',hour12:!!c.hour12})
    const el=document.createElement('div')
    el.className='clock40 '+(dial?'face40':c.clock)
    el.dataset.design=c.dialStyle||'regular'
    const ring=Array.from({length:60},(_,j)=>'<path transform="rotate('+6*j+' 50 50)" stroke="currentColor" stroke-width="'+(j%5?0.65:1.65)+'" opacity="'+(j%5?.42:.9)+'" d="M50 4v'+(j%5?2:5)+'"/>').join('')
    const digits=Array.from({length:12},(_,j)=>'<text x="'+(50+33*Math.sin(j*Math.PI/6))+'" y="'+(53-33*Math.cos(j*Math.PI/6))+'">'+(c.dialStyle==='roman'?['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'][j]:c.dialStyle==='simple'&&j%3?'':j||12)+'</text>').join('')
    el.innerHTML=(dial?'<svg viewBox="0 0 100 100" class="dialface" aria-hidden="true">'+ring+digits+'<path stroke="currentColor" stroke-width="4" d="M50 54V29"/><path stroke="currentColor" stroke-width="2.7" d="M50 56V16"/><path d="M50 59V10" stroke="var(--clock-hand,#fb6347)" stroke-width="1.45" opacity="'+(c.seconds===false?0:1)+'"/><circle fill="var(--clock-hand,#fb6347)" cx="50" cy="50" r="2.8"/></svg>':'')+'<time></time>'+(dial||count>1?'<small>'+esc(title)+'</small>':'')+'<small></small>'
    if(/^#[a-f0-9]{6}$/i.test(c.hand))el.style.setProperty('--clock-hand',c.hand)
    container.append(el)
    const hands=[...el.querySelectorAll('path')].slice(-3),t=el.querySelector('time')
    if(dial&&c.digital===false)t.hidden=true
    return ()=>{
      const now=Date.now()+(k?S.clockOffset||0:0)
      const txt=label.format(now)
      if(t.textContent!==txt){t.textContent=txt;el.title=title+' '+txt+' '+date.format(now);if(c.date)el.lastChild.textContent=date.format(now)}
      const local=clock.format(now)
      if(c.dialTone==='cycle'){
        const t=local.slice(0,5),a=c.dialLight||'07:00',b=c.dialDark||'19:00'
        const day=a<b?t>=a&&t<b:t>=a||t<b
        const tone=day?'day':'dark'
        if(el.dataset.tone!==tone)el.dataset.tone=tone
      }else if(!el.dataset.tone)el.dataset.tone=c.dialTone||'inherit'
      if(dial){
        const [h,m,s]=local.split(':').map(Number)
        const angles=[h*30+m/2+s/120,m*6+s/10,(s+(c.step5?0:now%1000/1000))*6]
        hands.forEach((v,i)=>v.setAttribute('transform','rotate('+angles[i]+' 50 50)'))
      }
    }
  })
  container.style.setProperty('--diam',Math.min(144,Math.max(60,+c.diameter|| (count===1?112:count===2?94:82)))+'px')
  container.dataset.count=count
  const tick=()=>{if(!document.hidden)children.forEach(f=>f())}
  const timer=setInterval(tick,dial&&c.seconds!==false&&!matchMedia('(prefers-reduced-motion:reduce)').matches?125:1000)
  tick()
  let active=true
  async function sync(){
    if(document.hidden||!spec.some(k=>k))return
    const start=performance.now(),before=Date.now()
    try{const r=await fetch('/api/next/time',{cache:'no-store'}),v=await r.json(),delay=performance.now()-start
      if(!active)return
      if(!r.ok||!Number.isFinite(v.now)||delay>=5000)throw Error()
      S.clockOffset=Math.round(v.now-before-delay/2)
      S.synced5=performance.now()
      container.querySelector('.sync5')?.remove()
    }catch{
      if(!active)return
      if(!container.querySelector('.sync5')){
        const retry=document.createElement('button')
        retry.className='soft sync5'
        retry.textContent=S.synced5?'沿用上次校时 · 重试':'设备时间 · 重新校时'
        retry.onclick=sync;container.append(retry)
      }
    }
    tick()
  }
  document.addEventListener('visibilitychange',sync)
  if(spec.some(k=>k)&&!(S.synced5&&performance.now()-S.synced5<30000))sync()
  const resync=setInterval(sync,600000)
  return ()=>{active=false;clearInterval(timer);clearInterval(resync);document.removeEventListener('visibilitychange',sync)}
}
