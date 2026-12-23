# The nine lamps, each in four poses: calm, sly, hurt, off. See common.py.
from common import *
import common, numpy as np
common.lights=LAMPLIGHT; world()
_l=light
def light(*a):
    _l(*a); sc.collection.objects[-1].visible_glossy=False
sc.cycles.film_transparent_glass=True; sc.cycles.max_bounces=10
def mesh(v,f,m,smooth=True,sub=0,thick=0):
    me=bpy.data.meshes.new('m'); me.from_pydata([tuple(map(float,p)) for p in v],[],f); o=bpy.data.objects.new('m',me); sc.collection.objects.link(o); me.materials.append(m)
    for p in me.polygons: p.use_smooth=smooth
    if thick: k=o.modifiers.new('s','SOLIDIFY'); k.thickness=thick
    if sub: k=o.modifiers.new('u','SUBSURF'); k.levels=k.render_levels=sub
    return o
def lathe(prof,m,x=0,y=0,z=0,a0=0,a1=360,n=64,sx=1,sy=1,sub=1,thick=0,lean=0):  # prof = (radius, height) from bottom to top; angle 0 faces the player
    full=a1-a0>=360; v=[];f=[]; k=n if full else n+1
    for r,h in prof:
        for i in range(k):
            a=math.radians(a0+(a1-a0)*i/n); v.append((x+math.sin(a)*r*sx,y-math.cos(a)*r*sy+lean*h,z+h))
    for j in range(len(prof)-1):
        for i in range(n if full else n): q=(i+1)%k; f.append((j*k+i,j*k+q,(j+1)*k+q,(j+1)*k+i))
    return mesh(v,f,m,sub=sub,thick=thick)
def ball(x,y,z,r,m,s=(1,1,1)):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r,location=(x,y,z),segments=64,ring_count=40); o=bpy.context.object; o.scale=s; return fin(o,m)
def ring(x,y,z,R_,r,m):
    bpy.ops.mesh.primitive_torus_add(location=(x,y,z),major_radius=R_,minor_radius=r,rotation=(math.pi/2,0,0),major_segments=64,minor_segments=16); return fin(bpy.context.object,m)
HOTC=(1,.27,.02)
steel=mat('st',(.17,.21,.215),0,.38,(.55,.50,.44),.7); steel2=mat('s2',(.24,.10,.045),0,.42,(.6,.42,.3),.7); steel3=mat('s3',(.42,.40,.33),0,.4,(.45,.36,.27),.7)
cloth=mat('cl',(.035,.04,.045),0,.85,None,.5,scale=30,bump=.25); cloth2=mat('c2',(.12,.03,.02),0,.85,None,.5,scale=30,bump=.25); lining=mat('li',(.22,.05,.03),0,.8,None,.5,scale=30,bump=.2)
ivory=mat('iv',(.86,.78,.60),0,.3,None,.55,coat=.5); fil=mat('fi',(1,.33,.04),em=9); brass=mat('br',(.80,.50,.20),1,.27,None,.65)
bulbg=mat('bg',(1,.97,.92),0,.02,trans=1); black=mat('bk',(.004,.005,.006),0,.6,None,0); eye=mat('ey',(1,.30,.03),em=8)
def lens(x,z,y,r,lit=1,ringm=None):
    cyl((x,y+.35,z),(x,y-.12,z),r*1.32,ringm or bolt,.05); cyl((x,y,z),(x,y-.16,z),r*1.02,black,.02); cyl((x,y-.1,z),(x,y-.18,z),r*.62*lit,eye,.02); ring(x,y-.15,z,r*1.08,r*.12,brass)
    ball(x,y-.12,z,r*.98,bulbg,(1,.35,1)); light(x,y-1.0,z,14,HOT,.2)
def shoulders(m,w=5.4):
    lathe([(w*.52,-4.6),(w*.52,-3.0),(w*.47,-2.45),(w*.30,-2.05),(.95,-1.9)],m,y=.5,sy=.55)
def hoses(xs,z0=-1.2,z1=-2.4):
    for x in xs: cable([(x,.1,z0+.3),(x*1.1,-.35,z0-.2),(x*1.5,-.5,z1+.4),(x*2,-.2,z1-.4)],.12,rub)
# ---- C: bulbs in coats ----
def coat(m,l,w=1,tie=True):
    lathe([(3.0*w,-4.6),(2.95*w,-3.35),(2.6*w,-2.75),(1.7*w,-2.3),(.8,-2.1)],m,y=.5,sy=.55)
    lathe([(.95,-2.35),(1.15,-1.75),(1.42,-1.25)],m,y=.25,a0=28,a1=332,thick=.12,sub=2)
    for s in(-1,1): mesh([(s*.12,-1.40,-4.6),(s*.42,-1.36,-2.25),(s*1.2,-1.16,-1.95),(s*1.62,-1.12,-2.7),(s*1.1,-1.52,-3.1),(s*.7,-1.5,-3.0)],[(0,5,4),(5,1,2),(5,2,3),(5,3,4),(0,1,5)] if s>0 else [(4,5,0),(2,1,5),(3,2,5),(4,3,5),(5,1,0)],l,False,0,.07)
    mesh([(-.42,-1.02,-2.2),(.42,-1.02,-2.2),(.25,-1.2,-4.6),(-.25,-1.2,-4.6)],[(3,2,1,0)],ivory,False,0,.03)
    if tie:
        for s in(-1,1): mesh([(0,-1.22,-2.35),(s*.5,-1.26,-2.12),(s*.5,-1.26,-2.62)],[(0,1,2) if s>0 else (2,1,0)],btn,False,0,.12)
        ball(0,-1.28,-2.36,.12,btn)
POSE='calm'
FACES={ # eye shape and mouth points for calm and sly
 'arc':('arc',[(-.4,-.08),(-.13,.06),(.13,-.06),(.4,.06)]), 'round':('round',[(-.32,0),(-.1,-.02),(.1,-.02),(.32,0)]), 'flat':('slit',[(-.42,-.03),(-.15,-.03),(.15,-.03),(.42,-.03)]), 'slit':('slit',[(-.5,.06),(-.25,-.08),(.25,-.08),(.5,.06)]),
 'coil':('coil',[(-.5,0),(-.25,-.02),(.25,-.02),(.5,0)]), 'bar':('bar',[(-.45,-.1),(-.2,.05),(.2,.05),(.45,-.1)]), 'lash':('lash',[(-.3,.05),(-.12,-.1),(.12,-.1),(.3,.05)]) }
def filament(face,cx,hz,sz,y=-.12,bz=-1.5,wires=True):
    off=POSE=='off'; m=bolt if off else fil; w=1.0
    kind,mouth=FACES[face]
    if POSE=='sly': mouth=[(-.62,.24),(-.35,-.2),(.35,-.2),(.62,.24)]; kind={'arc':'slit','round':'half','bar':'slit'}.get(kind,kind)
    if POSE=='hurt': kind='x'; mouth=[(-.55,-.1),(-.37,.13),(-.18,-.13),(0,.13),(.18,-.13),(.37,.13),(.55,-.1)]
    if off: kind='x'; mouth=[(-.4,-.12),(-.15,.08),(.15,.08),(.4,-.12)]
    P=lambda x,z:(cx+x*sz,y,hz+z*sz)
    def c(pts,r=.042,close=False): cable([P(*p) for p in pts],r*sz**.5*w,m)
    for s in(-1,1):
        x=s*.44
        if wires: cable([(cx+s*.07,.1,bz+.65),(cx+s*.25,.05,bz+1.0),(cx+s*.85*sz,0,hz-.4),P(x+s*.30,.12)],.02,bolt)
        if kind=='arc': c([(x-.24,.05),(x-.13,.33),(x+.13,.33),(x+.24,.05)])
        elif kind=='round': c([(x+.2*math.cos(t*math.pi/6),.16+.2*math.sin(t*math.pi/6)) for t in range(14)])
        elif kind=='half': c([(x-.24,.2),(x+.24,.2)]); c([(x-.2,.17),(x-.12,-.06),(x+.12,-.06),(x+.2,.17)])
        elif kind=='slit': c([(x-s*.26,.02),(x,.12),(x+s*.27,.32)],.045)
        elif kind=='coil': c([(x+math.cos(t*.7)*(.05+t*.0125),.14+math.sin(t*.7)*(.05+t*.0125)) for t in range(18)],.034)
        elif kind=='bar': c([(x-.24,.10),(x+.24,.10)],.05); c([(x-s*.28,.20),(x+s*.3,.38)],.055)
        elif kind=='lash': c([(x-.26,.16),(x-.1,.0),(x+.1,.0),(x+.26,.16)]); [c([(x+k*.12,.04+abs(k)*.05),(x+k*.2,-.12+abs(k)*.06)],.028) for k in(-1.5,-.5,.5,1.5)]
        elif kind=='x':
            for q in(-1,1): c([(x-.18,.14-q*.18),(x+.18,.14+q*.18)],.05)
    c([(a,b-.48) for a,b in mouth],.042)
    if not off:
        k={'calm':1,'sly':1,'hurt':2.6}[POSE]; light(cx,-.9,hz,34*k*sz,HOT,.35); light(cx,.3,hz-.1,12*k*sz,HOT,.2)
        if POSE=='hurt': light(cx,-1.6,hz-1.6,60,HOT,.4)
def bulb(prof,face,bz=-1.5,hz=.75,sz=1,cx=0,k=1,glass=None):
    lathe([(r*k,bz+(h-bz)*k) for r,h in prof],glass or bulbg,x=cx,y=.1,sub=2,n=72); r=.62*k
    for q in range(4): lathe([(r-.03,bz-.62+q*.17),(r+.05,bz-.55+q*.17),(r-.03,bz-.47+q*.17)],brass,x=cx,y=.1)
    lathe([(r+.1,bz+.02),(r+.13,bz+.12),(r+.02,bz+.3)],brass,x=cx,y=.1); cyl((cx,.1,bz+.1),(cx,.1,bz+.65),.16*k,bolt,.05); filament(face,cx,hz,sz,bz=bz)
soot=mat('so',(.35,.33,.30),0,.12,trans=1); mirror=mat('mi',(.75,.78,.80),1,.10,None,.35); gold=mat('go',(.95,.62,.22),1,.2,None,.5); cloth3=mat('c3',(.05,.10,.10),0,.85,None,.5,scale=30,bump=.25); cloth4=mat('c4',(.20,.15,.09),0,.85,None,.5,scale=30,bump=.25); fur=mat('fu',(.30,.02,.03),0,.95,None,.6,scale=14,bump=.6)
PEAR=[(.60,-1.4),(.66,-1.05),(.95,-.45),(1.35,.2),(1.5,.85),(1.36,1.5),(.95,2.0),(.45,2.22),(.0,2.27)]
TUBE=[(.62,-1.4),(.95,-1.1),(1.05,-.7),(1.05,1.6),(.98,2.1),(.65,2.5),(.22,2.62),(.10,2.85),(.0,2.9)]
GLOBE=[(.60,-1.4),(.75,-1.12),(1.35,-.65),(1.72,.1),(1.75,.75),(1.45,1.45),(.85,1.9),(.0,2.05)]
dull=mat('du',(.40,.24,.08),1,.6,None,.6); FLAME=[(.58,-1.4),(.72,-1.1),(1.2,-.4),(1.38,.35),(1.2,1.1),(.8,1.75),(.42,2.3),(.12,2.75),(.0,2.85)]
WIDE=[(.62,-1.4),(.95,-1.2),(1.7,-.7),(2.0,.1),(1.95,.85),(1.6,1.45),(.9,1.8),(.0,1.92)]
def scarf(m):
    for z,r in((-1.98,1.0),(-1.72,.88)): lathe([(r-.2,z-.2),(r+.02,z-.14),(r+.08,z),(r+.02,z+.14),(r-.2,z+.2)],m,y=.05,sub=2)
    mesh([(.35,-1.1,-1.9),(.95,-1.0,-1.9),(1.15,-1.45,-3.6),(.55,-1.5,-3.6)],[(3,2,1,0)],m,False,0,.12)
def DIM(): coat(cloth3,cloth3,.95,False); bulb([(r*.94,h*.94-.08) for r,h in PEAR],'round',hz=.7,sz=.92); scarf(fur)
def FLICK():
    coat(cloth2,cloth,1.05); bulb(GLOBE,'flat',hz=.6,sz=1.15); lathe([(2.0,1.42),(1.95,1.36),(1.4,1.5),(1.36,1.62),(1.36,2.35),(1.15,2.62),(.5,2.72),(.0,2.72)],cloth,y=.15,sub=2,sx=.95); lathe([(1.375,1.62),(1.39,1.62),(1.39,1.86),(1.375,1.86)],btn,y=.15,sx=.95)
def AMPER():
    coat(steel,rub,1.12,False); bulb(WIDE,'bar',hz=.35,sz=1.3)
    lathe([(1.3,-1.75),(1.62,-1.62),(1.62,-1.2),(1.35,-1.08)],bolt,y=.15)
    for i in range(-3,4): a=i*.36; screw(math.sin(a)*1.62,-1.42,.15-math.cos(a)*1.62,.09)
    for k in(-1,1): [screw(k*(1.9+.35*q),-2.75-.18*q,-1.25,.11) for q in range(3)]
def VERA():
    coat(fur,cloth,.92,False); bulb(FLAME,'lash',hz=.35,sz=.98)
    random.seed(2)
    for i in range(26): a=(i/25-.5)*5.2; ball(math.sin(a)*1.45+random.uniform(-.1,.1),.3-math.cos(a)*1.25,-1.95+random.uniform(-.15,.2),random.uniform(.3,.44),fur)
    ball(0,-1.35,-2.45,.17,gold)
def GLINT():
    coat(cloth,cloth4,1); bulb(PEAR,'arc',hz=.45,sz=1.0); lathe([(1.54,1.0),(1.44,1.42),(1.02,2.0),(.5,2.26),(.0,2.31)],mirror,y=.1,sub=2)
def NIXIE():
    coat(cloth3,cloth4,.95,False); bulb(TUBE,'coil',hz=.85,sz=.95); [lathe([(1.06,z),(1.09,z+.05),(1.06,z+.1)],bolt,y=.1) for z in(-.75,1.75)]
    for k in range(9): a=k/9*6.28; cyl((math.sin(a)*.85,.1-math.cos(a)*.85,-.9),(math.sin(a)*.85,.1-math.cos(a)*.85,2.0),.015,bolt,0,8)
def CAGE():
    coat(steel2,rub,1.12,False); bulb(GLOBE,'bar',hz=.45,sz=1.1)
    for i in range(12):
        a=i/12*6.283+.13; X_=math.sin(a);Y_=-math.cos(a); cable([(X_*1.0,.1+Y_*1.0,-1.5),(X_*1.95,.1+Y_*1.95,-1.0),(X_*2.05,.1+Y_*2.05,.6),(X_*1.6,.1+Y_*1.6,2.1),(X_*.3,.1+Y_*.3,2.6)],.055,bolt)
    for z,r in((-.55,1.9),(1.55,1.62)): bpy.ops.mesh.primitive_torus_add(location=(0,.1,z),major_radius=r,minor_radius=.07,major_segments=64); fin(bpy.context.object,bolt)
    cyl((0,.1,2.5),(0,.1,2.75),.35,bolt,.05); box(0,-1.75,-2.2,.75,.3,.7,brass,.1); ring(0,-1.75,-1.75,.25,.07,bolt)
def TWIN():
    coat(cloth4,cloth,1.15,False)
    for s,f in((-1,'round'),(1,'arc')): bulb(PEAR,f,bz=-1.45,hz=.25,sz=.80,cx=s*1.35,k=.80)
def ARC():
    coat(cloth,cloth2,1.1,False)
    lathe([(1.9,-1.55),(2.15,-1.2),(2.3,.2),(2.15,1.6),(1.7,2.2)],gold,y=.6,a0=70,a1=290,thick=.1).data.materials[0]=dull
    for i in range(9): a=(i/8-.5)*3.0; cyl((math.sin(a)*2.0,.5,.5+math.cos(a)*1.7),(math.sin(a)*2.7,.5,.5+math.cos(a)*2.45),.07,gold,.02); ball(math.sin(a)*2.72,.5,.5+math.cos(a)*2.47,.13,bolt if POSE=='off' else eye)
    bulb(GLOBE,'slit',hz=.5,sz=1.12)
def LIFE():
    global fil
    bulb(PEAR,'coil',hz=.7,sz=1.0) if 0 else None
    lathe([(r,h) for r,h in PEAR],bulbg,y=.1,sub=2,n=72)
    for q in range(4): lathe([(.59,-2.12+q*.17),(.67,-2.05+q*.17),(.59,-1.97+q*.17)],brass,y=.1)
    m=bolt if POSE=='off' else fil; cable([(-.3,.1,-1.2),(-.55,0,.4),(-.3,0,1.0),(-.15,0,.5),(0,0,1.0),(.15,0,.5),(.3,0,1.0),(.55,0,.4),(.3,.1,-1.2)],.10,m)
    if POSE!='off': light(0,-1.2,.7,90,HOT,.4); ball(0,.1,.7,.55,fil)
ALLC='DIM FLICK AMPER VERA GLINT NIXIE CAGE TWIN ARC LIFE'.split()
for n in ALLC:
    for POSE in (os.environ.get('POSES') or 'calm sly hurt off').split():
        if only and n not in only: continue
        clear(); random.seed(4); globals()[n](); os.makedirs(OUT+'/lamps',exist_ok=True); shot(f'lamps/{n}-{POSE}',0,*((-.35,6.2,6.9,int(os.environ.get('PX','560'))) if n!='LIFE' else (.05,3.4,4.7,90)),.4)
