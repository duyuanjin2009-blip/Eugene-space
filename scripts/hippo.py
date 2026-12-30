import bpy,math,os
from mathutils import Vector
from math import pi
os.makedirs('public/pet',exist_ok=True)
b=bpy
b.ops.wm.read_factory_settings(use_empty=True)
s=b.context.scene
s.render.engine='CYCLES'
s.cycles.samples=40
s.cycles.use_denoising=False
s.cycles.max_bounces=5
s.render.resolution_x=320
s.render.resolution_y=320
s.render.resolution_percentage=100
s.render.film_transparent=True
s.render.image_settings.file_format='WEBP'
s.render.image_settings.color_mode='RGBA'
s.render.image_settings.quality=94
s.view_settings.view_transform='AgX'
s.view_settings.look='AgX - Medium High Contrast'
s.world=b.data.worlds.new('Soft studio')
s.world.color=(.39,.41,.58)
def mat(name,rgb,rough=.43):
 m=b.data.materials.new(name);m.use_nodes=True
 n=m.node_tree.nodes.get('Principled BSDF')
 n.inputs['Base Color'].default_value=(*rgb,1)
 n.inputs['Roughness'].default_value=rough
 return m
skin=mat('wisteria',(.415,.355,.79))
belly=mat('belly',(.71,.61,.85))
nose=mat('muzzle',(.73,.55,.91))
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
light(-4,-5,6,720,4.5,(1,.88,.82));light(4,-3,3,285,3.5,(.8,.9,1));light(1,3,4,900,3,(1,.73,.61))
b.ops.object.camera_add(location=(-1.27,-11,1.25))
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
def build(mood,style):
 for o in list(s.objects):
  if o.type in ('MESH','CURVE'):b.data.objects.remove(o,do_unlink=True)
 dot('body',0,0,-.81,.95,.72,.87,skin)
 dot('tummy',0,-.52,-.92,.73,.31,.62,belly)
 dot('head',0,0,.53,1.42,1.005,1.195,skin)
 dot('chin',0,-.77,-.12,.95,.6,.43,skin)
 dot('mouth',0,-1.23,-.20,.55,.27,.25 if mood else .13,plum)
 if mood:dot('tongue',0,-1.47,-.32,.26,.065,.10,rose)
 for a in [-1,1]:
  dot('ear',a*1.02,.015,1.39,.373,.224,.391,skin,a*.48)
  dot('ear rose',a*1.02,-.17,1.405,.245,.085,.247,rose,a*.48)
  dot('foot',a*.63,-.45,-1.35,.415,.48,.36,skin,a*.24)
  for i in [-1,0,1]:dot('toe',a*.63+.14*i,-.885,-1.365,.083,.06,.081,belly)
  dot('arm',a*(1.10 if mood else .82),-.56,-.44 if mood else -.84,.28,.31,.53,skin,a*(.79 if mood else -.56))
  dot('cheek',a*1.055,-.735,.41,.239,.104,.145,rose)
  x=a*.66
  if mood:line([(x-.19,-.962,.79),(x,-.99,.946),(x+.19,-.958,.79)],.052,eye)
  else:
   dot('eye',x,-.902,.85,.213,.165,.237,eye)
   dot('glint',x-.060,-1.047,.935,.074,.039,.075,white)
   dot('mini-glint',x+.083,-1.047,.82,.031,.02,.031,white)
  dot('brow',x,-.775,1.18,.116,.042,.036,plum,a*.27)
  dot('tooth',a*.274,-1.472,-.245,.105,.096,.144,white)
 dot('nose',0,-1,.214,1.018,.64,.535,nose)
 for a in [-1,1]:
  dot('nostril rim',a*.424,-1.53,.405,.15,.08,.14,nose,-a*.45)
  dot('nostril',a*.424,-1.596,.415,.085,.045,.096,plum,-a*.45)
 if not mood:
  line([(-.25,-1.615,.066),(0,-1.649,-.017),(.25,-1.615,.066)],.022,plum)
 shade={'winter':teal,'spring':rose,'autumn':gold,'newyear':red}.get(style,teal)
 for a in [-1,1]:dot('bow',a*.25,-.859,-.674,.283,.175,.201,shade,-a*.3)
 dot('button',0,-.983,-.648,.126,.104,.126,gold)
 if style in ['newyear','winter']:
  dot('hat',.04,-.025,1.624,.70,.682,.432,shade)
  dot('trim',.04,-.025,1.536,.773,.755,.146,gold if style=='newyear' else white)
  dot('ball',.04,-.025,2.014,.164,.168,.164,white if style=='winter' else gold)
  dot('jewel',.04,-.676,1.74,.129,.088,.129,gold)
 if style in ['spring','autumn']:
  for j in range(5):
   a=j*pi*.4
   dot('petal',.69+.19*math.sin(a),-.646,1.47+.19*math.cos(a),.113,.08,.18,shade,a)
  dot('pollen',.69,-.748,1.47,.145,.096,.145,white)
 s.camera.data.ortho_scale=4.34 if style in ['winter','newyear'] else 4.04
for style in ['daily','newyear','winter','spring','autumn']:
 for mood in [0,1]:
  build(mood,style)
  s.render.filepath=os.path.abspath('public/pet/'+style+str(mood)+'.webp')
  b.ops.render.render(write_still=True)
