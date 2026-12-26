// Gear effects on a card. One shader; the gear picks the mode. Card space: x 0..1, y 0..1.4 (down). M = margin around the card.
export const M = .5;
const FS = `precision highp float;
varying vec2 v; uniform sampler2D A,B; uniform float T,K,S,px; uniform int mode; uniform vec2 ar;
float sq(float x){return x*x;} vec3 sq(vec3 x){return x*x;} float h1(float n){return fract(sin(n*127.1)*43758.5453);} float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
vec2 h22(vec2 p){return vec2(h2(p),h2(p+17.3));}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*ns(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
float box(vec2 p){vec2 q=abs(p-vec2(.5,.7))-vec2(.5,.7)+.035;return length(max(q,0.))+min(max(q.x,q.y),0.)-.035;}
vec3 tx(sampler2D s,vec2 p){vec2 u=vec2(p.x,p.y/1.4);float r=(1./1.4)/(ar.x/ar.y);u.x=(u.x-.5)*min(1.,r)+.5;u.y=(u.y-.42)*min(1.,1./r)+.42;return pow(texture2D(s,clamp(u,.002,.998)).rgb,vec3(2.2));}
float aa(float d){return 1.-smoothstep(-px,px,d);}
vec4 card(sampler2D s,vec2 p){float d=box(p);vec3 c=tx(s,p);c*=mix(1.,.12,smoothstep(1.08,1.3,p.y));float e=smoothstep(-.016,-.010,d);c=mix(c,vec3(.10,.10,.09),e);return vec4(c,1.)*aa(d);}
vec4 over(vec4 a,vec4 b){return a+b*(1.-a.a);} // a on top
vec3 hot(float x,vec3 c){return c*x+vec3(1.)*sq(max(x-.55,0.))*.9;}
float sparks(vec2 p,float dir,float dens,float sp){float o=0.;for(int k=0;k<3;k++){float fk=float(k),sc=7.+fk*5.;vec2 q=p*sc;q.y+=T*sp*(1.6+fk*.5)*dir;q.x+=sin(q.y*.7+fk*2.+T)*.35;vec2 i=floor(q),f=fract(q)-.5;vec2 r=h22(i+fk*31.);float on=step(1.-dens,h2(i+fk*7.7));float tw=.5+.5*sin(T*9.+r.x*40.);vec2 w=(f-(r-.5)*.7);w.y*=.45;o+=on*tw*smoothstep(.10,.0,length(w))*(1.-fk*.2);}return o;}
vec4 blades(vec2 p){
  vec3 C=vec3(1.,.16,.045); float x=p.x,o=S*.012+K*.03; float y1=.24+.42*x+.16*x*x, y2=.50+.42*x+.16*x*x; float sl=.42+.32*x, q=1./sqrt(1.+sl*sl);
  float d1=(p.y-y1)*q,d2=(p.y-y2)*q; vec2 dir=normalize(vec2(1.,sl)),n=vec2(-dir.y,dir.x);
  float ta=smoothstep(-.28,.1,x)*smoothstep(1.3,.86,x); vec2 of=d1<0.?dir*.030-n*.008:d2>0.?-dir*.030+n*.008:vec2(0.); of*=S+K*.7;
  vec4 c=card(A,p-of); float g=min(abs(d1),abs(d2)); float w=(.0065+.006*K)*ta*(.6+.8*ns(vec2(x*9.,1.)));
  float cut=smoothstep(w+px,w-px*.5,g); float fl=.65+.35*ns(vec2(x*14.,T*2.5)); float gl=fract(T*.22)*2.4-.6; float run=exp(-sq((x-gl)*7.));
  float I=ta*(fl*.75+run*.9+K*1.6)*S;
  c.rgb*=1.-cut; c.a=max(c.a,cut*ta*step(box(p),.06)); 
  c.rgb+=c.a*c.rgb*exp(-g*16.)*C*5.*I;
  float ins=aa(box(p)-.02+(1.-ta)*.0);
  vec3 L=hot(exp(-g*g/(w*w*.9+1e-6))*1.25,C*1.4)*I + C*(exp(-g*70.)*.30+exp(-g*15.)*.055)*I; 
  L*=mix(.55*smoothstep(.22,0.,box(p)),1.,step(box(p),0.));
  float sp=sparks(p+vec2(0.,0.),-1.,.12+K*.25,.55)*smoothstep(-.02,.12,d2)*smoothstep(.75,.0,d2)*ta; L+=vec3(1.,.42,.12)*sp*(.8+K*2.);
  c.rgb+=L; return c; }
vec4 burn(vec2 p){
  float d=-box(p); float cor=1.25*exp(-sq(length((p-vec2(.0,.06))*vec2(1.,.72))*2.5))+.55*exp(-sq(length(p-vec2(1.,1.12))*4.6)); float n=fb(p*5.5+vec2(0.,T*.03)); float th=(-.045+cor*.27*(.35+n*1.25))*S; float e=d-th;
  float a=aa(-e); vec4 c=card(A,p); c*=a; float ch=smoothstep(.0,.085,e); c.rgb*=mix(vec3(.02,.012,.01),vec3(1.),pow(ch,.8)); 
  float act=smoothstep(-.03,.03,th); float cr=ns(p*42.+T*.4)*ns(p*18.-T*.3); float em=smoothstep(.022,.0,abs(e-.006))*act; 
  vec3 C=vec3(1.,.27,.04); vec3 L=hot(em*(.5+1.1*ns(p*24.+vec2(0.,T*1.3)))*(1.+K*1.4),C*1.6)*a; L+=C*smoothstep(.055,.0,e)*step(0.,e)*cr*3.2*act*a; L+=C*exp(-abs(e)*26.)*.10*act;
  vec2 q=p*vec2(3.2,2.); q.y+=T*.55; q.x+=.6*fb(vec2(p.y*2.5+T*.35,3.)); float sm=fb(q+fb(q*1.3+T*.12)); float m1=exp(-sq((p.x-.10-.10*sin(p.y*3.+T*.5))*3.2))*smoothstep(.36,.0,p.y)*smoothstep(-.5,-.1,p.y); float al=smoothstep(.38,.85,sm)*m1*(1.0+K*.5)*S;
  c=over(vec4(vec3(.20,.17,.155),1.)*clamp(al,0.,.75),c);
  float sp=sparks(p,1.,.10+K*.3,.6)*(exp(-sq((p.x-.12)*3.))*smoothstep(.55,.2,p.y)+.5*exp(-sq((p.x-.95)*5.))*smoothstep(1.1,.8,p.y)*smoothstep(.3,.7,p.y))*S; L+=vec3(1.,.45,.13)*sp*1.5;
  float fx=length(p-vec2(-.05,.12)); L+=vec3(1.,.62,.3)*K*K*(exp(-fx*11.)*2.4+exp(-fx*4.5)*.30);
  c.rgb+=L; return c; }
float cang(float i,float l){float k=l*4.5+h1(i+2.)*3.;float a=floor(k),f=k-a;return i+(h1(i*3.1)-.5)*.75+(mix(h2(vec2(i,a)),h2(vec2(i,a+1.)),f)-.5)*.42*smoothstep(.03,.25,l);}
vec4 crack(vec2 p){
  vec2 ct=vec2(.60,.50); vec2 r=p-ct; float l=length(r),an=atan(r.y,r.x); const float N=13.; float u=(an/6.28318+.5)*N; float sid=0.,b0=0.,b1=0.; 
  for(int k=-1;k<=1;k++){float i=floor(u)+float(k);float a0=cang(mod(i,N),l)+i-mod(i,N),a1=cang(mod(i+1.,N),l)+(i+1.)-mod(i+1.,N);if(u>=a0&&u<a1){sid=mod(i,N);b0=a0;b1=a1;}}
  float tu=6.28318/N; float dl=(u-b0)*tu*l,dr=(b1-u)*tu*l; float mid=.5*(b0+b1),half1=.5*(b1-b0)*tu; float rho=l*cos((u-mid)*tu+(h1(sid+4.)-.5)*.5); float lk=log(rho/.055)*1.35+h1(sid+8.)*.9; float ring=rho<.03?-1.:floor(lk); float lo=.055*exp((ring-h1(sid+8.)*.9)/1.35),hi=.055*exp((ring+1.-h1(sid+8.)*.9)/1.35); 
  float ex1=step(.30,h2(vec2(sid,ring))),ex2=step(.30,h2(vec2(sid,ring+1.))); float w=min(dl,dr); float wr=min(mix(9.,rho-lo,ex1),mix(9.,hi-rho,ex2)); w=min(w,max(wr,0.)); float gid=ex1>.5?ring:ring-1.; vec2 id=vec2(sid,gid);
  vec2 rn=h22(id+3.3)-.5; float fall=smoothstep(1.0,.10,l)*S; vec2 of=(rn*.060+normalize(r+1e-4)*(.010+K*.05))*fall; vec4 c=card(A,p-of); float sh=mix(1.,.62+.85*h2(id+9.),fall*.8); c.rgb*=sh; float gz=dot(normalize(rn+1e-3),normalize(p-vec2(.3+.4*sin(T*.4),.4))); c.rgb+=c.a*vec3(.85,.93,1.)*.10*fall*smoothstep(.75,1.,gz);
  float th=.0012+.0050*fall*exp(-l*1.6); float ln=smoothstep(th+px,th*.4,w)*smoothstep(1.05,.2,l); float bv=smoothstep(th+.010,th,w)*(1.-ln)*fall; c.rgb*=1.-ln*.97; c.rgb+=c.a*vec3(.9,.96,1.)*bv*(.10+.22*step(0.,sin(sid*5.+gid*3.)));
  float ph=fract(T*.28); float wv=exp(-sq((l-ph*1.2)*7.))*(1.-ph)+K*exp(-sq((l-(1.-K)*1.6)*4.))*2.2; vec3 C=vec3(1.,.52,.05); float ins=aa(box(p));
  vec3 L=hot(ln*(.10*exp(-l*4.)+wv*1.3),C*1.5)*ins + C*exp(-w*70.)*wv*.22*ins*fall; L+=C*exp(-l*13.)*(.05+K*1.2)*ins;
  // splinters thrown out of the card
  for(int k=0;k<9;k++){float fk=float(k);float a=h1(fk)*6.28;float sp=.28+.5*h1(fk+20.);float t=fract(T*.05*(1.+h1(fk))+h1(fk+3.));vec2 o=ct+vec2(cos(a),sin(a)*1.2)*(sp*(.75+.35*t)+K*.25);vec2 e=p-o;float ro=a+T*(h1(fk+7.)-.5)*1.4;e=mat2(cos(ro),-sin(ro),sin(ro),cos(ro))*e;float s=.014+.022*h1(fk+11.);float tr=max(max(-e.y-s*.5,e.y*.5+e.x*.95-s*.6),e.y*.5-e.x*.75-s*.55);float al=aa(tr)*sin(t*3.14)*S;vec3 cc=tx(A,clamp(o+e*2.,0.,1.3))*.9+.05+C*smoothstep(.006,.0,abs(tr))*.6;c=over(vec4(cc,1.)*al,c);}
  c.rgb+=L; return c; }
float sg(vec2 p,vec2 a,vec2 b,out float t){vec2 q=p-a,d=b-a;t=clamp(dot(q,d)/dot(d,d),0.,1.);return length(q-d*t);}
// blades stab out of two hot slits
vec4 stab(vec2 p){ vec4 c=card(A,p); vec3 C=vec3(1.,.17,.045); vec3 L=vec3(0.); float cut=0.; vec2 dr=vec2(.905,.425),n=vec2(-dr.y,dr.x);
  for(int k=0;k<2;k++){vec2 o=vec2(.285,.262+.085+float(k)*.33); vec2 w=vec2((ns(p*30.)-.5)*.012,0.); float t; float d=sg(p+w,o-n*.135,o+n*.125,t); float tp=max(sin(t*3.1415),.0001); float wd=.013*pow(tp,.6)+.0005; cut=max(cut,smoothstep(wd+px,wd-px,d)); float e=abs(d-wd); float fl=.7+.5*ns(vec2(t*9.,T*2.+float(k)*4.)); 
    L+=hot(exp(-e*e*26000.)*(1.05+K*1.2),C*1.5)*fl*smoothstep(.0,.2,tp); L+=C*exp(-d*13.)*(.16+K*.5)*fl; c.rgb+=c.rgb*C*exp(-d*8.)*(2.2+K*5.); 
    vec2 r=p-o; float al=dot(r,dr),ac=dot(r,n); float cr=smoothstep(.0035,.0,abs(ac-.13-.02*ns(vec2(al*20.,1.))*1.-al*.25))*smoothstep(-.11,-.02,al)*smoothstep(.06,.0,al)+smoothstep(.0035,.0,abs(ac+.14+al*.3))*smoothstep(-.02,.0,al)*smoothstep(.12,.03,al); L+=C*cr*.7; }
  c.rgb*=1.-cut; c.rgb+=L*S*aa(box(p)-.01); float sp=sparks(p,-1.,.10+K*.3,.5)*exp(-sq((p.x-.36)*3.6))*smoothstep(.2,.45,p.y); c.rgb+=vec3(1.,.42,.12)*sp*(1.+K*2.)*S; return c; }
// smoke and flash at the muzzle of a gun that lies across the card
vec4 muzzle(vec2 p){ vec4 c=card(A,p); vec2 m=vec2(1.235,.72); vec2 q=p-m; c.rgb+=c.rgb*vec3(1.,.5,.2)*exp(-length(q)*3.)*(.5+K*9.); float up=-q.y; vec2 z=vec2(q.x*4.5+.9*fb(vec2(p.y*3.+T*.5,1.))*.6,q.y*2.6+T*.75); float s=fb(z+fb(z*1.4+T*.15)); float w=.035+up*.24; float m1=exp(-sq((q.x-.05*sin(p.y*5.+T*.8)*smoothstep(0.,.4,up)+up*.10)/max(w,.02)))*smoothstep(-.01,.05,up)*smoothstep(1.05,.25,up); float al=smoothstep(.22,.72,s)*m1*(.75+K*.5)*S; c=over(vec4(vec3(.26,.235,.22)*(1.+exp(-up*7.)*vec3(1.4,.6,.2)),1.)*clamp(al,0.,.8),c); float sp=sparks(p,1.,.16+K*.4,.7)*exp(-sq(q.x*4.5))*smoothstep(.05,-.05,q.y)*smoothstep(-.75,-.1,q.y); c.rgb+=vec3(1.,.45,.13)*sp*1.3*S; return c; }
float hexd(vec2 p){p=abs(p);return max(dot(p,vec2(.5,.8660254)),p.x);}
float hp(vec2 p,vec2 a,vec2 b){vec2 d=normalize(b-a);return dot(p-a,vec2(d.y,-d.x));}
vec4 shield(vec2 p){ vec2 u=p-vec2(.5,.77); float ca=cos(.107),sa=-sin(.107); vec2 ur=mat2(ca,sa,-sa,ca)*u; float bd=-9.;bd=max(bd,hp(p,vec2(0.22,0.055),vec2(0.4,-0.01)));bd=max(bd,hp(p,vec2(0.4,-0.01),vec2(1.0,0.19)));bd=max(bd,hp(p,vec2(1.0,0.19),vec2(1.06,0.37)));bd=max(bd,hp(p,vec2(1.06,0.37),vec2(0.9,1.52)));bd=max(bd,hp(p,vec2(0.9,1.52),vec2(0.76,1.61)));bd=max(bd,hp(p,vec2(0.76,1.61),vec2(0.06,1.48)));bd=max(bd,hp(p,vec2(0.06,1.48),vec2(-0.07,1.375)));bd=max(bd,hp(p,vec2(-0.07,1.375),vec2(0.06,0.27)));bd=max(bd,hp(p,vec2(0.06,0.27),vec2(0.22,0.055)));bd+=.035;
  float rr=dot(ur,ur*vec2(1.,.55)); vec2 z=ur*(1.+rr*.38); vec2 q=z*7.; const vec2 s=vec2(1.,1.7320508); vec4 hc=floor(vec4(q,q-vec2(.5,1.))/s.xyxy)+.5; vec4 h=vec4(q-hc.xy*s,q-(hc.zw+.5)*s); vec2 g,id; if(dot(h.xy,h.xy)<dot(h.zw,h.zw)){g=h.xy;id=hc.xy;}else{g=h.zw;id=hc.zw+.5;}
  float e=.5-hexd(g); float ins=aa(bd); float rim=smoothstep(-.17,-.02,bd); vec2 hit=vec2(.16,-.18); float dh=length(id*s/7.2-hit); float wv=exp(-sq((dh-fract(T*.23)*1.7)*5.)); float kw=exp(-sq((dh-(1.-K)*1.5)*4.))*K*2.2; float I=(rim*.75+wv*.55+kw+.06); float rnd=h2(id+floor(T*.7+h2(id)*4.)); 
  vec2 rf=vec2(.012,.004)*ins+normalize(g+1e-4)*smoothstep(.10,.0,e)*.010*(wv+rim*.6+kw*2.); vec4 c=card(A,p+rf*S); vec3 C=vec3(.10,.95,.52);
  float ln=smoothstep(.045,.012,e); vec3 L=C*ln*I*.55; L+=vec3(.7,1.,.9)*smoothstep(.020,.0,e)*(wv*.5+kw*1.2+rim*.20); L+=C*(smoothstep(.75,1.,rnd)*.10+.030)*I*smoothstep(.02,.12,e); 
  float edge=smoothstep(.007,.0,abs(bd+.004)); float sh=.35+.65*smoothstep(.2,1.,sin(atan(u.y,u.x)*2.-T*.8)*.5+.5); L=L*ins*(.35+.65*sh)+(C*.8+.15)*edge*sh*(.32+K*.6); 
  float gl=exp(-sq((u.x*.8+u.y*.6-(fract(T*.13)*3.2-1.4))*9.)); L+=vec3(.8,1.,.92)*gl*.07*ins; 
  c.rgb*=1.-.10*ins*S; c.a=max(c.a,ins*.30*S); c.rgb+=L*S; return c; }
vec4 sandy(vec2 p){
  vec4 acc=vec4(0.); float br=.5+.5*sin(T*1.1); float ex=(.046+.008*br+K*.02)*S; 
  for(int i=7;i>=1;i--){float k=float(i);float o=ex*k*(1.+k*.035); vec2 q=p+vec2(o,0.); q.y=(q.y-.7)*(1.+k*.007)+.7; vec4 c=card(A,q); float lu=dot(c.rgb,vec3(.25,.6,.15)); float t=k/7.; vec3 tint=mix(vec3(.16,1.,.50),vec3(.02,.30,.42),t); vec3 g=tint*(pow(lu,.85)*1.25)*(1.-t*.55); float ln=.72+.28*step(.5,fract(p.y*52.)); float fade=(1.-t)*.85+.10; float ev=smoothstep(-.016,-.006,box(q))*aa(box(q)); vec4 gc=vec4((g+tint*ev*.55)*ln,1.)*c.a*fade*S*step(.01,S); gc.a*=.85; acc=over(gc,acc);}
  float sh=.006+.02*K; vec4 c=card(A,p); c.r=mix(c.r,card(A,p-vec2(sh,0.)).r,.8*S); c.b=mix(c.b,card(A,p+vec2(sh,0.)).b,.8*S); float mk=smoothstep(.34,.0,p.x)*S; c.rgb=mix(c.rgb,c.rgb*vec3(.55,1.15,.85),mk*.6);
  vec4 o=over(c,acc); float r=floor(p.y*70.); float s=step(.90-K*.1,h1(r+3.)); float xx=fract(h1(r)*7.-T*(.35+h1(r+9.)*.5)); float st=s*smoothstep(.0,.22,xx)*smoothstep(.24,.22,xx-0.)*0.; float hx=-.45+1.1*fract(h1(r)*5.+T*(.5+h1(r+2.))*-1.); float ss=s*smoothstep(.16,.0,p.x-hx)*step(hx,p.x)*smoothstep(.35,.0,abs(fract(p.y*70.)-.5)); o.rgb+=vec3(.35,1.,.62)*ss*(.35+K)*smoothstep(.5,.0,p.x)*step(-.02,1.4-p.y)*step(-.02,p.y)*S; return o; }
vec4 relic(vec2 p){
  float tk=floor(T*9.); float beat=smoothstep(.45,1.,ns(vec2(T*.9,2.))); float G=(.25+beat*.75+K)*S; float row=floor(p.y*26.); float rb=floor(p.y*7.+h1(tk)*3.); float jit=(h1(row+tk*3.1)-.5)*step(.80-.25*K,h1(row*1.7+tk))*.16*G+(h1(rb+tk*.37)-.5)*step(.72,h1(rb*2.3+floor(tk*.5)))*.12*G;
  vec2 q=p+vec2(jit,0.); vec4 c=card(A,q); float sp=(.008+.018*beat+.03*K)*S; float cl=dot(card(B,q+vec2(sp,0.)).rgb,vec3(.3,.55,.15)),cr=dot(card(B,q-vec2(sp,0.)).rgb,vec3(.3,.55,.15)); vec3 gh=vec3(.10,.42,1.)*cl*1.7+vec3(1.,.55,.10)*cr*.75; 
  float n=fb(vec2(p.x*2.2+T*.15,p.y*3.4-T*.10)); float blk=h2(floor(p*vec2(22.,30.))+floor(T*3.)*.0); float mask=smoothstep(.50-.16*beat-.3*K,.56-.12*beat-.3*K,n*.72+p.x*.26+blk*.10)*S; float hal=smoothstep(.07,.0,abs(n*.72+p.x*.26+blk*.10-(.52-.14*beat-.3*K)));
  float scan=.80+.20*sin(p.y*420.); vec3 mx=mix(c.rgb,(gh+vec3(.02,.05,.10))*scan*smoothstep(1.36,1.1,p.y),mask*.92*c.a); mx+=vec3(.35,.65,1.)*hal*.30*c.a*S*step(.35,blk); vec4 o=vec4(mx,c.a);
  o.r=mix(o.r,card(A,q+vec2(sp*1.4,0.)).r,(1.-mask)*.7); 
  // the card comes apart into data on the right
  vec2 cs=vec2(34.,34.); vec2 g=floor(p*cs); float r=h2(g+.5); float dx=p.x-1.0; float drift=fract(r*3.+T*(.10+.18*r)); float keep=step(dx,.36*drift)*step(0.,dx+.10); vec2 f=fract(p*cs); float bx=step(.12,f.x)*step(f.x,.88)*step(.12,f.y)*step(f.y,.88); float src=step(.80+dx*.45,h2(g*1.3+floor(T*4.+r*4.)))*step(0.,p.y)*step(p.y,1.4); vec3 dc=tx(B,vec2(1.-dx*1.5,p.y)); float lu=dot(dc,vec3(.3,.6,.1)); vec4 fr=vec4(vec3(.10,.40,1.)*(.35+lu*1.6),1.)*bx*src*smoothstep(.40,.0,dx)*step(0.,dx)*S; float eat=step(.0,.0-dx)*smoothstep(-.10,.0,dx)*step(.62,h2(g*1.3+floor(T*2.+r*4.)))*S; o*=1.-eat; o=over(o,fr);
  o.rgb+=vec3(1.,.70,.25)*K*exp(-abs(p.y-(1.-K)*1.6)*30.)*o.a; return o; }
void main(){vec2 p=v; vec4 c; if(mode==0)c=blades(p);else if(mode==1)c=burn(p);else if(mode==2)c=crack(p);else if(mode==3)c=shield(p);else if(mode==4)c=sandy(p);else if(mode==5)c=relic(p);else if(mode==6)c=stab(p);else if(mode==7)c=muzzle(p);else c=card(A,p);
  vec2 bm=min(p+vec2(.5),vec2(1.5,1.9)-p); float bf=smoothstep(0.,.20,min(bm.x,bm.y)); if(box(p)>.0)c*=bf;
  // soft shadow on the table
  float sd=box(p-vec2(.0,.03)); c=over(c,vec4(0.,0.,0.,1.)*.55*smoothstep(.12,-.05,sd)); c.rgb=pow(c.rgb/(1.+max(c.rgb-.8,0.)*.55),vec3(1./2.2)); c.a=clamp(c.a,0.,1.); gl_FragColor=c; }`;
const VS = `attribute vec2 a; varying vec2 v; void main(){ v=vec2(-${M.toFixed(2)}+a.x*${(1 + 2 * M).toFixed(2)},-${M.toFixed(2)}+(1.-a.y)*${(1.4 + 2 * M).toFixed(2)}); gl_Position=vec4(a*2.-1.,0.,1.); }`;
/** One hidden WebGL canvas draws every card; each card has its own small 2D canvas. */
export function makeFx() {
  const cv = document.createElement('canvas'), gl = cv.getContext('webgl', { premultipliedAlpha: true, alpha: true, preserveDrawingBuffer: true }); if (!gl) return null;
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
  const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'a'); gl.vertexAttribPointer(gl.getAttribLocation(pr, 'a'), 2, gl.FLOAT, false, 0, 0);
  const U = n => gl.getUniformLocation(pr, n), u = { A: U('A'), B: U('B'), T: U('T'), K: U('K'), S: U('S'), px: U('px'), mode: U('mode'), ar: U('ar') };
  const tex = img => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v); t.w = img.width; t.h = img.height; return t; };
  const draw = (ctx, w, { a, b, mode, t, k = 0, s = 1 }) => { const h = Math.round(w * (1.4 + 2 * M) / (1 + 2 * M)); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } gl.viewport(0, 0, w, h);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, a); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, b || a); gl.uniform1i(u.A, 0); gl.uniform1i(u.B, 1);
    gl.uniform1f(u.T, t); gl.uniform1f(u.K, k); gl.uniform1f(u.S, s); gl.uniform1f(u.px, (1 + 2 * M) / w); gl.uniform1i(u.mode, mode); gl.uniform2f(u.ar, a.w, a.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (ctx.canvas.width !== w || ctx.canvas.height !== h) { ctx.canvas.width = w; ctx.canvas.height = h; } ctx.clearRect(0, 0, w, h); ctx.drawImage(cv, 0, 0); };
  return { tex, draw };
}
