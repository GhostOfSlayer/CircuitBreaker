'''Renders the machine parts of the duel screen in 3D.
  pip install bpy pillow
  python tools/render/parts.py 64            all parts, about 5 minutes (or name some: mech cab fuse plate hole btn tag plaque)
  python tools/render/pack.py                adds the glow and writes assets/ui/
The raw pictures go to the folder in RENDER_OUT, or /tmp/panel-parts.'''
import bpy,sys,math,random,os
OUT=os.environ.get('RENDER_OUT','/tmp/panel-parts')
from mathutils import Vector
style='A'; S=int(sys.argv[1]); only=sys.argv[2:]; random.seed(4)
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
A=style=='A'
def mat(n,col,met=0,ro=.5,wear=None,dirt=.6,em=0,coat=0,scale=6,trans=0,bump=.05):
    m=bpy.data.materials.new(n); m.use_nodes=True; t=m.node_tree; N=t.nodes; L=t.links; b=next(x for x in N if x.type=='BSDF_PRINCIPLED')
    b.inputs['Metallic'].default_value=met; b.inputs['Coat Weight'].default_value=coat; b.inputs['Transmission Weight'].default_value=trans
    if em: b.inputs['Emission Color'].default_value=(*col,1); b.inputs['Emission Strength'].default_value=em; b.inputs['Base Color'].default_value=(*col,1); return m
    if trans: b.inputs['Base Color'].default_value=(*col,1); b.inputs['Roughness'].default_value=ro; return m
    tc=N.new('ShaderNodeNewGeometry')
    def noise(s,d=8,r=.65):
        n=N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=s; n.inputs['Detail'].default_value=d; n.inputs['Roughness'].default_value=r; L.new(tc.outputs['Position'],n.inputs['Vector']); return n.outputs['Fac']
    def ramp(i,a,c):
        r=N.new('ShaderNodeMapRange'); r.inputs['From Min'].default_value=a; r.inputs['From Max'].default_value=c; L.new(i,r.inputs['Value']); return r.outputs['Result']
    def mix(f,x,y):
        k=N.new('ShaderNodeMix'); k.data_type='RGBA'; L.new(f,k.inputs['Factor'])
        for v,i in((x,6),(y,7)):
            if isinstance(v,tuple): k.inputs[i].default_value=(*v,1)
            else: L.new(v,k.inputs[i])
        return k.outputs[2]
    big=noise(.7*scale/6,6,.7); fine=noise(scale*2.5)
    dark=tuple(c*.45 for c in col); c=mix(ramp(big,.35,.65),dark,col)
    ao=N.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value=.45; ao.samples=6
    c=mix(ramp(ao.outputs['AO'],.25,.85),tuple(x*(1-dirt)*.5 for x in col),c)
    if wear:
        bv=N.new('ShaderNodeBevel'); bv.samples=6; bv.inputs['Radius'].default_value=.09
        d=N.new('ShaderNodeVectorMath'); d.operation='DOT_PRODUCT'; L.new(bv.outputs[0],d.inputs[0]); L.new(tc.outputs['Normal'],d.inputs[1])
        inv=N.new('ShaderNodeMath'); inv.operation='SUBTRACT'; inv.inputs[0].default_value=1; L.new(d.outputs['Value'],inv.inputs[1])
        e=ramp(inv.outputs[0],.01,.09); p=ramp(noise(scale*.9,10,.75),.60,.66)
        mx=N.new('ShaderNodeMath'); mx.operation='MAXIMUM'; L.new(e,mx.inputs[0]); L.new(p,mx.inputs[1])
        c=mix(mx.outputs[0],c,wear); L.new(ramp(mx.outputs[0],0,1),b.inputs['Metallic']) if not met else None
    L.new(c,b.inputs['Base Color'])
    rr=N.new('ShaderNodeMapRange'); L.new(fine,rr.inputs['Value']); rr.inputs['From Min'].default_value=.3; rr.inputs['From Max'].default_value=.7; rr.inputs['To Min'].default_value=max(.05,ro-.15); rr.inputs['To Max'].default_value=min(1,ro+.18); L.new(rr.outputs['Result'],b.inputs['Roughness'])
    bp=N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=bump*4; bp.inputs['Distance'].default_value=.02; L.new(fine,bp.inputs['Height']); L.new(bp.outputs[0],b.inputs['Normal'])
    return m
HOT=(1,.42,.07) if A else (1,.5,.12)
if A:
    body=mat('b',(.10,.125,.13),0,.42,(.42,.40,.37),.7); inner=mat('i',(.045,.055,.058),0,.55,(.25,.24,.22),.8)
    metal=mat('m',(.80,.36,.17),1,.30,None,.7); bolt=mat('bo',(.42,.40,.37),1,.35,None,.7); grip=mat('g',(.028,.026,.025),0,.28,None,.5,coat=.6)
    plate=mat('p',(.85,.78,.60),0,.5,(.2,.17,.13),.5); ink=mat('k',(.02,.02,.02),0,.5,None,0); rub=mat('r',(.022,.022,.024),0,.55,None,.4); tag=plate if A else mat('tg',(.80,.73,.58),0,.25,None,.4,coat=.6); btn=mat('bt',(.62,.045,.018),0,.32,(.35,.3,.27),.6,coat=.4)
else:
    body=mat('b',(.70,.64,.50),0,.22,(.10,.075,.05),.55,coat=.7,scale=3,bump=.01); inner=mat('i',(.045,.022,.012),0,.3,None,.5,coat=.8)
    metal=mat('m',(.86,.58,.22),1,.2,None,.65); bolt=mat('bo',(.80,.52,.20),1,.24,None,.6); grip=mat('g',(.16,.012,.008),0,.16,None,.4,coat=1)
    plate=mat('p',(.86,.58,.22),1,.25,None,.4); ink=mat('k',(.03,.015,.01),0,.5,None,0); rub=mat('r',(.16,.075,.03),0,.75,None,.6,scale=20,bump=.2); tag=plate if A else mat('tg',(.80,.73,.58),0,.25,None,.4,coat=.6); btn=mat('bt',(.50,.02,.012),0,.14,None,.5,coat=1)
hot=mat('h',(1,.27,.02),em=3.2); warm=mat('w',(1,.3,.03),em=3); glass=mat('gl',(.9,.95,.95),0,.04,trans=1); scr=mat('s',(.006,.010,.011),0,.4,None,0,coat=1); offc=mat('of',(.05,.035,.025),0,.4,None,0)
def fin(o,m,bev=0,seg=3):
    o.data.materials.clear(); o.data.materials.append(m)
    if hasattr(o.data,'polygons'):
        for p in o.data.polygons: p.material_index=0
    if bev:
        k=o.modifiers.new('b','BEVEL'); k.width=bev; k.segments=seg; k.limit_method='ANGLE'
    try:
        for p in o.data.polygons: p.use_smooth=True
        if bev: o.modifiers.new('w','WEIGHTED_NORMAL')
    except Exception: pass
    return o
def box(x,y,z,w,d,h,m,bev=.06,rot=None):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z)); o=bpy.context.object; o.scale=(w,d,h); bpy.ops.object.transform_apply(location=False,rotation=False)
    if rot:o.rotation_euler=rot
    return fin(o,m,bev)
def cyl(a,b,r,m,bev=.03,v=40):
    a,b=Vector(a),Vector(b); d=b-a; bpy.ops.mesh.primitive_cylinder_add(radius=r,depth=d.length,location=(a+b)/2,vertices=v); o=bpy.context.object; o.rotation_euler=d.to_track_quat('Z','Y').to_euler(); return fin(o,m,bev)
def frame(x,z,w,h,y0,y1,holes,m,bev=.09):  # plate with cut windows
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x,(y0+y1)/2,z)); o=bpy.context.object; o.scale=(w,abs(y1-y0),h); bpy.ops.object.transform_apply(location=False,rotation=False)
    for (hx,hz,hw,hh) in holes:
        bpy.ops.mesh.primitive_cube_add(size=1,location=(hx,(y0+y1)/2,hz)); c=bpy.context.object; c.scale=(hw,3,hh); bpy.ops.object.transform_apply(location=False,rotation=False)
        q=o.modifiers.new('c','BOOLEAN'); q.operation='DIFFERENCE'; q.object=c; q.solver='EXACT'; bpy.context.view_layer.objects.active=o; bpy.ops.object.modifier_apply(modifier='c'); bpy.data.objects.remove(c)
    return fin(o,m,bev,4)
def screw(x,z,y,r=.13,m=None):
    cyl((x,y+.05,z),(x,y-.07,z),r,m or bolt,.03,6 if A else 32)
    if not A: a=random.random()*3; box(x,y-.075,z,r*1.6,.02,.035,ink,0,(0,a,0))
def cable(pts,r,m):
    c=bpy.data.curves.new('c','CURVE'); c.dimensions='3D'; c.bevel_depth=r; c.bevel_resolution=6; c.resolution_u=24; s=c.splines.new('NURBS'); s.points.add(len(pts)-1)
    for p,q in zip(s.points,pts): p.co=(*q,1)
    s.use_endpoint_u=True; s.order_u=4; o=bpy.data.objects.new('c',c); sc.collection.objects.link(o); c.materials.append(m); return o
def light(x,y,z,e,col,r=.3):
    l=bpy.data.lights.new('l','POINT'); l.energy=e; l.color=col; l.shadow_soft_size=r; o=bpy.data.objects.new('l',l); o.location=(x,y,z); sc.collection.objects.link(o)
def area(loc,e,col,size,tgt=(0,0,0),g=True):
    l=bpy.data.lights.new('a','AREA'); l.energy=e; l.color=col; l.size=size; o=bpy.data.objects.new('a',l); o.location=loc; o.rotation_euler=(Vector(tgt)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); sc.collection.objects.link(o); o.visible_glossy=g; keep.add(o.name)
keep=set()
def world():
    area((-8,-6,9),1150,(.45,.75,.85),6); area((9,-6,6),420,(.35,.65,.8),4); area((0,-9,-9),170,(.6,.75,.8),5,(0,0,-4),False)
    w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; bg=next(n for n in w.node_tree.nodes if n.type=='BACKGROUND'); bg.inputs[0].default_value=(.10,.16,.18,1); bg.inputs[1].default_value=.45
    cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); sc.collection.objects.link(co); sc.camera=co; cam.lens=90; cam.sensor_fit='HORIZONTAL'; cam.sensor_width=36; keep.add('c')
    sc.render.engine='CYCLES'; sc.cycles.samples=S; sc.cycles.use_denoising=True; sc.cycles.max_bounces=6; sc.render.film_transparent=True; sc.cycles.adaptive_threshold=.03
    sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'; sc.render.image_settings.file_format='PNG'; sc.render.image_settings.color_mode='RGBA'
def shot(n,x,z,w,h,pw,tilt=0):  # shows w by h units around (x, z), pw pixels wide
    co=sc.camera; d=22; co.location=(x,-d,z+tilt); co.rotation_euler=(Vector((x,0,z))-co.location).to_track_quat('-Z','Y').to_euler(); co.data.sensor_width=36; co.data.lens=36*d/w
    sc.render.resolution_x=pw; sc.render.resolution_y=round(pw*h/w); sc.render.filepath=f'{OUT}/{n}.png'; bpy.ops.render.render(write_still=True)
def clear():
    for o in list(bpy.data.objects):
        if o.name not in keep: bpy.data.objects.remove(o)
world(); want=lambda n: not only or n in only
R=1.42; PY=-.18
ivory=mat('iv',(.86,.78,.60),0,.3,None,.55,coat=.5)
def mech(th,h):
    clear(); area((-1.5,-7,3),150,(.8,.9,.95),2); keep.discard(bpy.context.scene.collection.objects[-1].name); a=math.radians(th); s=math.cos(a); up=th<90; bl=hot if h else metal
    box(0,.75,0,2.6,.3,5,inner,0)
    for q in(1,-1):
        z=q*1.42; live=h and up==(q==1)
        box(0,.45,z,.92,.3,.62,rub,.06)
        for k in(-.2,.2): box(k,.05,z,.09,.62,.46,metal,.03)
        for k in(-.36,.36): screw(k,z+.18,.28,.06)
        cyl((0,.3,z+q*.22),(0,.3,z+q*.9),.15,hot if live else bolt,.02)
    box(0,.45,0,.98,.3,.62,rub,.06)
    for k in(-.24,.24): box(k,.0,0,.1,.8,.46,metal,.04)
    cyl((-.38,PY,0),(.38,PY,0),.1,bolt,.02)
    p=Vector((0,PY-math.sin(a)*1.5,s*1.5)); c=Vector((0,PY,0)); m=(p+c)/2
    o=box(*m,.2,.13,1.6,bl,.03); o.rotation_euler=(a,0,0)
    g0=c+(p-c)*.68; g=g0+Vector((0,-.6*abs(s)-.12,0)); 
    if abs(s)>.1: cyl(g0,g,.085,bolt,.02)
    cyl(g+Vector((-.52,0,0)),g+Vector((.52,0,0)),.24,ivory,.1)
    for k in(-.54,.54): cyl(g+Vector((k-.03,0,0)),g+Vector((k+.03,0,0)),.262,bolt,.02)
    if h: light(0,-.6,s*.9,60,HOT,.25)
if want('mech'):
    for i,t in enumerate((0,25,55,90,125,155,180)): mech(t,False); shot(f'm{i}',0,0,2,4.1,250,.9)
    mech(0,True); shot('m7',0,0,2,4.1,250,.9); mech(180,True); shot('m8',0,0,2,4.1,250,.9)
X=[-2.933,-.978,.978,2.933]
if want('cab'):
    for H in(-1,0,1,2,3):
        clear(); box(0,.3,-.32,8.4,1.0,.5,body,.09); box(0,-.05,-.05,8.6,.45,.2,bolt,.06)
        for i,x in enumerate(X):
            h=i==H; e=-1 if i<2 else 1; far=i in(1,2)
            cable([(x,.3,-.2),(x,.3,.5),(x,.2+.5*far,.85+.5*far),(x+e*.5,.3+.9*far,1.05+.6*far),(e*4.2,.3+1.2*far,.9+.5*far),(e*6.5,.4+1.2*far,.4+.4*far)],.10 if h else .19,hot if h else rub)
            cyl((x,.3,0),(x,.3,.42),.29,bolt,.06)
            if not h:
                for q in range(3): cyl((x,.3,.44+q*.12),(x,.3,.51+q*.12),.24,rub,.02)
            else: light(x,-.6,.6,60,HOT,.3); light(x+e*1,-.5,1.3,70,HOT,.3)
        shot(f'c{H+1}',0,.72,8.2,2.0,920,0)
if want('fuse'):
    for k in(0,1):
        clear()
        for e in(-1,1): cyl((e*.42,.25,0),(e*.68,.25,0),.30,metal,.04)
        cyl((-.44,.25,0),(.44,.25,0),.25,glass,0); cyl((-.44,.25,0),(.44,.25,0),.12 if k else .035,hot if k else offc,0)
        if k: light(0,-.35,0,9,HOT,.2)
        shot(f'f{k}',0,0,1.5,.72,180)
if want('plate'):
    clear(); box(0,.4,0,14,.3,24,body,0); shot('plate',0,0,8.2,16,500)
if want('hole'):
    clear(); box(0,.75,0,8,.3,8,inner,0); frame(0,0,8,8,.7,0,[(0,0,2.6,2.6)],body,.1); shot('hole',0,0,3.1,3.1,330)
if want('btn'):
    dk=mat('dk',(.16,.20,.205),0,.4,(.5,.47,.42),.5)
    for n,m in(('red',btn),('dark',dk)): clear(); box(0,.2,0,4,.7,1.6,m,.16); shot('b-'+n,0,0,4.04,1.64,360)
if want('tag'):
    clear(); box(0,.2,0,.9,.1,.9,plate,.05)
    for k in(-.36,.36):
        for q in(-.36,.36): screw(k,q,.15,.035)
    shot('tag',0,0,.94,.94,96)
if want('plaque'):
    clear(); box(0,.2,0,5,.3,5,body,.1)
    for k in(-2.25,2.25):
        for q in(-2.25,2.25): screw(k,q,.05,.12)
    shot('plaque',0,0,5.04,5.04,480)
