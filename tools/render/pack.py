# Turns the renders of lamps.py and machine.py into the small pictures in assets/. Then run short.py, for the short lever of low screens (`pack.py ui` skips the lamps, `pack.py lamps` does only them and the app icons).
from PIL import Image,ImageFilter,ImageChops,ImageEnhance
import os,sys
import numpy as np
P=os.environ.get('RENDER_OUT','/tmp/lamp-renders')+'/'; ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../assets/'); O=ROOT+'ui/'; LAMPS=ROOT+'lamps/'
for d in (O,LAMPS): os.makedirs(d,exist_ok=True)
def bloom(i,r=(5,22),k=1.0,pre=None):
    rgb=Image.new('RGB',i.size,(0,0,0));rgb.paste(i,(0,0),i.getchannel('A')); r_,g,b=rgb.split()
    m=ImageChops.multiply(r_.point(lambda v:255 if v>225 else 0),b.point(lambda v:255 if v<235 else 0)); m=ImageChops.multiply(m,ImageChops.subtract(r_,b).point(lambda v:255 if v>45 else 0))
    core=Image.new('RGB',i.size);core.paste((255,120,30),(0,0),m)
    glow=ImageChops.add(core.filter(ImageFilter.GaussianBlur(r[0])),core.filter(ImageFilter.GaussianBlur(r[1]))).point(lambda v:min(255,int(v*k)))
    # the wire itself: white-hot core, orange edge
    inner=m.filter(ImageFilter.GaussianBlur(3)).point(lambda v:max(0,min(255,int((v-150)*2.6))))
    out=rgb.copy(); out.paste((255,150,60),(0,0),m); out.paste((255,244,214),(0,0),inner)
    out=ImageChops.screen(out,glow); a=ImageChops.lighter(i.getchannel('A'),glow.convert('L').point(lambda v:min(255,int(v*1.5)))); out.putalpha(a); return out
def lv(i,g,s=1.0):
    a=i.getchannel('A');r=i.convert('RGB').point(lambda v:min(255,int(255*(v/255)**g)));r=ImageEnhance.Color(r).enhance(s);r.putalpha(a);return r
def save(i,n,q=82): i.save(O+n+'.webp',quality=q,method=6)

op=lambda n: Image.open(P+n+'.png').convert('RGBA')
# lamps: 10 characters, 4 poses. NAME-pose.E.png holds only the glowing wire; its light is spread here, and the wire stays sharp on top.
def spread(m,r,f):   # wide blurs are done on a small copy
    h,w=m.shape; i=Image.fromarray((m*255).astype('uint8')); return np.asarray(i.resize((w//f,h//f),Image.BOX).filter(ImageFilter.GaussianBlur(r/f)).resize((w,h),Image.BICUBIC),np.float32)[...,None]/255
def lamp(n,W=760):
    i=Image.open(P+f'lamps/{n}.png').convert('RGBA'); a=i.getchannel('A'); calm=a.filter(ImageFilter.MedianFilter(5)).filter(ImageFilter.GaussianBlur(1.6)); k=Image.composite(calm,a,calm.point(lambda v:255 if 2<v<120 else 0)); i.putalpha(k)   # clean glass: less grain, half the bytes
    p=np.asarray(i,np.float32)/255; rgb,al=p[...,:3]**.86,p[...,3:]; s=i.width/840
    if not n.endswith('off'):
        e=np.asarray(Image.open(P+f'lamps/{n}.E.png').convert('RGBA'),np.float32)/255; m=e[...,3]; c=lambda *v:np.array(v,np.float32)
        g=np.clip((spread(m,3*s,1)*c(1,.45,.12)*.5+spread(m,11*s,2)*c(1,.38,.08)*.85+spread(m,48*s,4)*c(1,.36,.07)*.95)*(1.45 if n.endswith('hurt') else 1),0,1)
        w=m[...,None]; o=1-(1-rgb*al)*(1-g); o=o*(1-w)+np.maximum(o,np.clip(e[...,:3]*1.12+.1,0,1))*w; al=np.clip(np.maximum(np.maximum(al,g.max(2,keepdims=True)),w),0,1); rgb=o/np.maximum(al,1e-3)
    q=Image.fromarray((np.clip(np.concatenate([rgb,al],2),0,1)*255+.5).astype('uint8'),'RGBA'); q.resize((W,round(q.height*W/q.width)),Image.LANCZOS).save(LAMPS+n+'.webp',quality=72,alpha_quality=80,method=6)
if 'ui' not in sys.argv:
    for f in sorted(os.listdir(P+'lamps')):
        if f.count('.')==1 and not f.startswith('LIFE'): lamp(f[:-4])
# app icons: a grinning lamp
f=Image.open(LAMPS+'FLICK-sly.webp').convert('RGBA').resize((560,623),Image.LANCZOS)
def icon(n,z,k): b=Image.new('RGB',(560,560),(9,26,31)); g=Image.new('L',(560,560),0); g.paste(150,(140,150,420,430)); b.paste((150,60,12),(0,0),g.filter(ImageFilter.GaussianBlur(70))); j=f.resize((int(560*k),int(623*k)),Image.LANCZOS); b.paste(j,((560-j.width)//2,int(280-j.height*.40)),j); b.resize((z,z),Image.LANCZOS).save(ROOT+'../'+n+'.png',optimize=True)
icon('icon-192',192,1.18); icon('icon-512',512,1.18); icon('icon-512-maskable',512,.95); icon('apple-touch-icon',180,1.15)
if 'lamps' in sys.argv: sys.exit()
w,h=Image.open(P+'lamps/LIFE-off.png').size; s=Image.new('RGBA',(w*2,h)); s.paste(lv(Image.open(P+'lamps/LIFE-off.png').convert('RGBA'),.6),(0,0)); s.paste(bloom(Image.open(P+'lamps/LIFE-calm.png').convert('RGBA'),(3,9),1.2),(w,0)); save(s,'life',88)
# the machine, its rail and its lever (nine frames: rest, 3 near, 3 far, near live, far live)
G=.8; save(lv(op('base'),G),'machine',82)
for r in range(1,6): i=bloom(lv(op(f'rail{r}'),G),(6,22),1.1); m=Image.new('L',i.size,0); m.paste(255,(8,8,i.width-8,i.height-8)); i.putalpha(ImageChops.multiply(i.getchannel('A'),m.filter(ImageFilter.GaussianBlur(5)))); save(i,f'rail-{r}',80)
a=op('lev0'); W=360; H=round(a.height*W/a.width); s=Image.new('RGBA',(W*9,H)); m=Image.new('L',(W,H),0); m.paste(255,(24,0,W-24,H-22)); m=m.filter(ImageFilter.GaussianBlur(10))
for k in range(9):
    i=lv(op(f'lev{k}'),G); i=(bloom(i,(9,34),1.3) if k>6 else i).resize((W,H),Image.LANCZOS); i.putalpha(ImageChops.multiply(i.getchannel('A'),m)); s.paste(i,(W*k,0))
save(s,'lever',82); lv(op('room'),.8).convert('RGB').save(O+'room.webp',quality=72,method=6)
# buttons and frames
t=op('plaque').convert('RGB').crop((60,60,420,420)).resize((720,720),Image.LANCZOS); q=Image.new('RGB',(720,1440)); q.paste(t,(0,0)); q.paste(t.transpose(Image.FLIP_TOP_BOTTOM),(0,720)); save(q.resize((480,960)),'metal',88)
i=lv(op('hole'),.9); m=Image.new('L',i.size,0); m.paste(255,(9,9,i.width-9,i.height-9)); i.putalpha(m.filter(ImageFilter.GaussianBlur(4))); save(i,'hole',80)
for n in('red','dark'): save(lv(op(f'b-{n}'),.6 if n=='red' else .68,1.15),'btn-'+n,80)
save(lv(op('plaque'),.95),'plaque',72)
