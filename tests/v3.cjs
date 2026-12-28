const {chromium}=require('playwright'),assert=require('node:assert/strict')
const base='http://localhost:8888/'
const pass=(value,msg)=>{assert.ok(value,msg);console.log('PASS',msg)}
;(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-gpu']})
 const errors=[]
 const p=await b.newPage(),g=await b.newPage({viewport:{width:390,height:844},hasTouch:true})
 const wait=(page,sel)=>page.waitForSelector(sel,{state:'attached'})
 async function api(page,key,d){
   return page.evaluate(async([key,d])=>{
    const r=await fetch('/api/'+key,d?{method:'POST',headers:{'X-Space':'1','Content-Type':'application/json'},body:JSON.stringify(d)}:{})
    return [r.status,await (r.headers.get('content-type')?.includes('json')?r.json():r.text())]
   },[key,d])
 }
 const post=async(k,d)=>{let [s,r]=await api(p,k,d);assert.equal(s,200,JSON.stringify(r).slice(0,150));return r}
 try{
  for(const page of [p,g]){
   page.setDefaultTimeout(8000)
   page.on('pageerror',e=>errors.push(e.message))
   await page.route('https://**',route=>route.abort())
   await page.addInitScript(()=>{if(window===top&&!location.hash)sessionStorage.replay='1'})
   await page.goto(base)
  }
  await g.waitForSelector('#launch canvas')
  await g.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'))})
  await g.waitForTimeout(1100)
  await g.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))})
  for (const page of [p,g]){
   await page.waitForSelector('#launch',{state:'detached',timeout:12000})
   const info=await page.evaluate(()=>window.esIntro)
   pass(info?.result==='complete'&&info.hold>=800&&info.ms>=4020,'full visible logo and final hold '+page.viewportSize().width)
  }
  pass(await g.evaluate(()=>performance.now()>5000),'hidden time excluded')
  const auth=await post('auth')
  if(!auth.admin)await post('login',{code:auth.setup?'localtest':undefined,password:'another-pass-123'})
  await p.goto(base+'#studio');await p.reload()
  await wait(p,'[data-do=publish]')
  pass((await api(g,'v3/projects'))[0]===401,'owner-only cloud drafts')
  pass((await api(g,'admin/health'))[0]!==200,'owner-only diagnostics')
  const file=await p.evaluate(async()=>{const {upload}=await import('/importer.js');return upload(new File(['test-share'],'Example.txt',{type:'text/plain'}),{folder:'Sample',access:'private'})})
  pass((await api(g,'file/'+file))[0]!==200,'private source protected')
  const make=async o=>'v3/open/'+(await post('v3/links',{title:'local',limit:1,days:1,type:'share',files:[file],...o})).id
  const address=await make({pin:'abcdef',preview:true})
  pass((await api(g,address))[1].locked,'anonymous share locked')
  pass((await api(g,address,{pin:'ABCDEF'}))[0]===403,'incorrect code denied')
  pass((await api(g,address,{pin:'abcdef'}))[0]===200,'correct code')
  pass((await api(g,address+'/'+file))[0]===403,'preview only')
  const open=()=>api(g,address+'/'+file+'?preview')
  const replies=await Promise.all([open(),open(),open()])
  pass(replies.filter(([s,v])=>s===200&&v==='test-share').length===1&&replies.filter(([s])=>s===410).length===2,'one use under concurrent reads')
  const revoked=await make({})
  await post('v3/links',{revoke:revoked.split('/').pop()})
  pass((await api(g,revoked))[0]===410,'revocation')
  const collect=await make({type:'collect',ext:'txt',max:1})
  const send=name=>g.evaluate(async url=>(await fetch('/api/'+url,{method:'POST',headers:{'X-Space':'1','X-Verification':'test-token'},body:'hello'})).status,collect+'?name='+name)
  pass(await send('file.png')===400&&await send('upload.txt')===200,'collection extension and submission')
  const inbox=(await post('admin/dashboard?section=files')).files.find(x=>x.name==='upload.txt')
  pass(inbox?.access==='private'&&!(await post('files')).some(x=>x.id===inbox.id),'incoming file private')
  const poll=await make({type:'poll',fields:'A\nB',limit:4})
  const vote=()=>api(g,poll,{name:'visitor',answer:1,token:'test-token'})
  pass((await vote())[0]===200&&(await vote())[0]===400&&(await api(g,poll))[1].results[1][1]===1,'poll results and duplicate rejection')
  const draft=await p.evaluate(async()=>{const {addItem}=await import('/portal.js');return addItem({type:'blog',title:'PRIVATE-DRAFT',body:'text',draft:true})})
  pass(draft&&!(await post('site')).data.items.some(x=>x.id===draft)&&(await post('admin/dashboard?section=content')).site.data.items.some(x=>x.id===draft),'unpublished article hidden')
  const click=a=>p.click('[data-do="'+a+'"]')
  await p.fill('#editor3','<h1>autosaved local edit</h1>')
  await p.waitForFunction(()=>document.querySelector('#draftStatus').textContent.includes('已保存'))
  await p.reload();await wait(p,'#editor3')
  p.once('dialog',d=>d.accept());await click('restoreDraft')
  await p.waitForFunction(()=>document.querySelector('#editor3').value.includes('autosaved local edit'))
  pass(true,'restore draft after reload')
  await click('save')
  await p.waitForFunction(()=>document.querySelector('#toast').textContent.includes('已保存版本'))
  const project=(await post('v3/projects'))[0]
  pass((await api(p,'v3/projects/'+project.id,{name:'stale',files:[],rev:0}))[0]===409,'concurrent project save conflict')
  let requests=0
  await p.route('**/api/assist',async r=>{
    requests++
    const msg=['Plan','```index.html\n<!doctype html><title>Demo</title><h1>Local demo</h1><script>console.log("preview works")</script>\n```','**Reviewed** $x^2$\n\n|a|b|\n|---|---|\n|1|2|'][requests-1]
    await r.fulfill({contentType:'text/event-stream',body:'data: '+JSON.stringify({response:msg})+'\n\ndata: [DONE]\n\n'})
  })
  await p.selectOption('[name=mode]','agent')
  await p.fill('[name=question]','create a local demo')
  await click('send')
  await wait(p,'.message3 .katex')
  await wait(p,'.message3 table')
  pass(requests===3&&!(await post('web')).some(x=>x.title==='Untitled'),'agent planning, creation, markdown review, no automatic publication')
  await p.selectOption('[name=viewport3]','360x800')
  await p.waitForFunction(()=>document.querySelector('#console3').textContent.includes('360 × 800'))
  await click('rotate')
  await p.waitForFunction(()=>document.querySelector('#console3').textContent.includes('800 × 360'))
  pass((await p.textContent('#console3')).includes('preview works'),'preview rotation and console')
  await click('publish');await wait(p,'#review3 iframe')
  pass(await p.inputValue('dialog [name=access]')==='private','private default')
  await p.fill('dialog [name=slug]','studio-local')
  await p.selectOption('dialog [name=access]','public')
  await p.check('dialog input[type=checkbox]')
  await p.click('dialog button[type=submit]')
  await p.waitForURL('**/#admin/web')
  pass((await post('web')).some(x=>x.slug==='studio-local'),'reviewed web package listed')
  await g.goto(base+'#diagnose');await wait(g,'#checks')
  await g.keyboard.press('Control+k');await g.fill('#query','上传文件')
  pass(await g.locator('#hits a[href="#admin/files"]').count()===0,'guest command visibility')
  await g.keyboard.press('Escape')
  for(const lang of ['en','zh-TW']){
   await g.evaluate(l=>localStorage.esLang=l,lang)
   await g.goto(base+'#preferences');await g.reload();await wait(g,'#portal select')
   pass((await g.locator('#portal').innerText()).includes(lang==='en'?'Language':'語言'),'locale '+lang)
  }
  for(const [page,paths] of [[p,['shares','storage','library','control','records','languages','diagnose','workshop','studio']],[g,['studio','workshop','updates','diagnose','preferences','timeline','report']]]){
   for(const width of [360,768,1440]){
    await page.setViewportSize({width,height:800})
    for(const k of paths){
     await page.goto(base+'#'+k)
     await wait(page,'body[data-page="'+k+'"] .ready #portal > *')
     assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),k+' '+width)
    }
   }
  }
  pass(true,'48 portal layouts')
  pass(!errors.length,'browser errors '+JSON.stringify(errors))
 }catch(e){console.error(e,errors,await p.evaluate(()=>[location.hash,document.querySelector('#runlog')?.textContent,document.querySelector('#toast')?.innerText,document.querySelector('dialog [role=status]')?.innerText]));process.exitCode=1}
 finally{await b.close()}
})()
