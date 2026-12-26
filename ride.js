// The third scene: one finds oneself at the window of a train. Everything is again a function of the story time.
import { BAY, GLASS, WIN, LAMP, X0, X1 } from './car.js';
export const U = 2.8, V = 11;                                    // world units per metre, speed in world units per second
const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, f3 = x => Number(x).toFixed(4);

// ---- when things happen. TW: one notices the window; TV: the seat opposite is empty again
export const plan = TB => { const TW = TB + 27, TV = TW + 46.5; return { TW, TV, lines: [[TW + 3.5, .075, 5.2, .205], [TW + 14, .075, 5.2, .205], [TW + 25, .09, 4.6, .15], [TW + 37, .17, 5.0, -.015], [TV + 5, .10, 8.0, -.02]], end: TV + 24 }; };
export const distance = (t, TW) => { const u = (t - TW + 4) / 11; return u <= 0 ? 0 : u < 1 ? V * 11 * (u * u * u - u * u * u * u / 2) : V * 11 * (u - .5); };
export const rail = (t, TW) => { let b = 0; for (const o of [0, .19]) { const q = (((t - TW - o) % 1.06) + 1.06) % 1.06; b += (o ? .7 : 1) * Math.exp(-q * 11) * Math.sin(q * 38); } return b * ss(TW - 1, TW + 7, t); };
const SIGNS = 4, GAP = V * 10, TINT = [[.55, .82, 1.15], [1.15, .55, .18], [.60, .85, 1.1], [1.1, .86, .42], [.95, .52, .30], [.50, .78, 1.2]];
export const signs = (t, TV, TW) => { const s = distance(t, TW) - distance(TV, TW), out = []; for (let k = 0; k < SIGNS; k++) { const q = s + (k + SIGNS / 2) * GAP, n = Math.floor(q / (SIGNS * GAP)), x = q - n * SIGNS * GAP - SIGNS / 2 * GAP, id = k - n * SIGNS; const star = id === 0; out.push({ x, z: star ? -15.5 : -19 - 5 * ((id * 7 % 5 + 5) % 5) / 5, H: star ? 15 : 10 + 4 * ((id * 3 % 4 + 4) % 4) / 4, tint: star ? [1.0, 1.05, 1.2] : TINT[((id * 5) % 6 + 6) % 6], gain: star ? 3.2 : 1 }); } return out; };

const HEAD = `#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
const float BAY=${f3(BAY)},GL=${f3(GLASS)},WX=${f3(WIN.x)},W0=${f3(WIN.y0)},W1=${f3(WIN.y1)},LY=${f3(LAMP.y)},X0=${f3(X0)},X1=${f3(X1)};
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fb2(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*n2(p);p=p*2.03+17.1;a*=.5;}return s;}
float bay(float x){return x-BAY*floor(x/BAY+.5);}
`;
const CAR_LIGHT = `
uniform float uOn,uSkyL,uT;uniform vec4 uS[2];uniform vec3 uSc[2];
// light of a sign outside, let in by the windows: it slides along the walls as the train passes
vec3 sweep(vec3 p,vec3 n){vec3 c=vec3(0.);for(int i=0;i<2;i++){vec3 l=uS[i].xyz-p;float d=length(l),t=(-1.-p.z)/(uS[i].z-p.z);if(uS[i].w<=0.||t<=0.||t>=1.)continue;vec3 q=p+l*t;float s=.004+.05*(p.z+1.),x=abs(bay(q.x));
  c+=uSc[i]*uS[i].w*max(dot(n,l/d)*.9+.1,0.)/(d*d)*smoothstep(WX+s,WX-s,x)*smoothstep(W0-s,W0+s,q.y)*smoothstep(W1+s,W1-s,q.y);}return c;}
vec3 lampsIn(vec3 p,vec3 r,float ro){float w=.0030+ro*ro*.22;vec3 c=vec3(0.);for(int i=-1;i<4;i++){vec3 l=vec3(BAY*float(i),LY,0.)-p;float t=max(dot(l,r),0.);vec3 q=l-r*t;c+=vec3(1.,.66,.28)*exp(-dot(q,q)/w);}return c*7.*.0030/w*uOn;}
vec3 room(vec3 p,vec3 r,float ro){                                          // what a polished surface sees of the carriage
  r+=vec3(1e-4);vec3 b=vec3(r.x>0.?X1:X0,r.y>0.?2.25:0.,r.z>0.?1.:-1.),t=(b-p)/r;float k=min(t.x,min(t.y,t.z));vec3 h=p+r*k,c;float s=.015+ro*.30,l=exp(-pow(bay(h.x),2.)*1.4);
  if(k==t.z){float i=smoothstep(WX+s,WX-s,abs(bay(h.x)))*smoothstep(W0-s,W0+s,h.y)*smoothstep(W1+s,W1-s,h.y);c=mix(vec3(.078,.066,.052)*(.35+.65*h.y*.5)*uOn,vec3(.035,.060,.115)*uSkyL,i);}
  else if(k==t.y)c=(r.y>0.?vec3(.36,.24,.12)*(.25+.75*l*exp(-h.z*h.z*1.2)):vec3(.018,.012,.007))*uOn;else c=vec3(.048,.040,.032)*uOn;
  return c+lampsIn(p,r,ro);}
`;
const CAR_VS = HEAD + `layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in float aM;layout(location=3) in vec4 aL;uniform mat4 uVP;uniform float uMir;out vec3 w,n;out vec4 li;flat out int m;
void main(){w=aP;n=aN;m=int(aM+.5);li=aL;vec3 p=aP;if(uMir!=0.)p.z=2.*uMir*GL-p.z;gl_Position=uVP*vec4(p,1.);}`;
const CAR_FS = HEAD + CAR_LIGHT + `in vec3 w,n;in vec4 li;flat in int m;out vec4 o;uniform vec3 uEye,uR,uU,uF;uniform vec2 uTan,uRes;uniform float uMir;
float ggx(float c,float a){float d=c*c*(a*a-1.)+1.;return a*a/(3.1416*d*d);}
void main(){
  if(uMir!=0.){vec2 q=gl_FragCoord.xy/uRes*2.-1.;if((uF+uR*q.x*uTan.x+uU*q.y*uTan.y).z*uMir<0.)discard;}
  vec3 N=normalize(n),e=uEye;if(uMir!=0.)e.z=2.*uMir*GL-e.z;vec3 v=normalize(e-w);if(dot(N,v)<0.&&m!=6)N=normalize(N-v*dot(N,v)*1.02);
  vec3 lamp=li.rgb*li.rgb*1.35*uOn,sk=li.a*li.a*vec3(.075,.120,.235)*uSkyL,a=vec3(.3);float ro=.3,f0=.045,metal=0.,sheen=0.;
  vec2 q=abs(N.x)>.6?w.zy:abs(N.y)>.6?w.xz:w.xy;
  if(m==0){a=vec3(.172,.228,.315)*(.90+.14*fb2(q*vec2(7.,1.6)))*(1.-.10*fb2(q*2.3+9.));if(w.y<.785){float g=fract(q.x/.0945)-.5,l=smoothstep(.455,.49,abs(g));a*=1.-.62*l;vec3 T=abs(N.x)>.6?vec3(0,0,1):vec3(1,0,0);N=normalize(N+T*sign(g)*smoothstep(.40,.47,abs(g))*.55);}
    a*=mix(.62,1.,smoothstep(.02,.34,w.y));ro=.21+.10*n2(q*9.);N=normalize(N+vec3(n2(q*21.)-.5,n2(q*19.+7.)-.5,n2(q*23.+3.)-.5)*.022);}
  else if(m==1||m>7){float u=m==1?w.x:m==8?w.y:w.z,b=m==1?w.y+w.z*.7:m==8?w.x+w.z:w.x+w.y*.8,g=fb2(vec2(u*1.5,b*36.)+fb2(vec2(u*1.3+3.,b*5.))*2.4);a=mix(vec3(.056,.025,.012),vec3(.190,.092,.040),g);ro=.19+.12*g;f0=.05;}
  else if(m==2){float nap=fb2(q*vec2(6.,9.)+3.),st=abs(fract((abs(N.y)>.6?w.x:w.z)/.118)-.5);float pl=smoothstep(.44,.5,st);a=vec3(.012,.036,.135)*(.75+.7*nap)*(1.-.55*pl);ro=.75;f0=.02;sheen=.55+.9*nap;}
  else if(m==3){a=vec3(.95,.66,.28);metal=1.;ro=.15+.16*n2(w.xy*40.+w.z*31.);a*=.72+.28*n2(w.xy*13.+w.z*9.);}
  else if(m==4){float l=smoothstep(.47,.5,abs(fract(w.z/.145)-.5));a=vec3(.60,.545,.435)*(1.-.5*l)*(.92+.12*fb2(w.xz*vec2(1.5,9.)));ro=.38;}
  else if(m==5){float g=w.z/.13,l=smoothstep(.465,.5,abs(fract(g)-.5)),id=floor(g);a=vec3(.135,.088,.052)*(.55+.8*fb2(vec2(w.x*2.+id*7.,w.z*46.)))*(1.-.8*l);ro=.36;f0=.04;}
  else if(m==6){float c=max(dot(N,v),0.);o=vec4((mix(vec3(1.,.42,.09)*1.3,vec3(1.,.74,.36)*7.5,pow(c,1.7))+vec3(1.,.9,.7)*6.*pow(c,12.))*uOn*(uMir!=0.?2.6:1.)+vec3(.02,.03,.05)*uSkyL*(1.-c),1.);return;}
  else{a=vec3(.006,.008,.012);ro=.06;f0=.07;}
  float nv=max(dot(N,v),0.),fr=f0+(1.-f0)*pow(1.-nv,5.)*(1.-ro);vec3 E=lamp+sk+sweep(w,N),c=a*E*(1.-metal),sp=vec3(0.);
  for(int i=-1;i<4;i++){vec3 l=vec3(BAY*float(i),LY,0.)-w;float d2=dot(l,l);l/=sqrt(d2);vec3 h=normalize(l+v);sp+=vec3(1.,.68,.34)*ggx(max(dot(N,h),0.),ro*ro+.02)*max(dot(N,l),0.)/(d2+.05)*.10;}
  float oc=smoothstep(.02,.42,lamp.r/max(uOn,.05));vec3 R=reflect(-v,N),rm=room(w+N*.01,R,ro);
  if(metal>.5)c=a*(rm*(.35+.65*oc)*1.25+sp*uOn*oc*1.3+E*.10);
  else{c+=rm*fr*(.25+.75*oc)*(m==2?0.:1.)+sp*uOn*oc*f0*7.*(1.-.8*step(1.5,float(m))*step(float(m),2.5));
    if(sheen>0.){float r=pow(1.-nv,2.6);c+=(vec3(.075,.150,.420)*lamp+vec3(.09,.16,.34)*sk*3.)*r*sheen+vec3(.018,.050,.170)*E*pow(max(N.y*.5+.5,0.),2.)*.25;}}
  o=vec4(c,1.);
}`;

// ---- what lies on the pane: the carriage mirrored in it, breath in the corners
const FULL_VS = `#version 300 es
out vec2 v;void main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.;v=p*.5+.5;gl_Position=vec4(p,1.,1.);}`;
const PANE_FS = HEAD + `in vec2 v;out vec4 o;uniform sampler2D uX;uniform vec3 uEye,uR,uU,uF;uniform vec2 uTan;uniform float uOn,uK,uDark,uDim;uniform vec4 uTxt;
void main(){vec2 q=v*2.-1.;vec3 d=normalize(uF+uR*q.x*uTan.x+uU*q.y*uTan.y);float s=d.z<0.?-1.:1.,t=(s*GL-uEye.z)/(abs(d.z)<1e-4?s*1e-4:d.z);vec3 p=uEye+d*t;
  float c=abs(d.z),f=.105+.895*pow(1.-c,4.);vec3 r=texture(uX,v).rgb;r=r*f*uK*(1.+uDark*1.9)/(1.+r*f*.12);
  vec2 k=vec2(abs(bay(p.x)),p.y);float ed=min(WX-k.x,min(k.y-W0,W1-k.y)),fog=ed>.26?0.:smoothstep(.17,-.02,ed+.10*(fb2(p.xy*7.)-.5)+.05*(k.y-W0))*(.55+.45*n2(p.xy*90.));
  vec2 b=(p.xy-uTxt.xy)/uTxt.zw;float bl=length(b*b),br=uDim>0.&&s<0.&&bl<1.7?smoothstep(1.35,.55,bl+.30*(fb2(p.xy*11.)-.5))*uDim:0.;
  o=vec4(r+(vec3(.060,.046,.032)*fog*uOn+vec3(.010,.013,.020)*br)*uK,mix(max((.16+fog*.30)*uK,br*.60),.955,uDark));}`;

// ---- writing on the glass; when it is let go, the wind takes it to the other lights
const INK_VS = HEAD + `layout(location=0) in vec2 aQ;layout(location=1) in vec4 aA;layout(location=2) in vec3 aB;uniform mat4 uVP;uniform vec4 uAt;uniform float uT;uniform vec4 uL[5];uniform vec3 uPos;out vec2 uv;out vec3 st;
void main(){int i=int(aB.x+.5);vec4 L=uL[i];float s=fract(sin(aA.w*7.13+aB.x*3.7+aA.x*13.1)*4375.85),a=uT-L.x-aA.w*L.y,r=uT-L.x-aB.z*L.y-L.z-s*1.7-aA.w*.022,u=max(r,0.);
  float col=floor(aA.w);vec3 p=vec3((uPos.x>0.?uPos.x:L.w)+aA.x*uPos.z,uPos.y-aA.y*uPos.z,-GL+.006);
  p+=vec3(${f3(V / U)}*(u-3.4*(1.-exp(-u/3.4))),.05*u+.16*u*u*(s-.35)*exp(-u*.3)+.05*sin(u*2.+s*30.)*min(u,1.),-(1.05*u+.42*u*u)*(.7+.6*s));
  float w=u*(1.2+s),z=uPos.z*aA.z*mix(1.,7.,smoothstep(.6,5.,u));vec3 X=vec3(cos(w*.8*s),sin(w*.5)*min(u,1.)*.5,sin(w*.8*s)),Y=vec3(-X.y,X.x,0.);
  uv=(vec2(mod(aB.y,uAt.x),floor(aB.y/uAt.x))+aQ+.5)/uAt.xy;st=vec3(smoothstep(0.,.55,a)*smoothstep(9.,6.,u),smoothstep(0.,.9,u),u);
  vec2 e=aQ*uAt.z*z;gl_Position=uVP*vec4(p+X*e.x-normalize(Y)*e.y,1.);if(a<=0.||u>9.)gl_Position=vec4(2.,2.,2.,1.);}`;
const INK_FS = HEAD + `in vec2 uv;in vec3 st;out vec4 o;uniform sampler2D uType;uniform vec4 uAt;
void main(){float sd=(texture(uType,uv).r-.5)*2.*uAt.w,f=max(fwidth(sd)*.75,.006),a=smoothstep(-f,f,sd),g=max(0.,exp(min(sd,0.)*26.)-.05),s=smoothstep(-uAt.w,-.01,sd);
  vec3 c=mix(vec3(1.05,.95,.80)*1.15,vec3(.62,.90,1.25)*1.9,st.y);o=vec4(c*(a+g*mix(.16,.34,st.y)*(1.-a)),max(a,s*.74*(1.-st.y)))*st.x;}`;

// ---- survey towers of light on the bank
const SIGN_VS = HEAD + `layout(location=0) in vec2 aQ;layout(location=1) in vec3 aA;layout(location=2) in vec3 aB;uniform mat4 uVP;uniform vec3 uCam,uAt3;uniform float uH,uMirror,uEdge;out vec2 q;out float len,wet;
void main(){vec3 a=uAt3+aA*uH,b=uAt3+aB*uH;if(uMirror>.5){a.y=-2.4-a.y;b.y=-2.4-b.y;}vec3 d=normalize(b-a),p=mix(a,b,aQ.y+.5),v=normalize(uCam-p),s=normalize(cross(d,v));float w=.55;len=length(b-a);q=vec2(aQ.x*2.,(aQ.y+.5)*len);float tt=(uCam.y+1.2)/max(uCam.y-p.y,.01);wet=uMirror<.5?1.:1.-smoothstep(uEdge,uEdge-9.,(p.x-uCam.x)*tt)*smoothstep(23.,21.4,abs(p.z-uCam.z)*tt);gl_Position=uVP*vec4(p+s*aQ.x*2.*w+d*(aQ.y*2.)*.0,1.);}`;
const SIGN_FS = HEAD + `in vec2 q;in float len,wet;out vec4 o;uniform vec3 uTint;uniform float uT,uMirror,uA;
void main(){float r=abs(q.x),e=smoothstep(0.,.25,q.y)*smoothstep(len,len-.25,q.y),ends=min(q.y,len-q.y),g=exp(-r*r*900.)*1.9+exp(-r*10.)*.20*(1.-smoothstep(.6,1.,r))+exp(-(r*r+ends*ends)*150.)*2.2,b=.80+.20*sin(q.y*9.+uT*2.);
  o=vec4(uTint*g*b*mix(.6,1.,e)*uA*mix(1.,.30*(.5+n2(vec2(q.y*3.,uT*2.))),uMirror)*wet,0.);}`;

// ---- silver grass, and gentians at the edge of the line
const GRASS_VS = HEAD + `layout(location=0) in vec2 aQ;layout(location=1) in vec4 aI;uniform mat4 uVP;uniform vec3 uCam;uniform float uRide,uT,uEdge;out vec2 q;out vec4 k;out vec3 wl;
void main(){const float L=132.;float s=aI.w,x=mod(aI.x+uRide+L*.5,L)-L*.5,t=aQ.y,z=aI.y,g=step(s,-.5),lf=step(1.,s);s=abs(s)-g-lf;
  float wx=aI.x*.21+z*.17,gu=n2(vec2(wx-uT*.55,z*.16+uT*.12)),b=.30+.95*gu*gu+.10*sin(uT*3.1+s*40.)+.20*exp(-(abs(z)-9.)*.25),h=aI.z*smoothstep(uEdge+3.,uEdge-7.,x+(s-.5)*7.);if(g>.5)b*=.25;if(lf>.5)b=(b*.8+.35+.5*s)*(fract(s*7.)>.30?1.:-.55);
  float dr=lf>.5?.42*abs(b):.20*b;vec3 p=vec3(uCam.x+x+b*h*t*t*.72*(.8+.4*s),-1.35+h*(t-dr*t*t),uCam.z+z+.18*h*t*t*(s-.5));
  float pl=(1.-lf)*smoothstep(.54,.60,t),wd=g>.5?.115:lf>.5?.0115*(.55+t)*pow(1.02-t,.6):mix(.0060,.110,pl);
  vec3 v=normalize(uCam-p),T=normalize(vec3(b*t*1.44,1.-2.*dr*t,0.)),S=normalize(cross(T,v));p+=S*aQ.x*wd*h;
  q=vec2(pl>0.&&S.x<0.?-aQ.x:aQ.x,t);k=vec4(pl,g-lf,s,smoothstep(L*.5,L*.42,abs(x)));wl=vec3(x/${f3(U)}+.20,p.y,abs(z)/${f3(U)});gl_Position=uVP*vec4(p,1.);if(h<.05)gl_Position=vec4(2.,2.,2.,1.);}`;
const GRASS_FS = HEAD + `in vec2 q;in vec4 k;in vec3 wl;out vec4 o;uniform float uOn,uT,uDark;uniform sampler2D uPlume;uniform vec4 uS[2];uniform vec3 uSc[2];
void main(){float r=abs(q.x),a=1.,fe=0.;vec3 c=mix(vec3(.006,.016,.022),vec3(.020,.042,.054),q.y);
  float win=smoothstep(WX+.35,WX-.25,abs(bay(wl.x)))*exp(-(wl.z-1.3)*.34)*uOn;
  if(k.y>.5){                                                             // a gentian: a cup with a yellow bottom, as if cut from moonstone
    float u=(q.y-.70)/.30,x=q.x,px=fwidth(q.x),py=fwidth(u);a=smoothstep(.07+px,.07,r)*smoothstep(0.,.2,q.y)*.8;c=vec3(.030,.065,.050);
    if(u>-.02){float w=.17+.50*smoothstep(0.,.62,u)+.26*smoothstep(.62,1.,u),n=x/w,rim=.78+.20*pow(abs(cos(n*4.71)),1.4)*(1.-.25*min(n*n,1.)),m=smoothstep(1.,1.-px/w*1.5-.04,abs(n))*smoothstep(rim,rim-py*1.5-.02,u)*smoothstep(-.02,.05,u);
      vec3 vi=mix(vec3(.16,.09,.60),vec3(.44,.34,1.10),pow(max(1.-abs(n),0.),.8));vi*=.62+.38*abs(cos(n*4.71));vi=mix(vec3(.95,.74,.20),vi,smoothstep(.02,.34,u+.08*abs(n)));
      vi+=vec3(.55,.60,.95)*smoothstep(rim-.16,rim,u)*.30;c=mix(c,vi*(.34+.75*win),m);a=max(a*step(u,.1),m);}}
  else if(k.y<-.5){                                                       // a leaf: a pale rib, one side catching the river
    float px=fwidth(q.x);a=smoothstep(1.,1.-px*1.5,r)*smoothstep(0.,.12,q.y);c=mix(vec3(.004,.013,.016),vec3(.026,.052,.064),q.y*q.y)*(q.x>0.?1.25:.70)*(.7+.6*k.z);c+=vec3(.030,.048,.056)*smoothstep(.16+px,.02,r)*q.y+vec3(.06,.10,.14)*smoothstep(.62,1.,q.x)*q.y*q.y;c+=vec3(1.,.56,.20)*win*.045*(.4+q.y);}
  else if(k.x>.01){                                                       // a plume: silk, thin at the edges where the light comes through
    float u=clamp((q.y-.58)/.42,0.,1.);vec2 g=vec2((floor(fract(k.z*37.)*4.)+q.x*.5+.5)*.125,.985-.97*u);float cv=texture(uPlume,g).r*step(.58,q.y),l=texture(uPlume,g+vec2(.5,0.)).r;fe=l;
    float st=smoothstep(.06+fwidth(q.x),.02,abs(q.x+.58))*(1.-smoothstep(.58,.64,q.y));a=max(cv,st*.8);
    vec3 si=mix(vec3(.014,.026,.046),vec3(.265,.335,.430),l*l*l)*(.40+.80*u)*(.65+.7*k.z)+vec3(.075,.105,.150)*(1.-cv)*u;c=mix(c,si,cv)+vec3(1.,.56,.20)*win*.15*l*cv;}
  else a=.55*smoothstep(0.,.25,q.y);
  for(int i=0;i<2;i++){float d=length(vec2(uS[i].x-wl.x,uS[i].z+wl.z));c+=uSc[i]*uS[i].w/(d*d+1.5)*mix(.02,.20,max(k.x,k.y))*.10;}
  if(k.y<.5)c*=mix(.30,1.,smoothstep(.02,.55,q.y));a*=k.w;o=vec4(c*a*(1.-.60*uDark),a);}`;

// ---- the boy in the glass: he sits opposite, looking out, and only the window shows him
const BOY_FS = AA => HEAD + `const int AA=${AA};in vec2 v;out vec4 o;uniform vec3 uEye,uR,uU,uF;uniform vec2 uTan;uniform float uA,uT,uOn,uSkyL,uTurn,uSmile;uniform vec4 uS[2];uniform vec3 uSc[2];
float smin(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
float ell(vec3 p,vec3 r){float k=length(p/r);return k*(k-1.)/length(p/(r*r));}
float cap(vec3 p,vec3 a,vec3 b,float r1,float r2){vec3 q=p-a,d=b-a;float h=clamp(dot(q,d)/dot(d,d),0.,1.);return length(q-d*h)-mix(r1,r2,h);}
const vec3 H=vec3(-.505,1.159,-.665);const float HZ=.93;float ca,sa,cy,sy,soft=0.,gid=0.,smi=0.;
vec3 hd(vec3 p){p-=H;p.xz=mat2(ca,-sa,sa,ca)*p.xz;const float cb=.9950,sb=.0998;p.xy=mat2(cb,sb,-sb,cb)*p.xy;return p/HZ;}                 // from here +x is where he looks
const vec3 HC=vec3(-.013,.034,0.),HS=vec3(.100,.099,.087),WH=normalize(vec3(-.46,1.,.24)),WA=normalize(cross(WH,vec3(0.,0.,1.))),WB=cross(WH,WA);
vec4 lock(vec3 c){vec3 d=normalize(c/HS);float th=acos(clamp(dot(d,WH),-1.,1.)),ph=atan(dot(d,WB),dot(d,WA))+.82*th;ph+=.13*sin(ph*3.+th*4.)+.055*sin(ph*7.-th*5.);if(soft>.5)return vec4(.55,.45,th,ph);float x=ph*3.8197,i=floor(x);return vec4(fract(x)*2.-1.,fract(sin(mod(i,24.)*12.9898+4.1)*43758.5453),th,ph);}   // across the lock, which lock, how far from the whorl, around it
const vec3 EC=vec3(.0580,.0010,.0305);                                    // middle of the eyeball
vec2 lid(vec3 w){float x=w.z/.0142,y=w.y-.05*w.z,q=max(1.-x*x,0.),up=.0066*pow(q,.58)*(1.-.12*x),lo=-(.0048-.0011*smi)*pow(q,.72)*(1.+.20*x);return vec2(max(max(y-up,lo-y),(abs(x)-1.)*.0142),y-up);}   // below 0 between the lids; height over the upper one
float lipY(float z){return -.0545-.0004*smi+(1.6+5.0*smi)*z*z-.0006*exp(-z*z*62500.);}
vec2 head(vec3 p){
  vec3 h=hd(p),e=vec3(h.xy,abs(h.z)),w=e-EC;
  float f=ell(h-vec3(-.006,.026,0.),vec3(.088,.092,.075));f=smin(f,ell(h-vec3(.018,-.026,0.),vec3(.0585,.0635,.0495)),.032);                                  // skull, face
  f=smin(f,cap(e,vec3(-.006,-.042,.0315),vec3(.0495,-.0785,.0075),.0115,.0118),.024);f=smin(f,ell(h-vec3(.0605,-.0805,0.),vec3(.0140,.0115,.0128)),.016);        // jaw, chin
  f=smin(f,ell(e-vec3(.0465+.0010*smi,-.0205+.0032*smi,.0320),vec3(.0245,.0205,.0225)),.022);                                                                                        // cheek
  f=smin(f,ell(h-vec3(.0640,-.0510,0.),vec3(.0165,.0155,.0215)),.016);f=smin(f,ell(e-vec3(.0690,.0230,.0200),vec3(.0100,.0070,.0220)),.018);                  // round the mouth, brow
  f=-smin(-f,ell(e-vec3(.0900,.0020,.0310),vec3(.0194,.0116,.0200)),.020);f=smin(f,length(w)-.0141,.005);if(w.x>0.)f=max(f,-lid(w).x);f=min(f,length(w)-.0128);  // socket, lids, eyeball
  f=smin(f,cap(h,vec3(.0715,.0080,0.),vec3(.0832,-.0205,0.),.0045,.0060),.012);f=smin(f,ell(h-vec3(.0858,-.0250,0.),vec3(.0078,.0066,.0069)),.008);            // nose
  f=smin(f,ell(e-vec3(.0775,-.0276,.0076),vec3(.0078,.0048,.0047)),.006);f=-smin(-f,ell(e-vec3(.0830,-.0327,.0045),vec3(.0040,.0020,.0024)),.003);
  float my=lipY(h.z);e.z/=1.+.09*smi;if(h.x>.05){f=-smin(-f,cap(h,vec3(.0865,-.0365,0.),vec3(.0870,-.0470,0.),.0018,.0022),.005);f=smin(f,ell(e-vec3(.0765,my+.0031,.0055),vec3(.0070,.0033,.0112)),.004);f=smin(f,ell(h-vec3(.0757,my-.0040,0.),vec3(.0080,.0042,.0118)),.005);f+=.0011*exp(-pow((h.y-my)/.0013,2.))*smoothstep(.0205,.0150,e.z);}   // lips
  e.z=abs(h.z);f=smin(f,ell(e-vec3(-.007,-.012,.0745),vec3(.0125,.0260,.0070)),.005);f=-smin(-f,ell(e-vec3(-.002,-.011,.0830),vec3(.0075,.0165,.0062)),.004);              // ear
  float hr=1.;{vec3 c=h-HC;vec4 k=lock(c);float u2=k.x*k.x,a=smoothstep(.10,.75,k.z),fr=smoothstep(.0,.06,h.x);
    hr=ell(c,HS)-(.0070*(1.-u2)*(.45+.9*k.y)+.0016*(1.-pow(sin(k.w*33.+k.y*6.),2.)))*a+.0015;
    float tip=(1.-pow(abs(k.x),1.2))*(.22+.78*k.y);hr=max(hr,-ell(h-vec3(.094,-.032,0.),vec3(.084,.094,.125))-tip*mix(.012,.034,fr)+.004);hr=max(hr,(-.030+(h.x+.008)*.70-h.y-tip*.012)*.82);}
  f=smin(f*HZ,cap(p,H+vec3(-.022,-.066,.004),H+vec3(-.034,-.186,.018),.0350,.0400),.020);hr*=HZ;return hr<f?vec2(hr,2.):vec2(f,1.);}
vec3 bd(vec3 p){p-=vec3(-.537,.80,-.649);p.xz=mat2(cy,-sy,sy,cy)*p.xz;p.x-=.018;return p;}
vec2 coat(vec3 p){vec3 q=bd(p),s=vec3(q.xy,abs(q.z));
  float t=smin(ell(q-vec3(0.,.02,0.),vec3(.112,.192,.150)),cap(s,vec3(0.,.170,.04),vec3(-.004,.142,.138),.044,.044),.045),a=cap(s,vec3(0.,.132,.154),vec3(.055,-.12,.186),.046,.040);
  vec2 m=s.zy-vec2(.128,.085);float ml=length(m);float an=atan(m.y,-m.x);t+=.0040*exp(-ml*11.)*smoothstep(.01,.065,ml)*sin(an*4.+2.2*sin(an*2.3+q.z*11.)+ml*34.)+.0022*sin(q.y*34.+q.z*19.+1.8*sin(q.y*13.-q.z*23.))*smoothstep(.16,-.02,q.y);                       // cloth pulled from under the arm
  a+=.0040*exp(-pow((s.y+.035)/.055,2.))*sin(s.y*105.+s.x*60.+2.*sin(q.z*40.))+.0020*sin(s.y*46.-s.x*70.+q.z*31.);
  float d=smin(t,a,.012)+.0024*exp(-pow((t-a)/.0045,2.));if(q.x>.02)d-=.0026*smoothstep(-.0012,.0012,q.z+.016)*smoothstep(.075,.02,q.z);
  vec2 r=vec2(d,3.);
  vec3 k=q-vec3(.018,.213,0.);k.x+=k.y*.10;float l=length(k.xz),co=max(abs(l-.0525)-.0042,abs(k.y)-.025),sh=max(abs(l-.0452)-.0022,abs(k.y-.003)-.0265);if(k.x>0.){co=max(co,(.0025+.22*(k.y+.025)-abs(k.z))*.9);sh=max(sh,(.0012+.10*(k.y+.02)-abs(k.z))*.9);}
  r.x=smin(r.x,co-.0012,.007);if(sh<r.x)r=vec2(sh,5.);
  if(q.x>.02&&q.y<.17){float b=length(vec3(q.z-.002,mod(q.y-.106,.064)-.032,d*1.8))-.0088;if(b<r.x)r=vec2(b,4.);}
  return r;}
vec2 map(vec3 p){float b=cap(p,H+vec3(-.008,.025,0.),H+vec3(-.034,-.165,.018),.142,.070),c=p.y-1.075;vec2 r=b>.03?vec2(b,1.):head(p);if(c>.03)return c<r.x?vec2(c,3.):r;vec2 k=coat(p);return k.x<r.x?k:r;}
vec4 shade(vec2 q,float px){soft=0.;gid=0.;smi=.18+.37*uSmile;vec3 d=normalize(uF+uR*q.x*uTan.x+uU*q.y*uTan.y);if(d.z>-.02)return vec4(0.);d.z=-d.z;vec3 e=uEye;e.z=-2.*GL-e.z;float yaw=mix(-1.72,-1.06,uTurn)+.03*sin(uT*.4),by=mix(-.98,-.74,uTurn);ca=cos(yaw);sa=sin(yaw);cy=cos(by);sy=sin(by);
  vec3 c0=vec3(-.54,.96,-.65),oc=e-c0;float b=dot(oc,d),h=b*b-dot(oc,oc)+.40*.40;if(h<0.)return vec4(0.);float t=max(-b-sqrt(h),0.),t1=-b+sqrt(h);vec2 r=vec2(1.),m=vec2(1e3,0.);float tm=t;for(int i=0;i<96&&t<t1;i++){r=map(e+d*t);if(r.x/t<m.x/tm){m=r;tm=t;}if(r.x<.0004)break;t+=r.x*.72;}
  r=m;t=tm;float cv=r.x<.0005?1.:1.-smoothstep(px*.15,px*1.15,r.x/t);if(r.y>1.5&&r.y<2.5){vec4 k=lock(hd(e+d*t)-HC);cv=max(cv,.55*smoothstep(.0050,.0005,r.x)*smoothstep(.45,.80,n2(vec2(k.w*34.,k.z*2.))));}if(cv<.01)return vec4(0.);gid=r.y;vec3 p=e+d*t;vec2 k=vec2(.0010,-.0010);vec3 n=normalize(k.xyy*map(p+k.xyy).x+k.yyx*map(p+k.yyx).x+k.yxy*map(p+k.yxy).x+k.xxx*map(p+k.xxx).x),g=hd(p),a=vec3(.010,.011,.015);
  float ro=.20,sp=.62,ey=0.;vec3 wr=vec3(0.);if(r.y<1.5){ro=.46;sp=.055;wr=vec3(.46,.20,.12);a=vec3(.57,.390,.295);vec3 q=vec3(g.xy,abs(g.z)),w=q-EC;float y=g.y,z=q.z,my=lipY(z);
    float m0=n2(g.zy*41.+3.)*.5+n2(g.xy*37.+11.)*.5,m1=n2(g.zy*88.+7.)*.5+n2(g.xy*93.+23.)*.5,m2=n2(g.zy*330.)*.5+n2(g.xy*310.+5.)*.5;a*=mix(vec3(1.02,.955,.935),vec3(.985,1.02,1.03),smoothstep(.25,.75,m0*.6+m1*.4))*(.965+.07*m2);n=normalize(n+.045*(vec3(n2(g.zy*300.+3.),n2(g.xy*300.+19.),n2(g.yz*300.+41.))-.5));ro=mix(.50,.38,m1);sp=.050+.045*exp(-dot((q-vec3(.088,-.012,0.))/vec3(.016,.022,.010),(q-vec3(.088,-.012,0.))/vec3(.016,.022,.010)))+.030*smoothstep(.028,.050,y)*smoothstep(.040,.010,z);a=mix(a,vec3(.56,.30,.23),.42*exp(-dot((q-vec3(.066,-.027,.036))/vec3(.03,.016,.018),(q-vec3(.066,-.027,.036))/vec3(.03,.016,.018)))+.35*exp(-dot((q-vec3(.090,-.026,0.))/.012,(q-vec3(.090,-.026,0.))/.012))+.45*smoothstep(.066,.076,z));
    if(g.x>.045){a=mix(a,vec3(.52,.33,.265),.22*smoothstep(.013,.004,abs(length(w.yz*vec2(1.25,1.))-.0135))*step(.0,w.x));                                      // thin skin round the eye
      z/=1.+.09*smi;float s2=max(1.-z*z/.00038,0.),up=my+.0058*pow(s2,.8)*(1.-.18*exp(-z*z*90000.)),dn=my-.0072*pow(max(1.-z*z/.00031,0.),.7),lp=smoothstep(up+.0009,up-.0009,y)*smoothstep(dn-.0014,dn+.0012,y)*smoothstep(.0196,.0165,z);
      a=mix(a,y>my?vec3(.42,.215,.185):vec3(.49,.260,.220),lp*.72);sp=mix(sp,.11,lp);ro=mix(ro,.33,lp);a*=1.-.62*smoothstep(.0014,.0002,abs(y-my))*smoothstep(.0208,.0160,z);a*=1.-.60*smoothstep(1.25,.6,length((q-vec3(.0828,-.0327,.0045))/vec3(.0050,.0022,.0026)));
      z=q.z;float by=.0250+.0006*smi-4.8*(z-.0245)*(z-.0245),bt=.0027*smoothstep(.0085,.0140,z)*mix(1.,.42,smoothstep(.022,.047,z)),br=smoothstep(bt+.0008,bt-.0026,abs(y-by))*smoothstep(.0080,.0170,z)*smoothstep(.0490,.0400,z);
      a=mix(a,vec3(.040,.030,.027),br*(.72+.26*n2(vec2(z*900.+y*1300.,y*500.-z*300.))));
      if(w.x>0.){vec2 ld=lid(w);float lx=abs(w.z)/.0142;
        if(length(w)<.0137&&ld.x<.0002){float ir=length(w.yz-vec2(.0003,-.0004)),cr=smoothstep(.55,1.,lx);wr=vec3(.10);a=mix(vec3(.58,.56,.54),vec3(.48,.31,.27),cr*.7);a=mix(a,mix(vec3(.040,.022,.013),vec3(.014,.009,.007),smoothstep(.0044,.0061,ir)),smoothstep(.0066,.0058,ir));a=mix(a,vec3(.004),smoothstep(.0030,.0023,ir));
          a*=mix(.42,1.,smoothstep(.0002,-.0030,ld.y));ro=.09;sp=.35;ey=smoothstep(.0017,.0006,length(w.yz-vec2(.0021,.0017)));a+=vec3(.050,.026,.013)*smoothstep(.0056,.0044,ir)*smoothstep(.0026,.0036,ir)*smoothstep(.0010,-.0040,w.y);}
        else{a=mix(a,vec3(.030,.020,.017),.88*smoothstep(.0014,.0002,ld.y)*smoothstep(-.0010,.0,ld.y)*smoothstep(1.12,.88,lx));a*=1.-.30*smoothstep(.0008,.0001,abs(ld.y-.0030))*smoothstep(1.05,.7,lx);}}}}
  vec3 T=vec3(0.);float hi=0.;
  if(r.y>1.5&&r.y<2.5){vec3 c=g-HC;vec4 k=lock(c);vec3 w=normalize(c/HS);T=normalize(dot(w,WH)*w-WH+.45*cross(WH,w));T.xy=T.xy*mat2(.9950,.0998,-.0998,.9950);T.xz=T.xz*mat2(ca,-sa,sa,ca);hi=n2(vec2(k.w*46.,k.z*2.5))*.6+n2(vec2(k.w*110.,k.z*4.))*.4;sp=0.;a=vec3(.020,.017,.017)*(.45+1.1*hi)*(.55+.45*(1.-k.x*k.x));T=normalize(T+n*((hi-.5)*.55-.06));}
  else if(r.y>4.5){ro=.6;sp=.03;a=vec3(.46,.46,.45);}
  else if(r.y>3.5){ro=.26;sp=.55;a=vec3(.030,.026,.022);}
  else if(r.y>2.5){vec3 c=bd(p);float w=smoothstep(.30,.72,n2(vec2(c.z*26.+c.x*9.,c.y*7.+3.))*.65+n2(vec2(c.z*70.,c.y*16.))*.35+.30*smoothstep(.06,.18,c.y));ro=mix(.40,.17,w);sp=mix(.018,.26,w);a=vec3(.0075,.0085,.0125);}   // black, and blacker where it is wet
  soft=1.;vec3 c=vec3(0.);for(int j=-1;j<2;j++){vec3 l=vec3(BAY*float(j),LY,0.)-p;float d2=dot(l,l);l/=sqrt(d2);float n0=dot(n,l),nl=max(n0,0.);if(n0<=-wr.x)continue;vec3 dw=max((n0+wr)/(1.+wr),0.);float sh=1.;for(float s=.02;s<.30;s+=.05)sh=min(sh,smoothstep(-.004,.028,map(p+l*s).x));vec3 hh=normalize(l-d);c+=vec3(1.,.70,.37)*.70/d2*(a*dw*mix(vec3(sh),sqrt(vec3(sh)),wr*2.)+sh*pow(max(dot(n,hh),0.),2./(ro*ro))*sp*nl);if(sp==0.){float s0=dot(T,hh),s1=sqrt(max(1.-s0*s0,0.));c+=vec3(1.,.72,.42)*.70/d2*sh*(.16*pow(s1,70.)*(.3+hi)+.030*pow(s1,12.));}}
  float ao=clamp(map(p+n*.025).x/.025,0.,1.)*.75+.25,fr=pow(1.-max(dot(n,-d),0.),3.);
  float fa=smoothstep(-.097,-.070,g.y+.35*max(.03-g.x,0.));vec3 ac=r.y<1.5?pow(vec3(ao),mix(vec3(1.1,1.35,1.45),vec3(.38,.58,.66),fa))*mix(.62,1.,fa):vec3(ao);c=c*uOn+a*(vec3(.20,.145,.09)*uOn*(.6+.4*n.y)+vec3(.30,.42,.66)*uSkyL*max(-n.z*.75+n.y*.20+.25,0.))*ac+(vec3(.10,.16,.30)*uSkyL+vec3(.20,.12,.06)*uOn*max(n.y,0.))*fr*.22*ao;
  for(int i=0;i<2;i++){vec3 l=uS[i].xyz-p;float dd=length(l);l/=dd;vec3 hh=normalize(l-d);c+=uSc[i]*uS[i].w/(dd*dd)*(a*(max(dot(n,l),0.)*.9+.1)+pow(max(dot(n,hh),0.),2./(ro*ro))*sp*.6)*ao;if(sp==0.){float s0=dot(T,hh),s1=sqrt(max(1.-s0*s0,0.));c+=uSc[i]*uS[i].w/(dd*dd)*.14*pow(s1,60.)*(.3+hi)*ao;}}
  if(r.y>2.5&&r.y<4.5){vec3 R=reflect(d,n);float w=ro<.40?1.-(ro-.19)/.25:0.;c+=(vec3(.34,.46,.72)*(.10+uSkyL)*smoothstep(-.1,.8,-R.z)+vec3(1.,.74,.48)*.24*uOn*smoothstep(.35,.95,R.y))*(.030+.55*pow(1.-max(dot(n,-d),0.),4.))*mix(.45,1.7,clamp(w,0.,1.))*ao;}
  if(r.y<1.5)c+=a*(vec3(.19,.135,.105)*uOn+vec3(.05,.07,.10)*uSkyL)*max(.25-n.y,0.)*sqrt(ao)*mix(.10,1.,fa)+(vec3(.085,.030,.018)*smoothstep(.060,.078,abs(g.z))*uOn+vec3(.060,.040,.034)*fr)*ac;c+=ey*vec3(.60,.66,.74)*(.25+uSkyL*.5);return vec4(c,1.)*uA*cv;}
void main(){vec2 q=v*2.-1.,k=vec2(fwidth(q.x),fwidth(q.y));float px=k.y*uTan.y;vec2 e=vec2(.125,.375);o=shade(q+k*vec2(-e.x,-e.y),px*.6);
  if(fwidth(gid)>.1||fwidth(o.a)>.02||fwidth(dot(o.rgb,vec3(.33)))>.018){o+=shade(q+k*vec2(e.x,e.y),px*.6);if(AA>2)o+=shade(q+k*vec2(e.y,-e.x),px*.6)+shade(q+k*vec2(-e.y,e.x),px*.6);o/=float(AA);}if(o.a<.004)discard;}`;

export async function makeRide(h, D, tType, at4, small) {
  const { gl, prog, use, set, seti, tex, target, full } = h, wk = new Worker(new URL('./car-worker.js', import.meta.url), { type: 'module' });
  const src = { car: [CAR_VS, CAR_FS], pane: [FULL_VS, PANE_FS], ink: [INK_VS, INK_FS], sign: [SIGN_VS, SIGN_FS], grass: [GRASS_VS, GRASS_FS], boy: [FULL_VS, BOY_FS(small ? 2 : 4)] }, warm = Object.values(src).map(([a, b]) => prog.start(a, b));   // compiled in the background, collected later
  const g = await new Promise((ok, no) => { wk.onmessage = ev => ok(ev.data); wk.onerror = ev => no(Error(ev.message || 'car-worker')); }), light = g.light; wk.terminate();
  const plume = await fetch(new URL('./assets/plume.webp', import.meta.url)).then(r => r.blob()).then(b => createImageBitmap(b, { colorSpaceConversion: 'none' })), tPlume = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tPlume); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, plume); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  await prog.ready(warm);
  const buf = (loc, arr, n, type = gl.FLOAT, norm = false, div = 0) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STATIC_DRAW); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, type, norm, 0, 0); gl.vertexAttribDivisor(loc, div); };
  const vao = f => { const v = gl.createVertexArray(); gl.bindVertexArray(v); const r = f(); gl.bindVertexArray(null); return [v, r]; }, quad = new Float32Array([-.5, -.5, .5, -.5, -.5, .5, .5, .5]);
  const [vCar] = vao(() => { buf(0, g.pos, 3); buf(1, g.nor, 3); buf(2, g.mat, 1); buf(3, light, 4, gl.UNSIGNED_BYTE, true); const e = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, g.idx, gl.STATIC_DRAW); });
  const count = [0, 0, 0, 0, 0], ext = count.map(() => [0, 0]); for (const c of D.glass) { const l = c[1]; count[l] = Math.max(count[l], c[5] + 1); ext[l][0] = Math.min(ext[l][0], c[2]); ext[l][1] = Math.max(ext[l][1], c[3]); }
  const [vInk, nInk] = vao(() => { buf(0, quad, 2); buf(1, new Float32Array(D.glass.flatMap(([, , x, z, s, o]) => [x, z, s, o])), 4, gl.FLOAT, false, 1); buf(2, new Float32Array(D.glass.flatMap(([k, l]) => [l, k, count[l]])), 3, gl.FLOAT, false, 1); return D.glass.length; });
  const [vSign, nSign] = vao(() => { const s = [], c = [[-1, -1], [1, -1], [1, 1], [-1, 1]], at = (i, y) => { const [x, z] = c[i % 4], w = .27 * (1 - y); return [x * w, y, z * w]; }; for (let i = 0; i < 4; i++) { s.push([at(i, 0), [0, 1, 0]]); for (const y of [.02, .34, .62, .82]) s.push([at(i, y), at(i + 1, y)]); s.push([at(i, .02), at(i + 1, .34)], [at(i + 1, .34), at(i, .62)], [at(i, .62), at(i + 1, .82)]); } s.push([[0, 1, 0], [0, 1.10, 0]]); buf(0, quad, 2); buf(1, new Float32Array(s.flatMap(x => x[0])), 3, gl.FLOAT, false, 1); buf(2, new Float32Array(s.flatMap(x => x[1])), 3, gl.FLOAT, false, 1); return s.length; });
  let seed = 7; const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  // planted where the windows can see it: nearer than 9 units it is hidden under the sill
  const [vGrass, nGrass] = vao(() => { const N = small ? 1500 : 2300, l = []; for (let i = 0; i < N; i++) { const far = rnd() < .10 ? 1 : -1, z = 9 + 12 * Math.pow(rnd(), .85); const x = (rnd() - .5) * 132, H = 1.6 + 1.9 * Math.pow(rnd(), .8) + z * .045; l.push([x, far * z, H, rnd()]); for (let k = 0; k < (small ? 2 : 3); k++) l.push([x + (rnd() - .5) * .5, far * (z + (rnd() - .5) * .3), H * (.50 + .45 * rnd()), 1 + rnd() * .999]); } for (let c = 0; c < (small ? 20 : 30); c++) { const cx = (rnd() - .5) * 132, cz = 12.4 + rnd() * 3.2; for (let i = 0; i < 9; i++) l.push([cx + (rnd() - .5) * 5, -(cz + rnd() * 1.6), 1.9 + rnd() * 1.2, -1 - rnd() * .99]); } l.sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])); const S = 9, st = []; for (let i = 0; i <= S; i++) st.push(-1, i / S, 1, i / S); buf(0, new Float32Array(st), 2); buf(1, new Float32Array(l.flat()), 4, gl.FLOAT, false, 1); return [l.length, st.length / 2]; });
  const P = Object.fromEntries(Object.keys(src).map((k, i) => [k, prog.finish(warm[i])]));
  let Rf = null, Ms = null, near = [];
  { const q = target(2, 2); h.into(q); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); use(P.boy); full(); gl.disable(gl.BLEND); h.into(null); gl.deleteTexture(q.t); gl.deleteFramebuffer(q.f); }   // drivers finish a program at its first draw: better now than when he appears
  const view = c => { set('uEye', c.eye); set('uR', c.R); set('uU', c.U); set('uF', c.F); set('uTan', c.tx, c.ty); }, glow = () => { for (let i = 0; i < 2; i++) { set(`uS[${i}]`, near[i].p); set(`uSc[${i}]`, near[i].tint); } };
  const arr = (n, v) => { const p = gl.getParameter(gl.CURRENT_PROGRAM), l = gl.getUniformLocation(p, n + '[0]'); if (l) v[0].length === 4 ? gl.uniform4fv(l, v.flat()) : gl.uniform3fv(l, v.flat()); };
  return {
    // the carriage itself, first, so that nothing hidden behind it is ever drawn
    inside(c, s, target0, k) {
      const all = signs(s.t, s.TV, s.TW).sort((a, b) => Math.abs(a.x) - Math.abs(b.x)); this.all = all; near = all.slice(0, 2).map(q => ({ p: [q.x / U + .20, 1.22 + (q.H * .42 - 6.4) / U, q.z / U - .42, 7.5 * q.gain * s.eng * ss(75, 40, Math.abs(q.x))], tint: q.tint }));
      const k0 = Math.min(.8, Math.sqrt(1.6e6 / (target0.w * target0.h))), w = Math.max(2, Math.round(target0.w * k0)), hh = Math.max(2, Math.round(target0.h * k0)); if (!Rf || Rf.w !== w || Rf.h !== hh) {
        if (Rf) { gl.deleteTexture(Rf.t); gl.deleteFramebuffer(Rf.f); gl.deleteFramebuffer(Ms.f); Ms.r.forEach(r => gl.deleteRenderbuffer(r)); } Rf = target(w, hh); gl.bindTexture(gl.TEXTURE_2D, Rf.t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        const fmt = h.hdr ? gl.RGBA16F : gl.RGBA8, n = Math.min(4, (gl.getInternalformatParameter(gl.RENDERBUFFER, fmt, gl.SAMPLES) || [0])[0] || 0), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
        const r = [[fmt, gl.COLOR_ATTACHMENT0], [gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]].map(([i, a]) => { const b = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, b); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, i, w, hh); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, a, gl.RENDERBUFFER, b); return b; }); Ms = { f, w, h: hh, r };
      }
      const carriage = (mir, res) => { use(P.car); set('uVP', c.m); view(c); set('uOn', s.on); set('uSkyL', s.sky); set('uT', s.t); set('uMir', mir); set('uRes', res.w, res.h); arr('uS', near.map(q => q.p)); arr('uSc', near.map(q => q.tint)); gl.bindVertexArray(vCar); gl.drawElements(gl.TRIANGLES, g.idx.length, gl.UNSIGNED_INT, 0); };
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.clearColor(0, 0, 0, 0);
      if (s.on > .003) {
        h.into(Ms); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); const z = [-1, 1].flatMap(a => [-1, 1].map(b => c.F[2] + c.R[2] * a * c.tx + c.U[2] * b * c.ty)); if (Math.min(...z) < 0) carriage(-1, Rf); if (Math.max(...z) > 0) carriage(1, Rf);
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, Ms.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, Rf.f); gl.blitFramebuffer(0, 0, w, hh, 0, 0, w, hh, gl.COLOR_BUFFER_BIT, gl.NEAREST); h.into(Rf);
        if (s.boy > .003) { gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); use(P.boy); view(c); set('uA', s.boy); set('uTurn', s.turn); set('uSmile', s.smile); arr('uS', near.map(q => q.p)); arr('uSc', near.map(q => q.tint)); set('uT', s.t); set('uOn', s.on); set('uSkyL', s.sky); full(); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); }
      }
      h.into(target0); gl.clear(gl.COLOR_BUFFER_BIT); carriage(0, target0); gl.colorMask(true, true, true, false);      // alpha keeps the outline of the carriage for the edge smoothing
    },
    bank(c, s, mirror, only) { use(P.sign); set('uVP', c.m); set('uCam', c.pos); set('uT', s.t); set('uMirror', mirror ? 1 : 0); set('uEdge', s.edge); gl.bindVertexArray(vSign); gl.blendFunc(gl.ONE, gl.ONE); for (const q of this.all) { if (only && q.gain < 2) continue; set('uAt3', c.pos[0] + q.x, -1.2, 38 + q.z); set('uH', q.H); set('uTint', q.tint); set('uA', (only ? s.dark : s.eng) * ss(150, 90, Math.abs(q.x)) * Math.sqrt(q.gain)); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nSign); } },
    grass(c, s) { use(P.grass); tex('uPlume', 0, tPlume); set('uVP', c.m); set('uCam', c.pos); set('uRide', s.ride % 132); set('uT', s.t); set('uEdge', s.edge); set('uDark', s.dark); set('uOn', s.on); arr('uS', near.map(q => q.p)); arr('uSc', near.map(q => q.tint)); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(vGrass); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, nGrass[1], nGrass[0]); },
    pane(c, s) { if (s.on <= .003) return; use(P.pane); view(c); set('uOn', s.on); set('uK', s.eng); set('uDark', s.dark);
      const i = s.lines.findIndex((l, n) => s.t < l[0] + count[n] * l[1] + l[2] + 2.5), k = Math.max(i, 0), l = s.lines[k], z = s.land ? .0255 : .0245, w = -ext[k][0] * z / 2, hh = ext[k][1] * z / 2; set('uDim', i < 0 ? 0 : ss(l[0] - .6, l[0] + 1.2, s.t) * (1 - ss(l[0] + count[k] * l[1] + l[2] - .3, l[0] + count[k] * l[1] + l[2] + 2.4, s.t))); set('uTxt', (s.land ? .335 : l[3]) - w, 1.50 - hh, w + .055, hh + .06); tex('uX', 0, Rf.t); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); full(); },
    ink(c, s) { use(P.ink); set('uVP', c.m); set('uAt', at4); set('uT', s.t); set('uPos', s.land ? .335 : 0, 1.50, s.land ? .0255 : .0245); arr('uL', s.lines); tex('uType', 1, tType); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(vInk); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nInk); },
  };
}
