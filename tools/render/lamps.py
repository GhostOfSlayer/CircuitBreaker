# The ten lamps, each in four poses: calm, sly, hurt, off. See common.py. `python lamps.py 72 FLICK` renders one lamp;
# POSES="calm off" and PX=420 in the environment make quick tries. Every lit pose also gets an NAME-pose.E.png: only the glowing wire, for pack.py.
from common import *
import common, numpy as np
common.lights=lambda: (area((-7,-7,7),800,(.55,.80,.90),3.2), area((8,2,5),1300,(.42,.72,.9),3), area((-7,4,3),700,(.40,.70,.9),2.5,(0,0,0),False), area((1.5,-5.5,-6),330,(1,.42,.10),2.5,(0,0,-1),False), area((4.5,-8,2.5),160,(1,.86,.7),1.6,(0,0,0),False))
world(); sc.cycles.film_transparent_glass=True; sc.cycles.max_bounces=12; sc.cycles.transmission_bounces=12; sc.cycles.caustics_refractive=False; sc.cycles.caustics_reflective=False
sc.cycles.sample_clamp_indirect=4; sc.render.use_persistent_data=True
import warnings; warnings.filterwarnings('ignore')
try: sc.cycles_curves.shape='RIBBONS'
except Exception: pass
POSE='calm'; EM=[]
def lamp(*a): light(*a); o=sc.collection.objects[-1]; o.visible_glossy=o.visible_transmission=o.visible_camera=False   # only what it lights is seen, never the light itself
# ---------- materials ----------
def cloth(n,col,stripe=None,weave=42,sheen=.5,ro=.85,tint=None,folds=.5):
    m=bpy.data.materials.new(n); m.use_nodes=True; N=m.node_tree.nodes; L=m.node_tree.links; b=next(x for x in N if x.type=='BSDF_PRINCIPLED')
    b.inputs['Roughness'].default_value=ro; b.inputs['Sheen Weight'].default_value=sheen; b.inputs['Sheen Roughness'].default_value=.35; b.inputs['Sheen Tint'].default_value=(*(tint or tuple(min(1,c*3+.1) for c in col)),1)
    g=N.new('ShaderNodeNewGeometry'); pos=g.outputs['Position']
    def tex(t,**k):
        x=N.new(t); L.new(pos,x.inputs['Vector'])
        for a,v in k.items(): (x.inputs[a.replace('_',' ')].__setattr__('default_value',v) if a.replace('_',' ') in x.inputs else setattr(x,a,v))
        return x
    big=tex('ShaderNodeTexNoise',Scale=1.3,Detail=4.); mr=N.new('ShaderNodeMapRange'); mr.inputs['To Min'].default_value=.72; mr.inputs['To Max'].default_value=1.2; L.new(big.outputs['Fac'],mr.inputs['Value'])
    mul=N.new('ShaderNodeVectorMath'); mul.operation='SCALE'; mul.inputs[0].default_value=col; L.new(mr.outputs[0],mul.inputs['Scale']); out=mul.outputs[0]
    if stripe:
        sx=N.new('ShaderNodeSeparateXYZ'); L.new(pos,sx.inputs[0]); mo=N.new('ShaderNodeMath'); mo.operation='PINGPONG'; mo.inputs[1].default_value=.13; L.new(sx.outputs[0],mo.inputs[0])
        lt=N.new('ShaderNodeMath'); lt.operation='LESS_THAN'; lt.inputs[1].default_value=.009; L.new(mo.outputs[0],lt.inputs[0]); k=N.new('ShaderNodeMix'); k.data_type='RGBA'; L.new(lt.outputs[0],k.inputs['Factor']); L.new(out,k.inputs[6]); k.inputs[7].default_value=(*stripe,1); out=k.outputs[2]
    L.new(out,b.inputs['Base Color'])
    w1=tex('ShaderNodeTexWave',Scale=weave/3.,Distortion=.6,bands_direction='DIAGONAL'); fz=tex('ShaderNodeTexNoise',Scale=45.,Detail=2.); fo=N.new('ShaderNodeTexNoise'); mp=N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(1.5,1.2,.5); mp.inputs['Rotation'].default_value=(0,.5,0); L.new(pos,mp.inputs['Vector']); L.new(mp.outputs[0],fo.inputs['Vector']); fo.inputs['Detail'].default_value=1.5
    prev=None
    for t,s,d in((fo,folds,.35),(w1,.35,.012),(fz,.4,.015)):
        bp=N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=s; bp.inputs['Distance'].default_value=d; L.new(t.outputs['Fac'],bp.inputs['Height'])
        if prev: L.new(prev.outputs[0],bp.inputs['Normal'])
        prev=bp
    L.new(prev.outputs[0],b.inputs['Normal']); return m
def emis(n,strength,edge=(1,.13,.008),core=(1,.50,.14)):
    m=bpy.data.materials.new(n); m.use_nodes=True; N=m.node_tree.nodes; L=m.node_tree.links; N.clear(); o=N.new('ShaderNodeOutputMaterial'); e=N.new('ShaderNodeEmission'); lw=N.new('ShaderNodeLayerWeight'); lw.inputs[0].default_value=.5; k=N.new('ShaderNodeMix'); k.data_type='RGBA'
    L.new(lw.outputs['Facing'],k.inputs['Factor']); k.inputs[6].default_value=(*core,1); k.inputs[7].default_value=(*edge,1); L.new(k.outputs[2],e.inputs[0]); e.inputs[1].default_value=strength; L.new(e.outputs[0],o.inputs[0]); EM.append(m.name); return m
def simple(n,col,met=0,ro=.3,coat=0,trans=0,ior=1.45,sheen=0):
    m=bpy.data.materials.new(n); m.use_nodes=True; b=next(x for x in m.node_tree.nodes if x.type=='BSDF_PRINCIPLED')
    for k,v in(('Base Color',(*col,1)),('Metallic',met),('Roughness',ro),('Coat Weight',coat),('Transmission Weight',trans),('IOR',ior),('Sheen Weight',sheen)): b.inputs[k].default_value=v
    return m
tung=emis('tung',3.6); tungH=emis('tungH',7,(1,.22,.03),(1,.66,.32)); dead=simple('dead',(.62,.58,.53),1,.32); moly=simple('moly',(.55,.50,.45),1,.22)
glassM=simple('glassM',(1,.985,.96),0,.0,0,1); glassS=simple('glassS',(.84,.81,.77),0,.0,0,1); stemG=simple('stemG',(.93,.98,.97),0,.05,0,1)
brass=mat('brass',(.80,.47,.17),1,.24,None,.7,scale=9); gold=simple('gold',(1,.62,.20),1,.16); ceram=simple('ceram',(.03,.028,.027),0,.18,.8); crackM=simple('crackM',(.9,.95,1),0,.25)
pearl=simple('pearl',(.86,.78,.68),0,.18,1); ruby=simple('ruby',(.75,.01,.03),0,.02,1,.55,1.7)
suit=cloth('suit',(.050,.018,.020),(.22,.085,.06)); satin=simple('satin',(.016,.014,.018),0,.42,.08); satin.node_tree.nodes; shirt=cloth('shirt',(.70,.63,.52),None,60,.2,.75,folds=.12); felt=cloth('felt',(.020,.034,.040),None,90,.9,.95,(.35,.55,.6),.25)
ribbon=cloth('ribbon',(.50,.025,.012),None,80,.3,.45,folds=.05); velvet=cloth('velvet',(.16,.004,.010),None,110,1,.75,(1,.20,.18),.9); furbase=cloth('furbase',(.05,.003,.006)); thread=simple('thread',(.45,.22,.12),0,.7)
cardM=simple('cardM',(.88,.82,.68),0,.45,.2); redink=simple('redink',(.6,.015,.01),0,.5)
# ---------- shapes ----------
def mesh(v,f,m,sub=0,thick=0,bev=0,off=-1):
    me=bpy.data.meshes.new('m'); me.from_pydata([tuple(map(float,p)) for p in v],[],f); o=bpy.data.objects.new('m',me); sc.collection.objects.link(o); me.materials.append(m)
    for p in me.polygons: p.use_smooth=True
    if thick: k=o.modifiers.new('s','SOLIDIFY'); k.thickness=thick; k.offset=off
    if bev: k=o.modifiers.new('b','BEVEL'); k.width=bev; k.segments=2; k.limit_method='ANGLE'
    if sub: k=o.modifiers.new('u','SUBSURF'); k.levels=k.render_levels=sub
    return o
def lathe(prof,m,x=0,y=0,z=0,a0=0,a1=360,n=72,sx=1,sy=1,sub=1,thick=0,bev=0,warp=None,off=-1):
    full=a1-a0>=360; v=[];f=[]; k=n if full else n+1
    for r,h in prof:
        for i in range(k):
            a=math.radians(a0+(a1-a0)*i/n); p=(math.sin(a)*r*sx,-math.cos(a)*r*sy,h)
            if warp: p=warp(a,r,*p)
            v.append((x+p[0],y+p[1],z+p[2]))
    for j in range(len(prof)-1):
        for i in range(n): q=(i+1)%k; f.append((j*k+i,j*k+q,(j+1)*k+q,(j+1)*k+i))
    return mesh(v,f,m,sub,thick,bev,off)
def ball(x,y,z,r,m,s=(1,1,1)):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r,location=(x,y,z),segments=48,ring_count=28); o=bpy.context.object; o.scale=s; return fin(o,m)
def smooth(p,it=4):
    p=np.array(p,float)
    for _ in range(it): a,b=p[:-1],p[1:]; q=np.empty((2*len(a),p.shape[1])); q[0::2]=.75*a+.25*b; q[1::2]=.25*a+.75*b; p=np.vstack([p[:1],q,p[-1:]])
    return p
def tube(p,r,m,res=4,taper=None):
    c=bpy.data.curves.new('c','CURVE'); c.dimensions='3D'; c.bevel_depth=r; c.bevel_resolution=res; c.use_fill_caps=True; s=c.splines.new('POLY'); s.points.add(len(p)-1); s.points.foreach_set('co',np.hstack([p,np.ones((len(p),1))]).ravel())
    if taper is not None: s.points.foreach_set('radius',taper)
    s.use_smooth=True; o=bpy.data.objects.new('c',c); sc.collection.objects.link(o); c.materials.append(m); return o
def coil(p,m,R=.050,wire=.019,pitch=.046):   # tungsten wound along a stroke in the xz plane
    d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]; n=max(8,int(d[-1]/pitch*14)); t=np.linspace(0,d[-1],n); q=np.stack([np.interp(t,d,p[:,i]) for i in range(3)],1)
    T=np.gradient(q,axis=0); T/=np.linalg.norm(T,axis=1)[:,None]+1e-9; Nn=np.stack([-T[:,2],0*T[:,0],T[:,0]],1); a=t/pitch*2*math.pi; e=np.clip(np.minimum(t,d[-1]-t)/.05,.25,1)
    tube(q+(np.cos(a)*R*e)[:,None]*Nn+(np.sin(a)*R*e)[:,None]*np.array([0,1,0]),wire,m,2)
# ---------- bulb ----------
PR=np.array([(3.05,-4.8),(3.02,-3.7),(2.86,-3.1),(2.45,-2.66),(1.75,-2.36),(1.1,-2.14),(.85,-1.95)])
_z=np.linspace(-4.8,-1.95,80); _r=np.interp(_z,PR[:,1],PR[:,0]); _r=np.convolve(np.pad(_r,6,'edge'),np.ones(13)/13,'valid')
SX=1.
def front(x,z): r=np.interp(z,_z,_r)*SX; return .5-.55*math.sqrt(max(r*r-x*x,.02))
def torso(m,a0=0,a1=360): lathe([(r,h) for r,h in zip(_r[::3],_z[::3])],m,y=.5,sx=SX,sy=.55*SX,n=96,a0=a0,a1=a1)
def patch(L_,R_,m,off=.06,bulge=0,nu=10,nv=26,thick=.06,s=1,it=3,bev=.02):   # cloth between two edges, lying on the chest
    a,b=smooth(L_,it),smooth(R_,it); f=lambda p:(lambda d:np.stack([np.interp(np.linspace(0,d[-1],nv),d,p[:,i]) for i in(0,1)],1))(np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]); a,b=f(a),f(b); v=[];F=[]
    for j in range(nv):
        for i in range(nu): u=i/(nu-1); x,z=a[j]*(1-u)+b[j]*u; v.append((s*x,front(x,z)-off-bulge*math.sin(math.pi*u),z))
    for j in range(nv-1):
        for i in range(nu-1): q=j*nu+i; k=(q,q+1,q+nu+1,q+nu); F.append(k if s<0 else k[::-1])
    return mesh(v,F,m,1,thick,0,0)
def stitch(p,off,s=1,step=.10):
    q=smooth(p,3); d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(q,axis=0),axis=1))]
    for t in np.arange(.04,d[-1]-.06,step):
        pts=[]
        for w in(t,t+step*.55): x,z=np.interp(w,d,q[:,0]),np.interp(w,d,q[:,1]); pts.append((s*x,front(x,z)-off,z))
        tube(np.array(pts),.009,thread,1)
def face(kind,mouth,hz,sz,bz,y=-.12,cr=1):
    off=POSE=='off'; hurt=POSE=='hurt'; m=dead if off else tungH if hurt else tung
    if POSE=='sly': mouth=[(-.66,.27),(-.40,-.20),(.40,-.20),(.66,.27)]; kind={'lash':'lashsly','round':'half','arc':'slit','bar':'slit','sleep':'slit'}.get(kind,kind)
    if hurt: kind='x'; mouth=[(-.55,-.1),(-.37,.15),(-.18,-.15),(0,.15),(.18,-.15),(.37,.15),(.55,-.1)]
    if off: kind='x'; mouth=[(-.42,-.14),(-.15,.08),(.15,.08),(.42,-.14)]
    P=lambda pts:np.array([(x*sz,y,hz+z*sz) for x,z in pts]); c=lambda pts,R=.05,it=4:coil(P(smooth(pts,it)),m,R*sz*cr,.019*sz)
    thin=lambda pts,r=.022:tube(P(smooth(pts,3)),r*sz,m)
    for s in(-1,1):
        x=s*.44
        tube(smooth([(s*.07,.1,bz+.75),(s*.16,.06,bz+1.05),(s*.62*sz,.02,hz-.75*sz),(s*.86*sz,-.02,hz-.2*sz),((x+s*.29)*sz,y,hz+.13*sz)]),.017,moly)
        if kind in('slit','lashsly'): c([(x-s*.27,.02),(x,.10),(x+s*.28,.33)],.056)
        if kind=='lashsly': [thin([(x+s*(.05+k*.11),.13+k*.09),(x+s*(.12+k*.13),.27+k*.10)]) for k in(0,1,2)]
        if kind=='lash': c([(x-.27,.17),(x-.12,-.03),(x+.12,-.03),(x+.27,.17)],.032); [thin([(x+k*.105,.035+abs(k)*.045),(x+k*.19,-.20+abs(k)*.075)],.024) for k in(-2,-1,0,1,2)]
        if kind=='arc': c([(x-.25,.02),(x-.14,.36),(x+.14,.36),(x+.25,.02)])
        if kind=='sleep': c([(x-.25,.22),(x-.13,-.03),(x+.13,-.03),(x+.25,.22)])
        if kind=='round': coil(P([(x+.2*math.cos(t*math.pi/20),.16+.2*math.sin(t*math.pi/20)) for t in range(41)]),m,.042*sz,.018*sz)
        if kind=='half': c([(x-.25,.21),(x+.25,.21)],.045,0); c([(x-.21,.15),(x-.13,-.10),(x+.13,-.10),(x+.21,.15)],.036)
        if kind=='coil': tube(P([(x+math.cos(t*.22)*(.03+t*.0032),.14+math.sin(t*.22)*(.03+t*.0032)) for t in range(68)]),.028*sz,m)
        if kind=='bar': c([(x-.25,.08),(x+.25,.08)],.05,0); c([(x-s*.29,.20),(x+s*.31,.40)],.056,0)
        if kind=='x': [c([(x-.18,.14-q*.18),(x+.18,.14+q*.18)],.046,0) for q in(-1,1)]
    c([(a,b-.48) for a,b in mouth])
    tube(smooth([(-.03,.1,bz+.8),(-.03,.03,hz-.75*sz),(0,y,hz-.50*sz)]),.013,moly)
    if not off:
        k=2.2 if hurt else 1; lamp(0,-.9,hz,26*k,HOT,.35); lamp(0,.3,hz-.1,16*k,HOT,.25); lamp(0,-1.3,-1.6,16*k,HOT,.5)
def bulb(prof,kind,mouth,bz=-1.5,hz=.75,sz=1,crack=((.5,.9),1)):
    off=POSE=='off'; hurt=POSE=='hurt'; P=smooth(prof,2)
    lathe([(max(r,.0),h) for r,h in P],glassS if off else glassM,y=.1,n=96,thick=.045)
    # screw base with a real thread, black insulator ring, crimped collar
    t=np.linspace(0,4*2*math.pi,260); lathe([(.60,-2.25),(.60,-1.55)],brass,y=.1); tube(np.stack([np.sin(t)*.615,.1-np.cos(t)*.615,-2.2+t/(2*math.pi)*.165],1),.062,brass)
    lathe([(.60,-1.58),(.74,-1.55),(.76,-1.46),(.72,-1.34),(.64,-1.30)],brass,y=.1); lathe([(.61,-1.30),(.68,-1.28),(.68,-1.22),(.61,-1.19)],ceram,y=.1)
    # glass stem that holds the wires
    lathe([(.30,bz+.1),(.20,bz+.35),(.13,bz+.6),(.15,bz+.78),(.09,bz+.86),(0,bz+.88)],stemG,y=.1,n=40); ball(0,.1,bz+.86,.05,moly)
    face(kind,mouth,hz,sz,bz)
    if hurt:   # the glass cracks; not in "off", which the game also shows while a lamp flickers
        random.seed(7); (cx,cz),sg=crack; pr=np.array(P)
        def on(x,z): r=np.interp(z,pr[:,1],pr[:,0]); return (x,.1-math.sqrt(max(r*r-x*x,.01))-.004,z)
        for ang in(20,95,160,215,300):
            x,z=cx,cz; a=math.radians(ang); pts=[on(x,z)]
            for k in range(5): a+=random.uniform(-.5,.5); d=random.uniform(.07,.17); x+=math.cos(a)*d; z+=math.sin(a)*d; pts.append(on(x,z))
            pts=[p for p in pts if abs(p[0])<np.interp(p[2],pr[:,1],pr[:,0])*.92]
            if len(pts)>1: tube(np.array(pts),.010,crackM,2,np.linspace(1,.25,len(pts)))
GLOBE=[(.60,-1.4),(.75,-1.12),(1.35,-.65),(1.72,.1),(1.75,.75),(1.45,1.45),(.85,1.9),(.0,2.05)]
FLAME=[(.58,-1.4),(.70,-1.1),(1.25,-.45),(1.50,.35),(1.30,1.1),(.86,1.75),(.42,2.3),(.12,2.75),(.0,2.86)]
def shirtfront(w=.95,z=-4.75,m=None):
    patch([(-w,-1.98),(-w*.65,-3.1),(-.02,z)],[(w,-1.98),(w*.65,-3.1),(.02,z)],m or shirt,.035,.02,16)
def wings(m=None):
    for s in(-1,1): patch([(.10,-1.92),(.16,-2.12),(.22,-2.40)],[(.78,-1.72),(.76,-2.1),(.66,-2.74)],m or shirt,.13,.03,8,10,.05,s,2)
def lapels(coat,face_,th=True):
    for s in(-1,1):
        patch([(.62,-1.70),(.78,-2.3),(.80,-2.80)],[(1.25,-1.72),(1.62,-2.25),(1.66,-2.66)],coat,.17,.05,8,14,.08,s,2)
        patch([(.80,-2.84),(.66,-3.3),(.02,-4.7)],[(1.98,-2.62),(1.62,-3.45),(.20,-4.75)],face_,.14,.06,10,24,.08,s,3)
        if th: stitch([(1.90,-2.72),(1.56,-3.42),(.30,-4.55)],.215,s)
def seams(m):
    for s in(-1,1): a=smooth([(2.25,-2.85),(2.42,-3.3),(2.36,-4.7)]); tube(np.array([(s*x,front(x,z)-.004,z) for x,z in a]),.022,m)
def popped(m,z=0,a=38): lathe([(.95,-2.35+z),(1.15,-1.80+z),(1.40,-1.42+z),(1.52,-1.30+z)],m,y=.25,a0=a,a1=360-a,thick=.12,sub=2)
def bowtie(m,x0=0,z0=-2.33,k=1,y0=-1.43):
    for s in(-1,1):
        v=[];F=[]; nu,nv=14,9
        for i in range(nu):
            u=i/(nu-1); hh=.10+.25*u**.7-.05*max(0,u-.8)*5
            for j in range(nv): w=j/(nv-1)*2-1; v.append((x0+k*s*(.06+.70*u),y0-.10*math.sin(math.pi*min(1,u*1.05))*(1-w*w)-.025*math.cos(w*9)*(1-u),z0+k*(w*hh+.02*u)))
        for i in range(nu-1):
            for j in range(nv-1): q=i*nv+j; f=(q,q+nv,q+nv+1,q+1); F.append(f if s>0 else f[::-1])
        mesh(v,F,m,1,.07,0,0)
    ball(x0,y0-.07,z0,.135*k,m,(.95,.7,1.1))
def button(x,z,m,r_=.10): y=front(x,z); o=cyl((x,y-.02,z),(x,y-.11,z),r_,m,.025); [ball(x+a*r_*.3,y-.115,z+b*r_*.3,r_*.13,ceram) for a in(-1,1) for b in(-1,1)]
def FLICK():
    torso(suit); shirtfront(); wings(); lapels(suit,satin); seams(suit); bowtie(ribbon); popped(suit)
    for z in(-3.0,-3.45,-3.9): ball(0,front(0,z)-.085,z,.052,pearl,(1,.5,1))
    patch([(1.72,-3.72),(1.70,-3.95)],[(2.30,-3.62),(2.30,-3.88)],ribbon,.05,.05,8,8,.05,-1,1)
    bulb(GLOBE,'slit',[(-.42,-.03),(-.15,-.05),(.15,-.03),(.42,.05)],hz=.50,sz=1.46,crack=((.95,.95),1))
    before=set(bpy.data.objects)
    brim=lambda a,r,x,y,z:(x,y,z+(r-1.4)*(-.10+.26*math.sin(a)**2-.18*max(0,math.cos(a))))
    lathe([(1.38,1.50),(1.62,1.47),(1.95,1.48),(2.22,1.53),(2.26,1.57),(2.22,1.60),(1.95,1.56),(1.62,1.55),(1.38,1.62)],felt,y=.15,n=96,warp=brim,sy=1.02); 
    def crown(a,r,x,y,z):
        t=max(0,(z-2.0)/.95); pin=.20*t*math.exp(-((abs(math.degrees(a if a<math.pi else a-2*math.pi))-38)/17)**2); x*=1-pin; y*=1-pin
        if r<1.0: z-=.30*math.exp(-(x/.33)**2)*(1-r/1.6)
        return x,y,z
    lathe([(1.42,1.52),(1.42,1.9),(1.37,2.3),(1.28,2.65),(1.12,2.84),(.86,2.92),(.55,2.93),(.25,2.92),(0,2.92)],felt,y=.15,n=120,warp=crown,sy=1.02,sub=2)
    lathe([(1.40,1.58),(1.455,1.60),(1.452,1.75),(1.44,1.93),(1.38,1.95)],ribbon,y=.15,n=96,sy=1.02)
    for z in(1.62,1.91): t=np.linspace(0,2*math.pi,120); tube(np.stack([np.sin(t)*1.452,.15-np.cos(t)*1.48,0*t+z],1),.012,thread)
    # an ace tucked in the band
    c=box(.10,-1.42,2.12,.46,.02,.66,cardM,.02,(-.10,.20,.05)); bpy.context.view_layer.update(); M=c.matrix_world.copy()
    for lx,lz,k in((0,0,.15),(-.17,.26,.055),(.17,-.26,.055)): d=mesh([(lx-k*.75,-.016,lz),(lx,-.016,lz-k),(lx+k*.75,-.016,lz),(lx,-.016,lz+k)],[(0,1,2,3)],redink); d.data.transform(M)
    new=[o for o in bpy.data.objects if o not in before]; e=bpy.data.objects.new('hat',None); sc.collection.objects.link(e); e.location=(0,.1,1.5)
    for o in new: o.location-=Vector((0,.1,1.5)); o.parent=e
    e.rotation_euler=(0,math.radians(3.5),0); e.scale=(.94,.94,.94)
def fur(path,rad,m,N=62000,ln=.42,base=None):
    rng=np.random.default_rng(3); p=smooth(path,4); r=np.interp(np.linspace(0,1,len(p)),np.linspace(0,1,len(rad)),rad); d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]
    tube(p,1,base or furbase,8,r*.92)
    t=rng.random(N)*d[-1]; C=np.stack([np.interp(t,d,p[:,i]) for i in range(3)],1); T=np.gradient(p,axis=0); T/=np.linalg.norm(T,axis=1)[:,None]; T=np.stack([np.interp(t,d,T[:,i]) for i in range(3)],1); R_=np.interp(t,d,r)
    X=rng.normal(size=(N,3)); X-=(X*T).sum(1)[:,None]*T; X/=np.linalg.norm(X,axis=1)[:,None]; root=C+X*(R_*.9)[:,None]
    K=2600; ci=rng.integers(0,N,K); cd=np.zeros(N,int); 
    for a in range(0,N,4000): cd[a:a+4000]=((root[a:a+4000,None]-root[ci][None])**2).sum(2).argmin(1)     # tufts
    tuft=rng.normal(size=(K,3))*.55; L=ln*rng.uniform(.65,1.15,N)*np.interp(R_,[.2,.6],[.7,1.05]); dirn=X+tuft[cd]+rng.normal(size=(N,3))*.16+T*.0; dirn/=np.linalg.norm(dirn,axis=1)[:,None]
    k=6; s=np.linspace(0,1,k)[None,:,None]; tip=root[ci]+0; tc=root[ci]+(X[ci]+tuft)*ln*.9
    pts=root[:,None]+dirn[:,None]*(L[:,None,None]*s); pts[:,:,2]-=(L[:,None]*.55*s[0,:,0]**2); pts+= (tc[cd]-np.array([0,0,.55*ln])-pts[:,-1])[:,None]*(s**1.6)*.42
    cu=bpy.data.hair_curves.new('h'); cu.add_curves([k]*N); cu.attributes['position'].data.foreach_set('vector',pts.astype(np.float32).ravel()); ra=cu.attributes.get('radius') or cu.attributes.new('radius','FLOAT','POINT'); ra.data.foreach_set('value',np.tile(np.array([.0085,.0085,.0078,.0065,.0045,.0015],np.float32),N)); cu.materials.append(m); o=bpy.data.objects.new('h',cu); sc.collection.objects.link(o)
def hair(n,col):
    m=bpy.data.materials.new(n); m.use_nodes=True; N=m.node_tree.nodes; N.clear(); o=N.new('ShaderNodeOutputMaterial'); h=N.new('ShaderNodeBsdfHairPrincipled'); h.parametrization='COLOR'
    for k,v in(('Color',(*col,1)),('Roughness',.38),('Radial Roughness',.45)): h.inputs[k].default_value=v
    m.node_tree.links.new(h.outputs[0],o.inputs[0]); return m
hm=hair('hairM',(.22,.003,.007)); ermine=hair('ermine',(.80,.74,.64))
def VERA():
    global SX
    SX=.92; torso(velvet)
    patch([(-.80,-1.98),(-.55,-2.9),(-.02,-4.1)],[(.80,-1.98),(.55,-2.9),(.02,-4.1)],satin,.03,.02,16)
    half=[(.30,-1.42,-4.75),(.62,-1.34,-3.95),(1.02,-1.12,-3.15),(1.62,-.62,-2.50),(1.85,.25,-2.10),(1.35,1.05,-1.78),(0,1.35,-1.62)]
    fur([(-x,y,z) for x,y,z in half]+[p for p in half[::-1][1:]],[.42,.46,.50,.52,.50,.45,.42,.45,.50,.52,.50,.46,.42],hm)
    # two rows of pearls and a brooch
    for w,dz,n,r in((.62,-.36,15,.075),(.80,-.72,21,.085)):
        for i in range(n): u=i/(n-1)*2-1; x=u*w; z=-2.10+dz*(1-u*u); ball(x,front(x,z)-.12,z,r,pearl)
    lathe([(0,.10),(.13,.09),(.19,.02),(.20,-.02)],gold).rotation_euler=(math.pi/2,0,0); b=bpy.data.objects[-1]
    o=sc.collection.objects[-1]; o.location=(0,-1.42,-3.22); o.scale=(1.1,1.35,1); ball(0,-1.50,-3.22,.125,ruby,(1.05,.6,1.3))
    for i in range(12): a=i/12*2*math.pi; ball(math.sin(a)*.215,-1.44,-3.22+math.cos(a)*.262,.034,gold)
    bulb(FLAME,'lash',[(-.34,.08),(-.14,-.12),(.14,-.12),(.34,.08)],hz=.42,sz=1.34,crack=((.62,1.0),1))
    lathe([(.66,-1.36),(.80,-1.33),(.86,-1.22),(.84,-1.12),(.76,-1.08)],gold,y=.1)
    for i in range(26): a=i/26*2*math.pi; ball(math.sin(a)*.87,.1-math.cos(a)*.87,-1.21,.055,pearl if i%2 else gold)
# ---------- the other seven ----------
PEAR=[(.60,-1.4),(.66,-1.05),(.95,-.45),(1.35,.2),(1.5,.85),(1.36,1.5),(.95,2.0),(.45,2.22),(.0,2.27)]
TUBE=[(.62,-1.4),(.95,-1.1),(1.10,-.7),(1.12,1.6),(1.04,2.1),(.68,2.5),(.22,2.62),(.10,2.85),(.0,2.9)]
WIDE=[(.62,-1.4),(.95,-1.2),(1.7,-.7),(2.0,.1),(1.95,.85),(1.6,1.45),(.9,1.8),(.0,1.92)]
M_ARC=[(-.4,-.08),(-.13,.06),(.13,-.06),(.4,.06)]; M_ROUND=[(-.32,0),(-.1,-.02),(.1,-.02),(.32,0)]; M_COIL=[(-.45,0),(-.2,-.02),(.2,-.02),(.45,0)]; M_BAR=[(-.45,-.1),(-.2,.05),(.2,.05),(.45,-.1)]
iron=mat('iron',(.15,.19,.20),0,.38,(.55,.50,.44),.7); copper=mat('copper',(.80,.34,.16),1,.28,None,.7,scale=9); mirrorM=simple('mirrorM',(.86,.89,.92),1,.06); capM=mat('capM',(.78,.82,.85),1,.20,None,.4,scale=3,bump=.015); dullgold=simple('dullgold',(.30,.17,.05),1,.5)
def group(f,x,z,k):   # builds something and puts a smaller copy of it elsewhere
    b=set(bpy.data.objects); f(); e=bpy.data.objects.new('g',None); sc.collection.objects.link(e)
    for o in [o for o in bpy.data.objects if o not in b and o!=e and not o.parent]: o.parent=e
    e.scale=(k,k,k); e.location=(x,.1-.1*k,z+1.5*k)
def yarn(path,rad,m,strands=11,turns=9,rr=.115):   # a chunky wool scarf: thick strands laid around a soft core
    p=smooth(path,4); T=np.gradient(p,axis=0); T/=np.linalg.norm(T,axis=1)[:,None]; up=np.array([.13,.31,.94]); A=np.cross(T,up); A/=np.linalg.norm(A,axis=1)[:,None]; B=np.cross(T,A); t=np.linspace(0,1,len(p)); n=700; tt=np.linspace(0,1,n); I=lambda q:np.stack([np.interp(tt,t,q[:,i]) for i in range(3)],1); p,A,B=I(p),I(A),I(B)
    tube(p,rad*.93,m,6)
    for k in range(strands): a=k/strands*2*math.pi+tt*turns*2*math.pi; bump=rad+.03*np.sin(tt*420+k*2.4); tube(p+(np.cos(a)*bump)[:,None]*A+(np.sin(a)*bump)[:,None]*B,rr,m,2)
def DIM():
    global SX
    SX=.90; torso(wool); shirtfront(.70,-3.9,knit); seams(wool)
    for s in(-1,1): patch([(.62,-1.95),(.60,-2.6),(.08,-3.9)],[(1.30,-2.0),(1.75,-2.75),(1.20,-3.55)],wool,.12,.06,10,18,.09,s,2); stitch([(1.62,-2.80),(1.14,-3.46),(.25,-3.80)],.19,s,.12)
    for z in(-4.05,-4.45): button(.14,z,horn,.12)
    patch([(1.55,-3.35),(1.52,-4.05)],[(2.20,-3.30),(2.22,-3.95)],plaid,.05,.01,8,8,.04,-1,1); q=[(1.55,-3.35),(1.52,-4.05),(2.22,-3.95),(2.20,-3.30),(1.55,-3.35)]; stitch([q[0],q[1]],.10,-1,.13); stitch([q[1],q[2]],.10,-1,.13); stitch([q[2],q[3]],.10,-1,.13); stitch([q[3],q[4]],.10,-1,.13)
    ringp=lambda R_,z,d:[(math.sin(a)*R_,.1-math.cos(a)*R_*.92,z+d*math.cos(a)) for a in np.linspace(.0,2*math.pi,18)]
    yarn(ringp(1.10,-2.08,-.10),.30,scarfM); yarn(ringp(.98,-1.62,-.06),.27,scarfM,turns=8)
    yarn([(.55,-1.15,-1.95),(.72,-1.42,-2.45),(.86,-1.42,-3.2),(.92,-1.40,-3.95)],.27,scarfM,turns=3)
    for k in range(9): a=k/9*6.28; tube(smooth([(.92+math.sin(a)*.18,-1.40+math.cos(a)*.18,-3.9),(.95+math.sin(a)*.24,-1.42+math.cos(a)*.22,-4.15),(.96+math.sin(a+.4)*.27,-1.42+math.cos(a)*.22,-4.5)]),.045,scarfM,2)
    bulb([(r_*.96,h*.94-.08) for r_,h in PEAR],'round',M_ROUND,hz=.62,sz=1.22,crack=((.62,1.15),1))
def AMPER():
    global SX
    SX=1.02; torso(iron)
    patch([(-1.15,-2.35),(-1.25,-3.3),(-1.0,-4.75)],[(1.15,-2.35),(1.25,-3.3),(1.0,-4.75)],iron,.10,.03,18,26,.10)
    for s in(-1,1):
        for z in np.linspace(-2.55,-4.5,6): x=s*(1.06-.0*z); y=front(x,z); ball(x,y-.17,z,.07,bolt,(1,.6,1))
        for k,(R_,dz) in enumerate(((.98,0),(1.04,-.42),(1.08,-.84))): lathe([(R_*.0+.02,.72-k*.0),(R_*.55,.62),(R_*.88,.30),(R_,-.06),(R_+.03,-.14),(R_-.04,-.17)],iron,x=s*2.08,y=.25,z=-2.95+dz,sy=.95,thick=.05,sub=2); t=np.linspace(0,2*math.pi,80); tube(np.stack([s*2.08+np.sin(t)*(R_+.02),.25-np.cos(t)*(R_+.02)*.95,0*t-3.07+dz],1),.045,copper); [ball(s*2.08+math.sin(a)*(R_-.04),.25-math.cos(a)*(R_-.04)*.95,-2.90+dz,.055,bolt) for a in np.linspace(-1.3,1.3,7)]
    # pressure gauge
    y=front(0,-3.45)-.12; cyl((0,y,-3.45),(0,y-.22,-3.45),.62,copper,.06); cyl((0,y-.2,-3.45),(0,y-.235,-3.45),.52,cardM,.0)
    for i in range(11): a=math.radians(-130+26*i); k=.10 if i%5 else .15; box(math.sin(a)*(.47-k/2),y-.24,-3.45+math.cos(a)*(.47-k/2),.022,.01,k,redink if i>7 else ceram,0,(0,a,0))
    a=math.radians({'calm':20,'sly':70,'hurt':128,'off':-130}[POSE]); box(math.sin(a)*.17,y-.26,-3.45+math.cos(a)*.17,.035,.015,.46,redink,0,(0,a,0)); cyl((0,y-.24,-3.45),(0,y-.29,-3.45),.06,copper,.01)
    for s in(-1,1): tube(smooth([(s*.55,y+.02,-3.2),(s*.95,y-.15,-2.95),(s*1.0,-1.25,-2.3),(s*.95,-1.2,-1.75)]),.085,copper)
    lathe([(1.75,-2.62),(1.45,-2.35),(1.30,-2.05),(1.28,-1.75)],iron,y=.18,sub=2)
    lathe([(1.30,-1.85),(1.62,-1.78),(1.72,-1.60),(1.72,-1.32),(1.60,-1.15),(1.35,-1.08),(1.28,-1.2)],iron,y=.15,sub=2); [ball(math.sin(a)*1.73,.15-math.cos(a)*1.73,-1.46,.10,bolt) for a in np.linspace(-1.5,1.5,9)]
    bulb(WIDE,'bar',M_BAR,hz=.45,sz=1.55,crack=((1.05,.95),1))
def GLINT():
    torso(night); shirtfront(); wings(); lapels(night,tan); seams(night); popped(night); bowtie(silver); random.seed(5)
    v=[];F=[]   # little mirrors sewn on the shoulders
    for zi in range(16):
        z=-2.52-zi*.135
        for xi in range(17):
            x=1.70+xi*.135; rr=np.interp(z,_z,_r)
            if x>rr*.975 or random.random()<zi*.055 or x<1.75+max(0,(z+2.9))*-1.2: continue
            for s in(-1,1):
                y=front(x,z)-.035; dx=.055; sl=(front(min(x+dx,rr*.99),z)-front(x-dx,z))/2; zl=(front(x,z+dx)-front(x,z-dx))/2; j=[random.uniform(-.022,.022) for _ in range(2)]; n=len(v)
                for a,b in((-1,-1),(1,-1),(1,1),(-1,1)): v.append((s*(x+a*dx),y+a*(sl+j[0])+b*(zl+j[1]),z+b*dx))
                F.append((n,n+1,n+2,n+3) if s>0 else (n+3,n+2,n+1,n))
    o=mesh(v,F,mirrorM,0,.03)
    for p in o.data.polygons: p.use_smooth=False
    bulb(PEAR,'arc',M_ARC,hz=.36,sz=1.25,crack=((.75,.75),1)); P=smooth(PEAR,2); cap=[(r_+.022 if r_>.02 else 0,h+.02) for r_,h in P if h>1.02]; lathe(cap,capM,y=.1,n=96)
    t=np.linspace(0,2*math.pi,120); R_=cap[0][0]; tube(np.stack([np.sin(t)*R_,.1-np.cos(t)*R_,0*t+cap[0][1]],1),.035,gold)
def NIXIE():
    global SX
    SX=.90; torso(lab); seams(lab)
    patch([(-.10,-2.05),(-.10,-3.3),(-.10,-4.78)],[(1.05,-2.05),(.95,-3.3),(.85,-4.78)],lab,.07,.02,12,24,.07); stitch([(.96,-2.2),(.86,-3.3),(.76,-4.7)],.125)
    for z in(-2.75,-3.45,-4.15): button(.70,z,brass,.11); button(-.42,z,brass,.11)
    lathe([(.98,-2.30),(1.04,-1.95),(1.08,-1.62),(1.06,-1.55)],lab,y=.1,a0=12,a1=348,thick=.10,sub=2); t=np.radians(np.linspace(12,348,120)); tube(np.stack([np.sin(t)*1.06,.1-np.cos(t)*1.06,0*t-1.54],1),.035,brass)
    # a counter on the chest
    x0,z0=-1.42,-3.30; y=front(x0,z0)-.05; ry=-.42; b=set(bpy.data.objects); box(0,0,0,.98,.16,.46,brass,.05); box(0,-.075,0,.84,.05,.32,ceram,.02)
    seg={'-':'g'}   # dashes, never digits: its number is a sign the player reads
    for i,dg in enumerate('---'):
        cx=(i-1)*.26
        for g in seg[dg]:
            X,Z,h={'a':(0,.105,0),'g':(0,0,0),'d':(0,-.105,0),'f':(-.055,.052,1),'b':(.055,.052,1),'e':(-.055,-.052,1),'c':(.055,-.052,1)}[g]; box(cx+X,-.11,Z,.02 if h else .10,.012,.095 if h else .02,dead if POSE=='off' else tung,0)
    e=bpy.data.objects.new('g',None); sc.collection.objects.link(e)
    for o in [o for o in bpy.data.objects if o not in b and o!=e]: o.parent=e
    e.location=(x0,y,z0); e.rotation_euler=(.12,0,0); e.rotation_euler[2]=ry
    bulb(TUBE,'coil',M_COIL,hz=.78,sz=1.32,crack=((.55,1.45),1))
    for z in(-.72,2.02):   # mica discs, rods and the fine grid behind the face
        lathe([(0,z),(.93,z),(.93,z+.035),(0,z+.035)],stemG,y=.1); tm=np.linspace(0,2*math.pi,90); tube(np.stack([np.sin(tm)*.95,.1-np.cos(tm)*.95,0*tm+z],1),.02,moly)
    for a in(-2.4,-1.45,1.45,2.4): cyl((math.sin(a)*.86,.1-math.cos(a)*.86,-.95),(math.sin(a)*.86,.1-math.cos(a)*.86,2.2),.022,moly,0,10)
    for i in range(-6,7): x=i*.125; cyl((x,.1+math.sqrt(.74-x*x),-.7),(x,.1+math.sqrt(.74-x*x),2.0),.006,moly,0,6)
    for j in range(20): z=-.65+j*.14; tg=np.linspace(-1.1,1.1,20); tube(np.stack([np.sin(tg)*.86,.1+np.cos(tg)*.86,0*tg+z],1),.006,moly,1)
def CAGE():
    global SX
    SX=1.02; torso(leather); seams(leather)
    patch([(-.95,-2.0),(-.62,-3.1),(-.02,-4.75)],[(.95,-2.0),(.62,-3.1),(.02,-4.75)],rust,.035,.02,16); lapels(leather,leather)
    for s in(-1,1):   # riveted straps
        patch([(1.55,-2.42),(1.95,-3.2),(2.05,-4.75)],[(1.92,-2.55),(2.32,-3.25),(2.42,-4.75)],strap,.10,.03,6,24,.07,s,2)
        for z in(-2.9,-3.4,-3.9,-4.4): x=np.interp(-z,[2.5,3.2,4.75],[1.74,2.13,2.24]); ball(s*x,front(x,z)-.20,z,.06,brass,(1,.6,1))
    lathe([(1.18,-2.25),(1.42,-2.12),(1.46,-1.85),(1.40,-1.62),(1.22,-1.55)],iron,y=.12,sub=2); [ball(math.sin(a)*1.47,.12-math.cos(a)*1.47,-1.90,.075,bolt) for a in(-1.4,-1,-.6,.6,1,1.4)]
    bulb(GLOBE,'bar',M_BAR,hz=.45,sz=1.36,crack=((.95,.95),1))
    for i in range(10): a=i/10*2*math.pi; X_,Y_=math.sin(a),-math.cos(a); tube(smooth([(X_*1.15,.1+Y_*1.15,-1.62),(X_*1.95,.1+Y_*1.95,-1.05),(X_*2.12,.1+Y_*2.12,.5),(X_*1.72,.1+Y_*1.72,2.15),(X_*.25,.1+Y_*.25,2.62)]),.052,iron)
    for z,R_ in((-.72,1.80),(1.52,1.76)):
        lathe([(R_,z-.07),(R_+.10,z-.07),(R_+.10,z+.07),(R_,z+.07),(R_,z-.07)],iron,y=.1); [ball(math.sin(i/10*2*math.pi)*(R_+.11),.1-math.cos(i/10*2*math.pi)*(R_+.11),z,.055,bolt) for i in range(10)]
    cyl((0,.1,2.50),(0,.1,2.74),.36,iron,.05); bpy.ops.mesh.primitive_torus_add(location=(0,.1,2.88),major_radius=.17,minor_radius=.045,rotation=(math.pi/2,0,0),major_segments=48); fin(bpy.context.object,iron)
    # padlock and keys
    tube(smooth([(-.24,-1.72,-2.5),(-.25,-1.72,-1.72),(.25,-1.72,-1.72),(.24,-1.72,-2.5)]),.065,moly); box(0,-1.72,-2.68,.86,.34,.72,brass,.09); cyl((0,-1.88,-2.62),(0,-1.92,-2.62),.12,ceram,.01); box(0,-1.90,-2.78,.075,.03,.24,ceram,.01); [ball(a*.34,-1.90,-2.68+b*.27,.035,bolt) for a in(-1,1) for b in(-1,1)]
def TWIN():
    global SX
    SX=1.0; torso(coatL,180,360); torso(coatR,0,180); seams(coatR)
    a=np.array([(0,front(0,z)-.02,z) for z in np.linspace(-2.15,-4.8,30)]); tube(a,.035,gold)
    for s,c in((-1,coatL),(1,coatR)):
        lathe([(.62,-2.62),(.74,-2.20),(.92,-1.98)],c,x=s*1.35,y=.15,a0=30,a1=330,thick=.10,sub=2)
        o=lathe([(.95,-2.75),(.80,-2.45),(.60,-2.20)],shirt,x=s*1.35,y=.05,sub=2)
        bowtie(ribbon if s<0 else tealR,s*1.35,-2.52,.80,-.98)
        for z in(-3.35,-3.85,-4.35): (lambda y:cyl((s*.52,y+.05,z),(s*.52,y-.12,z),.10,gold,.03))(front(.52,z)-.08)
        patch([(.42,-2.95),(.42,-3.6),(.40,-4.78)],[(.62,-2.95),(.62,-3.6),(.60,-4.78)],c,.07,.03,6,22,.05,s,2)
    for s,f,mo in((-1,'round',M_ROUND),(1,'arc',M_ARC)): group(lambda:bulb(PEAR,f,mo,hz=.55,sz=1.20,crack=((s*.75,1.0),1)),s*1.35,-1.42,.80)
def ARC():
    torso(robe); random.seed(3)
    lathe([(1.95,-1.75),(2.22,-1.2),(2.38,.2),(2.24,1.6),(1.75,2.3)],dullgold,y=.65,a0=65,a1=295,thick=.10,sub=2)
    tips=[]
    for i in range(9):
        a=(i/8-.5)*3.1; X_,Z_=math.sin(a),math.cos(a); p0,p1=(X_*1.95,.55,.45+Z_*1.65),(X_*2.66,.5,.45+Z_*2.36); tube(np.array([p0,((p0[0]+p1[0])/2,.52,(p0[2]+p1[2])/2),p1]),.085,gold,5,[1.25,.85,.55]); [ball(p0[0]+(p1[0]-p0[0])*u,.53,p0[2]+(p1[2]-p0[2])*u,.12-.03*u,gold,(1,1,1)) for u in(.35,.62)]; q=(X_*2.74,.5,.45+Z_*2.44); ball(*q,.125,dead if POSE=='off' else tung); tips.append(q)
    if POSE!='off':
        for p,q in zip(tips,tips[1:]):   # current jumps between the points
            n=9; w=np.array([[p[k]+(q[k]-p[k])*i/n for k in range(3)] for i in range(n+1)]); mid=(p[0]+q[0])/2; w+=np.array([[random.uniform(-.07,.07),0,random.uniform(-.07,.07)-.10*math.sin(math.pi*i/n)] if 0<i<n else [0,0,0] for i in range(n+1)]); tube(w,.014 if POSE!='hurt' else .024,tung,1)
    shirtfront(.80,-4.1,satin)
    half=[(.34,-1.44,-4.75),(.66,-1.36,-3.95),(1.05,-1.14,-3.15),(1.62,-.64,-2.52),(1.85,.25,-2.12),(1.35,1.05,-1.80),(0,1.35,-1.64)]; path=[(-x,y,z) for x,y,z in half]+half[::-1][1:]
    fur(path,[.44,.48,.52,.54,.50,.45,.42,.45,.50,.54,.52,.48,.44],ermine,62000,.30,ivoryB)
    for s in(-1,1):   # ermine tails
        for x,y,z in((.52,-1.98,-4.25),(.92,-1.92,-3.85),(.68,-1.98,-3.40),(1.22,-1.76,-3.15),(1.50,-1.50,-2.72),(1.96,-1.00,-2.62),(2.25,-.30,-2.30),(1.62,-1.32,-3.35)): w=smooth([(s*x,y,z),(s*x*1.01,y-.05,z-.12),(s*(x+.02),y-.03,z-.30)],2); tube(w,.062,ceram,3,np.interp(np.linspace(0,1,len(w)),[0,.5,1],[.5,1,.1]))
    for i in range(23): u=i/22*2-1; x=u*.95; z=-2.10-1.15*(1-u*u); o=ball(x,front(x*.9,z)-.22-.12*(1-abs(u)),z,.082,gold,(1.0,.6,1.25))
    lathe([(0,.12),(.26,.10),(.34,.03),(.36,-.03)],gold); o=sc.collection.objects[-1]; o.rotation_euler=(math.pi/2,0,0); o.location=(0,-1.52,-3.55); ball(0,-1.62,-3.55,.19,dead if POSE=='off' else ruby,(1,.6,1)); [ball(math.sin(a)*.38,-1.54,-3.55+math.cos(a)*.38,.045,gold) for a in np.linspace(0,2*math.pi,13)[:-1]]
    lathe([(.66,-1.36),(.82,-1.33),(.90,-1.20),(.86,-1.10),(.78,-1.06)],gold,y=.1)
    bulb(GLOBE,'slit',[(-.5,.06),(-.25,-.08),(.25,-.08),(.5,.06)],hz=.45,sz=1.42,crack=((.95,.95),1))
wool=cloth('wool',(.028,.085,.085),None,26,.9,.95,None,.8); knit=cloth('knit',(.42,.34,.22),None,20,.6,.95); scarfM=cloth('scarfM',(.42,.014,.016),None,70,.9,.95,None,.1); horn=simple('horn',(.09,.04,.02),0,.25,.6); plaid=cloth('plaid',(.32,.13,.04),(.6,.45,.25),40)
night=cloth('night',(.010,.014,.040),None,110,.9,.7,(.35,.45,1),.6); tan=cloth('tan',(.42,.21,.075),None,90,.9,.6,None,.3); silver=simple('silver',(.62,.65,.70),1,.30); lab=cloth('lab',(.035,.12,.115),None,60,.5,.8,None,.5)
leather=cloth('leather',(.13,.045,.018),None,24,.05,.42,None,.8); strap=cloth('strap',(.035,.016,.010),None,24,.05,.38,None,.3); rust=cloth('rust',(.30,.10,.03),None,60); coatL=cloth('coatL',(.17,.045,.025),(.42,.20,.10),42); coatR=cloth('coatR',(.022,.075,.085),(.10,.26,.26),42); tealR=cloth('tealR',(.02,.24,.24),None,80,.3,.45,None,.05)
cape=cloth('cape',(.012,.018,.060),None,110,1,.7,(.30,.42,1),.8); starM=mat('starM',(1,.90,.68),em=2.6)
robe=cloth('robe',(.075,.005,.022),None,110,1,.7,(1,.25,.35),.9); ivoryB=cloth('ivoryB',(.62,.56,.46))
def NYX():   # comes to turn ARC off when the player is ARC: a night light in a hooded cape
    global SX
    SX=.88; torso(cape); seams(cape); random.seed(9)
    for s in(-1,1): patch([(.06,-2.05),(.05,-3.2),(.02,-4.75)],[(1.55,-2.25),(1.75,-3.2),(1.45,-4.75)],cape,.08,.05,12,24,.09,s,3)
    hood=[(1.15,-2.15),(1.62,-1.55),(1.86,-.5),(1.88,.6),(1.66,1.6),(1.15,2.35),(.5,2.78),(0,2.92)]
    lathe(hood,cape,y=.42,a0=62,a1=298,thick=.12,sub=2)
    for s in(-1,1): h=smooth(hood,3); a=math.radians(62); tube(np.stack([s*np.sin(a)*h[:,0],.42-np.cos(a)*h[:,0],h[:,1]],1),.055,gold)
    for _ in range(46):   # stars sewn on the cape
        x,z=random.uniform(-2.3,2.3),random.uniform(-4.6,-2.55)
        if abs(x)<.35 or abs(x)>np.interp(z,_z,_r)*SX*.9: continue
        r_=random.choice([.022,.03,.045]); ball(x,front(x,z)-(.20 if abs(x)<1.5 else .02),z,r_,starM)
    for _ in range(26):   # and inside the hood, behind the glass
        a,k=math.radians(random.uniform(100,260)),random.uniform(.25,.93); q=smooth(hood,3); r_,z=q[int(k*(len(q)-1))]; ball(math.sin(a)*(r_-.16),.42-math.cos(a)*(r_-.16),z,random.choice([.018,.026,.036]),starM)
    t=np.radians(np.linspace(35,325,60)); w=np.sin(np.linspace(0,math.pi,60)); tube(np.stack([.03+np.sin(t)*.24,0*t-1.42,-2.42-np.cos(t)*.24],1)[:, :],.085,gold,6,.12+.88*w)   # the clasp is a thin moon
    bulb([(r_*.86,h*.86-.18) for r_,h in PEAR],'sleep',[(-.26,.06),(-.1,-.07),(.1,-.07),(.26,.06)],hz=.45,sz=1.10,crack=((.55,.9),1))
def LIFE():   # the small bulb that stands for a life on screen
    lathe(PEAR,mat('bulbg',(1,.97,.92),0,.02,trans=1),y=.1,sub=2)
    for q in range(4): lathe([(.59,-2.12+q*.17),(.67,-2.05+q*.17),(.59,-1.97+q*.17)],brass,y=.1)
    fil=mat('fil',(1,.33,.04),em=9); cable([(-.3,.1,-1.2),(-.55,0,.4),(-.3,0,1.0),(-.15,0,.5),(0,0,1.0),(.15,0,.5),(.3,0,1.0),(.55,0,.4),(.3,.1,-1.2)],.10,bolt if POSE=='off' else fil)
    if POSE!='off': light(0,-1.2,.7,90,HOT,.4); ball(0,.1,.7,.55,fil)
if __name__=='__main__':   # tools/film/cast.py borrows the lamps without drawing them here
  want_p=(os.environ.get('POSES') or 'calm sly hurt off').split(); PX=int(os.environ.get('PX','840')); os.makedirs(OUT+'/lamps',exist_ok=True)
  for n in only or 'DIM FLICK AMPER VERA GLINT NIXIE CAGE TWIN ARC NYX LIFE'.split():
      for POSE in want_p:
          SX=1.; clear(); random.seed(4); globals()[n](); sc.render.film_transparent=True; sc.cycles.samples=S; sc.cycles.use_denoising=True
          if n=='LIFE': shot(f'lamps/LIFE-{POSE}',0,.05,3.4,4.7,90,.4); continue
          shot(f'lamps/{n}-{POSE}',0,-.35,6.2,6.9,PX,.4)
          if POSE!='off':   # second pass: only the glowing wire, for the bloom
              for o in bpy.data.objects:
                  ms=[s.material.name for s in o.material_slots if s.material]
                  if o.type=='LIGHT' or (ms and ms[0] in('glassM','stemG','crackM')): o.hide_render=True
                  elif ms and ms[0] not in EM: o.is_holdout=True
              sc.cycles.samples=12; sc.cycles.use_denoising=False; shot(f'lamps/{n}-{POSE}.E',0,-.35,6.2,6.9,PX,.4)
              for o in bpy.data.objects: o.hide_render=False
          print('DONE',n,POSE,flush=True)
