"""The other lamps as layers for js/scene.js: the characters of tools/render/lamps.py in the light of the film, one picture for each light alone.
  python3 tools/film/cast.py <out folder> <samples> <width in pixels> [names] [layers, as F,C,N,A,mask,face]
Raw light goes to <out>/<NAME>-<layer>.f32 and layers.json, as from layers.mjs; then tools/film/pack.py makes the pictures. Same camera, same places, same lights as DIM."""
import sys,os,json,math
out,spp,PW=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); names=(sys.argv[4] if len(sys.argv)>4 else 'FLICK,AMPER,VERA,GLINT,NIXIE,CAGE,TWIN,ARC,NYX').split(','); want=(sys.argv[5] if len(sys.argv)>5 else 'F,C,N,A,mask,face').split(',')
sys.argv=['lamps',str(spp)]; sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'../render'))
import lamps as L, numpy as np, bpy
from mathutils import Vector
sc=bpy.context.scene; os.makedirs(out,exist_ok=True)
L._z=np.linspace(-5.6,-1.95,102); r=np.interp(L._z,L.PR[:,1],L.PR[:,0]); L._r=np.convolve(np.pad(r,6,'edge'),np.ones(13)/13,'valid')   # the coats go on below the edge of the machine
for o in list(bpy.data.objects):
    if o.type=='LIGHT': bpy.data.objects.remove(o)
L.keep.clear(); L.keep.add('c')
# ---------- the face is drawn apart: only its wires stay in the picture ----------
face0=L.face; L.lamp=lambda *a:None; GLOW=('tung','tungH')
def face(kind,mouth,hz,sz,bz,y=-.12,cr=1):
    b=set(bpy.data.objects); face0('sleep' if MOOD=='sleep' else kind,[(-.34,.08),(-.17,-.10),(.17,-.10),(.34,.08)] if MOOD=='sleep' else mouth,hz,sz,bz,y,cr)
    for o in set(bpy.data.objects)-b:
        if o.material_slots and o.material_slots[0].material.name in GLOW: o['face']=1
    HEAD.append((hz,sz))
L.face=face; HEAD=[]; MOOD='calm'
def build(n,mood):
    global MOOD
    MOOD=mood; L.POSE={'sleep':'calm'}.get(mood,mood); L.SX=1.; HEAD.clear(); L.clear(); L.random.seed(4); getattr(L,n)()
# ---------- lights ----------
def point(p,e,c,r=.3,cam=False):
    l=bpy.data.lights.new('l','POINT'); l.energy=e; l.color=c; l.shadow_soft_size=r; o=bpy.data.objects.new('l',l); o.location=p; sc.collection.objects.link(o); o.visible_camera=o.visible_transmission=o.visible_glossy=False; return o
def area(p,e,c,size,tgt=(0,0,-1),glossy=True,disk=False):
    l=bpy.data.lights.new('a','AREA'); l.energy=e; l.color=c; l.size=size; l.shape='DISK' if disk else 'SQUARE'; o=bpy.data.objects.new('a',l); o.location=p; o.rotation_euler=(Vector(tgt)-Vector(p)).to_track_quat('-Z','Y').to_euler(); sc.collection.objects.link(o); o.visible_camera=o.visible_transmission=False; o.visible_glossy=glossy
def window(c,e,shine): area((.6,8.6,1.4),e,c,9,(0,0,-1),False,True); area((.6,8.6,1.4),shine,c,9,(0,0,-1),True,True)   # lights the cloth well, but draws only a soft line on the glass
def sky(c,k=1):
    bg=next(n for n in sc.world.node_tree.nodes if n.type=='BACKGROUND'); bg.inputs[0].default_value=(*c,1); bg.inputs[1].default_value=k
FIL=(1,.36,.085); heads=lambda n:[(-1.35,.8),(1.35,.8)] if n=='TWIN' else [(0,1)]
def lights(n,k):
    for o in list(bpy.data.objects):
        if o.type=='LIGHT': bpy.data.objects.remove(o)
    sky((0,0,0),0); hz,sz=HEAD[0]
    if k=='F':
        for x,s in heads(n):
            z=hz if s==1 else -1.42+1.5*s+hz*s
            point((x,-.34*s,z),1000*s*s,FIL,.34).visible_glossy=True; point((x,-1.7,z-1.6*s),150*s*s,FIL,.6)   # the wire, and what the glass throws down on the chest
        if n=='ARC':
            for i in range(0,9,2): a=(i/8-.5)*3.1; point((math.sin(a)*2.74,.1,.45+math.cos(a)*2.44),9,(1,.55,.2),.12)
        sky((1,.36,.1),.012)
    if k=='C':   # the lit city through the round window behind, a low beam from it, and the cool panes in front of the lamp
        window((1,.36,.10),3000,1000); area((4.2,6.5,5.2),2600,(1,.37,.10),1.6,(0,0,-1.8),False); area((-5.5,5.5,3.5),900,(1,.37,.10),2,(-1,0,-2),False)
        area((-7,-7,7),210,(.42,.86,.95),3.2); area((8,-2,5),110,(.42,.86,.95),2.4); area((0,-9,-9),40,(1,.5,.25),5,(0,0,-4),False); sky((.018,.030,.034),1)
    if k=='N':
        window((.34,.54,1),2200,700); area((4.2,6.5,5.2),1900,(.34,.54,1),1.6,(0,0,-1.8),False)
        area((-7,-7,7),110,(.45,.85,1),3.2); area((8,-2,5),60,(.45,.85,1),2.4); sky((.012,.023,.034),1)
    if k=='A': point((0,-4.6,-2.1),190,(1,.62,.34),.15)   # the spark of the lever, in front of the chest
# ---------- camera and drawing ----------
CAM=sc.camera; sc.render.image_settings.file_format='OPEN_EXR'; sc.render.image_settings.color_mode='RGBA'; sc.render.image_settings.color_depth='32'; sc.render.use_persistent_data=True; sc.view_settings.view_transform='Raw'; sc.view_settings.look='None'
def draw(rect,w,spp,denoise=True):
    x0,z0,x1,z1=rect; W,H=x1-x0,z1-z0; CAM.location=(0,-22,.05); CAM.rotation_euler=(math.pi/2,0,0); CAM.data.sensor_fit='HORIZONTAL'; CAM.data.sensor_width=36; CAM.data.lens=36*22/W; CAM.data.shift_x=(x0+x1)/2/W; CAM.data.shift_y=((z0+z1)/2-.05)/W
    h=round(w*H/W); sc.render.resolution_x=w; sc.render.resolution_y=h; sc.cycles.samples=spp; sc.cycles.use_denoising=denoise; f='/tmp/cast-%d.exr'%os.getpid(); sc.render.filepath=f; bpy.ops.render.render(write_still=True)
    i=bpy.data.images.load(f); a=np.empty(w*h*4,np.float32); i.pixels.foreach_get(a); bpy.data.images.remove(i); return a.reshape(h,w,4)[::-1].copy()
LIST=os.path.join(out,'layers.json')
def put(name,a):
    a.astype(np.float32).tofile(f'{out}/{name}.f32'); d=json.load(open(LIST)) if os.path.exists(LIST) else {}; d[name]=[a.shape[1],a.shape[0]]; json.dump(d,open(LIST,'w')); print('DONE',name,flush=True)
BODY=(-3.1,-5.3,3.1,3.1); flat=L.emis('flat',1,(1,1,1),(1,1,1))
def facerect(n):
    if n=='TWIN': return (-2.55,-.85,2.55,.95)
    hz,sz=HEAD[0]; return (-.98*sz,hz-.98*sz,.98*sz,hz+.60*sz)
for n in names:
    if set(want)&{'F','C','N','A','mask'}:
        build(n,'calm')
        for o in bpy.data.objects:
            if o.get('face'): o.hide_render=True
            elif n=='ARC' and o.material_slots and o.material_slots[0].material and o.material_slots[0].material.name=='tung':   # the crown sparks live, in js/scene.js
                if o.type=='MESH': o.material_slots[0].material=L.dead
                else: o.hide_render=True
        for k in 'FCNA':
            if k in want: lights(n,k); L.tung.node_tree.nodes['Emission'].inputs[1].default_value=1.4 if k=='F' else 0; L.starM.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value={'C':1.2,'N':2}.get(k,0); put(f'{n}-{k}',draw(BODY,PW,spp if k!='A' else max(16,spp//2)))
        if 'mask' in want:   # which part is glass, and which way it bends what stands behind it
            g=[o for o in bpy.data.objects if o.material_slots and o.material_slots[0].material and o.material_slots[0].material.name=='glassM']; nm=bpy.data.materials.new('nm'); nm.use_nodes=True; T=nm.node_tree; T.nodes.clear(); e=T.nodes.new('ShaderNodeEmission'); ge=T.nodes.new('ShaderNodeNewGeometry'); v=T.nodes.new('ShaderNodeVectorMath'); v.operation='MULTIPLY_ADD'; v.inputs[1].default_value=(.5,.5,.5); v.inputs[2].default_value=(.5,.5,.5); mo=T.nodes.new('ShaderNodeOutputMaterial'); T.links.new(ge.outputs['Normal'],v.inputs[0]); T.links.new(v.outputs[0],e.inputs[0]); T.links.new(e.outputs[0],mo.inputs[0])
            for o in bpy.data.objects:
                if o.type in('MESH','CURVE','CURVES'):
                    if o in g: o.material_slots[0].material=nm
                    elif o.material_slots and o.material_slots[0].material and o.material_slots[0].material.name in('stemG','moly'): o.hide_render=True
                    else: o.is_holdout=True
            put(f'{n}-bend',draw(BODY,PW//4,8,False))
    if 'face' in want:
        fs=[]
        for mood in('calm','sly','hurt','sleep'):
            build(n,mood)
            for o in bpy.data.objects:
                m=o.material_slots[0].material if o.material_slots else None
                if o.get('face'): o.material_slots[0].material=flat
                elif m and m.name in('glassM','stemG','moly','crackM'): o.hide_render=True
                elif o.type!='CAMERA' and m: o.is_holdout=True
            sky((0,0,0),0); R=facerect(n); w=500 if n!='TWIN' else 900; put(f'{n}-face-{mood}',draw(R,w,16,False))
        meta=os.path.join(out,'faces.json'); d=json.load(open(meta)) if os.path.exists(meta) else {}; d[n]={'rect':R,'hz':HEAD[0][0],'sz':HEAD[0][1]}; json.dump(d,open(meta,'w'))
