// All GLSL. Every position is a pure function of the story time uT, so the whole scene can be played backwards.
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
`;
const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb2(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*n2(p);p=p*2.03+17.1;a*=.5;}return s;}
float fb3(vec3 p){float s=0.,a=.5;for(int i=0;i<6;i++){s+=a*n3(p);p=p*2.03+11.7;a*=.5;}return s;}
`;
// page surface: it swells out of the gutter and settles towards the fore-edge
const BOOK = `
float hump(float x){float d=abs(x);return 1.9*(1.-exp(-d/1.4))*(.35+.65*exp(-d/9.));}
float dhump(float x){float d=abs(x);float e=exp(-d/1.4),g=.35+.65*exp(-d/9.);return sign(x)*1.9*(e/1.4*g-(1.-e)*.65*exp(-d/9.)/9.);}
`;
// uG rows: 0 = x, z, size, order | 1 = read time, lift time, burst time, seed | 2 = atlas column, atlas row, kind, 0
const GLYPH = BOOK + `
uniform sampler2D uG; uniform float uT;
struct Gl{vec3 p,ax,az;float lift,k,size;vec4 B,C;};
Gl glyph(int i,float t){
  Gl g;vec4 A=texelFetch(uG,ivec2(i,0),0);g.B=texelFetch(uG,ivec2(i,1),0);g.C=texelFetch(uG,ivec2(i,2),0);
  float s=g.B.w,u=max(0.,t-g.B.y),k=u*u/(u*u+5.),pre=smoothstep(-1.5,.2,t-g.B.z);
  float dh=dhump(A.x);vec3 n=normalize(vec3(-dh,1.,0.));g.ax=normalize(vec3(1.,dh,0.));g.az=vec3(0.,0.,1.);
  g.lift=k*(.5+3.2*fract(s*7.31))+pre*pre*(.8+2.6*fract(s*3.77))+k*.16*sin(t*1.3+s*40.);
  g.k=clamp(k+pre,0.,1.);g.size=A.z;
  g.p=vec3(A.x,hump(A.x),A.y)+n*(.02+g.lift)+vec3(sin(t*.46+s*31.),0.,cos(t*.39+s*57.))*.42*g.k;
  float a=g.k*(.30*sin(t*.61+s*20.)+pre*1.1*(fract(s*13.7)-.5)),b=g.k*(.42*sin(t*.53+s*70.)+pre*1.6*(fract(s*23.1)-.5)),c=g.k*(.42*cos(t*.47+s*90.)+pre*1.6*(fract(s*33.9)-.5));
  vec3 X=g.ax,Z=g.az,N=n;vec3 X1=X*cos(a)+Z*sin(a),Z1=Z*cos(a)-X*sin(a);X=X1*cos(b)+N*sin(b);vec3 N1=N*cos(b)-X1*sin(b);Z=Z1*cos(c)+N1*sin(c);
  g.ax=X;g.az=Z;return g;
}
`;
const LIGHT = `
uniform vec3 uLamp,uLampC,uGlow,uGlowC,uRead;uniform float uReadA;
vec3 lit(vec3 p,vec3 n){
  vec3 L=uLamp-p;float d=length(L);vec3 c=uLampC*max(0.,dot(n,L/d)*.86+.14)*620./(d*d+90.);
  vec3 M=uGlow-p;float e=length(M);c+=uGlowC*max(0.,dot(n,M/e)*.8+.2)*120./(e*e+60.);
  float r=length(p.xz-uRead.xz);c+=vec3(1.,.55,.22)*uReadA*exp(-r*r*.09)*.55;return c;
}
`;

export const QUAD_VS = HEAD + `out vec2 v;void main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.;v=p*.5+.5;gl_Position=vec4(p,0.,1.);}`;

// ---- the sky, baked once: longitude x latitude. rgb = light, a = star density
export const SKY_FS = HEAD + NOISE + `
in vec2 v;out vec4 o;uniform vec3 uA,uB,uP;
void main(){
  float lo=(v.x-.5)*6.2831853,la=(v.y-.5)*3.14159265;vec3 d=vec3(cos(la)*sin(lo),sin(la),-cos(la)*cos(lo));
  float b=dot(d,uP),an=atan(dot(d,uB),dot(d,uA));vec3 q=d*2.3;
  vec3 w=vec3(fb3(q+1.),fb3(q+5.2),fb3(q+9.1))-.5,q2=q*2.1+w*2.6;
  float f=fb3(q2),g=fb3(q2*2.3+w*3.+4.),ri=1.-abs(2.*fb3(q2*1.9+31.)-1.),r2=1.-abs(2.*fb3(q2*4.3+g*1.7+57.)-1.);
  float core=exp(-pow(abs(an-.34)/.58,2.)),bb=b+w.x*.10;
  float band=exp(-pow(abs(bb)/(.120+.075*core),1.7)),wide=exp(-abs(bb)/.21);
  float line=bb+.010+w.y*.16+.03*sin(an*3.1);
  float D=exp(-pow(line/(.034+.030*core),2.))*smoothstep(.40,.60,f*.55+ri*.45)*2.6;                 // the great rift
  D+=exp(-pow(line/.115,2.))*smoothstep(.74,.95,ri*.62+r2*.40)*1.5+exp(-pow(line/.15,2.))*smoothstep(.50,.72,g)*.75;   // threads running off it
  vec3 tr=exp(-D*vec3(1.05,1.55,2.35));
  float cl=pow(smoothstep(.22,.80,g),1.4),den=(band*(.20+1.05*cl)+.16*wide*(.5+f))*(.34+1.30*core);
  vec3 c=mix(vec3(.50,.64,1.),vec3(1.08,.84,.62),clamp(core*band*1.05+.4*(f-.5),0.,1.))*den*.60*tr;
  c+=vec3(1.,.22,.34)*pow(smoothstep(.55,.82,fb3(q*3.9+60.)),2.)*band*tr*.42;
  c+=vec3(.16,.62,.74)*pow(smoothstep(.56,.84,fb3(q*3.1+90.)),2.)*wide*.12;
  float up=max(d.y,0.);den*=.35+.65*tr.y;
  c+=vec3(.0024,.0052,.0135)+vec3(.010,.042,.066)*exp(-up*10.)+vec3(.005,.014,.036)*exp(-up*2.4);
  o=vec4(c,clamp(den*1.15+wide*.02+.012,0.,1.));
}`;

// ---- desk that turns into the river, and the sky above it
export const WORLD_FS = HEAD + NOISE + LIGHT + `
in vec2 v;out vec4 o;uniform vec3 uCam,uR,uU,uF;uniform vec2 uTan;uniform sampler2D uSky;uniform float uT,uSkyA,uFront,uPix,uSign,uRide,uEdge;uniform vec2 uTrain;
float fine(vec2 p,float K,float den,float sd){vec2 g=p*K,i=floor(g);float h=h21(i+sd),on=step(1.-den,h);if(on<.5)return 0.;
  vec2 f=fract(g)-.5-(vec2(h21(i+sd+3.1),h21(i+sd+7.7))-.5)*.6;float r=length(f)/(K*uPix);return exp(-r*r*.62)*(.055+1.25*pow(h21(i+sd+11.3),7.));}
vec3 sky(vec3 d,float k){
  vec4 S=textureLod(uSky,vec2(atan(d.x,-d.z)/6.2831853+.5,asin(clamp(d.y,-1.,1.))/3.14159265+.5),0.);vec3 c=S.rgb;
  float az=atan(d.x,-d.z);
  if(k>0.){vec2 p=d.xy/(1.+abs(d.z));float e=S.a*S.a;c+=(vec3(.86,.93,1.1)*fine(p,150.,.05+e*.5,0.)*1.1+vec3(1.,.92,.82)*fine(p+.37,330.,.06+e*.75,40.)*.8)*k;}
  float cs=abs(d.z)/max(length(d.xz),1e-4),iz=1./max(abs(d.z),.02),ua=d.x*iz-uRide/430.,bs=d.z>0.?40.:0.,fd=smoothstep(.03,.30,cs);     // straight shores, sliding past the train
  float hh=(.006+.020*n2(vec2(ua*5.+3.,1.+bs))*n2(vec2(ua*2.1,7.+bs))+fd*(.003*n2(vec2(ua*46.,2.+bs))+.0014*n2(vec2(ua*240.,5.+bs))))*mix(.4,1.,cs);
  c=mix(c,vec3(.0035,.0085,.0150)+c*.04,smoothstep(hh+.0010,hh-.0010,d.y));
  c+=vec3(.04,.12,.17)*exp(-abs(d.y-.002)*80.)*.5;
  if(d.y<.09&&uSign>0.&&cs>.2){                                           // the signs on the far shore
    float a=ua*5.5+.3,i=floor(a),h=h21(vec2(i,4.+bs));if(h>.30){float H=.013+.026*h21(vec2(i,9.+bs)),x=((fract(a)-.5)-(h21(vec2(i,2.))-.5)*.5)/5.5,y=d.y*iz-.004;
      float q=max(abs(x)*.88+y*.47-H*.47,-y),l=abs(q);vec3 t=h>.80?vec3(1.,.50,.16):h>.62?vec3(1.,.84,.42):vec3(.46,.80,1.10);
      c+=t*uSign*(1.5*smoothstep(.0011,.0004,l)+.16*exp(-l*230.)+.10*step(q,0.))*(.8+.2*sin(uT*(1.+h*2.)+h*40.));}}
  if(uTrain.y>0.&&d.y<.07){                                               // lit carriages crossing the horizon
    float x=az-uTrain.x,n=x/.052,i=floor(n);if(i>=0.&&i<5.){float f=fract(n),wi=fract(f*7.6),y=d.y-.0072,on=step(.05,f)*step(f,.95)*smoothstep(.20,.26,wi)*smoothstep(.80,.74,wi);
      c=mix(c,vec3(.004,.006,.010),step(.03,f)*step(f,.97)*step(d.y,.0124)*step(.0018,d.y)*uTrain.y);
      c+=vec3(1.,.66,.26)*2.6*on*smoothstep(.0030,.0024,abs(y))*uTrain.y;}
    float e=max(max(-x,x-.26),0.);c+=vec3(1.,.55,.18)*uTrain.y*.16*exp(-e*26.)*exp(-abs(d.y-.007)*95.);
    vec2 l=vec2(az-uTrain.x+.012,d.y-.0085);c+=vec3(1.,.86,.60)*uTrain.y*(1.9*exp(-dot(l,l)*7e4)+.20*exp(-length(l)*120.));}
  return c;
}
void main(){
  vec2 q=v*2.-1.;vec3 d=normalize(uF+uR*q.x*uTan.x+uU*q.y*uTan.y);vec3 c=vec3(0.);
  if(d.y>=-.0004){c=sky(d,smoothstep(.55,1.,uSkyA))*uSkyA;}
  else{
    float t=(uCam.y+1.2)/-d.y;vec3 p=uCam+d*t;vec2 g=p.xz;float R=length(g);
    float wet=smoothstep(uFront,uFront*1.18+5.,R*(1.+.5*(fb2(g*.13)-.5)));   // night comes in from the horizon
    if(wet<.999){
      vec2 w=vec2(g.x*.035,g.y*.42);float gr=fb2(w*vec2(1.,2.)+fb2(g*.09)*2.2),fi=n2(vec2(g.x*.5,g.y*13.));
      vec3 wood=mix(vec3(.055,.030,.017),vec3(.150,.082,.043),gr)*(.80+.3*fi);
      vec2 b=max(abs(g-vec2(0.,.4))-vec2(25.,17.),0.);float ao=1.-.86*exp(-length(b)*.42);
      vec3 l=lit(p,vec3(0.,1.,0.));vec3 hv=normalize(normalize(uLamp-p)-d);
      c=wood*l*ao+uLampC*.05*pow(max(hv.y,0.),40.)*ao*(.5+gr);
    }
    if(wet>.001){
      g.x-=uRide;float f=1./(1.+t*.022);vec2 s=g*.34;vec2 k=vec2(0.);
      for(int i=0;i<4;i++){float a=float(i)*1.9+.4;vec2 e=vec2(cos(a),sin(a));float ph=dot(s,e)+uT*(.34+.12*float(i))+2.3*n2(s*.6+float(i)*7.);k+=e*cos(ph)*.030;s*=1.72;}
      k+=(vec2(n2(g*2.3+uT*.32),n2(g*2.3+31.-uT*.28))-.5)*.05;
      vec3 n=normalize(vec3(k.x*f,1.,k.y*f*1.5));vec3 r=reflect(d,n);r.y=abs(r.y)+.001;r=normalize(r);
      float fr=.035+.965*pow(1.-max(dot(-d,n),0.),5.);
      vec3 wa=vec3(.0014,.0056,.0110)*(uSkyA*.8+.2)+sky(r,0.)*uSkyA*fr*1.15;
      float gl=pow(n2(g*1.6+k*22.+uT*.11)*n2(g*.7-uT*.07),4.);wa+=vec3(.10,.44,.62)*gl*.45*f*uSkyA;
      wa+=uGlowC*.012*exp(-R*.05);
      float rim=smoothstep(.02,.35,wet)*smoothstep(.98,.55,wet);
      c=mix(c,wa,wet)+vec3(.18,.52,.75)*rim*.06*uSkyA;
      float bk=smoothstep(uEdge,uEdge-9.,p.x+.5*abs(p.z-38.))*smoothstep(22.6,20.8,abs(p.z-38.)+3.4*(fb2(vec2(g.x*.16,3.))-.5));
      if(bk>.001)c=mix(c,vec3(.008,.019,.027)*(.35+1.2*(n2(g*vec2(2.1,5.))*.6+n2(g*vec2(9.,17.))*.4)),bk)+vec3(.10,.22,.30)*bk*(1.-bk)*.5;   // the bank the line runs on
    }
  }
  o=vec4(c,1.);
}`;

// ---- the open book
export const PAGE_VS = HEAD + BOOK + `
layout(location=0) in vec2 aP;uniform mat4 uVP;out vec3 w;out vec3 n;out float e;
void main(){float x=aP.x,z=aP.y,y=hump(x);vec2 a=abs(aP);e=0.;
  if(a.x>25.05||a.y>17.05){e=1.;y=-1.2;x=clamp(x,-25.35,25.35);z=clamp(z,-17.25,17.25);}
  w=vec3(x,y,z);n=normalize(vec3(-dhump(x),1.,0.));gl_Position=uVP*vec4(w,1.);}`;
export const PAGE_FS = HEAD + NOISE + LIGHT + `
in vec3 w;in vec3 n;in float e;out vec4 o;uniform float uGone,uSkyA;
void main(){
  vec3 m=normalize(n);float d=abs(w.x);
  float fi=n2(w.xz*vec2(5.,26.))*.5+n2(w.xz*vec2(31.,7.)+9.)*.5,mo=fb2(w.xz*.33),sp=smoothstep(.935,.985,n2(w.xz*9.7+40.));
  vec3 a=vec3(.840,.775,.640)*(.945+.065*fi)*(.955+.08*mo);a=mix(a,vec3(.60,.46,.30),sp*.30);
  float ed=min(25.-d,17.-abs(w.z));a*=mix(vec3(.86,.78,.64),vec3(1.),smoothstep(0.,2.2,ed+.9*(mo-.5)));
  m=normalize(m+vec3(n2(w.xz*17.)-.5,0.,n2(w.xz*17.+50.)-.5)*.07);
  float gut=1.-.80*exp(-d/.95)-.16*exp(-d/4.5);
  vec3 c=a*lit(w,m)*gut;
  if(e>.001){float s=.55+.45*step(.42,fract(w.y*9.+n2(w.xz*.7)));c=vec3(.52,.44,.33)*s*lit(w,vec3(0.,.6,.8))*.42*smoothstep(-1.25,.2,w.y);}
  float q=fb2(w.xz*.34)*.62+n2(w.xz*3.1)*.14+(1.-length(w.xz)/31.)*.42,g=uGone*1.52-.40;
  float al=smoothstep(g,g+.42,q);c=mix(c,vec3(.10,.22,.34)*(.3+dot(c,vec3(.33))),(1.-al)*step(.001,uGone));al*=mix(1.,smoothstep(.25,.95,gut),smoothstep(0.,.25,uGone));if(e>.001)al*=1.-smoothstep(0.,.22,uGone);
  if(e<=.001)al*=clamp(ed/max(fwidth(ed),1e-4),0.,1.);
  o=vec4(c*al,al);
}`;

// ---- glyphs. uMode 0: pressed mark left in the paper, 1: shadow of a lifted glyph, 2: the glyph itself
export const TYPE_VS = HEAD + GLYPH + `
layout(location=0) in vec2 aQ;uniform mat4 uVP;uniform vec3 uCam,uLamp;uniform vec4 uAt;uniform int uMode;uniform float uFocus,uAper,uCold,uVoice;
out vec2 uv;out vec4 st;out vec3 wp;out float cocv;
void main(){
  int i=gl_InstanceID;Gl g=glyph(i,uT);float S=g.size*uAt.z;vec3 p;float soft=0.;
  if(uMode==2)p=g.p+g.ax*aQ.x*S+g.az*aQ.y*S;
  else{vec4 A=texelFetch(uG,ivec2(i,0),0);float dh=dhump(A.x);vec2 c=A.xy;
    if(uMode==1){vec3 t=normalize(uLamp-g.p);c=g.p.xz-t.xz/max(t.y,.25)*g.lift;soft=.03+g.lift*.035;}
    vec2 e=uMode==1?g.ax.xz*aQ.x*S+g.az.xz*aQ.y*S:aQ*S;float x=c.x+e.x;p=vec3(x,hump(x)+.012,c.y+e.y);}
  uv=(g.C.xy+aQ+.5)/uAt.xy;wp=p;
  float a=uT-g.B.x,rd=smoothstep(0.,.14,a),out1=1.-smoothstep(.05,.75,uT-g.B.z);
  float heat=rd*exp(-max(a,0.)*1.5)*1.5+1.55*g.k*rd;
  if(g.C.z>.5&&g.C.z<1.5)heat+=rd*(1.2+2.2*uVoice*(.75+.25*sin(uT*9.+g.B.w*30.)));
  if(g.C.z>1.5)heat+=rd*1.9*max(0.,sin(uT*5.4+g.B.w*60.))*exp(-max(a,0.)*.22);
  heat+=uCold*rd*.85+3.6*smoothstep(-1.3,.1,uT-g.B.z);
  st=vec4(heat,g.lift,out1,g.k);
  gl_Position=uVP*vec4(p,1.);
  cocv=min(.13,uAper*abs(gl_Position.w-uFocus)/gl_Position.w)+soft;
  if(out1<=0.||(uMode==1&&g.lift<.03)||(uMode==0&&g.k<.02))gl_Position=vec4(2.,2.,2.,1.);
}`;
export const TYPE_FS = HEAD + LIGHT + `
in vec2 uv;in vec4 st;in vec3 wp;in float cocv;out vec4 o;uniform sampler2D uType;uniform vec4 uAt;uniform int uMode;uniform float uCold,uGone;
void main(){
  float sd=(texture(uType,uv).r-.5)*2.*uAt.w,s=max(fwidth(sd)*.75,cocv),a=smoothstep(-s,s,sd);
  if(uMode==0){o=vec4(0.,0.,0.,a*.085*st.w*(1.-uGone));return;}
  if(uMode==1){o=vec4(0.,0.,0.,a*.62/(1.+st.y*.60)*st.z*(1.-uGone));return;}
  float h=st.x;vec3 hot=mix(vec3(1.,.52,.17),vec3(.50,.76,1.18),uCold);hot=mix(hot,vec3(1.,.96,.92),clamp(h*.17,0.,.8));
  vec3 ink=vec3(.050,.042,.038)*lit(wp,vec3(0.,1.,0.))*.9;
  vec3 c=mix(ink,hot*min(h*(.35+.95*h),.25+h*1.05),smoothstep(.03,.75,h));
  float gl=exp(min(sd,0.)*30.)*(1.-a)*smoothstep(-uAt.w,-uAt.w*.7,sd);
  o=vec4((c*a+hot*gl*h*.26)*st.z,a*st.z);
}`;

// ---- grains: every stroke breaks into these, and each one is a star
export const STAR_VS = HEAD + GLYPH + `
layout(location=0) in vec4 aA;layout(location=1) in vec4 aB;layout(location=2) in vec4 aC;
uniform mat4 uVP;uniform vec4 uAt;uniform vec3 uAxis,uCam;uniform float uRide,uBank,uEdge,uProj,uDpr,uMirror,uCold,uMaxP;uniform vec2 uPtr,uRes;uniform float uPtrA;
out vec4 col;out vec4 sh;flat out vec2 cell;
float R(float k){return fract(sin(aA.w*k+aC.z*7.7)*43758.5453);}
void main(){
  int gi=int(aA.x+.5);vec4 B=texelFetch(uG,ivec2(gi,1),0),C=texelFetch(uG,ivec2(gi,2),0);
  float r1=R(12.9),r2=R(78.2),r3=R(39.4),r4=R(93.7),letter=aB.w;
  float tb=B.z+r1*.55;if(r2<.035)tb=min(tb,B.y+.8+r1*7.);      // a few sparks leave early, while the page is being read
  float a=uT-tb;if(a<=0.){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;return;}
  Gl g=glyph(gi,tb);float S=g.size*uAt.z;vec3 p0=g.p+g.ax*aA.y*S+g.az*aA.z*S;
  float D=9.5+4.5*r3,s=clamp(a/D,0.,1.),e1=smoothstep(0.,.44,s);e1=e1*(.35+.65*e1);
  vec2 q=p0.xz-uAxis.xz;float r0=length(q),an=atan(q.y,q.x),h=r4;
  float yc=1.+44.*pow(h,1.25),fl=pow(yc/45.,1.6),rc=(1.0+3.2*exp(-yc*.22)+9.5*fl)*(.55+.75*r2*r2)+.5*r3;
  float arm=floor(r1*3.)*2.0944+yc*.21-log(rc+1.)*1.3+(r2+r3-1.)*.62;an+=e1*(mod(arm-an+3.14159,6.2831853)-3.14159)+e1*(4.4+a*.34);float r=mix(r0,rc,e1);
  vec3 p=vec3(uAxis.x+cos(an)*r,mix(p0.y,yc,e1*e1)+2.4*s*(1.-s)*r1,uAxis.z+sin(an)*r);
  p+=vec3(sin(p.y*.55+uT*.7+r1*6.),.6*sin(p.x*.5+uT*.6),cos(p.y*.47-uT*.6+r2*6.))*.55*e1;
  vec3 tg=aB.xyz;if(letter>.5)tg+=vec3(sin(uT*.21+aC.y*30.)*1.3,sin(uT*.33+aC.z*40.)*.45,cos(uT*.18+aC.y*50.)*1.3);   // same drift as pick() in main.js
  float edge=1.;if(letter>.5&&uBank>0.){float zr=tg.z-38.;tg.x=mod(tg.x+uRide+(aC.y-.5)*190.*uBank+115.,230.)-115.;tg.z=38.+mix(zr,sign(zr)*max(abs(zr),8.5),uBank);edge=mix(1.,smoothstep(115.,98.,abs(tg.x)),uBank);}
  float e2=smoothstep(letter>.5?.36:.42,1.,s);p=mix(p,tg,letter>.5?e2*e2:pow(e2,3.2));
  if(uMirror>.5)p.y=-2.4-p.y;
  vec4 P=uVP*vec4(p,1.);float w=P.w;
  float px=max(.080*g.size*uProj/max(w,.1),1.),I=mix(1.15,.40,smoothstep(0.,.35,e1)),shape=0.;
  float tw=.78+.22*sin(uT*(1.5+5.*r1)+r2*40.);
  vec3 warm=mix(vec3(1.,.50,.16),vec3(.55,.78,1.15),uCold);
  vec3 sc=aC.y<.62?mix(vec3(.60,.76,1.20),vec3(.92,.96,1.05),aC.y/.62):mix(vec3(1.,.93,.84),vec3(1.12,.70,.40),(aC.y-.62)/.38);
  if(letter>.5){float ws=mix(.085,1.15*(.65+.7*r1),smoothstep(.30,.80,s));px=ws*uProj/max(w,.1);shape=smoothstep(10.*uDpr,17.*uDpr,px)*smoothstep(.10,.5,s);I=mix(.8,1.45,e2)*tw;sc=mix(sc,aC.w>.5?vec3(1.25,.66,.24):vec3(.44,.84,1.10),.72);px*=mix(.55,1.,shape);}
  else{px=mix(px,(1.15+3.1*aC.x)*uDpr,e2);I=mix(I,(.16+6.5*aC.x*aC.x)*tw,e2);}
  vec2 nd=P.xy/w;float near=uPtrA*e2*step(0.,w)*(1.-uMirror)*smoothstep(1.,.15,length((nd-uPtr)*uRes*.5)/(118.*uDpr));
  if(letter<.5&&aC.w>.5&&near>0.){px=mix(px,(13.+17.*r1)*uDpr,near);shape=max(shape,near);I=mix(I,1.25,near);}
  else if(letter<.5)I*=1.-.80*near;
  if(px<1.35){I*=px*px/1.82;px=1.35;}
  I*=smoothstep(.8,3.5,w)*edge;if(uMirror>.5&&uBank>0.){float tt=(uCam.y+1.2)/max(uCam.y-p.y,.01);I*=1.-smoothstep(uEdge,uEdge-9.,p.x*tt)*step(abs((p.z-uCam.z)*tt),21.);}
  if(uMirror>.5){P.x+=sin(uT*1.1+p.y*.8+r1*9.)*.0045*w;I*=.42;px*=1.25;}
  px=min(px,min(uMaxP,92.*uDpr));
  col=vec4(mix(warm,sc,smoothstep(.15,.75,s))*I,1.);
  float ro=letter>.5?.25*sin(uT*.4+r3*20.):.5*(r3-.5);sh=vec4(shape,cos(ro),sin(ro),px);cell=C.xy;
  gl_Position=P;gl_PointSize=px;
}`;
export const STAR_FS = HEAD + `
in vec4 col;in vec4 sh;flat in vec2 cell;out vec4 o;uniform sampler2D uType;uniform vec4 uAt;uniform float uMirror;
void main(){
  vec2 q=gl_PointCoord-.5;if(uMirror>.5)q.x*=1.9;float r=dot(q,q)*4.;
  float dot0=exp(-r*5.5)*(1.-smoothstep(.75,1.,r)),a=dot0;
  if(sh.x>.001){vec2 k=vec2(q.x*sh.y-q.y*sh.z,q.x*sh.z+q.y*sh.y);if(uMirror>.5)k.y=-k.y;
    vec2 t=clamp(k*1.08+.5,0.,1.);float sd=(textureLod(uType,(cell+t)/uAt.xy,0.).r-.5)*2.*uAt.w,f=1.3/sh.w;
    float g=smoothstep(-f,f,sd)+.34*max(0.,exp(min(sd,0.)*24.)-.055)*(1.-smoothstep(.45,1.,r));a=mix(dot0,g*.85,sh.x);}
  o=vec4(col.rgb*a,1.);
}`;

export const DOWN_FS = HEAD + `in vec2 v;out vec4 o;uniform sampler2D uX;uniform vec2 uPx;
void main(){vec3 c=texture(uX,v).rgb*4.;for(int i=0;i<4;i++){vec2 d=vec2(i&1,i>>1)*2.-1.;c+=texture(uX,v+d*uPx).rgb;}o=vec4(min(c/8.,vec3(40.)),1.);}`;
export const UP_FS = HEAD + `in vec2 v;out vec4 o;uniform sampler2D uX;uniform vec2 uPx;uniform float uK;
void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 d=vec2(i&1,i>>1)*2.-1.;c+=texture(uX,v+d*uPx*.5).rgb*2.;}
  c+=texture(uX,v+vec2(uPx.x,0.)).rgb+texture(uX,v-vec2(uPx.x,0.)).rgb+texture(uX,v+vec2(0.,uPx.y)).rgb+texture(uX,v-vec2(0.,uPx.y)).rgb;o=vec4(c/12.*uK,1.);}`;
export const OUT_FS = HEAD + NOISE + `in vec2 v;out vec4 o;uniform sampler2D uX,uBl;uniform float uT,uExp,uBloom,uFade,uAsp,uAA;uniform vec2 uPx;
vec3 S(vec2 o){vec3 c=texture(uX,v+o*uPx).rgb;return c/(1.+max(c.r,max(c.g,c.b)));}
vec3 smoothed(){vec3 m=S(vec2(0.));if(uAA<=0.)return m;float al=0.;for(int i=0;i<4;i++)al+=texture(uX,v+(vec2(i&1,i>>1)*2.-1.)*uPx*1.5).a;if(al<.05)return m;const vec3 k=vec3(.3,.59,.11);float a=dot(S(vec2(-1.,-1.)),k),b=dot(S(vec2(1.,-1.)),k),c=dot(S(vec2(-1.,1.)),k),d=dot(S(vec2(1.,1.)),k),e=dot(m,k),lo=min(e,min(min(a,b),min(c,d))),hi=max(e,max(max(a,b),max(c,d)));
  if(hi-lo<max(.012,hi*.10))return m;vec2 g=vec2(-((a+b)-(c+d)),(a+c)-(b+d));g=clamp(g/(min(abs(g.x),abs(g.y))+max((a+b+c+d)*.03,.004)),-6.,6.);vec3 p=.5*(S(g*-.1667)+S(g*.1667)),q=p*.5+.25*(S(g*-.5)+S(g*.5));float l=dot(q,k);return l<lo||l>hi?p:q;}
void main(){
  vec3 c=smoothed();c=c/max(1.-max(c.r,max(c.g,c.b)),1e-3)+texture(uBl,v).rgb*uBloom;vec2 q=v-.5;q.x*=mix(1.,uAsp,.45);
  c*=uExp*(1.-.62*smoothstep(.18,.95,length(q)*1.12));
  c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);c=pow(clamp(c,0.,1.),vec3(1./2.2));
  float n=h21(gl_FragCoord.xy+fract(uT)*113.)+h21(gl_FragCoord.yx+fract(uT*1.7)*71.)-1.;
  o=vec4(c*uFade+n*(.010+.012*(1.-c.g)*step(.001,uFade)),1.);
}`;
