const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {spawn}=require('node:child_process')
const server=spawn(process.execPath,['tests/server.mjs'],{env:{...process.env,TEST_PORT:'8875'}})
server.stderr.pipe(process.stderr)
const base='http://localhost:8875/'
server.stdout.once('data',async()=>{
 let b
 try{
  b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']})
  const p=await b.newPage({isMobile:true,deviceScaleFactor:3,viewport:{width:390,height:844},hasTouch:true})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort())
  p.setDefaultTimeout(9000)
  await p.addInitScript(()=>{localStorage.introMode||='always';localStorage.introSpeed='.5'})
  const c=await p.context().newCDPSession(p)
  const zoom=async pageScaleFactor=>{
    await c.send('Emulation.setPageScaleFactor',{pageScaleFactor})
    await p.waitForTimeout(180)
  }
  async function fits(selector){
    const box=await p.locator(selector).evaluate(el=>{
      const {x,y,width,height}=el.getBoundingClientRect()
      const v=visualViewport
      return [x-v.offsetLeft,y-v.offsetTop,v.width-x+v.offsetLeft-width,v.height-y+v.offsetTop-height,width,height]
    })
    console.log(selector,box.map(Math.round))
    assert.ok(box.every(n=>n>=-1)&&box[4]>50&&box[5]>10)
  }
  await p.goto(base,{waitUntil:'domcontentloaded'})
  await p.waitForSelector('#launch canvas')
  for(const size of [[390,844],[844,390],[320,568]]){
    await p.setViewportSize({width:size[0],height:size[1]})
    await zoom(2)
    await fits('#launch canvas')
    await zoom(1)
    await fits('#launch canvas')
  }
  await zoom(2)
  await p.evaluate(()=>document.querySelector('#launch canvas').dispatchEvent(new Event('contextlost')))
  await fits('#launch.still svg')
  await p.evaluate(()=>document.querySelector('.skipIntro')?.click())
  await p.waitForSelector('#launch',{state:'detached'})
  await p.waitForSelector('#welcome .w-logo svg')
  await fits('.w-logo svg')
  for(const size of [[390,844],[844,390],[430,932]]){
    await p.setViewportSize({width:size[0],height:size[1]})
    await zoom(2)
    await fits('.w-logo svg')
    await zoom(1)
    await fits('.w-logo svg')
  }
  console.log('PASS zoom, orientation, SVG fallback and cover')
  await p.evaluate(()=>localStorage.introMode='off')
  await p.goto(base+'tools/dates')
  await p.waitForSelector('.reading62')
  assert.match(await p.locator('.reading62').innerText(),/相隔两天/)
  assert.ok(await p.locator('.reading62 a[href^="/tools/"]').count())
  await p.goto(base+'#kits/color')
  await p.waitForFunction(()=>document.querySelector('.reading62')?.textContent.includes('#FF0000'))
  const status=await p.evaluate(async()=> (await fetch('/api/login',{method:'POST',headers:{'X-Space':'1','Content-Type':'application/json'},body:JSON.stringify({code:'localtest',password:'sample-admin-341'})})).status)
  assert.equal(status,200)
  await p.goto(base+'#seo')
  await p.reload()
  await p.waitForSelector('.search62')
  assert.equal(await p.locator('.search62 section').count(),2)
  assert.ok(await p.locator('[name=autoInspect]').isChecked())
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  require('node:fs').mkdirSync('tmp',{recursive:true})
  await p.waitForSelector('#launch',{state:'detached'})
  await p.locator('.search62').screenshot({path:'tmp/search62.png',scale:'css'})
  assert.deepEqual(errors,[])
  console.log('PASS clean and hash routes, guides, related links and mobile search dashboard')
 }catch(e){console.error(e);process.exitCode=1}finally{await b?.close();server.kill()}
})
