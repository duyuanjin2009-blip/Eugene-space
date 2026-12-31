import bpy,math,os
from mathutils import Vector
from math import pi
os.makedirs('public/pet/puppy',exist_ok=True)
b=bpy
b.ops.wm.read_factory_settings(use_empty=True)
s=b.context.scene
s.render.engine='CYCLES'
s.cycles.samples=18
s.cycles.use_denoising=False
s.cycles.max_bounces=5
s.render.resolution_x=480
s.render.resolution_y=480
s.render.resolution_percentage=100
s.render.film_transparent=True
s.render.image_settings.file_format='WEBP'
s.render.image_settings.color_mode='RGBA'
s.render.image_settings.quality=94
s.view_settings.view_transform='AgX'
s.view_settings.look='AgX - Medium High Contrast'
s.view_settings.exposure=.92
s.world=b.data.worlds.new('Soft studio')
s.world.color=(.39,.41,.58)
def mat(name,rgb,rough=.43):
 m=b.data.materials.new(name);m.use_nodes=True
 n=m.node_tree.nodes.get('Principled BSDF')
 n.inputs['Base Color'].default_value=(*rgb,1)
 n.inputs['Roughness'].default_value=rough
 return m
rose=mat('rose',(1,.245,.38))
plum=mat('inner',(.185,.073,.20))
eye=mat('eyes',(.008,.004,.016),.115)
white=mat('ivory',(1,.94,.8))
teal=mat('mint',(.014,.65,.54))
gold=mat('apricot',(1,.49,.055))
red=mat('vermilion',(.97,.044,.025))
def aim(o):o.rotation_euler=(Vector((0,0,.13))-o.location).to_track_quat('-Z','Y').to_euler()
def light(x,y,z,power,size,col):
 b.ops.object.light_add(type='AREA',location=(x,y,z));o=b.context.object;o.data.energy=power;o.data.shape='DISK';o.data.size=size;o.data.color=col;aim(o)
light(-4,-5,6,540,4.5,(1,.88,.82));light(4,-3,3,285,3.5,(.8,.9,1));light(1,3,4,610,3,(1,.73,.61))
b.ops.object.camera_add(location=(-.7,-11,1.12))
s.camera=b.context.object;aim(s.camera);s.camera.data.type='ORTHO';s.camera.data.ortho_scale=4.15
def dot(name,x,y,z,w,l,h,m,angle=0):
 b.ops.mesh.primitive_uv_sphere_add(segments=40,ring_count=24,location=(x,y,z))
 o=b.context.object;o.name=name;o.scale=(w,l,h);o.rotation_euler.y=angle;o.data.materials.append(m)
 for p in o.data.polygons:p.use_smooth=True
 return o
def line(points,w,m):
 c=b.data.curves.new('arc','CURVE');c.dimensions='3D';c.bevel_depth=w;c.bevel_resolution=4;c.use_fill_caps=True
 sp=c.splines.new('BEZIER');sp.bezier_points.add(len(points)-1)
 for p,v in zip(sp.bezier_points,points):p.co=v;p.handle_left_type='AUTO';p.handle_right_type='AUTO'
 obj=b.data.objects.new('smile',c);b.context.collection.objects.link(obj);obj.data.materials.append(m)
# Blender 4.3, cycles. Render original puppy poses into transparent WebP.
from random import Random
from math import sin,cos,sqrt
rng=Random(610)
milk=mat('marshmallow',(.97,.945,.89),.85)
cocoa=mat('biscuit',(.48,.336,.251),.87)
snout=mat('charcoal',(.032,.018,.013),.36)
def fluff(obj,count,length,mask=None):
 # Build tapered strands following surface normals. Comb the tips down.
 verts=[];faces=[];colors=[]
 obj.data.calc_loop_triangles()
 tris=list(obj.data.loop_triangles)
 for tri in tris:
  center=tri.center
  if mask and mask(*center):obj.data.polygons[tri.polygon_index].material_index=1
 for tri in rng.choices(tris,weights=[t.area for t in tris],k=count):
  a,b1,c=[obj.data.vertices[v].co for v in tri.vertices]
  u,v=rng.random(),rng.random()
  if u+v>1:u,v=1-u,1-v
  n=(a+(b1-a)*u+(c-a)*v).normalized()
  j=rng.uniform(.6,1.28)*length
  root=n*.99
  side=n.orthogonal().normalized()
  side.rotate(__import__('mathutils').Quaternion(n,rng.random()*pi))
  tip=n+n*j+Vector((rng.gauss(0,.022),rng.gauss(0,.021),rng.gauss(-.041,.026)))
  width=side*rng.uniform(.004,.012)
  idx=len(verts);verts.extend([root-width,root+width,tip])
  faces.append((idx,idx+1,idx+2))
  colors.append(1 if mask and mask(*n) else 0)
 mesh=b.data.meshes.new('coat')
 mesh.from_pydata(verts,[],faces)
 obj.data.materials.append(cocoa)
 mesh.materials.append(obj.data.materials[0]);mesh.materials.append(cocoa)
 mesh.polygons.foreach_set('material_index',colors)
 coat=b.data.objects.new('fur',mesh)
 b.context.collection.objects.link(coat);coat.parent=obj
def build(mood,style):
 for o in list(s.objects):
  if o.type!='LIGHT' and o.type!='CAMERA':b.data.objects.remove(o,do_unlink=True)
 # Seated, slightly turned to show a raised tail and back paws.
 fluff(dot('body',.17,.09,-.84,.763,.625,.724,milk),6000,.1)
 fluff(dot('tail',1.08 if mood!=2 else .88,.37,-.69 if mood!=2 else -.58,.225,.25,.48,cocoa,[.95,.64,.34][mood]),2000,.18)
 for a in (-1,1):
  fluff(dot('haunch',.16+a*.542,.02,-1.19,.361,.35,.358,milk),1800,.1)
  x=.04+a*.363
  fluff(dot('leg',x,-.42,-1.098,.24,.265,.427,milk,a*.07),1800,.09)
  fluff(dot('paw',x,-.575,-1.45,.274,.322,.178,milk),1200,.1)
 head=b.data.objects.new('tilt',None);s.collection.objects.link(head);head.location=(0,0,.48)
 prev=set(s.objects)
 for a in (-1,1):
  ear=dot('ear',a*.927,.009,1.282,.45,.382,.643,milk,a*.22)
  for v in ear.data.vertices:
   v.co.x*=1-.325*v.co.z
  fluff(ear,4500,.14,lambda x,y,z:a>0 and z>-.25)
  dot('ear inside',a*.94,-.277,1.29,.275,.114,.393,rose,a*.22)
 def patch(x,y,z):
  return y<0 and (((x+.346)/.309)**2+((z-.023)/.344)**2<1 or ((x-.28)/.139)**2+((z-.337)/.067)**2<1)
 fluff(dot('head',0,0,.48,1.24,.951,1.108,milk),41000,.086,patch)
 for a in (-1,1):
  x=a*.295-.11
  if mood:line([(x-.101,-1.056,.549),(x,-1.064,.631),(x+.101,-1.05,.556)],.033,eye)
  else:
   dot('eye',x,-1.014,.571,.107,.091,.127,eye)
   dot('glint',x-.031,-1.095,.61,.029,.021,.031,white)
 dot('muzzle',-.12,-.956,.327,.31,.202,.211,milk)
 dot('nose',-.12,-1.158,.379,.139,.083,.097,snout)
 line([(-.245,-1.133,.236),(-.12,-1.152,.204),(.005,-1.133,.236)],.018,snout)
 if mood==1:dot('tongue',-.12,-1.144,.152,.079,.046,.101,rose)
 if style in ('spring','autumn'):
  for i in range(5):
   t=i*2*pi/5
   dot('petal',.869+.154*sin(t),-.73,1.317+.154*cos(t),.117,.091,.134,rose if style=='spring' else gold,t)
  dot('center',.869,-.834,1.317,.106,.094,.109,white)
 if style in ('winter','newyear'):
  trim=gold if style=='newyear' else white
  dot('hat',0,0,1.655,.654,.635,.421,red if style=='newyear' else teal)
  dot('brim',0,-.1,1.588,.697,.75,.115,trim)
  dot('pompom',0,0,2.048,.159,.163,.16,trim)
 for o in set(s.objects)-prev:
  if not o.parent:o.parent=head;o.location.z-=.48
 head.rotation_euler.y=-.098 if not mood else .116 if mood==1 else -.098
 head.rotation_euler.z=-.17
 s.camera.data.ortho_scale=4.72 if style in ('winter','newyear') else 4.30
for style in ['daily','spring','newyear','winter','autumn']:
 for mood in [0,1,2]:
  rng=Random(610)
  build(mood,style)
  s.render.filepath=os.path.abspath('public/pet/puppy/'+style+str(mood)+'.webp')
  b.ops.render.render(write_still=True)
