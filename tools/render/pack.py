# Turns the renders of parts.py into the small pictures in assets/ui/. See parts.py.
from PIL import Image,ImageFilter,ImageChops,ImageEnhance
import os
P=os.environ.get('RENDER_OUT','/tmp/panel-parts')+'/';O=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../assets/ui/');os.makedirs(O,exist_ok=True)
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
w,h=250,round(250*4.1/2); fade=Image.new('L',(w,h),0); fade.paste(255,(20,16,w-20,h-16)); fade=fade.filter(ImageFilter.GaussianBlur(9))
sheet=Image.new('RGBA',(w*9,h))
for k in range(9):
    i=lv(Image.open(P+f'm{k}.png').convert('RGBA').resize((w,h)),.82); 
    if k>6:i=bloom(i,(6,24),1.1)
    i.putalpha(ImageChops.multiply(i.getchannel('A'),fade)); sheet.paste(i,(k*w,0))
save(sheet,'switch',80)
for k in range(5):
    i=lv(Image.open(P+f'c{k}.png').convert('RGBA'),.85); save(bloom(i,(6,26),1.2) if k else i,f'cables-{k}',78)
f=Image.new('RGBA',(400,140))
for k in range(2):
    i=lv(Image.open(P+f'f{k}.png').convert('RGBA'),.8); c=Image.new('RGBA',(200,140)); c.paste(i,(10,(140-i.height)//2)); f.paste(bloom(c,(5,16),1.0) if k else c,(k*200,0))
save(f,'fuse',84)
pl=Image.open(P+'plaque.png').convert('RGB').crop((60,60,420,420)).resize((720,720),Image.LANCZOS); t=Image.new('RGB',(720,1440)); t.paste(pl,(0,0)); t.paste(pl.transpose(Image.FLIP_TOP_BOTTOM),(0,720)); save(t.resize((480,960)),'metal',88)
ho=lv(Image.open(P+'hole.png').convert('RGBA'),.9); m=Image.new('L',ho.size,0); m.paste(255,(9,9,ho.width-9,ho.height-9)); m=m.filter(ImageFilter.GaussianBlur(4)); ho.putalpha(m); save(ho,'hole',80)
for n in('red','dark'): save(lv(Image.open(P+f'b-{n}.png').convert('RGBA'),.6 if n=='red' else .68,1.15),'btn-'+n,80)
save(lv(Image.open(P+'tag.png').convert('RGBA'),.75),'tag',84); save(lv(Image.open(P+'plaque.png').convert('RGBA'),.95),'plaque',72)
print({f:os.path.getsize(O+f)//1024 for f in os.listdir(O)})
