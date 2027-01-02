# python3 tools/film/compose.py [NAMES] [what: portraits,rooms,end] : ready pictures for the screens around the tables, added up from the layers in assets/ui/film/ with the light and the tone curve of the film.
#   assets/lamps/<ID>-calm, -sly, -hurt (lit) · -off (the wire is dark, the city still shines on it: also the dark picture of its sign) · -rest (it has gone out: night, and it sleeps)
#   assets/lamps/<ID>-room: its room, behind the portrait · assets/ui/end.webp: the last picture of the night
# After portraits run tools/render/eyes.py and put what it prints in js/life.js. Needs Pillow and numpy.
import os,re,sys
import numpy as np
from PIL import Image
D=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../'); A=D+'assets/ui/film/'; src=open(D+'tools/film/pack.py').read(); exec(src[src.index('def film('):src.index("if have('plate-plaque')")])
js=open(D+'js/scene.js').read(); CAST={m[1]:dict(kind=int(m[2]),top=float((re.search(r'top: ([\d.]+)',m[0]) or [0,1])[1]),warm=float((re.search(r'warm: ([\d.]+)',m[0]) or [0,1])[1]),cold=float((re.search(r'cold: ([\d.]+)',m[0]) or [0,0])[1]),face=[float(x) for x in re.search(r'face: \[([^\]]+)',m[0])[1].split(',')]) for m in re.finditer(r'^    ([A-Z]+): \{ kind: (\d).*$',js,re.M)}
names=(sys.argv[1] if len(sys.argv)>1 else ','.join(CAST)).split(','); what=(sys.argv[2] if len(sys.argv)>2 else 'portraits,rooms,end').split(',')
def pic(n,size,top=None):
    i=Image.open(A+n+'.webp').convert('RGB').resize(size,Image.LANCZOS); a=np.asarray(i,np.float32)/255; return a[...,:1] if top is None else a**2.4*top
def glow(c,u):   # the bloom of the film: soft light around what is bright. u = pixels in a unit
    b=c.copy(); t=np.minimum(c,9)
    for r,k in((.05,.06),(.16,.05),(.45,.035),(1.,.02)):
        n=max(1,round(r*u)); q=t
        for _ in range(3):
            for ax in(0,1):
                p=np.pad(q,[(n+1,n) if a==ax else (0,0) for a in range(3)],'edge').cumsum(ax); q=(np.take(p,range(2*n+1,p.shape[ax]),ax)-np.take(p,range(0,p.shape[ax]-2*n-1),ax))/(2*n+1)
        b=b+q*k
    return b
def stars(h,w,u,n,seed,mask,size=1.):
    r=np.random.default_rng(seed); o=np.zeros((h,w,3),np.float32); y,x=np.mgrid[-6:7,-6:7]
    for _ in range(n):
        cx,cy,m=r.integers(6,w-7),r.integers(6,h-7),r.random()**7
        if mask[cy,cx]<.5: continue
        s=u*size*(.010+.012*m); c=np.array([1,.8,.6]) if r.random()<.35 else np.array([.65,.82,1]); o[cy-6:cy+7,cx-6:cx+7]+=(np.exp(-(x*x+y*y)/(2*s*s))*(.35+6*m))[...,None]*c
    return o
def galaxy(X,Z):   # the band of the Milky Way across the window
    r=np.random.default_rng(11); h,w=X.shape; n=sum(np.asarray(Image.fromarray(r.random((3*2**k,3*2**k)).astype(np.float32)).resize((w,h),Image.BICUBIC))*.55**k for k in range(1,7))/1.15; d=X*.45+Z*.89-2.3+(n-.5)*.5; b=np.exp(-(d/.75)**2); return ((b*np.clip((n-.28)*2.2,0,1.6))[...,None]*np.array([.11,.12,.20])+(b*np.clip((n-.62)*4,0,1))[...,None]*np.array([.20,.10,.13]))
def body(n,u,pose,F=1,C=1,N=0,star=0):   # the lamp alone: light and how much it hides, 6.2 x 8.4 units
    c=CAST[n]; w,h=round(6.2*u),round(8.4*u); a=pic(n+'-mask',(w,h)); L=pic(n+'-F',(w,h),1.5)*F+pic(n+'-C',(w,h),.8)*C+pic(n+'-N',(w,h),1)*N
    g=np.asarray(Image.open(A+n+'-bend.webp').convert('RGB').resize((w,h),Image.BILINEAR),np.float32)[...,2]/255
    if star and c['kind']: open_=np.ones_like(a) if c['kind']>7 else 1-a; L=L+stars(h,w,u,1500,7,g*(open_[...,0]>.5),.8)*star*open_   # behind the glass of ARC stands his golden shield: his stars are inside
    if n=='ARC':
        y,x=np.mgrid[0:h,0:w]; X=x/u-3.1; Z=3.1-y/u
        for i in range(9): t=(i/8-.5)*3.1; d=(X-np.sin(t)*2.74)**2+(Z-.45-np.cos(t)*2.44)**2; L=L+(np.array([1,.55,.22])*F*.010/(d+.010)[...,None])*np.clip(1-(np.sqrt(d)-.2)/.5,0,1)[...,None]**2
    f=c['face']; i=Image.open(A+n+'-face.webp').convert('L'); q=i.width/4; i=i.crop((round(q*pose),0,round(q*(pose+1)),i.height)).resize((round((f[2]-f[0])*u),round((f[1]-f[3])*u)),Image.LANCZOS); m=np.asarray(i,np.float32)[...,None]/255*1.25; x,y=round((f[0]+3.1)*u),round((3.1-f[1])*u); s=np.s_[y:y+m.shape[0],x:x+m.shape[1]]
    hot=np.array([9,3.33,.70])*F if F else np.array([.95,.14,.014]) if N else np.array([.075,.06,.055]); k=np.minimum(m,1)*.9; L[s]=L[s]*(1-k)+hot*m; a[s]=np.maximum(a[s],k); return L,a
def room(n,u,F=1,C=1,N=0,star=0):   # 10.8 x 13.2 units
    c=CAST[n]; S=(round(10.8*u),round(13.2*u)); p='room-'+('' if n=='DIM' else n+'-')+'tall-'; L=pic(p+'F',S,.15)*F+pic(p+'C',S,.4)*C*(c['warm'] if not N else 1)+pic(p+'N',S,.25)*(N+c['cold']*(1 if C else 0)); city=pic(p+'city',S,1.6); L=L+city*C*(1 if n!='NYX' else .12)
    h,w=L.shape[:2]; y,x=np.mgrid[0:h,0:w]; X=x/u-5.4; Z=4.2-y/u
    if c['kind']:
        x_=pic(p+'X',S,c['top']); k={5:.55,6:np.exp(-((X-2.4+(Z-1)*.16)/1.05)**2)[...,None]*1.5+.05,7:(X>0)[...,None]*1.,8:.3}.get(c['kind'],1)
        if c['kind']==9: q=np.hypot(X+2.05,Z-2.05); m=np.clip((.6-q)/.03+.5,0,1)[...,None]; x_=(np.array([.95,.97,1])*m*1.5+np.array([.3,.42,.75])*(.05+.55*np.exp(-np.maximum(q-.55,0)*1.5)[...,None]*(1-m)))*np.clip(x_[...,2:]*1.6,0,1); k=1
        if c['kind']==7: side=np.clip((X+.4)/.8,0,1)[...,None]; L=L*(1-.6*side)+pic(p+'N',S,.25)*side*.9
        L=L+x_*k*(1 if C or c['kind']==9 else .05)
        if star and c['kind']>=8: L=L+stars(h,w,u,2600,3,np.clip(x_[...,2]*1.6,0,1)>.3 if c['kind']==8 else np.ones((h,w)),1.)*star*np.clip((Z+1.2)/2,0.1,1)[...,None]+galaxy(X,Z)*star*(np.clip(x_[...,2:]*1.6,0,1) if c['kind']==8 else 0)
    return L
def tone(c,u,e=1.): return film(glow(c,u)*e)
def over(R,B,u): # the lamp in its room
    L,a=B; x,y=round(2.3*u),round(1.1*u); s=np.s_[y:y+L.shape[0],x:x+L.shape[1]]; R=R.copy(); R[s]=R[s]*(1-a)+L; return R
def save(a,f,q,**o): i=Image.fromarray((np.clip(a,0,1)*255+np.random.default_rng(1).uniform(0,1,a.shape)).clip(0,255).astype('uint8')); i.save(D+f,quality=q,method=6,**o); print(f,i.size,os.path.getsize(D+f)//1024,'KB')
P=760/6.2; H=846
for n in names:
    if 'portraits' in what:
        for name,pose,k in(('calm',0,{}),('sly',1,{}),('hurt',2,{}),('off',0,dict(F=0)),('rest',3,dict(F=0,C=0,N=1.7,star=1))):
            L,a=body(n,P,pose,**k); L=L[:H]; a=a[:H]; t=tone(L,P,1.1 if not k else 1.5); y,x=np.mgrid[0:a.shape[0],0:a.shape[1]]; rim=np.clip(np.minimum(np.minimum(x,a.shape[1]-1-x),y)/46,0,1)[...,None]; rim=rim*rim*(3-2*rim); al=np.maximum(a,np.clip(t.max(2,keepdims=True)*1.15-.03,0,1)*rim); rgb=np.clip(t/np.maximum(al,.02),0,1)   # light alone hides nothing: it only shines
            save(np.concatenate([rgb,al],2),f'assets/lamps/{n}-{name}.webp',80,alpha_quality=82)
    if 'rooms' in what:
        u=72; t=tone(room(n,u),u); t=t[:round(9.2*u)]; h,w=t.shape[:2]; x=np.linspace(-1,1,w); t=t*(1-np.clip((np.abs(x)-.72)/.28,0,1)**2*.85)[None,:,None]; save(t,f'assets/lamps/{n}-room.webp',74)
if 'end' in what:
    u=92; R=room('ARC',u,F=0,C=0,N=1.6,star=1); t=tone(over(R,body('ARC',u,3,F=0,C=0,N=1.6,star=1),u),u,1.5); save(t[:round(8.6*u)],'assets/ui/end.webp',80)
if 'page' in what:   # the wall behind everything: under the simpler look, the sides of a wide window, and the picture of the Daily
    u=92; t=tone(room('DIM',u),u,.6); h,w=t.shape[:2]; c=round(h*.7/2); save(np.asarray(Image.fromarray((np.clip(t[:,w//2-c:w//2+c],0,1)*255).astype('uint8')).resize((700,1000),Image.LANCZOS),np.float32)/255,'assets/ui/room.webp',78)
