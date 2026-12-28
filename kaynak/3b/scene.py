import bpy,sys,os,math,json,numpy as np,time,tempfile
HERE=os.path.dirname(os.path.abspath(__file__));SKINMAP=os.path.join(tempfile.gettempdir(),f'myola_ten_{os.getpid()}.png')
from mathutils import Vector,Matrix
from mathutils.bvhtree import BVHTree
from body import Body,rot
B=Body()
def lin(h):
    h=h.lstrip('#');c=[int(h[i:i+2],16)/255 for i in(0,2,4)];return tuple(x/12.92 if x<=.04045 else((x+.055)/1.055)**2.4 for x in c)+(1,)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene;COL=bpy.context.collection
def link(o):COL.objects.link(o);return o
# ---------- malzemeler
def mat(name,color=(.8,.8,.8,1),rough=.5,metal=0,**k):
    m=bpy.data.materials.new(name);m.use_nodes=True;p=m.node_tree.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value=color;p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=metal
    for a,b in k.items():p.inputs[a.replace('_',' ')].default_value=b
    return m,m.node_tree,p
def bump(nt,p,src,strength,dist,prev=None):
    b=nt.nodes.new('ShaderNodeBump');b.inputs['Strength'].default_value=strength;b.inputs['Distance'].default_value=dist
    nt.links.new(src,b.inputs['Height'])
    if prev:nt.links.new(prev,b.inputs['Normal'])
    nt.links.new(b.outputs[0],p.inputs['Normal']);return b.outputs[0]
def noise(nt,vec,scale,detail=3,rough=.5):
    n=nt.nodes.new('ShaderNodeTexNoise');n.inputs['Scale'].default_value=scale;n.inputs['Detail'].default_value=detail;n.inputs['Roughness'].default_value=rough
    if vec:nt.links.new(vec,n.inputs['Vector'])
    return n.outputs[0]
def objco(nt):return nt.nodes.new('ShaderNodeTexCoord').outputs['Object']
def ramp(nt,src,stops):
    r=nt.nodes.new('ShaderNodeValToRGB');e=r.color_ramp.elements
    while len(e)<len(stops):e.new(.5)
    for x,(q,c) in zip(e,stops):x.position=q;x.color=c
    nt.links.new(src,r.inputs[0]);return r.outputs[0]
def mix(nt,f,a,b,mode='MIX'):
    m=nt.nodes.new('ShaderNodeMix');m.data_type='RGBA';m.blend_type=mode
    if isinstance(f,(int,float)):m.inputs[0].default_value=f
    else:nt.links.new(f,m.inputs[0])
    for i,v in((6,a),(7,b)):
        if isinstance(v,tuple):m.inputs[i].default_value=v
        else:nt.links.new(v,m.inputs[i])
    return m.outputs[2]
# ten: yapışık dokular için dinlenme konumu ("rest") kullanılır
skin,nt,p=mat('skin',rough=.46)
at=nt.nodes.new('ShaderNodeAttribute');at.attribute_name='rest';R=at.outputs['Vector']
img=nt.nodes.new('ShaderNodeTexImage');sep=nt.nodes.new('ShaderNodeSeparateColor');nt.links.new(img.outputs[0],sep.inputs[0])
red,vein,nail=sep.outputs[0],sep.outputs[1],sep.outputs[2]
base=ramp(nt,noise(nt,R,26,5,.62),[(.28,lin('#bd8263')),(.52,lin('#cc9474')),(.75,lin('#d6a284'))])
base=mix(nt,ramp(nt,noise(nt,R,95,3,.6),[(.45,(0,0,0,1)),(.75,(.5,.5,.5,1))]),base,lin('#b8735a'))
fre=ramp(nt,noise(nt,R,420,2,.5),[(.66,(0,0,0,1)),(.74,(.5,.5,.5,1))]);base=mix(nt,fre,base,lin('#8f5a3f'))
def scale(nt,s,k):
    m=nt.nodes.new('ShaderNodeMath');m.operation='MULTIPLY';nt.links.new(s,m.inputs[0]);m.inputs[1].default_value=k;return m.outputs[0]
base=mix(nt,scale(nt,red,.55),base,lin('#c0634f'));base=mix(nt,scale(nt,vein,.32),base,lin('#7f7f78'));base=mix(nt,scale(nt,nail,.5),base,lin('#a5604a'))
nt.links.new(base,p.inputs['Base Color'])
p.inputs['Subsurface Weight'].default_value=.55;p.inputs['Subsurface Radius'].default_value=(1,.36,.18);p.inputs['Subsurface Scale'].default_value=.0055
p.inputs['Specular IOR Level'].default_value=.42
rr=nt.nodes.new('ShaderNodeMapRange');nt.links.new(noise(nt,R,60,4),rr.inputs[0]);rr.inputs[3].default_value=.36;rr.inputs[4].default_value=.6
rn=nt.nodes.new('ShaderNodeMix');nt.links.new(nail,rn.inputs[0]);nt.links.new(rr.outputs[0],rn.inputs[2]);rn.inputs[3].default_value=.6;nt.links.new(rn.outputs[0],p.inputs['Roughness'])
vo=nt.nodes.new('ShaderNodeTexVoronoi');vo.feature='DISTANCE_TO_EDGE';vo.inputs['Scale'].default_value=850;nt.links.new(R,vo.inputs['Vector'])
b=bump(nt,p,vein,.55,.0014);b=bump(nt,p,scale(nt,nail,-1),.7,.0009,b);b=bump(nt,p,noise(nt,R,130,5,.6),.32,.0011,b);b=bump(nt,p,vo.outputs[0],.38,.0009,b)
# kumaş
def cloth(name,c1,c2,sc_,rough=.95,bumpd=.0004,sheen=.3):
    m,nt,p=mat(name,rough=rough);O=objco(nt)
    w=[]
    for a in(0,1,2):
        t=nt.nodes.new('ShaderNodeTexWave');t.wave_type='BANDS';t.bands_direction='XYZ'[a];t.inputs['Scale'].default_value=sc_;t.inputs['Distortion'].default_value=.6;t.inputs['Detail Scale'].default_value=3
        nt.links.new(O,t.inputs['Vector']);w.append(t.outputs[1])
    a=nt.nodes.new('ShaderNodeMath');a.operation='ADD';nt.links.new(w[1],a.inputs[0]);nt.links.new(w[2],a.inputs[1])
    n=noise(nt,O,180,4,.7)
    nt.links.new(mix(nt,ramp(nt,n,[(.35,(0,0,0,1)),(.7,(1,1,1,1))]),c1,c2),p.inputs['Base Color'])
    b=bump(nt,p,a.outputs[0],.5,bumpd);bump(nt,p,n,.25,bumpd*2,b)
    p.inputs['Sheen Weight'].default_value=sheen;return m
shirtM=cloth('shirt',lin('#e9e7e4'),lin('#d9d6d3'),420,sheen=.25)
pantM=cloth('pant',lin('#2a2730'),lin('#35313c'),520,.9,.0004)
webM=cloth('web',lin('#1d1b20'),lin('#2b2830'),260,.85,.0006)
blueM=cloth('blue',lin('#1746d1'),lin('#1038ad'),260,.8,.0006)
foamM=cloth('foam',lin('#3a383f'),lin('#4a4750'),500,1,.0003)
shellclothM=cloth('sling',lin('#2a3550'),lin('#35415f'),300,.95,.0005)
def poly(name,c,rough,grain=.12):
    m,nt,p=mat(name,c,rough);bump(nt,p,noise(nt,objco(nt),2600,2),grain,.0003);return m
shellM=poly('shell',lin('#26242a'),.42);whiteM=poly('white',lin('#eceae7'),.38,.08);darkM=poly('dark',lin('#17161a'),.3)
alu,nt,p=mat('alu',lin('#c9ccd0'),.27,1);O=objco(nt);mp=nt.nodes.new('ShaderNodeMapping');mp.inputs['Scale'].default_value=(1,40,1.5);nt.links.new(O,mp.inputs[0])
bump(nt,p,noise(nt,mp.outputs[0],300,3),.12,.0003)
blueP=poly('bluep',lin('#1746d1'),.38,.08);blueD=poly('blued',lin('#0d2f94'),.5);cordM=cloth('kordon',lin('#1746d1'),lin('#2f62f0'),900,.6,.0003)
sigM=poly('sinyal',lin('#ee7f92'),.42,.05)
steel=mat('steel',lin('#aeb1b5'),.2,1)[0];blackA=mat('blk',lin('#101012'),.45)[0];elecM=poly('elec',lin('#f0eeea'),.7)
led,nt,p=mat('led',lin('#1746d1'),.3);p.inputs['Emission Color'].default_value=lin('#4a7bff');p.inputs['Emission Strength'].default_value=6
hairM=mat('hair',lin('#4a2f20'),.5)[0]
# ---------- ten geometrisi
body=[(f,u) for f,u,g in zip(B.F,B.FU,B.G) if g=='body']
wsum=lambda sel:sum((np.bincount([x[0] for x in w],[x[1] for x in w],len(B.V)) for n,w in B.W.items() if w and sel(n)),np.zeros(len(B.V)))
armN=('upperarm','lowerarm','wrist','finger','metacarpal')
wR=wsum(lambda n:n.endswith('.R') and any(a in n for a in armN));wL=wsum(lambda n:n.endswith('.L') and any(a in n for a in armN))
headz=B.H['neck01'][2]+.05
FA=[(f,u) for f,u in body if max(B.V[i][2] for i in f)<headz and min(wL[i] for i in f)<.5 and min(B.V[i][2] for i in f)>.05-.0]
FA=[(f,u) for f,u in FA if min(wR[i] for i in f)>.02 or min(B.V[i][2] for i in f)>.40]
used=sorted({i for f,_ in FA for i in f});mp_={v:i for i,v in enumerate(used)}
me=bpy.data.meshes.new('skin');me.from_pydata(B.V[used].tolist(),[],[[mp_[i] for i in f] for f,_ in FA])
uvl=me.uv_layers.new(name='UVMap');k=0
for (f,u) in FA:
    for j in u:uvl.data[k].uv=B.UV[j];k+=1
a=me.attributes.new('rest','FLOAT_VECTOR','POINT');a.data.foreach_set('vector',B.V[used].ravel())
me.polygons.foreach_set('use_smooth',[True]*len(me.polygons));me.materials.append(skin)
SK=link(bpy.data.objects.new('skin',me));cs=SK.modifiers.new('cs','CORRECTIVE_SMOOTH') if 0 else None
ss=SK.modifiers.new('ss','SUBSURF');ss.levels=2;ss.render_levels=3
def dg():return bpy.context.evaluated_depsgraph_get()
def evalmesh(o):
    e=o.evaluated_get(dg());m=e.data;V=np.empty(len(m.vertices)*3);m.vertices.foreach_get('co',V);return V.reshape(-1,3),[tuple(p.vertices) for p in m.polygons],m
def setpose(th):
    V=B.skin(th)[used];me.vertices.foreach_set('co',V.ravel());me.update()
# kol koordinatı (s, phi) yardımcıları, 90 derecede kurulur
setpose(30);Vs,Fs,_=evalmesh(SK);BV30=BVHTree.FromPolygons(Vs.tolist(),Fs)   # üst kol ölçüleri: ön kol yolda değilken
setpose(90);Vs,Fs,_=evalmesh(SK);BV=BVHTree.FromPolygons(Vs.tolist(),Fs)
E_=B.E.copy();S_=B.S.copy();W_=B.Wr.copy()
class Limb:
    def __init__(s,P0,P1,front,bv):
        s.bv=bv;s.P0,s.P1=P0,P1;s.L=np.linalg.norm(P1-P0);s.d=(P1-P0)/s.L;l=np.array([-1.,0,0]);l-=s.d*(l@s.d);s.l=l/np.linalg.norm(l)
        f=np.cross(s.d,s.l);s.f=f if f@front>0 else -f;s.cache={}
    def dirv(s,phi):return math.cos(phi)*s.l+math.sin(phi)*s.f
    def rad(s,t,phi):
        o=s.P0+s.d*t*s.L;h=s.bv.ray_cast(Vector(o),Vector(s.dirv(phi)),.09);return h[3] if h[0] else np.nan
    def prof(s,t,n=96):
        q=round(t,4)
        if q not in s.cache:
            r=np.array([s.rad(t,2*math.pi*i/n) for i in range(n)]);bad=np.isnan(r)|(r>np.nanmedian(r)*1.45)
            idx=np.arange(n);r[bad]=np.interp(idx[bad],idx[~bad],r[~bad],period=n)
            for _ in range(3):r=(np.roll(r,1)+2*r+np.roll(r,-1))/4
            s.cache[q]=r
        return s.cache[q]
    def pt(s,t,phi,off):
        r=s.prof(t);x=(phi/(2*math.pi)*len(r))%len(r);i=int(x);rr=r[i]*(1-x+i)+r[(i+1)%len(r)]*(x-i);return s.P0+s.d*t*s.L+s.dirv(phi)*(rr+off)
U=Limb(S_,E_,np.array([0,-1,0]),BV30);A=Limb(E_,W_,np.array([0,0,1]),BV)
FORE=[]   # ön kolla dönen parçalar
def add(name,V,F,m,smooth=True,parent=None,bevel=0,solid=0,sub=0,seg=3):
    x=bpy.data.meshes.new(name);x.from_pydata([tuple(v) for v in V],[],F);x.validate();x.update();x.materials.append(m)
    if smooth:x.polygons.foreach_set('use_smooth',[True]*len(x.polygons))
    o=link(bpy.data.objects.new(name,x))
    if solid:q=o.modifiers.new('so','SOLIDIFY');q.thickness=solid;q.offset=1
    if bevel:q=o.modifiers.new('be','BEVEL');q.width=bevel;q.segments=seg;q.limit_method='ANGLE';q.angle_limit=math.radians(40)
    if sub:q=o.modifiers.new('su','SUBSURF');q.levels=q.render_levels=sub
    if bevel or solid:o.modifiers.new('wn','WEIGHTED_NORMAL').keep_sharp=True
    if parent=='fore':FORE.append(o)
    return o
def band(lb,s0,s1,off,th,m,par=None,phi=None,ns=10,nph=120,corner=0,name='band',bv=.0007,prox=None):
    V=[];F=[];full=phi is None
    for i in range(ns+1):
        u=i/ns;t=s0+(s1-s0)*u
        for j in range(nph if full else nph+1):
            if full:ph=2*math.pi*j/nph
            else:
                a,b=phi;c=1
                if corner:
                    e=min(u,1-u)*(s1-s0)*lb.L/corner
                    if e<1:c=1-(1-math.sqrt(1-(1-e)**2))*corner/(lb.prof(t)[0]*(b-a)/2)
                ph=(a+b)/2+(b-a)/2*c*(2*j/nph-1)
            V.append(lb.pt(t,ph,off))
    n=nph if full else nph+1
    for i in range(ns):
        for j in range(nph):
            q=(i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j);F.append(q)
    c=lb.P0+lb.d*lb.L*s0;v=[np.array(V[x]) for x in F[0]];nn=np.cross(v[1]-v[0],v[2]-v[0])
    if nn@(v[0]-c)<0:F=[f[::-1] for f in F]
    o=add(name,V,F,m,parent=par,solid=th,bevel=bv);R_=float(np.mean(lb.prof((s0+s1)/2)));duz(o,[((2*math.pi*(k%n)/nph if full else phi[0]+(phi[1]-phi[0])*(k%n)/nph)*R_*1000,(s0+(s1-s0)*(k//n)/ns)*lb.L*1000,2*math.pi*R_*1000 if full else 0) for k in range(len(V))]);return o
def duz(o,P):   # dokuma yönündeki düz koordinat (mm); z: kapalı halkanın çevresi
    a=o.data.attributes.new('duz','FLOAT_VECTOR','POINT');a.data.foreach_set('vector',np.array(P,float).ravel())
def frame(o,origin,x,y,z):o.matrix_world=Matrix([[x[i],y[i],z[i],origin[i]] for i in range(3)]+[[0,0,0,1]])
def rbox(w,h,d,r,m,name='box',bev=.003,par=None):
    # yuvarlatılmış köşeli kutu: xy düzleminde w*h, z yönünde d
    V=[];n=10
    for cx,cy,a0 in((w/2-r,h/2-r,0),(-w/2+r,h/2-r,90),(-w/2+r,-h/2+r,180),(w/2-r,-h/2+r,270)):
        for i in range(n+1):a=math.radians(a0+90*i/n);V.append((cx+r*math.cos(a),cy+r*math.sin(a),0))
    k=len(V);V+=[(x,y,d) for x,y,_ in V];F=[tuple(range(k))[::-1],tuple(range(k,2*k))]+[(i,(i+1)%k,(i+1)%k+k,i+k) for i in range(k)]
    return add(name,V,F,m,bevel=bev,parent=par,seg=5)
def cyl(r,d,m,name='cyl',bev=.0006,n=72,par=None):
    V=[(r*math.cos(2*math.pi*i/n),r*math.sin(2*math.pi*i/n),z) for z in(0,d) for i in range(n)]
    return add(name,V,[tuple(range(n))[::-1],tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)],m,bevel=bev,parent=par)
def tube(P,r,m,par=None,res=24):
    c=bpy.data.curves.new('t','CURVE');c.dimensions='3D';c.bevel_depth=r;c.bevel_resolution=6;c.resolution_u=res;s=c.splines.new('NURBS');s.points.add(len(P)-1)
    for q,pp in zip(s.points,P):q.co=(*pp,1)
    s.use_endpoint_u=True;s.order_u=min(4,len(P));c.materials.append(m);o=link(bpy.data.objects.new('t',c))
    if par=='fore':FORE.append(o)
    return o
r75=math.radians
# üst kol
band(U,.445,.865,.0004,.0022,foamM,phi=(-r75(98),r75(80)),corner=.018,name='liner')
band(U,.46,.85,.0028,.003,shellM,phi=(-r75(90),r75(72)),corner=.016,ns=24,name='shell',bv=.0011)
for a,b in((.50,.605),(.735,.83)):
    band(U,a,b,.0060,.0017,webM,name='strap');band(U,(a*.62+b*.38),(a*.38+b*.62),.0078,.0004,blueM,name='stripe',bv=.0001)
# mafsal düzlemi
lat=np.array([-1.,0,0]);HX=E_[0]-max(U.rad(.97,0),A.rad(.05,0),A.rad(.12,0),0.03)-.007
zU=-U.d+0;zU/=np.linalg.norm(zU)
yU=zU-lat*(zU@lat);yU/=np.linalg.norm(yU);xU=np.cross(yU,lat)
C=np.array([HX,E_[1],E_[2]])
def onU(s,extra):   # hinge düzleminde, üst kol ekseni boyunca nokta
    q=S_+U.d*s*U.L;return np.array([extra,q[1],q[2]])
hx=U.pt(.665,0,0)[0]-.0085
# gövde kutusu
cen=onU(.655,hx)
h=rbox(.050,.092,.011,.012,whiteM,'house',.0016);frame(h,cen,xU,yU,lat)
h=rbox(.050,.092,.0095,.012,whiteM,'house2',.0035);frame(h,cen+lat*.0116,xU,yU,lat)
h=rbox(.0488,.0908,.0008,.0115,darkM,'seam',.0001);frame(h,cen+lat*.0109,xU,yU,lat)
h=rbox(.056,.098,.004,.014,shellM,'cradle',.001);frame(h,cen-lat*.0035,xU,yU,lat)
top=cen+lat*.0211
h=rbox(.030,.040,.0006,.005,darkM,'panel',.0002);frame(h,top+yU*.016,xU,yU,lat)
for i in range(3):
    h=cyl(.00115,.0005,led if i==0 else steel,'led',.0001,24);frame(h,top+yU*.028+xU*(-.008+.008*i)+lat*.0005,xU,yU,lat)
for i,(w,y) in enumerate(((.018,.018),(.013,.013),(.016,.008))):
    h=rbox(w,.0018,.0002,.0008,elecM if i else blueM,'bar',.00005);frame(h,top+yU*y+xU*(-.0095+w/2)+lat*.0006,xU,yU,lat)
tx=bpy.data.curves.new('tx','FONT');tx.body='Myola';tx.size=.0098;tx.extrude=.0001;tx.align_x='CENTER';tx.materials.append(shellM)
o=link(bpy.data.objects.new('tx',tx));frame(o,top-yU*.020+lat*.0001,xU,yU,lat)
def screw(P,par=None,x=xU,y=yU,r=.0024):
    h=cyl(r,.0011,steel,'scr',.0003,32,par);frame(h,P,x,y,lat);h=cyl(r*.5,.0002,blackA,'hex',.00002,6,par);frame(h,P+lat*.0011,x,y,lat)
for a in(-1,1):
    for b_ in(-1,1):screw(top+xU*a*.0195+yU*b_*.0405-lat*.0006)
# ön kol
fy=A.d-lat*(A.d@lat);fy/=np.linalg.norm(fy)
def onA(s,extra):q=E_+A.d*s*A.L;return np.array([extra,q[1],q[2]])
band(A,.27,.80,.0004,.0022,foamM,'fore',phi=(-r75(93),r75(80)),corner=.016,name='fl')
band(A,.285,.785,.0028,.003,shellM,'fore',phi=(-r75(80),r75(72)),corner=.015,ns=24,name='fs',bv=.0011)
for a,b in((.335,.44),(.655,.75)):
    band(A,a,b,.0060,.0017,webM,'fore',name='strap');band(A,(a*.62+b*.38),(a*.38+b*.62),.0078,.0004,blueM,'fore',name='stripe',bv=.0001)
# kuvvet hattı: solenoid -> kordon -> yönlendirici makara -> ön koldaki mandal. Dirsekte menteşe yok.
XC=min(hx-.0100,E_[0]-max(A.rad(s_,0) for s_ in(.05,.1,.15,.2,.25,.3,.38,.44))-.0125)   # kordonun düzlemi (x)
def plane(f,u,x=None):return np.array([XC if x is None else x,E_[1],E_[2]])+xU*f+yU*u   # dirsek eksenine göre öne f, yukarı u
RP=.0110;PC=(.0470,.0400);SF=PC[0]-RP
def rod(P,Q,r,m,name='rod',bev=.0006,par=None):
    d=Q-P;L=np.linalg.norm(d);z=d/L;x=np.cross(z,lat);x/=np.linalg.norm(x);o=cyl(r,L,m,name,bev,64,par);frame(o,P,x,np.cross(z,x),z);return o
rod(plane(SF,.0740),plane(SF,.1310),.0098,alu,'sol',.0012)
rod(plane(SF,.0715),plane(SF,.0775),.0106,shellM,'solk',.0012);rod(plane(SF,.1275),plane(SF,.1335),.0106,shellM,'solk',.0014)
rod(plane(SF,.0600),plane(SF,.0730),.0026,steel,'mil',.0004)
rod(plane(SF,.0555),plane(SF,.0635),.0036,shellM,'uc',.0008)
for u_ in(.086,.119):   # solenoidi kutuya bağlayan kelepçeler
    rod(plane(SF,u_-.004),plane(SF,u_+.004),.0112,shellM,'kel',.0008)
    h=rbox(.020,.008,.007,.001,shellM,'kelb',.0008);frame(h,plane(SF-.014,u_,XC+.0035),xU,yU,lat)
# makara ve gövdesi
def plate(P,Q,w,d,m,x0):
    a,b=plane(*P,x=x0),plane(*Q,x=x0);v=b-a;L=np.linalg.norm(v);y=v/L;x=np.cross(y,lat);o=rbox(w,L+w,d,w/2-.0002,m,'braket',.0008);frame(o,(a+b)/2,x,y,lat)
plate((.010,.064),PC,.0165,.0034,shellM,XC+.0088)
WH=[]
def disc(r,d,m,off,name,at=(0,0),bev=.0005,n=72):
    o=cyl(r,d,m,name,bev,n);frame(o,plane(*PC)+lat*off+xU*at[0]+yU*at[1],xU,yU,lat);WH.append(o)
disc(RP+.0032,.0014,alu,-.0032,'fl1');disc(RP-.0006,.0046,alu,-.0022,'gobek');disc(RP+.0032,.0014,alu,.0018,'fl2')
for k in range(5):
    a=2*math.pi*k/5;disc(.0021,.0004,blackA,.0030,'delik',(.0076*math.cos(a),.0076*math.sin(a)),.00005,28)
h=cyl(.0040,.0024,steel,'aks',.0005,40);frame(h,plane(*PC)+lat*.0031,xU,yU,lat);h=cyl(.0021,.0003,blackA,'aksd',.00003,6);frame(h,plane(*PC)+lat*.0054,xU,yU,lat)
# ön koldaki ayırma mandalı
fx=np.cross(fy,lat)
if fx[2]<0:fx=-fx
LS=.545;kx=min(A.pt(LS+q,0,.0055)[0] for q in(-.08,0,.08))
def onL(a,b,x):return np.array([x,*(E_+A.d*LS*A.L)[1:]])+fy*a+fx*b
h=rbox(.0270,.0500,.0050,.0075,whiteM,'mandal',.0014,'fore');frame(h,onL(0,.004,kx+.0008),np.cross(fy,lat),fy,lat)
h=rbox(.0150,.0270,.0030,.0045,blueP,'kol',.0010,'fore');frame(h,onL(.0085,.004,kx-.0040),np.cross(fy,lat),fy,lat)
for q in range(3):h=rbox(.0090,.0012,.0004,.0005,blueD,'tirtik',.0001,'fore');frame(h,onL(.0120+.0032*q,.004,kx-.0070),np.cross(fy,lat),fy,lat)
AN0=onL(-.0165,.004,XC);dp=kx-.0040-(XC-.0030)
h=cyl(.0034,max(dp,.004)+.001,steel,'pim',.0005,40,'fore');frame(h,np.array([kx-.0035,AN0[1],AN0[2]]),fx,fy,lat)
h=cyl(.0052,.0012,steel,'pimb',.0004,40,'fore');frame(h,AN0+lat*.0030,fx,fy,lat)
# kordon her karede yeniden kurulur
def curve(r,m,name):
    c=bpy.data.curves.new(name,'CURVE');c.dimensions='3D';c.bevel_depth=r;c.bevel_resolution=6;c.use_fill_caps=True;c.materials.append(m);c.splines.new('POLY');return link(bpy.data.objects.new(name,c))
def setcurve(o,P):
    c=o.data;c.splines.clear();s=c.splines.new('POLY');s.points.add(len(P)-1)
    for q,p_ in zip(s.points,P):q.co=(*p_,1)
KOR=curve(.00135,cordM,'kordon');YUK=curve(.0028,steel,'yuksuk')
def flat(P):d=P-plane(0,0);return np.array([d@xU,d@yU])
def cable(AN):
    a=flat(AN);c=np.array(PC);v=a-c;D=np.linalg.norm(v);g=math.acos(min(1,RP/D));b=math.atan2(v[1],v[0])
    # kordon makaraya arkadan iner, altından dolanıp ön kola çıkar
    t1=b-g
    while t1<-math.pi:t1+=2*math.pi
    if t1>math.pi/2:t1-=2*math.pi
    arc=np.linspace(-math.pi,t1,40);P=[plane(SF,.058),plane(SF,PC[1]+.002)]+[plane(c[0]+RP*math.cos(q),c[1]+RP*math.sin(q)) for q in arc]
    T=P[-1];d=AN-T;Ln=np.linalg.norm(d);d/=Ln;P+=[T+d*(Ln*k/12) for k in range(1,13)]
    setcurve(KOR,P);setcurve(YUK,[AN-d*.0190,AN-d*.0035]);return (t1+math.pi)+Ln/RP
def turnwheel(q):
    c=Vector(plane(*PC));M=Matrix.Translation(c)@Matrix.Rotation(q,4,Vector(lat))@Matrix.Translation(-c)
    for o,m0 in WH0:o.matrix_world=M@m0
# EMG elektrotları ve kablo
def ped(s_,ph,r,off,th,m,name,bv):   # tene oturan yuvarlak ped
    V=[U.pt(s_,ph,off)];F=[];nr,na=6,56;w=U.prof(s_)[int(ph/(2*math.pi)*96)%96]
    for i in range(1,nr+1):
        for k in range(na):a=2*math.pi*k/na;q=r*i/nr;V.append(U.pt(s_+q*math.sin(a)/U.L,ph+q*math.cos(a)/w,off))
    for k in range(na):
        F.append((0,1+k,1+(k+1)%na))
        for i in range(nr-1):F.append((1+i*na+k,1+(i+1)*na+k,1+(i+1)*na+(k+1)%na,1+i*na+(k+1)%na))
    v=[np.array(V[q]) for q in F[0]]
    if np.cross(v[1]-v[0],v[2]-v[0])@U.dirv(ph)<0:F=[f[::-1] for f in F]
    return add(name,V,F,m,solid=th,bevel=bv)
for s_ in(.630,.704):
    ph=r75(96);P=U.pt(s_,ph,0);y=U.pt(s_+.012,ph,0)-U.pt(s_-.012,ph,0);y/=np.linalg.norm(y);x=U.pt(s_,ph+.09,0)-U.pt(s_,ph-.09,0);x-=y*(x@y);x/=np.linalg.norm(x);n=np.cross(x,y)
    if n@U.dirv(ph)<0:x=-x;n=-n
    ped(s_,ph,.0094,.0005,.0010,elecM,'el',.0004);ped(s_,ph,.0066,.0014,.0006,sigM,'elr',.0002)
    h=cyl(.0044,.0034,whiteM,'kl',.0010,48);frame(h,P+n*.0019,x,y,n);h=cyl(.0021,.0006,steel,'sn',.0002,32);frame(h,P+n*.0051,x,y,n)
    tube([P+n*.0036,U.pt(s_-.001,r75(84),.0085),U.pt(s_-.004,r75(72),.0122),U.pt(s_-.006,r75(56),.0125),U.pt(s_-.008,r75(38),.0120),cen+(U.pt(s_,r75(30),.012)-cen)*.75+lat*.004],.00125,sigM)
# tişört
z0=np.load(os.path.join(HERE,'tisort.npz'));zV=z0['V'].copy();zF=z0['F']
ed=np.unique(np.sort(np.concatenate([zF[:,[i,(i+1)%4]] for i in range(4)]),1),axis=0,return_counts=True);bd=np.zeros(len(zV),bool);bd[ed[0][ed[1]==1].ravel()]=True;E2=ed[0]
deg=np.bincount(E2.ravel(),minlength=len(zV))[:,None]
be=ed[0][ed[1]==1];bdeg=np.bincount(be.ravel(),minlength=len(zV))[:,None]
def lap(V):
    a=np.zeros_like(V);np.add.at(a,E2[:,0],V[E2[:,1]]);np.add.at(a,E2[:,1],V[E2[:,0]]);r=a/np.maximum(deg,1)-V
    c=np.zeros_like(V);np.add.at(c,be[:,0],V[be[:,1]]);np.add.at(c,be[:,1],V[be[:,0]]);rb=c/np.maximum(bdeg,1)-V;r[bd]=rb[bd];return r
sl=np.clip((-.10-zV[:,0])/.05,0,1)*np.clip((zV[:,2]-.44)/.04,0,1)
for it in range(60):zV+=lap(zV)*(.10+.42*sl)[:,None]
NB=B.H['neck01']+np.array([0,.004,-.012]);NN=np.array([0,-.50,1.]);NN/=np.linalg.norm(NN)
h_=(zV-NB)@NN;near=np.linalg.norm((zV-NB)[:,:2],axis=1)<.12
kill=(h_>0)&near;zF=zF[~kill[zF].all(1)];mv=kill;zV[mv]-=np.outer(h_[mv],NN)
lo=[e for e in be if zV[e].mean(0)[2]<.2 and abs(zV[e].mean(0)[0])<.25];ids=sorted({int(i) for e in lo for i in e});mm={i:len(zV)+k for k,i in enumerate(ids)}
# pantolon: gövdenin kalça ve bacak yüzeyinden türetilir
pF=[f for f,_ in body if -.62<min(B.V[i][2] for i in f) and max(B.V[i][2] for i in f)<.17 and max(wR[i]+wL[i] for i in f)<.05]
pu=sorted({i for f in pF for i in f});pm={v:i for i,v in enumerate(pu)};pV=B.V[pu].copy();pq=np.array([[pm[i] for i in f] for f in pF])
nr=np.zeros_like(pV);fn=np.cross(pV[pq[:,2]]-pV[pq[:,0]],pV[pq[:,3]]-pV[pq[:,1]])
for q in range(4):np.add.at(nr,pq[:,q],fn)
nr/=np.linalg.norm(nr,axis=1)[:,None]+1e-12;pe=np.unique(np.sort(np.concatenate([pq[:,[q,(q+1)%4]] for q in range(4)]),1),axis=0);pd=np.bincount(pe.ravel(),minlength=len(pV))[:,None]
pV+=nr*(.003+.009*np.clip((.02-pV[:,2])/.10,0,1))[:,None]
for _ in range(12):
    c=np.zeros_like(pV);np.add.at(c,pe[:,0],pV[pe[:,1]]);np.add.at(c,pe[:,1],pV[pe[:,0]]);pV=pV*.5+c/np.maximum(pd,1)*.5
add('pant',pV,[tuple(map(int,f)) for f in pq],pantM,solid=.001,sub=1)
# etek: kenar halkası yumuşatılarak kalçaya kadar iner, ucunda kıvrım vardır
rg=np.array(ids);le=np.array([[mm[int(a)]-len(zV),mm[int(b)]-len(zV)] for a,b in lo]);cur=zV[rg].copy();top0=cur.copy();xy=cur[:,:2].copy();ld=np.bincount(le.ravel(),minlength=len(rg))[:,None]
def ringlap(P):
    c=np.zeros_like(P);np.add.at(c,le[:,0],P[le[:,1]]);np.add.at(c,le[:,1],P[le[:,0]]);return c/np.maximum(ld,1)
for _ in range(60):xy=xy*.5+ringlap(xy)*.5
mid=xy.mean(0);prev=rg
TP=BVHTree.FromPolygons(pV.tolist(),[tuple(map(int,f)) for f in pq])
def disari(P,pay):   # halkayı pantolonun dışında tutar
    v=P[:,:2]-mid;r=np.linalg.norm(v,axis=1);u=v/r[:,None];m=r.copy()
    for i in range(len(P)):
        for z_ in(P[i,2]-.012,P[i,2]):
            h=TP.ray_cast(Vector((*(mid+u[i]*.5),z_)),Vector((*(-u[i]),0)),.5)
            if h[0]:m[i]=max(m[i],.5-h[3]+pay)
    q=m.copy()
    for _ in range(80):q=np.maximum(m,ringlap(q[:,None])[:,0])
    for _ in range(40):q=q*.5+ringlap(q[:,None])[:,0]*.5
    P[:,:2]=mid+u*q[:,None];return P
HEM=.030;ROWS=8
for r_ in range(1,ROWS+1):
    q=r_/ROWS;g=q*q*(3-2*q);P=np.empty_like(cur);P[:,:2]=top0[:,:2]*(1-g)+(mid+(xy-mid)*1.015)*g;P[:,2]=top0[:,2]*(1-q)+HEM*q;P=disari(P,.007)
    n0=len(zV);zV=np.concatenate([zV,P]);nw=np.arange(n0,n0+len(rg));ix={int(k):q_ for q_,k in enumerate(rg)}
    zF=np.concatenate([zF,[[prev[ix[int(a)]],prev[ix[int(b)]],nw[ix[int(b)]],nw[ix[int(a)]]] for a,b in lo]]);prev=nw
e_=np.unique(np.sort(np.concatenate([zF[:,[i,(i+1)%4]] for i in range(4)]),1),axis=0);dg_=np.bincount(e_.ravel(),minlength=len(zV))[:,None];ag=np.clip((.24-zV[:,2])/.08,0,1)*(zV[:,2]>HEM+.004)*(abs(zV[:,0])<.25)
for _ in range(25):
    c=np.zeros_like(zV);np.add.at(c,e_[:,0],zV[e_[:,1]]);np.add.at(c,e_[:,1],zV[e_[:,0]]);zV+=(c/np.maximum(dg_,1)-zV)*(.5*ag)[:,None]
z={'V':zV,'F':zF};SH=add('shirt',zV,[tuple(map(int,f)) for f in zF],shirtM,solid=.0012,sub=1)
def collar():
    T1=BVHTree.FromPolygons([Vector(v) for v in zV],[tuple(map(int,f)) for f in zF]);n=140;a1=np.array([1.,0,0]);a2=np.cross(NN,a1);R=[]
    for k in(-.013,-.007,0,.005):
        r=[]
        for i in range(n):
            a=2*math.pi*i/n;d=Vector(math.cos(a)*a1+math.sin(a)*a2);o=Vector(NB+NN*(k if k<0 else -.0015));q=[t.ray_cast(o,d,.16)[3] for t in(T1,BV)];q=[x for x in q if x];r.append(max(q) if q else np.nan)
        r=np.array(r);b=np.isnan(r);ix=np.arange(n);r[b]=np.interp(ix[b],ix[~b],r[~b],period=n)
        for _ in range(8):r=(np.roll(r,1)+2*r+np.roll(r,-1))/4
        R.append(r)
    V=[];F=[]
    for r,k,o in zip(R,(-.013,-.007,0,.005),(.0012,.0018,.0016,.0002)):
        for i in range(n):a=2*math.pi*i/n;V.append(NB+NN*k+(math.cos(a)*a1+math.sin(a)*a2)*(r[i]+o))
    for q in range(3):
        for i in range(n):F.append((q*n+i,q*n+(i+1)%n,(q+1)*n+(i+1)%n,(q+1)*n+i))
    v=[V[x] for x in F[0]]
    if np.cross(v[1]-v[0],v[2]-v[0])@(v[0]-NB)<0:F=[f[::-1] for f in F]
    add('collar',V,F,shirtM,solid=.002,bevel=.0006,sub=2)
collar()
# göğüs askısı: gövdeyi çapraz kesen düzlemdeki kesit
sv=[Vector(v) for v in z['V']];TB=BVHTree.FromPolygons(sv,[tuple(map(int,f)) for f in z['F']])
RC={}
def chest(w,off,th,m,n=160):
    P0=np.array([S_[0]+.035,S_[1],S_[2]+.075]);cz=np.array([.0,-.0,S_[2]-.10]);ax=np.array([-.36,0,1.]);ax/=np.linalg.norm(ax)
    # düzlem: omuz üstünden karşı koltuk altına; normal = nrm
    dv=np.array([1,0,-.95]);dv/=np.linalg.norm(dv);cc=np.array([.02,-.02,S_[2]-.055]);nrm=np.cross(dv,[0,1,0]);nrm/=np.linalg.norm(nrm)
    V=[];F=[];R=[]
    for k in(-1,-.5,0,.5,1):
        r=[]
        for i in range(n):
            a=2*math.pi*i/n;d=math.cos(a)*dv+math.sin(a)*np.array([0,-1.,0]);o=cc+nrm*k*w/2;h=TB.ray_cast(Vector(o+d*.4),Vector(-d),.4);r.append(.4-h[3] if h[0] else np.nan)
        r=np.array(r);b=np.isnan(r);ix=np.arange(n);r[b]=np.interp(ix[b],ix[~b],r[~b],period=n)
        for _ in range(3):r=np.maximum(r,(np.roll(r,2)+np.roll(r,-2)+np.roll(r,1)+np.roll(r,-1))/4)
        for _ in range(4):r=(np.roll(r,1)+2*r+np.roll(r,-1))/4
        R.append(r)
    if 'R' not in RC:
        R=np.array(R)
        for _ in range(10):R=(np.roll(R,1,1)+2*R+np.roll(R,-1,1))/4
        RC['R']=np.maximum(R,R.mean(0)-.002)
    R=np.array([RC['R'][2]+(RC['R'][q]-RC['R'][2])*(w/.040) for q in range(5)])
    for q,k in enumerate((-1,-.5,0,.5,1)):
        for i in range(n):
            a=2*math.pi*i/n;d=math.cos(a)*dv+math.sin(a)*np.array([0,-1.,0]);V.append(cc+nrm*k*w/2+d*(R[q][i]+off))
    for q in range(4):
        for i in range(n):F.append((q*n+i,q*n+(i+1)%n,(q+1)*n+(i+1)%n,(q+1)*n+i))
    v=[V[x] for x in F[0]];nn=np.cross(v[1]-v[0],v[2]-v[0])
    if nn@(v[0]-cc)<0:F=[f[::-1] for f in F]
    return add('chest',V,F,m,solid=th,bevel=.0006,sub=1)
chest(.040,.0024,.0018,webM);chest(.011,.0046,.0006,blueM)

# omuz ankrajı: üst koldaki üniteyi göğüs askısına bağlayan kolon
def anchor(w,off,th,m,nm='ankraj'):
    n=70;W=(-1,-.5,0,.5,1);R=np.full((n,5),np.nan);O=np.zeros((n,3));D=np.zeros((n,3));up=np.array([0,0,1.])
    for i in range(n):
        q=i/(n-1)
        if q<.5:O[i]=S_+U.d*U.L*(.515*(1-q/.5));D[i]=lat
        else:a=(q-.5)/.5*math.radians(94);O[i]=S_+np.array([.036,0,0])*(q-.5)/.5;D[i]=math.cos(a)*lat+math.sin(a)*up
        for j,k in enumerate(W):
            o=O[i]+np.array([0,-1.,0])*k*.0125
            r=[.3-h[3] for h in(b.ray_cast(Vector(o+D[i]*.3),Vector(-D[i]),.3) for b in(TB,BV)) if h[0]];R[i,j]=max(r) if r else np.nan
    lo=max(1,int(.06*n));R[:lo]=np.maximum(np.nan_to_num(R[:lo]),(O[:lo]@lat*-1+(-hx))[:,None]*1.0+.0005)
    r=np.nanmax(R,1)[:,None]*.5+R*.5;r=np.where(np.isnan(r),np.nanmean(r),r);r0=r.copy()
    for _ in range(260):r[1:-1]=np.maximum(r0[1:-1],(r[:-2]+r[2:])/2)
    for _ in range(14):r[1:-1]=(r[:-2]+2*r[1:-1]+r[2:])/4
    V=[];F=[]
    for i in range(n):
        for j,k in enumerate(W):V.append(O[i]+np.array([0,-1.,0])*k*w/2+D[i]*(r[i,2]+(r[i,j]-r[i,2])*w/.025+off))
    for i in range(n-1):
        for j in range(4):F.append((i*5+j,i*5+j+1,(i+1)*5+j+1,(i+1)*5+j))
    a_=np.array(V);f=F[len(F)//3]
    if np.cross(a_[f[1]]-a_[f[0]],a_[f[2]]-a_[f[0]])@lat<0:F=[f[::-1] for f in F]
    o=add(nm,V,F,m,solid=th,bevel=.0005,sub=1);duz(o,[((i%5-2)/4*w*1000,i//5*8.,0) for i in range(len(V))]);return a_.reshape(n,5,3)
anchor(.025,.0010,.0016,webM);AP=anchor(.0075,.0027,.0005,blueM)
i_=22;P=AP[i_,2];y=AP[i_+2,2]-AP[i_-2,2];y/=np.linalg.norm(y);x=np.array([0,-1.,0]);x-=y*(x@y);x/=np.linalg.norm(x);nn=np.cross(x,y);nn=nn if nn@lat>0 else -nn
h=rbox(.0340,.0200,.0042,.0040,shellM,'toka',.0012);frame(h,P-nn*.0008,x,y,nn)
for s_ in(-1,1):h=rbox(.0260,.0022,.0006,.0010,blackA,'yarik',.0001);frame(h,P+nn*.0032+y*.0048*s_,x,y,nn)

# omuzdan üst kabuğa bağlantı kayışı
_m=B.H['finger3-1.R']-B.H['wrist.R'];_c=B.H['finger5-1.R']-B.H['finger2-1.R'];PN=np.cross(_m,_c);PN/=np.linalg.norm(PN)
if (B.R['wrist.R']@PN)[0]<0:PN=-PN
# ---------- ten haritası: kızarıklık, damar, tırnak
def skinmap():
    from PIL import Image,ImageDraw,ImageFilter
    Vv,Ff,m=evalmesh(SK);N=np.empty(len(m.vertices)*3);m.vertices.foreach_get('normal',N);N=N.reshape(-1,3)
    uv=np.empty(len(m.loops)*2);m.uv_layers[0].data.foreach_get('uv',uv);uv=uv.reshape(-1,2)
    red=np.zeros(len(Vv));vein=np.zeros(len(Vv));nail=np.zeros(len(Vv))
    RT=lambda b,k:B.R[b]@(B.H if k=='H' else B.T)[b]+B.t[b]
    def blob(c,r,w):global_=np.exp(-((Vv-c)**2).sum(1)/(2*r*r));np.maximum(red,w*global_,out=red)
    blob(E_+np.array([-.01,.04,-.03]),.022,.9)
    for f in range(1,6):
        for j in(1,2,3):blob(RT(f'finger{f}-{j}.R','H')+np.array([-.008,0,0]),.0075,.75)
        a_,b_=RT(f'finger{f}-3.R','H'),RT(f'finger{f}-3.R','T');blob(b_,.008,.8)
        L_=np.linalg.norm(b_-a_);d=(b_-a_)/L_;t=(Vv-a_)@d/L_;rad=Vv-a_-np.outer(t*L_,d);rn=np.linalg.norm(rad,axis=1)
        # tırnak yönü: parmağın sırt tarafı
        pv=RT(f'finger{f}-2.R','H');bend=np.cross(a_-pv,b_-a_);bk=np.cross(d,bend);
        bk=bk/np.linalg.norm(bk);bk=bk if bk@np.array([-1,0,0.2])>0 or f==1 else -bk
        q=(N@bk>.80)&(t>.40)&(t<.93)&(rn<.014);pass
    for f in range(2,6):
        for j,wd in((2,.8),(3,.55)):
            c0=RT(f'finger{f}-{j}.R','H');d=RT(f'finger{f}-{j}.R','T')-c0;d/=np.linalg.norm(d);rel=Vv-c0;t=rel@d;o=rel-np.outer(t,d);rn=np.linalg.norm(o,axis=1)
            bk=-(B.R['wrist.R']@PN);m_=(rn<.016)&(abs(t)<.008);cs_=np.clip((o@bk)/(rn+1e-9),0,1)
            for k_ in(-.0034,-.0017,0,.0016,.0032):
                curve=k_*(1+.5*(1-cs_));nail[m_]=np.maximum(nail[m_],(wd*np.exp(-((t-curve)/.00042)**2)*np.clip((cs_-.35)*2,0,1)*math.exp(-abs(k_)*130))[m_])
    ld=lambda lb,s,ph:lb.pt(s,math.radians(ph),0)
    hand=[RT('metacarpal2.R','T'),RT('metacarpal3.R','T'),RT('metacarpal4.R','T')]
    paths=[[ld(A,1.02,10),ld(A,.93,28),ld(A,.84,40),ld(A,.70,48),ld(A,.55,70),ld(A,.35,95),ld(A,.12,110)],[ld(A,.9,-15),ld(A,.82,-22),ld(A,.70,-10),ld(A,.62,20),ld(A,.55,70)],
      [ld(U,.99,100),ld(U,.9,82),ld(U,.75,70),ld(U,.55,58),ld(U,.4,50)]]
    lx=np.array([-1,0,0.])
    for h_,s_ in zip(hand,(12,0,-15)):paths.append([h_+lx*.012+np.array([0,0,-.008]),(h_+W_)/2+lx*.016,ld(A,1.0,s_+8),ld(A,.93,28 if s_>5 else -8)])
    rng=np.random.default_rng(3)
    for P in paths:
        P=np.array(P);T=np.linspace(0,len(P)-1,240);i=np.minimum(T.astype(int),len(P)-2);f=T-i;X=[P[np.clip(i+k,0,len(P)-1)] for k in(-1,0,1,2)];f=f[:,None]
        C_=.5*((2*X[1])+(-X[0]+X[2])*f+(2*X[0]-5*X[1]+4*X[2]-X[3])*f**2+(-X[0]+3*X[1]-3*X[2]+X[3])*f**3)
        C_+=np.cumsum(rng.normal(0,.00018,C_.shape),0)*.6
        for c0 in range(0,240,40):
            seg=C_[c0:c0+41];lo,hi=seg.min(0)-.01,seg.max(0)+.01;q=np.where(((Vv>lo)&(Vv<hi)).all(1))[0]
            if len(q):
                d=np.sqrt(((Vv[q][:,None]-seg[None])**2).sum(2)).min(1);vein[q]=np.maximum(vein[q],np.exp(-(d/.0019)**2)*(1-np.exp(-((((Vv[q]-E_)@A.d)/A.L-1.035)/.055)**2)))
    RS=4096;im=[Image.new('L',(RS,RS)) for _ in range(3)];dr=[ImageDraw.Draw(x) for x in im];li=0
    act=(red>.02)|(vein>.02)|(nail>0)
    for f in Ff:
        if act[list(f)].any():
            pp=[(uv[li+k][0]*RS,(1-uv[li+k][1])*RS) for k in range(len(f))]
            for d_,arr in zip(dr,(red,vein,nail)):
                val=int(255*arr[list(f)].mean())
                if val:d_.polygon(pp,fill=val,outline=val)
        li+=len(f)
    im=[x.filter(ImageFilter.GaussianBlur(b)) for x,b in zip(im,(5,1.6,.8))]
    Image.merge('RGB',im).save(SKINMAP)
lv=ss.levels;ss.levels=4;skinmap();ss.levels=lv
img.image=bpy.data.images.load(SKINMAP);img.image.colorspace_settings.name='Non-Color'
# ---------- kıllar: taban üçgenlerine bağlı ince teller
rng=np.random.default_rng(7);tri=[];wt=[]
la=wsum(lambda n:n in('lowerarm01.R','lowerarm02.R'));V90=B.skin(90)
for f,_ in FA:
    c=V90[f].mean(0);w=np.mean([la[i] for i in f])
    if w>.6:
        n=np.cross(V90[f[1]]-V90[f[0]],V90[f[2]]-V90[f[0]]);a_=np.linalg.norm(n);n/=a_+1e-12
        s_=(c-E_)@A.d/A.L
        if s_>.0:tri.append(f);wt.append(a_*max(.08,(-n[0]*.7+abs(n[2])*.35))*(1.2-.5*s_))
wt=np.array(wt)/sum(wt);NH=2600;hf=rng.choice(len(tri),NH,p=wt);hu=rng.random((NH,2));hl=rng.uniform(.004,.0105,NH);hd=rng.normal(0,.35,NH);hc=rng.uniform(.18,.5,NH)
HC=bpy.data.curves.new('hair','CURVE');HC.dimensions='3D';HC.bevel_depth=.000032;HC.bevel_resolution=0;HC.materials.append(hairM);HO=link(bpy.data.objects.new('hair',HC))
tq=np.array([tri[i] for i in hf]);hr=rng.random((NH,4))
def hairs(V):
    q=V[tq];u,v=hu[:,:1],hu[:,1:];P=(q[:,0]*(1-u)+q[:,1]*u)*(1-v)+(q[:,3]*(1-u)+q[:,2]*u)*v
    n=np.cross(q[:,2]-q[:,0],q[:,3]-q[:,1]);n/=np.linalg.norm(n,axis=1)[:,None]
    f=B.fdir;t=f-n*(n@f)[:,None];t/=np.linalg.norm(t,axis=1)[:,None];b_=np.cross(n,t);t=t*np.cos(hd)[:,None]+b_*(np.sin(hd)-.25)[:,None]
    HC.splines.clear();L=hl[:,None]
    pts=[P-n*.0006,P+n*L*.22+t*L*.25,P+n*L*hc[:,None]*.7+t*L*.62,P+n*L*hc[:,None]*.75+t*L]
    for i in range(NH):
        s=HC.splines.new('POLY');s.points.add(3)
        for k in range(4):s.points[k].co=(*pts[k][i],1);s.points[k].radius=(1,.9,.6,.15)[k]
# ---------- tırnak plakaları (el ön kolla birlikte rijit döner)
nailM,nt,p=mat('nailp',lin('#c98873'),.3);p.inputs['Subsurface Weight'].default_value=.5;p.inputs['Subsurface Radius'].default_value=(1,.4,.3);p.inputs['Subsurface Scale'].default_value=.002;p.inputs['Coat Weight'].default_value=.25
setpose(90)
def dors(f):
    RT=lambda b,k:B.R[b]@(B.H if k=='H' else B.T)[b]+B.t[b]
    a_,b_=RT(f'finger{f}-3.R','H'),RT(f'finger{f}-3.R','T');d=(b_-a_)/np.linalg.norm(b_-a_);pv=RT(f'finger{f}-2.R','H')
    ref=-(B.R['wrist.R']@PN) if f>1 else (B.R['finger1-3.R']@THD)
    bk=ref-d*(ref@d);return a_,b_,d,bk/np.linalg.norm(bk)
_m=B.H['finger3-1.R']-B.H['wrist.R'];_c=B.H['finger5-1.R']-B.H['finger2-1.R'];PN=np.cross(_m,_c);PN/=np.linalg.norm(PN)
if (B.R['wrist.R']@PN)[0]<0:PN=-PN
_ax=-_c*.5/np.linalg.norm(_c)+_m*.5/np.linalg.norm(_m);THD=np.cross(B.T['finger1-3.R']-B.H['finger1-3.R'],-_c);THD/=np.linalg.norm(THD)
if THD@PN>0:THD=-THD
for f in range(1,6):
    a_,b_,d,bk=dors(f);L_=np.linalg.norm(b_-a_);sd=np.cross(d,bk);V=[];F=[];nu,nv=14,18
    t0,t1=(.46,1.0) if f>1 else(.45,1.0)
    for i in range(nu+1):
        u=i/nu;t=t0+(t1-t0)*u;w_=52*(1-.30*(max(0,.35-u)/.35)**2-.32*(max(0,u-.75)/.25)**2.2)
        for j in range(nv+1):
            ph=math.radians(w_*(2*j/nv-1));tt=min(t+.09*(abs(ph)/.9)**2*(1 if u<.35 else -1)*(abs(u-.35)),.9);o=a_+d*L_*tt;dr=math.cos(ph)*bk+math.sin(ph)*sd
            h=BV.ray_cast(Vector(o),Vector(dr),.02);r=h[3] if h[0] else .007
            ed_=min(j,nv-j)/nv;V.append([r,o+d*L_*(t-tt),dr,.00035*min(1,ed_*6)*(min(1,u*5))+.00005])
    R_=np.array([v[0] for v in V]).reshape(nu+1,nv+1)
    for _ in range(3):R_[1:-1]=(R_[:-2]+2*R_[1:-1]+R_[2:])/4;R_[:,1:-1]=(R_[:,:-2]+2*R_[:,1:-1]+R_[:,2:])/4
    P_=[v[1]+v[2]*(max(r,v[0])+v[3]+.00028) for v,r in zip(V,R_.ravel())]
    for i in range(nu):
        for j in range(nv):F.append((i*(nv+1)+j,i*(nv+1)+j+1,(i+1)*(nv+1)+j+1,(i+1)*(nv+1)+j))
    nn=np.cross(P_[1]-P_[0],P_[nv+1]-P_[0])
    if nn@bk<0:F=[q[::-1] for q in F]
    add('nail',P_,F,nailM,parent='fore',solid=.0004,sub=1)
# ---------- kamera ve ışık
YAW=math.radians(16)
cam=bpy.data.cameras.new('c');CO=link(bpy.data.objects.new('c',cam));sc.camera=CO;cam.lens=100;cam.sensor_width=36
CT=np.array([-.05,E_[1]-.150,E_[2]+.052])
dist=1.72;fw=np.array([math.cos(YAW),math.sin(YAW),0]);loc=CT-fw*dist+np.array([0,0,.03]);CO.location=loc;CO.rotation_euler=(Vector(CT)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
def area(pos,size,en,col=(1,1,1),tgt=CT):
    l=bpy.data.lights.new('l','AREA');l.energy=en;l.shape='RECTANGLE';l.size,l.size_y=size;l.color=col;o=link(bpy.data.objects.new('l',l));o.location=pos;o.rotation_euler=(Vector(tgt)-Vector(pos)).to_track_quat('-Z','Y').to_euler()
area((-1.1,-1.5,1.75),(.9,1.2),58,(1,.965,.93));area((-1.6,1.2,.7),(1.2,1.6),7,(1,.86,.88));area((.8,.9,1.5),(.5,1.4),34,(1,.93,.93));area((.4,-1.4,.3),(.6,1.0),9,(1,.78,.8))
w=bpy.data.worlds.new('w');sc.world=w;w.use_nodes=True;bg=w.node_tree.nodes['Background'];bg.inputs[0].default_value=lin('#f5c3ca');bg.inputs[1].default_value=.36
sc.render.engine='CYCLES';sc.render.film_transparent=True;sc.view_settings.view_transform='AgX';sc.view_settings.look='AgX - Medium High Contrast';sc.view_settings.exposure=.35
sc.cycles.use_denoising=True;sc.cycles.max_bounces=8;sc.cycles.transparent_max_bounces=4;sc.cycles.use_adaptive_sampling=True;sc.cycles.adaptive_threshold=.02
sc.render.image_settings.file_format='PNG';sc.render.image_settings.color_mode='RGBA'
sc.render.resolution_x,sc.render.resolution_y=1200,1120
R90,E90=B.R['lowerarm01.R'].copy(),B.E.copy();base0=[(o,o.matrix_world.copy()) for o in FORE];WH0=[(o,o.matrix_world.copy()) for o in WH]
Q90=cable(AN0)
def pose(th):
    setpose(th);Rr=rot(B.hx,math.radians(th-90));M=Matrix.Translation(Vector(E_))@Matrix(Rr.tolist()).to_4x4()@Matrix.Translation(-Vector(E_))
    for o,m0 in base0:o.matrix_world=M@m0
    turnwheel(cable(np.array(M@Vector(AN0)))-Q90);hairs(B.skin(th))
def project(P):
    from bpy_extras.object_utils import world_to_camera_view as wc
    q=wc(sc,CO,Vector(P));return(q.x*sc.render.resolution_x,(1-q.y)*sc.render.resolution_y)

DEV=[o for o in bpy.data.objects if o.type in('MESH','CURVE','FONT') and o.name.split('.')[0] not in('skin','shirt','collar','pant','hair','nail')]
def bare():
    for o in DEV:o.hide_render=True
def closeup(tgt,frm,lens,fst,w,h):
    CO.location=frm;CO.rotation_euler=(Vector(tgt)-Vector(frm)).to_track_quat('-Z','Y').to_euler();cam.lens=lens;cam.dof.use_dof=True;cam.dof.focus_distance=np.linalg.norm(np.array(tgt)-np.array(frm));cam.dof.aperture_fstop=fst
    sc.render.resolution_x,sc.render.resolution_y=w,h
def sling():
    bare();chest(.040,.0024,.0018,webM)
    band(A,-.02,.93,.0015,.0022,shellclothM,name='sl',ns=30)
    ch=bpy.data.objects['chest.002'];cv=BVHTree.FromPolygons([v.co for v in ch.data.vertices],[tuple(p.vertices) for p in ch.data.polygons]);V=[];F=[]
    y0=(E_+A.d*.52*A.L)[1];ys=np.linspace(y0-.019,y0+.019,9);z0_=E_[2]+.02;zt=None
    for z_ in np.linspace(S_[2]+.05,E_[2]+.06,200):
        if cv.ray_cast(Vector((-.4,y0,z_)),Vector((1,0,0)),.6)[0]:zt=z_+.05;break
    zt=(zt or S_[2]-.08)+.035;print('askı',y0,zt);zs=np.linspace(z0_,zt,40)
    G=np.array([[(TB.ray_cast(Vector((-.32,y,z_)),Vector((1,0,0)),.6)[0] or Vector((-.1,0,0)))[0] for y in ys] for z_ in zs])
    G=np.minimum(G,G.mean(1)[:,None]+.002)
    lo_=A.pt(.52,0,.003)[0]+.012
    for i in range(40):
        k=max(0,1-i/16);G[i]=G[i]*(1-k*k)+min(lo_,G[i].min())*k*k if k else G[i]
    for _ in range(4):G[1:-1]=(G[:-2]+2*G[1:-1]+G[2:])/4
    for i,z_ in enumerate(zs):
        for j,y in enumerate(ys):V.append((G[i,j]-.0018,y,z_))
    for i in range(39):
        for j in range(8):F.append((i*9+j,i*9+j+1,(i+1)*9+j+1,(i+1)*9+j))
    a_=np.array(V);q=F[0]
    if np.cross(a_[q[1]]-a_[q[0]],a_[q[2]]-a_[q[0]])[0]>0:F=[f[::-1] for f in F]
    add('strip',V,F,webM,solid=.0016,bevel=.0004)
