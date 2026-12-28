const {chromium}=require('playwright')
const assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-gpu']})
 try{
  await Promise.all(['stalled','slow','reduced','hidden'].map(async mode=>{
   const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:mode==='reduced'?'reduce':'no-preference'})
   const errors=[]
   page.on('pageerror',e=>errors.push(e.message))
   await page.route('https://**',r=>r.abort())
   if(mode==='slow')await page.route('**/api/site?*',async r=>{await new Promise(resolve=>setTimeout(resolve,5200));await r.continue()})
   await page.addInitScript(mode=>{
    if(window===top)sessionStorage.replay='1'
    if(mode==='stalled'){
      const frame=window.requestAnimationFrame
      window.requestAnimationFrame=cb=>cb.name==='tick'?0:frame.call(window,cb)
    }
    if(mode==='hidden'){
     Object.defineProperty(document,'hidden',{value:true,configurable:true})
     setTimeout(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))},1500)
    }
   },mode)
   await page.goto('http://localhost:8888/',{waitUntil:'domcontentloaded'})
   await page.waitForSelector('#launch',{state:'detached',timeout:11000})
   const {stats,elapsed}=await page.evaluate(()=>({stats:window.esIntro,elapsed:performance.now()}))
   assert.equal(stats.result,mode==='reduced'?'static':'complete')
   assert.ok(stats.hold>=(mode==='reduced'?450:800))
   if(mode==='stalled')assert.ok(stats.ms>=4020&&stats.ms<6800)
   if(mode==='slow')assert.ok(elapsed>=5200)
   if(mode==='hidden')assert.ok(elapsed>=5500)
   assert.deepEqual(errors,[])
   console.log('PASS intro',mode,Math.round(elapsed),'ms, hold',stats.hold)
   await page.close()
  }))
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
