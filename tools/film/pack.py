# python3 tools/film/pack.py <folder of layers.mjs or cast.py> ... , or: python3 tools/film/pack.py room=NAME <its folder> : turns the raw light of the layers into the pictures of assets/ui/film/.
# Light is kept as (x / top) ^ (1/2.4). The same numbers, `top`, stand in js/scene.js. Needs Pillow and numpy.
import json,os,sys,glob
import numpy as np
from PIL import Image
ROOM=''
if len(sys.argv)>1 and sys.argv[1].startswith('room='): ROOM=sys.argv.pop(1)[5:]+'-'
O=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../assets/ui/film/'); os.makedirs(O,exist_ok=True); L={}
for d in sys.argv[1:]:
    for n,s in json.load(open(d+'/layers.json')).items(): L[n]=(d,s)
raw=lambda n:np.nan_to_num(np.fromfile(f'{L[n][0]}/{n}.f32',np.float32).reshape(L[n][1][1],L[n][1][0],4))
enc=lambda a,top:np.clip(np.clip(a,0,None)/top,0,1)**(1/2.4)
rng=np.random.default_rng(1); pic=lambda a:Image.fromarray((np.clip(a*255+rng.uniform(0,1,a.shape),0,255)).astype('uint8'))
def save(i,n,q,k=1,**o):
    if k!=1: i=i.resize((round(i.width*k),round(i.height*k)),Image.LANCZOS)
    i.save(O+n+'.webp',quality=q,method=6,**o); print(n,i.size,os.path.getsize(O+n+'.webp')//1024,'KB')
def blur(a,n=3):   # three passes of a small box
    for _ in range(3):
        for ax in(0,1): a=sum(np.roll(a,k,ax) for k in range(-n,n+1))/(2*n+1)
    return a
have=lambda *n:all(x in L for x in n)
TOP={'dim-F':1.5,'dim-C':.8,'dim-N':1,'dim-A':.6,'F':.15,'C':.4,'N':.25,'city':1.6,'mac-F':.4,'mac-C':.6,'mac-N':.4,'mac-R':4.6,'mac-A':2,'lev-F':1,'lev-C':.8}
if have('dim-F','dim-uv'):
    for k,q,z in(('F',90,1),('C',90,1),('N',88,.8),('A',80,.5)): save(pic(enc(raw(f'dim-{k}')[...,:3],TOP[f'dim-{k}'])),f'DIM-{k}',q,z)
    u=raw('dim-uv'); b=u[...,2]; save(pic(1-b),'DIM-mask',80)          # how much of the room he hides
    h,w=b.shape; y,x=np.mgrid[0:h,0:w]; ok=b>.25; f=lambda c,base:np.where(ok,c/np.maximum(b,1e-3)-base,0); dx,dy=f(u[...,0],(x+.5)/w),f(u[...,1],1-(y+.5)/h); print('bend',np.abs(dx).max(),np.abs(dy).max())
    save(pic(np.stack([dx*4+.5,-dy*4+.5,ok*1.],2).clip(0,1)),'DIM-bend',100,.25,lossless=True)   # where the glass shows it from
if have('face-calm'): save(pic(np.concatenate([raw(f'face-{p}')[...,0]/1.25 for p in('calm','sly','hurt','sleep')],1)),'DIM-face',88)
# ---- the other lamps (cast.py) and their rooms (rooms.js) ----
XTOP={'FLICK-':5,'AMPER-':1.5,'VERA-':4,'GLINT-':.5}
def wirelight(h,w,hx,hz,s):   # what the hot wire gives to the air and the glass around it
    y,x=np.mgrid[0:h,0:w]; X=x/w*6.2-3.1; Z=3.1-y/h*8.4; return np.exp(-1.1*np.hypot(X-hx,Z-hz)/s)[...,None]*np.array([1,.36,.085])*.055
for n in [k[:-5] for k in L if k.endswith('-bend')]:
    b=raw(n+'-bend'); up=lambda a,w,h:np.stack([np.asarray(Image.fromarray(a[...,k]).resize((w,h),Image.BICUBIC)) for k in range(a.shape[2])],2); W,H=L[n+'-C'][1]; G=np.clip(up(b[...,3:],W,H),0,1)
    meta=next(json.load(open(d+'/faces.json')) for d in sys.argv[1:] if os.path.exists(d+'/faces.json'))[n]; a=raw(n+'-C')[...,3:]; a=a*(1-G)+G*np.clip((a-.24)/.76,0,1)   # the clean glass hides nothing
    save(pic(a[...,0]),n+'-mask',80)
    for k,q,z in(('F',90,1),('C',90,1),('N',86,.8),('A',78,.5)):
        c=raw(f'{n}-{k}')[...,:3]
        if k=='F':
            for hx,t in(((-1.35,.8),(1.35,.8)) if n=='TWIN' else ((0,1),)): c=c+G*wirelight(H,W,hx,meta['hz'] if t==1 else -1.42+1.5*t+meta['hz']*t,t)
        save(pic(enc(c,TOP['dim-'+k])),f'{n}-{k}',q,z)
    g=b[...,3:]; N=(b[...,:3]/np.maximum(g,.05)-.5)*2; nv=np.sqrt(np.clip(1-N[...,0]**2-N[...,2]**2,0,1)); k=.10+.34*(1-nv)**2.5; ok=g[...,0]>.6
    save(pic(np.stack([np.where(ok,-N[...,0]*k/6.2,0)*4+.5,np.where(ok,N[...,2]*k/8.4,0)*4+.5,ok*1.],2).clip(0,1)),n+'-bend',100,lossless=True)
for n in [k[:-10] for k in L if k.endswith('-face-calm') and k!='face-calm']:
    f=[raw(f'{n}-face-{p}')[...,0] for p in('calm','sly','hurt','sleep')]; i=pic(np.concatenate([x/max(1,x.max()) for x in f],1).clip(0,1)); save(i,n+'-face',88,min(1,2400/i.width))
    R_=next(json.load(open(d+'/faces.json')) for d in sys.argv[1:] if os.path.exists(d+'/faces.json'))[n]['rect']; c=f[0]; h,w=c.shape; c=c[:,:w//2] if n=='TWIN' else c; w=c.shape[1]; rows=np.where(c.max(1)>.3)[0]; gaps=np.diff(rows); j=int(np.argmax(gaps)); cut=(rows[j]+rows[j+1])/2/h   # eyes above, mouth below
    e=c[:int(cut*h),:w//2]; yy,xx=np.where(e>.3); print('FACE',n,'rect',[round(v,3) for v in R_],'eye',[round(.5-(xx.min()+xx.max())/2/w,4),round((yy.min()+yy.max())/2/h,4),round(cut,4)])
for r,n in(('back','wide'),('tall','tall')):
    if not have(r+'-F'): continue
    for k,q in(('F',84),('C',88),('N',80)): save(pic(enc(raw(f'{r}-{k}')[...,:3],TOP[k])),f'room-{ROOM}{n}-{k}',q,1 if k=='C' else .6)
    if ROOM: save(pic(enc(raw(f'{r}-X')[...,:3],XTOP.get(ROOM,1))),f'room-{ROOM}{n}-X',84,.7)
    c,t=raw(r+'-city')[...,:3],raw(r+'-cityT')[...,:3]; save(pic(enc(c,TOP['city'])),f'room-{ROOM}{n}-city',88 if ROOM else 90); s=c.sum(2); sm=blur
    save(pic(np.clip(sm(t.sum(2))/np.maximum(sm(s),2e-4)/1.7,0,1)*(sm(s)>2e-4)),f'room-{ROOM}{n}-when',80,.5)
if have('mac-F'):
    for k,q,z in(('F',90,1),('C',90,1),('N',82,.6),('R',88,.75),('A',80,.5)): save(pic(enc(raw(f'mac-{k}')[...,:3],TOP[f'mac-{k}'])),f'machine-{k}',q,z)
    save(pic(raw('mac-C')[...,3]),'machine-mask',80)
def sheet(f,n=15,cols=5):
    a=[f(k) for k in range(n)]; h,w=a[0].shape[:2]; s=np.zeros((h*(-(-n//cols)),w*cols)+a[0].shape[2:],np.float32)
    for k,i in enumerate(a): s[k//cols*h:k//cols*h+h,k%cols*w:k%cols*w+w]=i
    return s
if have('lev-F-0'):
    for k in'FC': save(pic(enc(sheet(lambda i:raw(f'lev-{k}-{i}')[...,:3]),TOP[f'lev-{k}'])),f'lever-{k}',90)
    save(pic(sheet(lambda i:raw(f'lev-C-{i}')[...,3])),'lever-mask',80)
if have('shade-no'):
    b=raw('shade-no')[...,:3].sum(2)+2e-3; save(pic(sheet(lambda i:np.clip((raw(f'shade-{i}')[...,:3].sum(2)+2e-3)/b,0,1))),'lever-shade',80)
def film(v):   # the tone curve of the film, for the plates: they are plain pictures
    v=v*1.25; A=np.array([[.842479,.0784336,.0792237],[.0423282,.878469,.0791661],[.0423757,.0784336,.879143]]); v=np.clip(np.log2(np.maximum(v@A.T,1e-10)),-12.47393,4.026069); v=(v+12.47393)/16.5; x2=v*v;x4=x2*x2
    v=15.5*x4*x2-40.14*x4*v+31.96*x4-6.868*x2*v+.4298*x2+.1191*v-.00232; l=(v@np.array([.2126,.7152,.0722]))[...,None]; v=np.maximum(v,0)**1.36; l=(v@np.array([.2126,.7152,.0722]))[...,None]; v=l*.985+(v-l)*1.32
    B=np.array([[1.196879,-.098021,-.09903],[-.0528969,1.151903,-.0989612],[-.0529716,-.0980435,1.1510737]]); return np.clip(v@B.T,0,1)
if have('plate-plaque') or have('plate-metal'):
  if have('plate-metal'):
    t=pic(film(raw('plate-metal')[...,:3])); q=Image.new('RGB',(720,1440)); q.paste(t,(0,0)); q.paste(t.transpose(Image.FLIP_TOP_BOTTOM),(0,720)); save(q.resize((640,1280),Image.LANCZOS),'../metal',84)
  for n in('red','dark','hole','plaque'):
        if not have('plate-'+n): continue
        a=raw('plate-'+n); al=np.clip(a[...,3:],0,1); i=pic(np.concatenate([film(a[...,:3]/np.maximum(al,.05)*np.array([1.45,1.75,1.95] if n=='dark' else [1,1,1])),al],2)); i=i.resize((360,146) if n in('red','dark') else (330,330) if n=='hole' else (480,480),Image.LANCZOS)
        if n=='hole': m=Image.new('L',i.size,0); m.paste(255,(9,9,i.width-9,i.height-9)); from PIL import ImageFilter; i.putalpha(m.filter(ImageFilter.GaussianBlur(4)))
        save(i,'../'+{'red':'btn-red','dark':'btn-dark'}.get(n,n),86)
