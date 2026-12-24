import bpy,sys,math,os,random
from lay import *
from mathutils import Matrix
KEY=sys.argv[1];JOBS=sys.argv[2:] or ['base'];SC=float(os.environ.get('SC','1'));SMP=int(os.environ.get('SMP','64'))
L=S[KEY];random.seed(3);D=bpy.data
bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene;col=sc.collection
sc.render.engine='CYCLES';sc.cycles.samples=SMP;sc.cycles.use_denoising=True;sc.cycles.max_bounces=6
sc.render.resolution_x=L['px'];sc.render.resolution_y=round(L['px']*L['h']/L['w']);sc.render.resolution_percentage=int(100*SC)
sc.view_settings.view_transform='AgX';sc.view_settings.look='AgX - Medium High Contrast';sc.view_settings.exposure=.75
sc.render.use_persistent_data=True
# ---------- materials
class M:
    def __init__(s,n,c=(.1,.1,.1),r=.5,m=0,**k):
        s.m=D.materials.new(n);s.m.use_nodes=True;s.t=s.m.node_tree;s.b=s.t.nodes['Principled BSDF'];s.b.inputs['Base Color'].default_value=(*c,1);s.b.inputs['Roughness'].default_value=r;s.b.inputs['Metallic'].default_value=m
        for a,v in k.items():s.b.inputs[a.replace('_',' ')].default_value=v
        s.co=s.n('ShaderNodeNewGeometry').outputs['Position']
    def n(s,t,**k):
        x=s.t.nodes.new(t)
        for a,v in k.items():setattr(x,a,v)
        return x
    def l(s,a,b):s.t.links.new(a,b);return s
    def noise(s,sc,d=5,ro=.6,vec=None):
        x=s.n('ShaderNodeTexNoise');x.inputs['Scale'].default_value=sc;x.inputs['Detail'].default_value=d;x.inputs['Roughness'].default_value=ro;s.l(vec or s.co,x.inputs['Vector']);return x.outputs[0]
    def ramp(s,f,*st):
        x=s.n('ShaderNodeValToRGB');e=x.color_ramp.elements
        while len(e)<len(st):e.new(.5)
        for i,(p,c) in enumerate(st):e[i].position=p;e[i].color=(*c,1) if isinstance(c,tuple) else (c,c,c,1)
        s.l(f,x.inputs[0]);return x.outputs[0]
    def mix(s,f,a,b,mode='MIX'):
        x=s.n('ShaderNodeMix',data_type='RGBA',blend_type=mode)
        for i,v in ((0,f),(6,a),(7,b)):
            if hasattr(v,'is_output'):s.l(v,x.inputs[i])
            else:x.inputs[i].default_value=v if i==0 else (*v,1)
        return x.outputs[2]
    def bump(s,h,st,d=.02):
        x=s.n('ShaderNodeBump');x.inputs['Strength'].default_value=st;x.inputs['Distance'].default_value=d;s.l(h,x.inputs['Height']);s.l(x.outputs[0],s.b.inputs['Normal']);return x
    def img(s,f,ox,oy,w,h,nc=True):
        mp=s.n('ShaderNodeMapping');mp.inputs['Location'].default_value=(.5-ox/w,.5-oy/h,0);mp.inputs['Scale'].default_value=(1/w,1/h,1);s.l(s.co,mp.inputs[0])
        i=s.n('ShaderNodeTexImage');i.image=D.images.load(os.path.abspath(f));i.interpolation='Cubic'
        if nc:i.image.colorspace_settings.name='Non-Color'
        s.l(mp.outputs[0],i.inputs[0]);return i.outputs[0]
def edge(m,rad=.05):
    b=m.n('ShaderNodeBevel');b.inputs[0].default_value=rad;g=m.n('ShaderNodeNewGeometry');d=m.n('ShaderNodeVectorMath',operation='DOT_PRODUCT');m.l(b.outputs[0],d.inputs[0]);m.l(g.outputs['True Normal'],d.inputs[1]);return m.ramp(d.outputs['Value'],(.80,1.),(.985,0.))
def metal(n,c,hi,r=.42,brush=True):
    m=M(n,c,r,.82);e=edge(m,.06);w=m.ramp(m.noise(1.3,8,.7),(.38,0.),(.66,1.));gr=m.ramp(m.noise(.45,6,.65),(.25,.92),(.8,1.05))
    a=m.mix(w,c,tuple(x*1.5 for x in c));a=m.mix(1.,a,gr,'MULTIPLY');wr=m.n('ShaderNodeMath',operation='MULTIPLY');m.l(e,wr.inputs[0]);m.l(m.ramp(m.noise(2.2,5),(.35,.25),(.6,1.)),wr.inputs[1]);m.l(m.mix(wr.outputs[0],a,hi),m.b.inputs['Base Color'])
    m.l(m.ramp(m.noise(.8,9,.75),(.3,r-.1),(.7,r+.22)),m.b.inputs['Roughness'])
    if brush:
        mp=m.n('ShaderNodeMapping');mp.inputs['Scale'].default_value=(.35,22,1);m.l(m.co,mp.inputs[0]);m.bump(m.noise(1.6,4,.7,mp.outputs[0]),.34,.016)
    else:m.bump(m.noise(9,6,.7),.18,.015)
    return m.m
BR=metal('bronze',(.235,.196,.150),(.62,.52,.40));DK=metal('dark',(.062,.060,.060),(.34,.31,.28),.46);LID=metal('lid',(.195,.180,.160),(.50,.45,.38),.40)
st=M('stone',r=.33,Specular_IOR_Level=.45);st.l(st.img('tex/stone.png',0,0,100,100,False),st.b.inputs['Base Color']);st.l(st.ramp(st.noise(.5,8,.7),(.3,.24),(.72,.50)),st.b.inputs['Roughness']);st.bump(st.noise(3,9,.7),.10,.02);ST=st.m
gl=M('glass',r=.2,Specular_IOR_Level=.55);gl.l(gl.img(f'tex/{KEY}-c.png',0,0,L['w'],L['h'],False),gl.b.inputs['Base Color']);gl.l(gl.img(f'tex/{KEY}-r.png',0,0,L['w'],L['h']),gl.b.inputs['Roughness']);GL=gl.m
fe=M('felt',(.014,.0135,.0135),.95,Sheen_Weight=.25);fe.bump(fe.noise(26,4,.8),.55,.05);FE=fe.m
BK=M('hole',(.002,.002,.002),.9).m
RB=M('rubber',(.018,.018,.018),.62).m
RD=M('red',(.24,.018,.012),.34,Coat_Weight=.35,Coat_Roughness=.18);RD.l(RD.mix(edge(RD,.12),(.24,.018,.012),(.34,.07,.045)),RD.b.inputs['Base Color']);RD.bump(RD.noise(5,6),.08,.02);RD=RD.m
CL=M('clear',(.75,.78,.78),.06,Transmission_Weight=1.,IOR=1.3).m
LN=M('lens',(.01,.013,.016),.05,Coat_Weight=1.).m
fl=M('floor',(.20,.175,.155),.8);fl.bump(fl.noise(4,8),.2,.03);FL=fl.m
def em(n,c,s):
    m=M(n);m.b.inputs['Base Color'].default_value=(0,0,0,1);m.b.inputs['Emission Color'].default_value=(*c,1);m.b.inputs['Emission Strength'].default_value=s;return m.m
PALE=em('pale',(.72,.90,1.),2.2)
# ---------- shapes
def rr(x,y,w,h,r=.35,n=7):
    p=[]
    for cx,cy,a in((x+w/2-r,y+h/2-r,0),(x-w/2+r,y+h/2-r,90),(x-w/2+r,y-h/2+r,180),(x+w/2-r,y-h/2+r,270)):
        for i in range(n+1):t=math.radians(a+90*i/n);p.append((cx+r*math.cos(t),cy+r*math.sin(t)))
    return p
def ci(x,y,r,n=72,a0=0):return [(x+r*math.cos(math.radians(a0)+2*math.pi*i/n),y+r*math.sin(math.radians(a0)+2*math.pi*i/n)) for i in range(n)]
def poly(x,y,r,n,a0=90):return ci(x,y,r,n,a0)
def sh(outs,z0,z1,mat,bev=.05):
    c=D.curves.new('s','CURVE');c.dimensions='2D';c.fill_mode='BOTH';b=min(bev,(z1-z0)/2*.98);c.extrude=(z1-z0)/2-b;c.bevel_depth=b;c.bevel_resolution=2;c.offset=-b
    for p in outs:
        s=c.splines.new('POLY');s.points.add(len(p)-1)
        for q,(x,y) in zip(s.points,p):q.co=(x,y,0,1)
        s.use_cyclic_u=True
    o=D.objects.new('s',c);o.location.z=(z0+z1)/2;col.objects.link(o);c.materials.append(mat);return o
def screw(x,y,z,r=.22):
    a=random.random()*180;sh([ci(x,y,r,28)],z,z+.07,BR,.03);t=math.radians(a);ux,uy=math.cos(t),math.sin(t);k=r*.72;w=.032
    sh([[(x+ux*k-uy*w,y+uy*k+ux*w),(x-ux*k-uy*w,y-uy*k+ux*w),(x-ux*k+uy*w,y-uy*k-ux*w),(x+ux*k+uy*w,y+uy*k-ux*w)]],z+.068,z+.074,BK,.0005)
HO=[]   # holes in the glass
def well(x,y,w,h,r=.4,d=.7,t=.26,mat=BR,fl_=FE,z=.16):
    HO.append(rr(x,y,w+.1,h+.1,r+.05));sh([rr(x,y,w+2*t,h+2*t,r+t),rr(x,y,w,h,r)],-.02,z,mat,.06);sh([rr(x,y,w+.1,h+.1,r+.05),rr(x,y,w-.06,h-.06,r-.03)],-d,.0,DK,.01);sh([rr(x,y,w+.1,h+.1,r)],-d-.1,-d,fl_,.01)
# ---------- table
x0,x1,yb,yt,R=L['rim'];cx,cy,w,h=(x0+x1)/2,(yb+yt)/2,x1-x0,yt-yb;rw=5.4 if KEY=='L' else 1.9;bot=6.2 if KEY=='L' else 40
def table():
    sh([rr(cx,cy-(bot-rw)/2,w+2*rw,h+rw+bot,R+rw*.75,14),rr(cx,cy,w+.5,h+.5,R+.25,14)],-2.4,.62,ST,.42)
    sh([rr(cx,cy,w+.56,h+.56,R+.28,14),rr(cx,cy,w-.1,h-.1,R-.05,14)],-.3,.34,BR,.08)
    # units
    for x,y in L['units']:
        well(x,y,UW,UH);
        for sx in(-1,1):sh([rr(x+sx*(UW/2-.12),y,.24,2.2,.1)],-.6,.02,DK,.04)
    # legend vault
    x,y=L['leg'];well(x,y,LW,LH,.35,.9,.62,DK,FE,.30)
    for sx in(-1,1):
        for sy in(-1,1):screw(x+sx*(LW/2+.31),y+sy*(LH/2+.31),.29,.17)
    # diskette bank: guide rails and plate
    x,y=L['bank'];HO.append(rr(x,y-1.9,BW-.3,BH+3.7,.3))
    sh([rr(x,y-1.9,BW-.3,BH+3.7,.3)],-.75,-.6,FE,.01)
    sh([rr(x,y-1.9,BW+.3,BH+4.3,.5),rr(x,y-1.9,BW-.35,BH+3.65,.28)],-.75,.14,BR,.06)
    for i in range(6):sh([rr(x+(i-2.5)*SW,y-3.7,.13,3.5,.05)],-.62,-.05,BR,.04)
    # projector
    x,y=L['proj'];gs=[ci(x+a,y+b,1.22,40) for a,b in GIG]+[ci(x-a,y-b,1.22,40) for a,b in GIG];HO.append(ci(x,y,PR-.1))
    sh([ci(x,y,PR,120)]+gs+[ci(x,y,4.35,96)],-.05,.24,DK,.07);sh([ci(x,y,PR+.34,120),ci(x,y,PR-.02,120)],-.1,.32,BR,.08);sh([ci(x,y,PR,64)],-.85,-.75,FE,.01)
    for a,b in GIG:
        for k in(1,-1):sh([ci(x+k*a,y+k*b,1.40,40),ci(x+k*a,y+k*b,1.20,40)],-.75,.30,BR,.04)
    for i in range(4):
        t=math.radians(45*i*2);screw(x+GR*math.cos(t)*1.0 if i%2==0 else x+99,y,.24,.2)
    sh([ci(x,y,4.4,96),ci(x,y,3.5,96)],-.5,.42,BR,.12);sh([ci(x,y,3.52,96),ci(x,y,2.9,96)],-1.,.10,DK,.05);sh([ci(x,y,2.92,96),ci(x,y,2.80,96)],-.9,-.02,PALE,.01);sh([ci(x,y,2.82,96),ci(x,y,1.5,64)],-1.3,-.35,DK,.12)
    sh([ci(x,y,1.55,64)],-1.6,-.5,LN,.45)
    for i in range(36):
        t=2*math.pi*i/36;ux,uy=math.cos(t),math.sin(t);a,b=2.95,3.44;w_=.05;sh([[(x+ux*a-uy*w_,y+uy*a+ux*w_),(x+ux*a+uy*w_,y+uy*a-ux*w_),(x+ux*b+uy*w_,y+uy*b-ux*w_),(x+ux*b-uy*w_,y+uy*b+ux*w_)]],.09,.115,BR,.005)
    # dice tray
    x,y=L['dice'];SH=[(3,1.45,90),(4,1.30,45),(4,1.42,90),(5,1.36,90),(6,1.36,90),(8,1.34,22.5)];hs=[poly(x+((i%2)-.5)*DX,y+(1-i//2)*DY-(.22 if i==0 else 0),r,n,a) for i,(n,r,a) in enumerate(SH)]
    HO.append(rr(x,y,DX*2-.2,DY*3-.2,.4));sh([rr(x,y,DX*2+.2,DY*3+.2,.5)]+hs,-.05,.26,LID,.07);sh([rr(x,y,DX*2,DY*3,.4)],-.8,-.7,FE,.01)
    for p in hs:
        mx=sum(a for a,_ in p)/len(p);my=sum(b for _,b in p)/len(p);sh([[(mx+(a-mx)*1.03,my+(b-my)*1.03) for a,b in p],[(mx+(a-mx)*.985,my+(b-my)*.985) for a,b in p]],-.7,.16,DK,.01)
    for sx in(-1,1):
        for sy in(-1,1):screw(x+sx*(DX-.18),y+sy*(DY*1.5-.18),.25,.14)
    x,y=L['relic'];r=L['rs'];well(x,y,r,r,.6,1.1,.34,BR,FE,.26)
def relic(on):
    x,y=L['relic'];r=L['rs']/8.4*1.18;q=lambda a,b_,w_,h_,c_=.2:rr(x+a*r,y+b_*r,w_*r,h_*r,c_*r)
    TE=metal('teal',(.050,.085,.092),(.34,.42,.42),.36);k=1. if on else .02
    CO=em('core',(1.,.02,.05),1.5*k);CO2=em('core2',(1.,.05,.07),.8*k)
    sh([q(0,0,5.4,6.6,.7),q(0,.9,3.5,3.5,.45)],-1.0,-.35,TE,.09);sh([q(0,.9,3.6,3.6,.4)],-1.05,-.92,BK,.01)
    for i in range(7):sh([q(-1.86+i*.62,-2.85,.34,1.5,.05)],-.42,-.30,BR,.03)
    for a,b_ in((-2.2,2.8),(2.2,2.8),(-2.2,-1.5),(2.2,-1.5)):sh([ci(x+a*r,y+b_*r,.2*r,20)],-.4,-.28,BR,.03)
    rnd=random.Random(5)
    for i in range(11):      # veins in the core: branching thin lines
        a=rnd.random()*6.28;px,py=x,y+.9*r
        for j in range(rnd.randint(5,9)):
            a+=rnd.uniform(-.75,.75);l=rnd.uniform(.16,.30)*r;nx,ny=px+l*math.cos(a),py+l*math.sin(a)
            if abs(nx-x)>1.62*r or abs(ny-y-.9*r)>1.62*r:break
            w_=.028*r*(1.5-j*.13);ux,uy=-math.sin(a)*w_,math.cos(a)*w_;sh([[(px+ux,py+uy),(px-ux,py-uy),(nx-ux,ny-uy),(nx+ux,ny+uy)]],-.92+j*.03,-.86+j*.03,CO,.002);px,py=nx,ny
    sh([ci(x,y+.9*r,.26*r,32)],-.95,-.72,CO,.08)
    for s in(-1,1):
        for i in range(3):sh([q(s*(2.05+i*.2),.9,.045,2.8-i*.7,.02)],-.36,-.335,CO2,.002)
    sh([rr(x,y,L['rs']+.05,L['rs']+.05,.6)],-.02,.10,CL,.03)
def plate():
    x,y=L['bank'];lat=[rr(x+(i-2)*SW,y-.55,3.1,.42,.12) for i in range(5)]
    sh([rr(x,y,BW,BH,.42)]+lat,-.03,.42,LID,.09);sh([rr(x,y-.55,BW-1,1.2,.1)],-.3,-.2,BK,.01)
    for i in range(5):
        bx=x+(i-2)*SW;sh([rr(bx,y+.75,1.5,.62,.14)],.30,.60,BR,.09);sh([ci(bx+1.35,y+.75,.13,20)],.41,.44,BK,.01)
    for sx in(-1,1):
        for sy in(-1,1):screw(x+sx*(BW/2-.42),y+sy*(BH/2-.42),.41)
    sh([rr(x,y+1.62,BW-3.2,.09,.04)],.40,.425,BK,.005)
def lid(kn=True):
    x,y=L['leg']
    for s in(1,-1):
        sh([rr(x,y+s*(LH/4+.02),LW-.10,LH/2-.08,.16)],-.12,.16,LID,.09)
        for i in range(3):sh([rr(x,y+s*(2.7+i*.62),LW-2.2,.16,.07)],.14,.165,BK,.005)
    if not kn:return
    sh([ci(x,y,1.18,48)],.05,.34,BR,.10);sh([ci(x,y,.80,48)],.3,.42,DK,.05);sh([rr(x,y,1.02,.20,.07)],.41,.43,BK,.005)
def base_end(hole=None):
    x,y=L['end'];HO.append(rr(x,y,EW-.3,EH-.3,.6));o=[rr(x,y,EW,EH,.8)]
    if hole:o.append(hole)
    sh(o,-.1,.34,LID,.10);sh([rr(x,y,EW+.44,EH+.44,1.),rr(x,y,EW-.04,EH-.04,.78)],-.1,.24,BR,.07)
    sh([rr(x,y,EW-.4,EH-.4,.6)],-2.,-1.9,BK,.01)
    for sx in(-1,1):
        for sy in(-1,1):screw(x+sx*(EW/2-.62),y+sy*(EH/2-.62),.33)
def end(k):
    x,y=L['end']
    if k=='palm':
        base_end(rr(x,y,7.6,9.6,.5));g=M('scan',(.012,.013,.016),.16,Specular_IOR_Level=.6);h=g.img('tex/hand.png',x,y-.1,7.2,8.8);g.l(g.mix(h,(.012,.013,.016),(.20,.21,.21)),g.b.inputs['Base Color']);g.l(g.ramp(g.noise(1.1,7,.7),(.35,.10),(.7,.42)),g.b.inputs['Roughness']);sh([rr(x,y,7.66,9.66,.5)],-.3,.20,g.m,.04)
        sh([rr(x,y,7.95,9.95,.65),rr(x,y,7.6,9.6,.48)],.2,.42,DK,.05)
    if k[:3]=='btn':
        op,pr=k!='btn0',k=='btn2';base_end(rr(x,y-.7,6.9,6.9,.6));sh([rr(x,y-.7,6.9,6.9,.6),rr(x,y-.7,6.2,6.2,.45)],-1.6,.30,DK,.05);z=-.25 if pr else .75;sh([rr(x,y-.7,6.0,6.0,.7)],z-1.4,z,RD,.28);sh([rr(x,y-.7,6.3,6.3,.4)],-1.8,-1.6,BK,.01)
        sh([rr(x,y+3.75,7.,.8,.3)],.3,1.0,BR,.2);
        if not op:
            sh([rr(x,y-.75,7.5,8.1,.7)],1.45,1.62,CL,.07);sh([rr(x,y-.75,7.5,8.1,.7),rr(x,y-.75,6.9,7.5,.5)],.34,1.6,CL,.05)
        else:sh([rr(x,y+4.55,7.5,.55,.2)],.4,4.6,CL,.06)
    if k[:3]=='lev':
        q=0 if k=='levn' else float(k[3:]);base_end(rr(x,y,2.3,8.6,1.1));sh([rr(x,y,3.3,9.6,1.6),rr(x,y,2.3,8.6,1.1)],.30,.52,BR,.09);ky=y+2.9-5.8*q
        for i in range(5):sh([rr(x+2.9,y+2.9-1.45*i,1.2 if i in(0,4) else .7,.12,.05),],.33,.355,BK,.005)
        if k=='levn':return
        sh([rr(x,(ky+y)/2,.95,abs(ky-y)+1.1,.45)],-.5,1.2,DK,.25);sh([rr(x,ky,3.9,2.1,1.0)],1.1,2.7,RB,.7);sh([rr(x,ky,2.6,.10,.05),],2.68,2.72,BK,.005)
    if k=='key':
        base_end(rr(x,y-2.1,5.5,6.8,.35));sh([rr(x,y-2.1,5.6,6.9,.35)],-.75,-.6,FE,.01);sh([rr(x,y-2.1,5.6,6.9,.35),rr(x,y-2.1,5.5,6.8,.33)],-.75,.2,DK,.01);sh([rr(x,y+3.1,7.4,3.6,.4)],.30,.80,BR,.14);sh([rr(x,y+3.1,3.2,.5,.2)],.78,.82,BK,.01);sh([ci(x+2.6,y+3.1,.16,20)],.79,.83,BK,.01)
def glass():sh([rr(cx,cy,w,h,R,14)]+HO,-.5,0,GL,.03)
# ---------- light, camera
def area(x,y,z,sx,sy,p,c,tx=0,ty=0):
    l=D.lights.new('a','AREA');l.shape='RECTANGLE';l.size=sx;l.size_y=sy;l.energy=p;l.color=c;o=D.objects.new('a',l);o.location=(x,y,z);v=Matrix.Translation((0,0,0));from mathutils import Vector
    o.rotation_euler=(Vector((tx,ty,0))-Vector((x,y,z))).to_track_quat('-Z','Y').to_euler();col.objects.link(o)
def setup():
    b=D.meshes.new('f');b.from_pydata([(-200,-200,-2.4),(200,-200,-2.4),(200,200,-2.4),(-200,200,-2.4)],[],[(0,1,2,3)]);b.materials.append(FL);col.objects.link(D.objects.new('f',b))
    lx,ly=L['lamp'];area(lx-26,ly+34,70,26,40,52000,(1,.86,.68),0,0);area(70,-10,90,60,60,13000,(.72,.84,1.),0,0);area(lx*.35-8,30,190,16,7,9000,(1,.92,.80),0,4);area(0,-80,60,120,14,7000,(1,.9,.8),0,-5)
    wd=D.worlds.new('w');sc.world=wd;wd.use_nodes=True;wd.node_tree.nodes['Background'].inputs[0].default_value=(.045,.05,.06,1)
    c=D.cameras.new('c');o=D.objects.new('c',c);H=210;o.location=(0,0,H);c.sensor_fit='HORIZONTAL';c.sensor_width=36;c.lens=36*H/L['w'];c.clip_end=600;col.objects.link(o);sc.camera=o
def wipe():
    for o in list(col.objects):D.objects.remove(o)
    HO.clear()
def region(x,y,w,h):
    r=sc.render;r.use_border=True;r.use_crop_to_border=True;f=lambda v,t:v/t+.5;r.border_min_x=f(x-w/2,L['w']);r.border_max_x=f(x+w/2,L['w']);r.border_min_y=f(y-h/2,L['h']);r.border_max_y=f(y+h/2,L['h'])
def go(name,ek,bank,ld,reg=None,ro=1):
    wipe();table()
    relic(ro)
    if bank:plate()
    if ld:lid(ld!=2)
    end(ek);glass();setup()
    if reg:region(*reg)
    else:sc.render.use_border=False
    sc.render.filepath=os.path.abspath(f'out/{KEY}-{name}.png');bpy.ops.render.render(write_still=True)
EB=(*L['end'],EW+1.6,EH+2.2);RB_=(*L['relic'],L['rs']+.9,L['rs']+.9);VB=(*L['leg'],LW+.1,LH+.1);BB=(L['bank'][0],L['bank'][1],BW+.1,BH+.1)
for j in JOBS:
    if j=='base':go('base','palm',False,False)
    if j=='full':go('full','palm',True,True)
    if j=='bits':
        go('bank','palm',True,False,(L['bank'][0],L['bank'][1]-.4,BW+1.2,BH+1.8));go('lid','palm',False,True,(L['leg'][0],L['leg'][1],LW+1.6,LH+1.6))
    if j=='more':go('lidn','palm',False,2,(L['leg'][0],L['leg'][1],LW+1.6,LH+1.6));go('e-levn','levn',False,False,EB)
    if j=='relic':go('relic0','palm',False,False,RB_,0)
    if j=='ends':
        for k in('palm','btn0','btn1','btn2','lev0','lev.5','lev1','key'):go('e-'+k,k,False,False,EB)
    if j[:2]=='e:':go('e-'+j[2:],j[2:],False,False,EB)
