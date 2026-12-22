# The machine with its lever and rail, the room, and the buttons. See common.py.
from common import *
world()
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

ivory=mat('iv',(.86,.78,.60),0,.3,None,.55,coat=.5); brass=mat('br',(.80,.50,.20),1,.27,None,.65)
W,H,CZ,PXW=8.2,6.6,.45,1000
def cam():
    co=sc.camera; d=24; el=math.radians(24); co.location=(0,.8-d*math.cos(el),CZ+d*math.sin(el)); co.rotation_euler=(Vector((0,.8,CZ))-co.location).to_track_quat('-Z','Y').to_euler(); co.data.lens=36*d/W
    sc.render.resolution_x=PXW; sc.render.resolution_y=round(PXW*H/W)
def snap(n,crop=None):
    cam(); r=sc.render; r.use_border=bool(crop); r.use_crop_to_border=bool(crop)
    if crop: r.border_min_x,r.border_min_y,r.border_max_x,r.border_max_y=crop
    r.filepath=f'{OUT}/{n}.png'; bpy.ops.render.render(write_still=True)
def machine(rail,ang,hotl=0):
    clear(); random.seed(5)
    box(0,2.1,-1.55,8.0,4.2,3.1,body,.16); box(0,1.75,.05,2.3,3.3,.22,steel,.08); box(0,1.75,.14,.62,2.7,.14,black,.03)
    for s in(-1,1):
        for y in(.4,3.1): cyl((s*.95,y,.1),(s*.95,y,.22),.12,bolt,.03,6)
        cyl((s*2.6,2.2,0),(s*2.6,2.2,.5),.36,bolt,.06); cable([(s*2.6,2.2,.4),(s*2.6,2.2,1.3),(s*3.0,2.6,2.0),(s*4.4,3.2,2.2),(s*6,4,1.4)],.2,rub)
        cyl((s*3.45,-.02,-2.55),(s*3.45,-.12,-2.55),.13,bolt,.03,6); cyl((s*3.45,-.02,-.4),(s*3.45,-.12,-.4),.13,bolt,.03,6)
        box(s*1.75,.55,.08,.75,.5,.12,plate,.04)
    box(0,-.04,-1.42,7.3,.2,1.25,rub,.08); box(0,-.12,-1.42,7.0,.12,1.0,black,.04)
    for k in range(5):
        x=(k-2)*1.38; lit=k<rail
        for e in(-1,1): cyl((x+e*.40,-.3,-1.42),(x+e*.62,-.3,-1.42),.32,metal,.04)
        cyl((x-.42,-.3,-1.42),(x+.42,-.3,-1.42),.27,glass,0); cyl((x-.42,-.3,-1.42),(x+.42,-.3,-1.42),.13 if lit else .035,hot if lit else offc,0)
        if lit: light(x,-.95,-1.42,11,HOT,.2)
    if ang is None: return
    a=math.radians(ang); P=Vector((0,1.75,.1)); d=Vector((0,-math.sin(a),math.cos(a))); m=hot if hotl else metal
    ball2=lambda p,r,mm,sc_=(1,1,1): (bpy.ops.mesh.primitive_uv_sphere_add(radius=r,location=p,segments=48,ring_count=32),fin(bpy.context.object,mm))
    cyl(P,P+d*.55,.34,rub,.1); cyl(P+d*.4,P+d*2.2,.12,m,.03); cyl(P+d*1.95,P+d*2.1,.24,bolt,.04); cyl(P+d*2.1,P+d*2.95,.27,ivory,.12); ball2(P+d*3.05,.36,ivory)
    if hotl:
        light(*(P+d*1.2+Vector((0,-.7,.2))),90,HOT,.25)
steel=mat('st',(.17,.21,.215),0,.38,(.55,.50,.44),.7); black=mat('bk',(.004,.005,.006),0,.6,None,0)
FU=(0,0,1,.44)
sc.render.use_border=False
if want('hole'):
    clear(); box(0,.75,0,8,.3,8,inner,0); frame(0,0,8,8,.7,0,[(0,0,2.6,2.6)],body,.1); shot('hole',0,0,3.1,3.1,330)
if want('btn'):
    dk=mat('dk',(.16,.20,.205),0,.4,(.5,.47,.42),.5)
    for n,m in(('red',btn),('dark',dk)): clear(); box(0,.2,0,4,.7,1.6,m,.16); shot('b-'+n,0,0,4.04,1.64,360)
if want('plaque'):
    clear(); box(0,.2,0,5,.3,5,body,.1)
    for k in(-2.25,2.25):
        for q in(-2.25,2.25): screw(k,q,.05,.12)
    shot('plaque',0,0,5.04,5.04,480)
if want('base'): machine(0,None); snap('base')
if want('rail'):
    for r in range(1,6): machine(r,None); snap(f'rail{r}',(.04,.04,.96,.31))
if want('lever'):
    for i,(a,h) in enumerate([(0,0),(20,0),(42,0),(66,0),(-18,0),(-36,0),(-52,0),(66,1),(-52,1)]): machine(1,a,h); snap(f'lev{i}',(.27,.32,.73,1))
if want('room'):
    clear(); random.seed(8); wallm=mat('wa',(.055,.075,.08),0,.6,(.16,.12,.08),.8,scale=2); box(0,6,0,30,.4,40,wallm,0)
    for i in range(-4,5): box(i*2.6,5.6,0,.34,.5,40,wallm,.06); [screw(i*2.6,z*1.6,5.3,.12) for z in range(-7,8)]
    for z in(-5.5,3.6): box(0,5.55,z,30,.45,.5,wallm,.06)
    for x,r in((-3.7,.34),(-2.8,.2),(3.6,.42)): cyl((x,4.8,-12),(x,4.8,12),r,rub,0); [cyl((x,4.8,z),(x,4.8,z+.3),r*1.3,bolt,.04) for z in(-6,-1.4,2.6,6.5)]
    light(0,1.5,1,900,(1,.5,.18),1.2); light(0,2,6,250,(1,.55,.25),.6)
    co=sc.camera; co.location=(0,-22,1); co.rotation_euler=(math.pi/2,0,0); co.data.lens=36*22/11.5; sc.render.resolution_x=700; sc.render.resolution_y=1000; sc.render.use_border=False; sc.render.filepath=f'{OUT}/room.png'; bpy.ops.render.render(write_still=True)
