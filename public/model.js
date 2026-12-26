export async function viewer(el,x){
 el.textContent='加载模型…'
 try{
  const T=await import('./vendor/model.js')
  const url=new URL(x.download,location.origin)
  if(url.origin!==location.origin)throw Error('在线预览仅支持本站附件')
  const response=await fetch(url)
  if(!response.ok||+response.headers.get('content-length')>60000000)throw Error('无法预览此模型')
  const data=await response.arrayBuffer()
  const ext=(x.filename||url.pathname).split('.').pop().toLowerCase()
  let model
  if(ext==='stl')model=new T.Mesh(new T.STLLoader().parse(data),new T.MeshStandardMaterial({color:0x8cdafa,roughness:.48,metalness:.25}))
  else if(ext==='obj')model=new T.OBJLoader().parse(new TextDecoder().decode(data))
  else if(ext==='glb'){
    const manager=new T.LoadingManager().setURLModifier(url=>{if(!/^(data|blob):/.test(url))throw Error('需要嵌入纹理');return url})
    model=(await new T.GLTFLoader(manager).parseAsync(data,'')).scene
  }else throw Error('支持 STL、OBJ 和 GLB')
  if(!el.isConnected)return
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(42,1,.01,100),renderer=new T.WebGLRenderer({alpha:true,antialias:true})
  renderer.setPixelRatio(Math.min(devicePixelRatio,2))
  el.innerHTML='<button class="soft" type=button>自动旋转 / 暂停</button>'
  el.prepend(renderer.domElement)
  const controls=new T.OrbitControls(camera,renderer.domElement)
  const bounds=new T.Box3().setFromObject(model),scale=2/Math.max(.0001,bounds.getSize(new T.Vector3()).length())
  model.position.sub(bounds.getCenter(new T.Vector3()))
  const group=new T.Group();group.add(model);group.scale.setScalar(scale)
  const light=new T.DirectionalLight(0xffffff,3);light.position.set(2,4,3)
  scene.add(group,light,new T.HemisphereLight(0xe4f5ff,0x8798be,2))
  camera.position.set(1,1,3)
  controls.autoRotate=!matchMedia('(prefers-reduced-motion: reduce)').matches
  controls.enableDamping=true;controls.minDistance=.5;controls.maxDistance=10
  el.querySelector('button').onclick=()=>controls.autoRotate=!controls.autoRotate
  const observer=new ResizeObserver(()=>{const w=el.clientWidth,h=Math.min(480,w);renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix()})
  observer.observe(el)
  renderer.setAnimationLoop(()=>{
    if(!el.isConnected){renderer.setAnimationLoop(null);observer.disconnect();controls.dispose();scene.traverse(o=>{o.geometry?.dispose();for(const m of [o.material].flat()){m?.map?.dispose();m?.dispose()}});renderer.dispose();return}
    controls.update();renderer.render(scene,camera)
  })
 }catch(e){el.textContent='无法显示模型 · '+e.message}
}
