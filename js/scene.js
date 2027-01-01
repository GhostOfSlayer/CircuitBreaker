// CircuitBreaker: the table in the light of the film (tools/film/). The camera stands still, so the room, the lamp, the machine
// and the lever are ready pictures, one for each light alone (tools/film/layers.js draws them). Here the lights are added up again,
// and only they, the city, the smoke, the dust and the lever are alive.
// It only looks: everything it shows it reads from what table-ui.js already put on the page, so it can never know more than the player.
// Without WebGL 2, or until its pictures have come, the table looks as it always did.
'use strict';
const Scene = (() => {
  // Every lamp has its own room with one light of its own (the picture X). kind: what moves there (see OWN below). warm, cold: how much of the lit city and of the night it gets.
  // face: where the face stands (left, top, right, bottom, seen from the lamp) · eye: half the distance of the eyes, their height, where the mouth begins · shut: how far they close · top: how strong the picture X is
  const CAST = {
    DIM: { kind: 0, face: [-1.25, 1.35, 1.25, -0.55], eye: [0.2147, 0.3073, 0.565], shut: 0.1 },
    FLICK: { kind: 1, top: 5, rim: [0.02, 0.5, 0.36], face: [-1.431, 1.376, 1.431, -0.931], eye: [0.231, 0.2742, 0.5099], shut: 0.12 },
    AMPER: { kind: 2, top: 1.5, face: [-1.519, 1.38, 1.519, -1.069], eye: [0.233, 0.2295, 0.4901], shut: 0.15 },
    VERA: { kind: 3, top: 4, rim: [0.3, 0.17, 0.1], face: [-1.313, 1.224, 1.313, -0.893], eye: [0.227, 0.3809, 0.5596], shut: 0.5 },
    GLINT: { kind: 4, top: 0.5, rim: [0.1, 0.1, 0.1], face: [-1.225, 1.11, 1.225, -0.865], eye: [0.227, 0.2407, 0.495], shut: 0.3 },
    NIXIE: { kind: 5, top: 1, face: [-1.294, 1.572, 1.294, -0.514], eye: [0.215, 0.273, 0.5335], shut: 0.1 },
    CAGE: { kind: 6, top: 1, warm: 0.75, cold: 0.35, face: [-1.333, 1.266, 1.333, -0.883], eye: [0.232, 0.2283, 0.4901], shut: 0.15 },
    TWIN: { kind: 7, top: 1, heads: 2, face: [-2.55, 0.95, 2.55, -0.85], eye: [0.2, 0.3192, 0.5425], shut: 0.1 },
    ARC: { kind: 8, top: 1, warm: 0.85, cold: 0.3, face: [-1.392, 1.302, 1.392, -0.942], eye: [0.232, 0.273, 0.5099], shut: 0.2 },
    NYX: { kind: 9, top: 1, warm: 0.1, cold: 1.1, face: [-1.078, 1.11, 1.078, -0.628], eye: [0.228, 0.3313, 0.5335], shut: 0.5 }
  }, DIR = './assets/ui/film/', wide = matchMedia('(min-width:760px) and (min-aspect-ratio:11/10)'), low = matchMedia('(max-height:720px)');
  const cv = document.createElement('canvas'); cv.id = 'film'; cv.setAttribute('aria-hidden', 'true');
  let gl = null, dead = false, P = {}, T = {}, noiseT = null, roomIs = '', gone = 0, got = '', wanted = '', id = '', live = false, raf = 0, F = null;
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
  // ---- the shaders ----
  const H = `#version 300 es
precision highp float;precision highp int;
`, VS = H + `uniform vec4 uA;uniform vec2 uB,uRes;uniform vec4 uCut;out vec2 v;void main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1);v=mix(uCut.xy,uCut.zw,p);vec2 q=mat2(uA.xy,uA.zw)*v+uB;gl_Position=vec4(q/uRes*2.-1.,0.,1.);gl_Position.y*=-1.;}`, VQ = H + `out vec2 v;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);v=p;gl_Position=vec4(p*2.-1.,0.,1.);}`;
  const DEC = `vec3 L(sampler2D t,vec2 u,float top){return pow(texture(t,u).rgb,vec3(2.4))*top;}`;
  // The room: the wall, the round window and the city behind it, which goes out street by street. uOn: filament, city, night, clock.
  // OWN, what is alive in each room: 1 a sign that breathes, 2 a fan in the window, 3 bulbs that twinkle, 4 spots of a mirror ball, 5 a clock that shows the real time,
  // 6 a searchlight outside, 7 one window in the lit city and one in the night, 8 a storm far away, 9 the moon. uOwn: how strong its light is, and three numbers for its place or time.
  const ROOM = `uniform sampler2D tF,tC,tN,tCity,tWhen,tNoise,tX;uniform vec3 uF;uniform vec4 uOn,uOwn,uBack;uniform float uT,uLive,uTop;uniform int uKind;` + DEC + `
float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float side(float x){return uKind==7?smoothstep(-.4,.4,x):0.;}
float hand(vec2 q,float a,float l,float w){vec2 d=vec2(-sin(a),cos(a));float t=clamp(dot(q,d),-.25*l,l);return smoothstep(w+.035,w-.02,length(q-d*t));}
vec3 room(vec2 u){vec2 e=smoothstep(vec2(0.),vec2(.02),u)*smoothstep(vec2(1.),vec2(.98),u),p=mix(uBack.xy,uBack.zw,u);float cold=side(p.x),warm=uOn.y*(1.-.9*cold),nite=uOn.z+cold*.9*uOn.x;
 vec3 f=L(tF,u,.15),c=L(tC,u,.4)*warm;if(nite>.001)c+=L(tN,u,.25)*nite;float w=texture(tWhen,u).r*1.7;vec2 n=texture(tNoise,u*vec2(9.,13.)+vec2(0.,uT*.004)).rg;vec3 city=L(tCity,u,1.6)*(1.-smoothstep(w,w+.10,uOn.w))*(.86+.28*smoothstep(.3,.7,n.r))*(1.-.6*cold);
 if(uKind>0){vec3 x=L(tX,u,uTop),o=x*uOwn.x;
  if(uKind==2){vec2 q=p-vec2(0.,.866);float r=length(q),a=atan(q.y,q.x)+uLive*.55-r*.28,b=smoothstep(-.28,-.08,cos(a*4.)-.25)*smoothstep(2.78,2.72,r)*smoothstep(.3,.42,r);vec3 k=vec3(.030,.011,.0035)*(.5+.5*sin(a*4.+1.2))*uOn.y;city=mix(city,k*.5,b*.9);c=mix(c,c*.16+k,b);o*=.75+.5*texture(tNoise,vec2(uLive*.11,.3)).g;}
  else if(uKind==3)o*=.55+.9*smoothstep(.25,.75,texture(tNoise,p*.9+vec2(uLive*.05,uLive*.03)).r);
  else if(uKind==4){vec3 d=normalize(vec3(p.x/.7097-3.6,3.4,(p.y-.05)/.7097-2.25));float la=asin(d.z)/.15,row=floor(la),lo=(atan(d.x,d.y)+uLive*.045)*cos((row+.5)*.15)/.17,k=h2(vec2(row,floor(lo)));vec2 g=vec2(fract(lo)-.5,fract(la)-.5);float s=smoothstep(.34,.17,length(g*vec2(1.,1.15)))*step(.35,k);o+=mix(vec3(1.,.62,.3),vec3(.5,.8,1.),step(.72,k))*s*(.35+k)*(f.r*2.6+.012)*uOwn.x*smoothstep(0.,.02,f.r)*1.3;if(length(p-vec2(2.87,1.84))<1.)o*=.5+2.2*smoothstep(.45,.75,texture(tNoise,p*1.7+vec2(uLive*.09,0.)).r);}
  else if(uKind==5){vec2 q=p-vec2(0.,.653);float h=max(hand(q,uOwn.y,1.95,.10),max(hand(q,uOwn.z,2.85,.065),.8*hand(q,uOwn.w,3.05,.018)));h=max(h,smoothstep(.27,.2,length(q)));o*=1.-.93*h;c*=1.-.9*h;city*=1.-.95*h;}
  else if(uKind==6){float b=(p.x-uOwn.y+(p.y-1.)*.16)/1.05;o*=exp(-b*b)*1.5+.05;}
  else if(uKind==7)o*=cold*.32;
  else if(uKind==8){vec2 q=(p-uOwn.yz)/vec2(2.3,1.3);float k=texture(tNoise,p*vec2(.10,.17)+vec2(uLive*.006,0.)).g,l=texture(tNoise,p*vec2(.23,.41)+vec2(uLive*.011,3.)).g;o*=smoothstep(.25,.8,k*.6+l*.5)*(.16+uOwn.w*exp(-dot(q,q))*2.2);}
  else if(uKind==9){vec2 q=p-uOwn.yz;float in1=clamp(x.b*1.6,0.,1.),r=length(q),m=smoothstep(.60,.57,r),sp=texture(tNoise,q*.55+.3).g;vec3 mo=vec3(.95,.97,1.)*(.55+.9*smoothstep(.3,.62,sp))*(.75+.25*dot(normalize(vec3(q,sqrt(max(.37-r*r,0.)))),normalize(vec3(-.5,.4,.8))));o=((mo*m*1.9+vec3(.30,.42,.75)*(.05+.55*exp(-max(r-.55,0.)*1.5)*(1.-m)))*in1+x*(1.-in1))*uOwn.x;}
  c+=o;}
 c+=f*uF+city;return c*e.x*e.y;}
vec3 smoke(vec2 u){vec2 p=mix(uBack.xy,uBack.zw,u),q=vec2(p.x-uBack.x,uBack.y-p.y),d=p-vec2(0.,.55);float a=texture(tNoise,q*.05+vec2(uT*.006,uT*.009)).g,b=texture(tNoise,q*.11+vec2(-uT*.008,uT*.012)+a*.1).g,s=smoothstep(.35,.8,a*.55+b*.55);if(uKind==1)s*=1.9;float g=1./(dot(d,d)+1.1);vec3 c=s*(uF*g*.05+uOn.y*vec3(.020,.0075,.0026)*(.4+g*2.)+uOn.z*vec3(.0015,.003,.006));
 if(uKind==2){float x=abs(p.x+.25*sin(p.y*1.3+uLive*.4))-3.15-.12*p.y,t=texture(tNoise,vec2(p.x*.16,p.y*.10-uLive*.10)).g*.6+texture(tNoise,vec2(p.x*.33,p.y*.21-uLive*.17)).g*.5;c+=vec3(.10,.055,.030)*uOn.y*smoothstep(.45,.9,t)*exp(-x*x*3.5/(1.+.3*max(0.,p.y+3.)))*smoothstep(3.4,-1.,p.y);}
 return c;}`;
  const FROOM = H + ROOM + `in vec2 v;out vec4 o;void main(){o=vec4(room(v)+smoke(v),1.);}`;
  // The lamp. Where its glass is, the room shows through it bent.
  const FLAMP = H + ROOM + `uniform sampler2D uTF,uTC,uTN,uTA,uTM,uTB;uniform vec3 uArc,uRim,uBody;uniform vec4 uRoom,uCrown;uniform vec2 uHeads;uniform float uStar;in vec2 v;out vec4 o;
// the small night inside an empty glass
vec3 stars(vec2 p){vec3 c=vec3(0.);for(int k=0;k<2;k++){float s=k==0?4.5:9.;vec2 q=p*s+float(k)*7.3,f=floor(q);for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){vec2 g=f+vec2(i,j);float a=h2(g),b=h2(g+17.1);if(h2(g+5.7)>.55)continue;vec2 d=(q-g-vec2(a,b))/s;float m=pow(h2(g+9.9),4.),r=.011+.008*m;c+=mix(vec3(1.,.8,.6),vec3(.65,.82,1.),a)*exp(-dot(d,d)/(r*r))*(.5+5.*m)*(1.+.3*sin(uT*(2.+3.*b)+a*30.));}}return c;}
void main(){vec4 b=texture(uTB,v);float a=texture(uTM,v).r,x=v.x*6.2-3.1,z=3.1-v.y*8.4,cold=side(x);vec3 c=L(uTF,v,1.5)*uBody*mix(uHeads.x,uHeads.y,smoothstep(-.25,.25,x))+L(uTC,v,.8)*uOn.y*(1.-.85*cold),k=uRim+uOn.z+cold*.9*uOn.x;if(k.r+k.g+k.b>.001)c+=L(uTN,v,1.)*k;if(uArc.r>.001)c+=L(uTA,v,.6)*uArc;
 if(b.b>.5&&a<.95){vec2 r=uRoom.xy+v*uRoom.zw,d=(b.rg-.5)*.25*uRoom.zw;c+=(1.-a)*(room(r+d)-room(r));}
 if(b.b>.5&&uStar>.001)c+=(uKind>7?1.:1.-a)*stars(vec2(x,z))*uStar;
 if(uKind==8){ // the points of the crown of ARC glow with him, and a spark jumps between them
  for(int i=0;i<9;i++){float n=(float(i)/8.-.5)*3.1;vec2 d=vec2(x,z)-vec2(sin(n)*2.74,.45+cos(n)*2.44);c+=vec3(1.,.55,.22)*uBody.r*.010/(dot(d,d)+.010)*(1.-smoothstep(.2,.7,length(d)));}
  if(uCrown.x>0.){vec2 q=vec2(x/2.74,(z-.45)/2.44);float an=atan(q.x,q.y),t=(an/3.1+.5)*8.,w=sin(clamp((t-uCrown.y)/uCrown.z,0.,1.)*3.14159),y=1.+w*(.07+.20*(texture(tNoise,vec2(t*.13+uCrown.w,uCrown.w*1.7)).r-.5)+.10*(texture(tNoise,vec2(t*.42-uCrown.w,uCrown.w)).r-.5)),l=abs(length(q)-y)*2.5;c+=vec3(.62,.72,1.)*uCrown.x*step(uCrown.y,t)*step(t,uCrown.y+uCrown.z)*.020/(l+.006)*smoothstep(.5,0.,l);}}
 float e=smoothstep(1.,.965,v.y)*smoothstep(0.,.02,v.x)*smoothstep(1.,.98,v.x);o=vec4(c*e,a*e);}`;
  // The face: eyes that look around and blink, a mouth, and three other faces beside them in the same picture.
  const FFACE = H + `uniform sampler2D tFace;uniform vec3 uHot,uCold;uniform vec4 uPose,uEye,uEyeC;uniform vec2 uHeads;in vec2 v;out vec4 o;float at(float k,vec2 u){if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)return 0.;return texture(tFace,vec2((u.x*.992+.004+k)*.25,u.y)).r;}
void main(){float m=0.,n=uEyeC.w,hd=floor(v.x*n);if(uPose.x>.001){if(v.y<uEyeC.z){float x=fract(v.x*n),s=x<.5?-1.:1.;vec2 c=vec2(.5+s*uEyeC.x,uEyeC.y),w=(vec2(x,v.y)-c-uEye.xy)/vec2(1.,max(uEye.z,.05))+c;if(w.y<uEyeC.z-.005&&(w.x-.5)*s>=0.&&w.x>0.&&w.x<1.)m=at(0.,vec2((w.x+hd)/n,w.y));}else m=at(0.,v);m*=uPose.x;}
 if(uPose.y>.001)m+=at(1.,v)*uPose.y;if(uPose.z>.001)m+=at(2.,v)*uPose.z;if(uPose.w>.001)m+=at(3.,v)*uPose.w;m*=1.25;o=vec4(uHot*m*(hd<.5?uHeads.x:uHeads.y)+uCold*min(m,1.),min(m,1.)*.9);}`;
  // The machine: five tubes, lit one by one; the shadow of the lever lies on it.
  const FMACH = H + `uniform sampler2D tF,tC,tN,tR,tA,tM,tS;uniform vec3 uF,uArc;uniform vec4 uOn;uniform float uRail[5];uniform vec4 uShade;uniform vec3 uPick;in vec2 v;out vec4 o;` + DEC + `
float tube(int k){return k<0?uRail[0]:k>4?uRail[4]:uRail[k];}
float sh(float k,vec2 u){return texture(tS,(vec2(mod(k,5.),floor(k/5.))+clamp(u,.02,.98))/vec2(5.,3.)).r;}
void main(){float a=texture(tM,v).r;if(a<.004)discard;vec2 u=(v-uShade.xy)/(uShade.zw-uShade.xy);float s=1.;if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.){vec2 e=smoothstep(vec2(0.),vec2(.08),u)*smoothstep(vec2(1.),vec2(.92),u);s=mix(1.,mix(sh(uPick.x,u),sh(uPick.y,u),uPick.z),e.x*e.y);}
 vec3 c=L(tF,v,.4)*uF*s+L(tC,v,.6)*uOn.y*mix(1.,s,.35);if(uOn.z>.001)c+=L(tN,v,.4)*uOn.z;if(uArc.r>.001)c+=L(tA,v,2.)*uArc;
 float x=(v.x-.5)/.0947+2.5,f=fract(x);int k=int(floor(x));float t=mix(tube(k),f<.5?tube(k-1):tube(k+1),.5*smoothstep(.42,.5,abs(f-.5)));c+=L(tR,v,4.6)*t;
 float e=smoothstep(0.,.03,v.x)*smoothstep(1.,.97,v.x)*smoothstep(0.,.03,v.y);o=vec4(c,a)*e;}`;
  const FLEV = H + `uniform sampler2D tF,tC,tM;uniform vec3 uF,uArc;uniform vec4 uOn;uniform vec3 uPick,uHotRod;in vec2 v;out vec4 o;` + DEC + `
vec4 at(float k){vec2 u=(vec2(mod(k,5.),floor(k/5.))+clamp(v,.004,.996))/vec2(5.,3.);float a=texture(tM,u).r;vec3 c=L(tC,u,.8),f=L(tF,u,1.);vec3 r=f*uF+c*(uOn.y+uOn.z*vec3(.12,.3,.75)+uArc*.6);float rod=smoothstep(.02,.10,f.r-f.b*3.2)*a;return vec4(r+uHotRod*rod,a);}
void main(){o=mix(at(uPick.x),at(uPick.y),uPick.z);}`;
  // Dust that floats in the light, and the stars.
  const VDUST = H + `uniform vec2 uRes;uniform vec4 uBox;uniform vec3 uF;uniform vec4 uOn;uniform float uT,uPx;out vec3 c;float h(float n){return fract(sin(n*78.233)*43758.5453);}void main(){float i=float(gl_VertexID)+1.,z=h(i*1.7),s=h(i*4.1);vec2 p=vec2(h(i),h(i*2.3))*vec2(1.2)-.1;p+=vec2(sin(uT*.21*(.5+s)+i),cos(uT*.17+i*1.7))*.02;p.y=fract(p.y-uT*.0035*(1.+2.*s)*(z+.4));vec2 q=p*uRes;gl_Position=vec4(q/uRes*2.-1.,0.,1.);gl_Position.y*=-1.;float near=pow(z,5.);float r=mix(.55,1.5,s*s)+near*7.;gl_PointSize=r*uPx*2.;
 vec2 d=(q-uBox.xy)/uBox.z;float g=1./(dot(d,d)+.5);c=(uF*g*.11+uOn.y*vec3(.55,.2,.06)*(.10+.5*smoothstep(4.5,1.,length(d)))+uOn.z*vec3(.02,.035,.06))*(.25+1.3*s*s)*(.6+.4*sin(uT*1.9*(1.+s)+i*3.))/(r*r)*16.;}`, FDUST = H + `in vec3 c;out vec4 o;void main(){float d=length(gl_PointCoord-.5)*2.;o=vec4(c*smoothstep(1.,.5,d),0.);}`;
  const VSTAR = H + `uniform vec2 uRes;uniform vec4 uBox;uniform float uT,uPx,uK;out vec3 c;float h(float n){return fract(sin(n*12.9898)*43758.5453);}void main(){float i=float(gl_VertexID)+1.,m=pow(h(i*3.7),6.);vec2 p=(vec2(h(i),h(i*2.1))*2.-1.)*vec2(3.4,1.);p.y=-.75-1.75*abs(p.y);vec2 q=uBox.xy+p*uBox.z;gl_Position=vec4(q/uRes*2.-1.,0.,1.);gl_Position.y*=-1.;float r=.9+1.5*m;gl_PointSize=r*uPx*2.;if(length(p-vec2(0.,.05))>3.25)gl_Position=vec4(9.);c=mix(vec3(1.,.8,.6),vec3(.65,.82,1.),h(i*5.1))*(.24+2.2*m)*(1.+.35*sin(uT*(2.+4.*h(i*7.))+i))*smoothstep(0.,.25,uK*1.25-h(i*9.3));}`;
  const FDOWN = H + `uniform sampler2D tX;uniform float uFirst;in vec2 v;out vec4 o;vec3 g(vec2 u){vec3 c=max(texture(tX,u).rgb,0.);return uFirst>.5?c/(1.+max(c.r,max(c.g,c.b))*.04):c;}void main(){vec2 p=1./vec2(textureSize(tX,0));vec3 c=g(v)*.25;c+=(g(v+p)+g(v-p)+g(v+p*vec2(1.,-1.))+g(v+p*vec2(-1.,1.)))*.125;c+=(g(v+p*vec2(2.,0.))+g(v-p*vec2(2.,0.))+g(v+p*vec2(0.,2.))+g(v-p*vec2(0.,2.)))*.0625;o=vec4(c,1.);}`;
  const FUP = H + `uniform sampler2D tX;in vec2 v;out vec4 o;void main(){vec2 p=1./vec2(textureSize(tX,0));vec3 c=texture(tX,v).rgb*4.;c+=(texture(tX,v+vec2(p.x,0.)).rgb+texture(tX,v-vec2(p.x,0.)).rgb+texture(tX,v+vec2(0.,p.y)).rgb+texture(tX,v-vec2(0.,p.y)).rgb)*2.;c+=texture(tX,v+p).rgb+texture(tX,v-p).rgb+texture(tX,v+p*vec2(1.,-1.)).rgb+texture(tX,v+p*vec2(-1.,1.)).rgb;o=vec4(c/16.*.9,1.);}`;
  // The same last step as the film: bloom, the tone curve, the corners, a little grain. uText: a shade behind the name of the lamp.
  const FLAST = H + `uniform sampler2D tX,tB;uniform vec2 uRes;uniform vec4 uEnd;uniform vec3 uText;in vec2 v;out vec4 o;float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 agx(vec3 v){v=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104)*v;v=clamp(log2(max(v,1e-10)),-12.47393,4.026069);v=(v+12.47393)/16.5;vec3 x2=v*v,x4=x2*x2;v=15.5*x4*x2-40.14*x4*v+31.96*x4-6.868*x2*v+.4298*x2+.1191*v-.00232;
 float l=dot(v,vec3(.2126,.7152,.0722));v=pow(max(v,0.),vec3(1.36));v=l*.985+(v-l)*1.32;v=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116)*v;return clamp(v,0.,1.);}
void main(){vec2 c=v-vec2(uEnd.w,.56);float a=uRes.x/uRes.y,r=length(c*vec2(a,1.))/length(vec2(a,1.)*.5);vec3 k=max(texture(tX,v).rgb,0.)+texture(tB,v).rgb*.055;k*=uEnd.x*mix(1.,.45,smoothstep(.4,1.15,r));vec2 q=vec2(v.x,1.-v.y)*uRes/uText.z;k*=1.-uText.x*smoothstep(uText.y*1.25,uText.y*.3,length(q*vec2(.62,1.)));k=agx(k);
 k+=(vec3(-.004,.004,.008)+uEnd.y*vec3(-.004,.002,.010))*(1.-k)*(1.-k);float g=h(gl_FragCoord.xy+fract(uEnd.z*7.13)*771.)+h(gl_FragCoord.yx+fract(uEnd.z*3.7)*331.)-1.;k+=g*.016*(1.-.6*dot(k,vec3(.33)));o=vec4(k,1.);}`;
  // ---- small help for WebGL ----
  function prog(vs, fs) { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); } gl.linkProgram(p); return p; }
  function ready(p) { if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getAttachedShaders(p).map((s) => gl.getShaderInfoLog(s)).join(' ') || 'link'); const u = {}; let n = 0; for (let k = 0, m = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); k < m; k++) { const a = gl.getActiveUniform(p, k), l = gl.getUniformLocation(p, a.name); u[a.name] = a.type === gl.SAMPLER_2D ? { l, unit: n++ } : { l, type: a.type, many: a.size > 1 }; } return { p, u }; }
  let cur = null;
  function use(p, vals) { cur = p; gl.useProgram(p.p); for (const k in vals) set(k, vals[k]); }
  function set(k, x) { const a = cur.u[k]; if (!a) return; if (a.unit !== undefined) { gl.activeTexture(gl.TEXTURE0 + a.unit); gl.bindTexture(gl.TEXTURE_2D, x); gl.uniform1i(a.l, a.unit); } else if (a.many) gl.uniform1fv(a.l, x); else if (typeof x === 'number') { if (a.type === gl.INT) gl.uniform1i(a.l, x); else gl.uniform1f(a.l, x); } else gl[`uniform${x.length}fv`](a.l, x); }
  function texture(img, grey, mips = true) { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, grey ? gl.R8 : gl.RGBA, grey ? gl.RED : gl.RGBA, gl.UNSIGNED_BYTE, img); if (mips) gl.generateMipmap(gl.TEXTURE_2D); wrap(mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR, gl.CLAMP_TO_EDGE); return t; }
  const wrap = (min, w) => { for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, min], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, w], [gl.TEXTURE_WRAP_T, w]]) gl.texParameteri(gl.TEXTURE_2D, k, v); };
  function noise() { const N = 128, d = new Uint8Array(N * N * 4), g = (C, s) => { const a = Array.from({ length: C * C }, (_, i) => { const x = Math.sin(i * 12.9898 + s) * 43758.5453; return x - Math.floor(x); }); return (x, y) => { x *= C / N; y *= C / N; const i = x | 0, j = y | 0, u = ss(0, 1, x - i), v = ss(0, 1, y - j), e = (p, q) => a[(q % C) * C + p % C]; return mix(mix(e(i, j), e(i + 1, j), u), mix(e(i, j + 1), e(i + 1, j + 1), u), v); }; }, a = g(8, 1), b = g(16, 2), c = g(32, 3), f = g(64, 4); for (let y = 0, k = 0; y < N; y++) for (let x = 0; x < N; x++, k += 4) { d[k] = 255 * f(x, y); d[k + 1] = 255 * (a(x, y) * 0.5 + b(x, y) * 0.28 + c(x, y) * 0.15 + f(x, y) * 0.07); d[k + 3] = 255; } const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.generateMipmap(gl.TEXTURE_2D); wrap(gl.LINEAR_MIPMAP_LINEAR, gl.REPEAT); return t; }
  function target(w, h) { const t = gl.createTexture(), f = gl.createFramebuffer(); gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null); wrap(gl.LINEAR, gl.CLAMP_TO_EDGE); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w, h }; }
  const to = (x) => { gl.bindFramebuffer(gl.FRAMEBUFFER, x ? x.f : null); gl.viewport(0, 0, x ? x.w : cv.width, x ? x.h : cv.height); };
  function size(w, h) { if (F && F.w === w && F.h === h) return; if (F) for (const x of [F.main, ...F.b]) { gl.deleteTexture(x.t); gl.deleteFramebuffer(x.f); } cv.width = w; cv.height = h; const b = []; for (let k = 1; k < 7; k++) b.push(target(Math.max(2, w >> k), Math.max(2, h >> k))); F = { w, h, main: target(w, h), b }; }
  // ---- getting ready ----
  function start() {
    if (gl || dead) return Boolean(gl); gl = cv.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'default' });
    if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')) || gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS) < 16) { dead = true; gl = null; return false; }
    gl.getExtension('EXT_float_blend'); const raw = { room: [VS, FROOM], lamp: [VS, FLAMP], face: [VS, FFACE], mach: [VS, FMACH], lev: [VS, FLEV], dust: [VDUST, FDUST], star: [VSTAR, FDUST], down: [VQ, FDOWN], up: [VQ, FUP], last: [VQ, FLAST] }, all = {}; for (const k in raw) all[k] = prog(...raw[k]); P = { raw: all }; return true;
  }
  const GREY = /mask|when|face|shade/, shape = () => innerWidth / innerHeight > 1.1 || innerWidth > 900 ? 'wide' : 'tall';
  function files(x) {
    const r = shape(), q = `room-${x === 'DIM' ? '' : x + '-'}${r}-`, l = { rF: q + 'F', rC: q + 'C', rN: q + 'N', rCity: q + 'city', rWhen: q + 'when', lF: `${x}-F`, lC: `${x}-C`, lN: `${x}-N`, lA: `${x}-A`, lM: `${x}-mask`, lB: `${x}-bend`, face: `${x}-face`, mF: 'machine-F', mC: 'machine-C', mN: 'machine-N', mR: 'machine-R', mA: 'machine-A', mM: 'machine-mask', vF: 'lever-F', vC: 'lever-C', vM: 'lever-mask', vS: 'lever-shade' };
    if (CAST[x].kind) l.rX = q + 'X'; return { room: r, list: l };
  }
  // Fetches the pictures of a table. Called early, so that they are there when somebody sits down. The machine and the lever are the same at every table.
  async function load(x) {
    if (!CAST[x] || dead || !start()) return; const f = files(x), key = x + f.room; if (got === key || wanted === key) return; wanted = key;
    try {
      const names = Object.entries(f.list).filter(([slot, n]) => !T[slot] || T[slot].n !== n), pics = await Promise.all(names.map(async ([, n]) => { const i = new Image(); i.src = `${DIR}${n}.webp?v=${APP_VERSION}`; await i.decode(); return i; })); if (wanted !== key) return;
      if (live && id !== x) { wanted = ''; return; } // somebody sits at another table: these wait in the browser until they are needed
      got = ''; gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      for (const [k, [slot, n]] of names.entries()) { if (T[slot]) gl.deleteTexture(T[slot].t); T[slot] = { n, t: texture(pics[k], GREY.test(n), !/shade|bend|lever/.test(n)) }; if (k % 4 === 3) await new Promise((r) => setTimeout(r)); if (wanted !== key) return; } // in small bites, so that nothing on the page stops
      if (!noiseT) noiseT = noise(); if (P.raw) { const all = P.raw; P = {}; for (const k in all) P[k] = ready(all[k]); } roomIs = f.room; got = key; wanted = '';
    } catch (e) { wanted = ''; if (gl && !gl.isContextLost() && !(e instanceof DOMException)) { dead = true; console.warn('scene', e); } return; }
    if (id === x) show();
  }
  cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); hide(); got = wanted = ''; P = {}; T = {}; noiseT = null; F = null; });
  cv.addEventListener('webglcontextrestored', () => { gl = null; if (id) load(id); });
  // ---- what is alive ----
  const ANG = [0, 9, 18, 28, 38, 48, 58, 66, -8, -16, -24, -32, -40, -47, -52], ORDER = ANG.map((a, k) => [a, k]).sort((a, b) => a[0] - b[0]);
  const wire = (t) => t < 0.5 ? [1, mix(0.035, 0.16, t * 2), mix(0.002, 0.014, t * 2)] : [1, mix(0.16, 0.46, t * 2 - 1), mix(0.014, 0.13, t * 2 - 1)], W0 = wire(0.78);
  let S = null, last = 0, scale = 1, slow = 16, seenAt = 0, odd = false;
  const fresh = () => ({ t: 0, face: 1, fil: 1, city: 1, clock: -0.2, night: 0, arc: 0, rail: [0, 0, 0, 0, 0], pose: [1, 0, 0, 0], look: [0, 0], gaze: [0, 0], open: 1, blinkAt: 2, lookAt: 1, ang: 0, was: '', leverAt: 0, from: 0, cls: '', clsAt: 0, hitAt: -99, endAt: 0, hush: 0, heads: [1, 1], own: [1, 0, 0, 0], crown: [0, 0, 1, 0], live: 0, boltAt: 0, bolt: -99, at: [2, 1], jumpAt: 0, jump: -99, tip: 0, span: 1 });
  // The lever, as in the film: it gives a little, somebody thinks again, and then it falls.
  function lever(now) {
    const at = $('lever').dataset.at || 'rest'; if (at !== S.was) { const live = /Hot/.test(at); if (live && !/Hot/.test(S.was)) S.hitAt = now; if (!(live && S.was === at.replace('Hot', ''))) { S.leverAt = now; S.from = S.ang; } S.was = at; }
    const u = now - S.leverAt, side = /^near/.test(at) ? 66 : /^far/.test(at) ? -52 : 0; if (!side) return S.ang = S.from * Math.exp(-u * 7) * Math.cos(u * 9);
    const sh = Math.sin(now * 31) * 0.5; const give = side > 0 ? 18 : -16; if (u < 0.28) return S.ang = sh; if (u < 0.82) return S.ang = give * ss(0.28, 0.40, u) + sh * (1 - ss(0.4, 0.6, u));
    const k = clamp((u - 0.82) / 0.22); return S.ang = k < 1 ? mix(give, side, k * k * k) : side - Math.sign(side) * 3 * Math.exp(-(u - 1.04) * 9) * Math.abs(Math.sin((u - 1.04) * 24));
  }
  const pick = (a) => { a = clamp(a, -52, 66); for (let k = 0; k < ORDER.length - 1; k++) if (a <= ORDER[k + 1][0]) return [ORDER[k][1], ORDER[k + 1][1], ss(0.3, 0.7, (a - ORDER[k][0]) / (ORDER[k + 1][0] - ORDER[k][0]))]; return [7, 7, 0]; };
  const follow = (a, b, dt, tau) => b + (a - b) * Math.exp(-dt / tau);
  function step(now, dt) {
    const me = CAST[id] || CAST.DIM, lamp = $('lamp'), cls = lamp.className, body = document.body.classList, calm = Prefs.calm(), s = S; s.t = now; if (cls !== s.cls) { s.cls = cls; s.clsAt = now; } const since = now - s.clsAt;
    // The page decides how bright the lamp is: its dark picture comes and goes there (`.flick`, `.dim`).
    const pair = /in-TWIN/.test(cls), out = /out-TWIN/.test(cls), still = /still/.test(cls), off = $('face').src.includes('-off'), dark = off ? 1 : pair || out ? 0 : +getComputedStyle($('dark')).opacity, glow = /surge/.test(cls) ? 2.5 * (ss(0, 0.25, since) * (1 - ss(0.62, 1.1, since))) : 0, hurt = $('face').src.includes('-hurt');
    let f = (1 - dark) * (/doubt/.test(cls) ? 0.5 : 1) * (1 + (calm ? 0 : 0.03 * Math.sin(now * 2.1))) + glow; const hit = now - s.hitAt, jolt = hit < 1.4 ? Math.exp(-hit * 3.2) : 0; if (hurt && jolt > 0.02) f *= 1 + 1.5 * jolt;
    s.heads = pair ? [ss(0.1, 0.5, since), ss(still ? 0.2 : 0.75, still ? 0.6 : 1.15, since)] : out ? [1 - ss(0.1, 0.25, since), 1 - ss(1, 1.15, since)] : [1, 1]; // the twins come and go one after the other
    s.face = follow(s.face, f, dt, 0.022); s.fil = follow(s.fil, f, dt, f < s.fil ? 0.11 : 0.07); // the room follows the wire slowly: the sign is in the lamp, never a flash of the whole screen
    const hush = body.contains('hush') || body.contains('enter') ? 1 : 0, blown = body.contains('blown') ? 1 : 0; s.hush = follow(s.hush, Math.max(hush, blown), dt, 0.2);
    // A live lever pulls the current out of the city: street after street goes dark for a moment, and comes back.
    const base = mix(-0.2, 1.02, Math.max(gone, body.contains('outage') ? 0.9 : 0)); let clock = base, night = 0, city = 1; const five = blown || s.hitAt > 0 && s.big; if (s.hitAt > 0 && hit < 0.1) s.big = blown || +$('stage').dataset.rail > 4; if (hit < 4) { const top = five ? 1.9 : 0.75; clock = mix(base, Math.max(base, top), ss(0.05, five ? 1 : 0.8, hit) * (1 - ss(five ? 1.9 : 1.1, five ? 3.9 : 2.6, hit))); }
    if (/out-(ARC|NYX)/.test(cls) && !s.endAt) s.endAt = now; if (s.endAt) { const e = now - s.endAt; clock = mix(base, 1.75, ss(0.35, 2.2, e)); night = ss(1.2, 2.6, e); }
    s.clock = clock; city = 1 - 0.55 * ss(0, 1.25, clock - 0.5 * (base + 0.2)) * (s.endAt ? 1.45 : 1); s.night = night; s.city = city * (1 - 0.8 * s.hush) * (s.endAt ? 1 - 0.93 * night : 1); s.arc = hit < 1 ? Math.exp(-hit * 6) * (calm ? 0.5 : 1) : 0;
    const rail = +$('stage').dataset.rail || 0; for (let k = 0; k < 5; k++) s.rail[k] = follow(s.rail[k], k < rail && !s.endAt ? (rail > 4 && !calm ? 1 + 0.22 * Math.sin(now * 6.3 + k) : 0.9 + 0.1 * rail / 5) : 0, dt, k < rail ? 0.09 : 0.3);
    own(s, me, now, calm);
    const smile = s.endAt ? ss(2.1, 3.1, now - s.endAt) : 0, src = $('face').src, want = [src.includes('-calm') ? 1 : 0, src.includes('-sly') ? 1 : 0, hurt ? 1 : 0, off ? 1 : 0]; for (let k = 0; k < 4; k++) s.pose[k] = follow(s.pose[k], want[k], dt, 0.045); s.ember = smile * (1 + 0.08 * Math.sin(now * 3));
    // It looks around only when js/life.js would let it: calm, and without a sign.
    const alive = !calm && !dark && s.pose[0] > 0.9 && /^(onto|glint|)$/.test(cls) && App.screen === 'table'; if (!alive) { s.look = [0, 0]; s.open = follow(s.open, 1, dt, 0.03); s.blinkAt = Math.max(s.blinkAt, now + 0.6); } else { const quick = 0.7 + rail * 0.3; if (now > s.lookAt) { s.lookAt = now + (0.7 + Math.random() * 1.6) / quick; const r = Math.random(); s.look = r < 0.45 ? [0, 0] : r < 0.7 ? [0, 0.045] : [r < 0.85 ? -0.03 : 0.03, Math.random() * 0.03 - 0.015]; } if (now > s.blinkAt) s.blinkAt = now + (2.2 + Math.random() * 3.6) / quick; const b = s.blinkAt - now; s.open = b < 0.16 ? Math.max(me.shut, Math.abs(b - 0.08) / 0.08) : 1; }
    for (const k of [0, 1]) s.gaze[k] = follow(s.gaze[k], s.look[k], dt, 0.05); lever(now);
  }
  // The one thing of its own that every room has. None of it is a sign: it follows the clock, never the lamp, and with less motion it stands still.
  function own(s, me, now, calm) {
    const t = s.live = calm ? 3 : now, n = me.kind; let k = (1 - 0.75 * s.hush) * (s.endAt ? (1 - s.night) ** 2 : 1) * (1 - 0.5 * s.arc), a = 0, b = 0, c = 0;
    if (n === 1) k *= 0.78 + 0.22 * Math.sin(t * 0.9);
    if (n === 2 || n === 4) k *= 0.8 * (n === 2 ? s.city : 1);
    if (n === 5) { const d = new Date(), q = d.getSeconds() + (calm ? 0 : ss(0, 180, d.getMilliseconds()) - 1), m = d.getMinutes() + d.getSeconds() / 60; a = (d.getHours() % 12 + m / 60) / 12 * Math.PI * 2; b = m / 60 * Math.PI * 2; c = q / 60 * Math.PI * 2; k *= 0.3 * s.city; }
    if (n === 6) { a = calm ? 2.6 : 5.6 * Math.sin(t * 0.33); k *= 0.95; }
    if (n === 8) { if (!calm && now > s.boltAt) { s.bolt = now; s.boltAt = now + 5 + Math.random() * 6; s.at = [(Math.random() < 0.5 ? -1 : 1) * (1.6 + Math.random() * 1.6), 0.6 + Math.random() * 2]; } [a, b] = s.at; const u = now - s.bolt; c = u < 3 ? ss(0, 0.35, u) * Math.exp(-Math.max(0, u - 0.35) * 1.6) * (0.75 + 0.25 * Math.sin(u * 11)) : 0; }
    if (n === 9) { a = -2.05; b = 2.05; k = (1 - 0.7 * s.hush) * (/in-NYX/.test(s.cls) ? ss(0.2, 1.8, now - s.clsAt) : 1); }
    s.own = [k, a, b, c];
    // a spark jumps between two points of the crown of ARC, more often when the danger is high
    const on = n === 8 && !calm && s.face > 0.25 && !s.endAt; if (on && now > s.jumpAt) { const r = +$('stage').dataset.rail || 1; s.jump = now; s.jumpAt = now + (0.5 + Math.random() * 1.6) / (0.6 + r * 0.25); s.tip = Math.random() * 7 | 0; s.span = Math.random() < 0.3 && s.tip < 6 ? 2 : 1; } const j = now - s.jump; s.crown = on && j < 0.34 ? [(1 - j / 0.34) * 0.8, s.tip, s.span, Math.floor(now * 22) * 0.37] : [0, 0, 1, 0];
  }
  // ---- one picture ----
  const sway = (k, n) => Prefs.calm() ? 0 : Math.sin(S.t * (0.9 + 0.2 * k)) * n;
  function draw() {
    const me = CAST[id] || CAST.DIM, tx = (k) => T[k] && T[k].t, box = cv.getBoundingClientRect(), stage = $('stage'), R = cv.width / box.width, sr = stage.getBoundingClientRect(), ox = (sr.left - box.left) * R, oy = (sr.top - box.top) * R, res = [cv.width, cv.height], s = S;
    const lamp = $('lamp'), lw = lamp.offsetWidth * R, lh = lamp.offsetHeight * R, cx = ox + lamp.offsetLeft * R, cy = oy + lamp.offsetTop * R, css = getComputedStyle(lamp).transform, m = css === 'none' ? [1, 0, 0, 1, 0, 0] : css.slice(7, -1).split(',').map(Number), unit = lh / 6.9;
    const pivot = [lw / 2, lh * 0.54], breathe = [0, sway(2, 0.012) * unit, 1 + sway(1, 0.0025)]; // the lamp as the page moves it, and its breath
    const M = [m[0] * breathe[2], m[1] * breathe[2], m[2] * breathe[2], m[3] * breathe[2]], B = [cx + pivot[0] + m[4] * R - M[0] * pivot[0] - M[2] * pivot[1], cy + pivot[1] + m[5] * R + breathe[1] - M[1] * pivot[0] - M[3] * pivot[1]];
    const quadOf = (a, b, c, d) => ({ uA: [M[0] * (c - a), M[1] * (c - a), M[2] * (d - b), M[3] * (d - b)], uB: [B[0] + M[0] * a + M[2] * b, B[1] + M[1] * a + M[3] * b], uCut: [0, 0, 1, 1], uRes: res });
    const lit = s.fil < 1.3 ? s.fil : 1.3 + (s.fil - 1.3) * 0.5, wc = wire(clamp(0.62 + 0.16 * lit, 0, 0.84)), fil = wc.map((c, k) => c / W0[k] * lit), ember = [0.07 * s.ember, 0.02 * s.ember, 0.009 * s.ember], uF = fil.map((c, k) => c * (1 + 0.15 * s.hush) + ember[k]), uOn = [s.city, s.city * (me.warm ?? 1), s.night * 1.5 + (me.cold || 0) * (1 - 0.8 * s.hush) * (1 - s.night), s.clock], far = uF.map((c) => c * (1 - 0.62 * s.hush)), arc = [s.arc, s.arc, s.arc];
    // the room hangs on the place of the lamp, not on the lamp: it stays where it is when he moves
    const lx = cx - lw / 2, back = roomIs === 'wide' ? [-10, -9, 17, 4.2] : [-5.4, -9, 5.4, 4.2], bx = lx + (3.1 + back[0]) * unit + sway(0, 0.02) * unit, by = cy + (3.1 - back[3]) * unit, bw = (back[2] - back[0]) * unit, bh = (back[3] - back[1]) * unit, N = noiseT;
    const room = { tF: tx('rF'), tC: tx('rC'), tN: tx('rN'), tCity: tx('rCity'), tWhen: tx('rWhen'), tNoise: N, uF: far, uOn, uT: s.t, uBack: [back[0], back[3], back[2], back[1]], tX: me.kind ? tx('rX') : N, uKind: me.kind, uTop: me.top || 1, uOwn: s.own, uLive: s.live };
    to(F.main); gl.disable(gl.BLEND); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); const quad = () => gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.bindVertexArray(P.vao || (P.vao = gl.createVertexArray()));
    use(P.room, { ...room, uA: [bw, 0, 0, bh], uB: [bx, by], uCut: [0, 0, 1, 1], uRes: res }); quad(); gl.enable(gl.BLEND);
    const px = Math.max(1, R * 0.75), head = [lx + lw / 2, cy + lh * 0.37, unit]; const starry = Math.max(s.night * (me.kind === 8 ? 1.25 : 1), me.kind === 9 ? 0.85 * s.own[0] : 0); if (starry > 0.01) { gl.blendFunc(gl.ONE, gl.ONE); use(P.star, { uRes: res, uBox: [...head, 0], uT: s.t, uPx: px * 0.8, uK: starry }); gl.drawArrays(gl.POINTS, 0, me.kind > 7 ? 300 : 150); }
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); const LH = lh * 8.4 / 6.9; /* his coat goes on below his place, behind the machine */ use(P.lamp, { ...room, ...quadOf(0, 0, lw, LH), uTF: tx('lF'), uTC: tx('lC'), uTN: tx('lN'), uTA: tx('lA'), uTM: tx('lM'), uTB: tx('lB'), uArc: arc, uRim: (me.rim || [0, 0, 0]).map((c) => c * s.own[0]), uHeads: s.heads, uStar: me.kind ? s.night * 0.9 : 0, uCrown: s.crown, uBody: uF, uRoom: [(B[0] - bx) / bw, (B[1] - by) / bh, M[0] * lw / bw, M[3] * LH / bh] }); quad();
    const fx = (x) => (x + 3.1) / 6.2 * lw, fy = (z) => (3.1 - z) / 6.9 * lh, hot = wire(clamp(0.62 + 0.16 * s.face)).map((c, k) => c * 9 * s.face + [0.62, 0.085, 0.008][k] * s.ember); use(P.face, { ...quadOf(fx(me.face[0]), fy(me.face[1]), fx(me.face[2]), fy(me.face[3])), tFace: tx('face'), uHot: hot, uCold: [0.055 * s.city + 0.02, 0.04 * s.city + 0.02, 0.03 * s.city + 0.025], uPose: s.pose, uEye: [...s.gaze, s.open, 0], uEyeC: [...me.eye, me.heads || 1], uHeads: s.heads }); quad();
    // the machine and the lever
    const mc = $('machine'), mw = mc.offsetWidth * R, mh = mc.offsetHeight * R, mx = ox + mc.offsetLeft * R - sway(0, 0.01) * unit, my = oy + mc.offsetTop * R, p = pick(s.ang), dimR = 1 - 0.7 * s.hush, short = low.matches ? 0.72 : 0.955; // on low screens the lever is a little smaller and never reaches the face
    use(P.mach, { uA: [mw * 1.8, 0, 0, mh * 1.2], uB: [mx - 0.4 * mw, my - 0.2 * mh], uCut: [0, 0, 1, 1], uRes: res, tF: tx('mF'), tC: tx('mC'), tN: tx('mN'), tR: tx('mR'), tA: tx('mA'), tM: tx('mM'), tS: tx('vS'), uF: far, uOn, uArc: arc, 'uRail[0]': s.rail.map((x) => x * dimR), uShade: [0.65 / 1.8, 0.45 / 1.2, 1.15 / 1.8, 1.05 / 1.2], uPick: p }); quad();
    const hotRod = /Hot/.test(s.was) ? [3.4, 1, 0.16].map((c) => c * (0.35 + 2 * s.arc)) : [0, 0, 0], foot = [0.5, 0.505], q = (x, y) => [mx + (foot[0] + (x - foot[0]) * short) * mw, my + (foot[1] + (y - foot[1]) * short) * mh], a = q(0.3, -0.03), b = q(0.7, 0.72); use(P.lev, { uA: [b[0] - a[0], 0, 0, b[1] - a[1]], uB: a, uCut: [0, 0, 1, 1], uRes: res, tF: tx('vF'), tC: tx('vC'), tM: tx('vM'), uF, uOn, uArc: arc, uPick: p, uHotRod: hotRod }); quad();
    gl.blendFunc(gl.ONE, gl.ONE); use(P.dust, { uRes: res, uBox: [...head, 0], uF: fil.map((c, k) => c * W0[k]), uOn, uT: Prefs.calm() ? 0 : s.t, uPx: px }); gl.drawArrays(gl.POINTS, 0, wide.matches ? 260 : 130);
    gl.disable(gl.BLEND); let src = F.main; F.b.forEach((x, k) => { to(x); use(P.down, { tX: src.t, uFirst: k ? 0 : 1 }); gl.drawArrays(gl.TRIANGLES, 0, 3); src = x; }); gl.enable(gl.BLEND); for (let k = F.b.length - 1; k > 0; k--) { to(F.b[k - 1]); use(P.up, { tX: F.b[k].t }); gl.drawArrays(gl.TRIANGLES, 0, 3); } gl.disable(gl.BLEND);
    to(null); use(P.last, { tX: F.main.t, tB: F.b[0].t, uRes: res, uEnd: [1.25 + 0.5 * s.night, s.night, s.t, (lx + lw / 2) / cv.width], uText: [0.72, 150, R] }); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function tick(ms) {
    if (!live) return; raf = requestAnimationFrame(tick); const now = ms / 1000, dt = now - last; if (document.hidden || dt <= 0) return; // the clock of a frame may be a little behind the one that started the scene
    const busy = S.was !== 'rest' || S.cls || S.endAt || S.hush > 0.02 || now - S.hitAt < 4; if (!busy && !(odd = !odd) && dt < 0.025) return; // nothing happens: half the pictures are enough, and the phone stays cool
    last = now; step(now, Math.min(dt, 0.1)); seen(dt, busy); draw();
  }
  // Too slow for this device? Fewer pixels, never other colours. If that does not help (a phone that saves its battery draws 30 a second whatever we do), the pixels come back.
  let tried = 0, settled = false; const least = () => Math.min(1, (wide.matches ? 0.45 : 0.62) / Math.min(devicePixelRatio || 1, 2));
  function seen(dt, busy) {
    slow = mix(slow, Math.min(dt, 0.25) * 1000 / (busy ? 1 : 1.5), 0.06); if (last - seenAt < 1.2 || seenAt > 1e8) return;
    if (tried && !settled) { if (slow > tried * 0.9 && slow < 60) { scale = Math.min(1, scale / 0.8); settled = true; seenAt = last; return fit(); } tried = 0; }
    if (slow > (settled ? 60 : 26) && scale > least()) { tried = slow; scale = Math.max(least(), scale * (slow > 60 ? 0.6 : 0.8)); seenAt = last; fit(); } else if (slow > 100 && scale <= least() && last - seenAt > 6) { dead = true; hide(); } // far too weak: the table of before is better than a stuttering one
  }
  function fit() { const r = cv.getBoundingClientRect(), k = Math.min(devicePixelRatio || 1, 2) * scale; if (r.width > 1 && r.height > 1) size(Math.round(r.width * k / 2) * 2, Math.round(r.height * k / 2) * 2); }
  function show() {
    if (live || !id || !got.startsWith(id) || App.screen !== 'table') return; if (!cv.isConnected) $('stage').prepend(cv); document.body.classList.add('film'); S = fresh(); last = seenAt = performance.now() / 1000; fit(); if (!F) { document.body.classList.remove('film'); return; }
    S.blinkAt = last + 2; live = true; const now = last; step(now, 1); draw(); raf = requestAnimationFrame(tick);
  }
  function hide() { live = false; cancelAnimationFrame(raf); document.body.classList.remove('film'); }
  addEventListener('resize', () => { if (!live) return; if (shape() !== roomIs) load(id); fit(); draw(); });
  // The first touch on the page is early enough: the first load stays as small as it was.
  let next = 'DIM'; const early = () => load(next); for (const e of ['pointerdown', 'keydown']) addEventListener(e, early, { once: true, passive: true });
  return {
    load, soon(x) { if (CAST[x]) next = x; }, has: (x) => !dead && Boolean(CAST[x]), get on() { return live; },
    // dark: how much of the city has already gone out, 0 to 1
    open(x, dark = 0) { if (live && id !== x) hide(); id = x; gone = dark; if (!CAST[x]) hide(); else if (got.startsWith(x)) show(); else load(x); }, close() { id = ''; hide(); },
    // The lamp has lost: it burns out, its streets follow, and its glass fills with stars. Returns how long that takes.
    out() { if (!live) return 0; if (!S.endAt) S.endAt = S.t; return Math.max(1900, 3600 - (S.t - S.endAt) * 1000); },
    still: (t, f) => { cancelAnimationFrame(raf); scale = 1; fit(); if (f) f(S); step(t, 1); draw(); }, state: () => S, sharp() { scale = 1; settled = true; slow = 16; fit(); seenAt = 1e9; } // for tools/shots and testers: every pixel, however slow
  };
})();
