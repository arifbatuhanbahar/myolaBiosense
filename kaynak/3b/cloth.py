# Tişört: dinlenme pozunda biraz bol başlar, kol iner, kumaş kıvrılır. Sonuç shirt.npz
import bpy,numpy as np,time
from body import Body,rot
B=Body();t0=time.time()
bf=[f for f,g in zip(B.F,B.G) if g=='body']
rest=B.V.copy();posed=B.skin(60);B.pose(60)
# sol kolu da aşağı indirmek yerine olduğu gibi bırak (kameradan görünmez)
wt=lambda names:sum((np.bincount([x[0] for x in B.W[n]],[x[1] for x in B.W[n]],len(rest)) for n in names if n in B.W and B.W[n]),np.zeros(len(rest)))
def frac(P,a,b):d=b-a;return (P-a)@d/(d@d)
keep=np.ones(len(rest),bool)
neck=B.H['neck01'] if 'neck01' in B.H else B.T['spine01']
keep&=rest[:,2]>B.H['upperleg01.R'][2]-.02
nd=np.linalg.norm(rest-(neck+np.array([0,.0,.015])),axis=1)
keep&=(rest[:,2]<neck[2]+.012-(rest[:,1]-neck[1])*-.45)|(abs(rest[:,0])>.085)
for s in'RL':
    a,b=B.H['upperarm01.'+s],B.H['lowerarm01.'+s];f=frac(rest,a,b);side=abs(rest[:,0])>abs(a[0])*.98
    keep&=~(side&(f>.44))
F=[f for f in bf if all(keep[i] for i in f)]
bpy.ops.wm.read_factory_settings(use_empty=True)
def mk(n,V,F):
    u=sorted({i for f in F for i in f});mp={v:i for i,v in enumerate(u)}
    m=bpy.data.meshes.new(n);m.from_pydata(V[u].tolist(),[],[[mp[i] for i in f] for f in F]);m.update();o=bpy.data.objects.new(n,m);bpy.context.collection.objects.link(o);return o,u
body,u=mk('body',rest,bf)
body.shape_key_add(name='b');
mids=[]
K=6
import body as bm
_al=bm.align
for k in range(1,K+1):
    # kolu kademeli indir: hizalama dönüşünü ölçekle
    def al(a,b,k=k):
        R=_al(a,b);ang=np.arccos(np.clip((np.trace(R)-1)/2,-1,1))
        if ang<1e-6:return R
        ax=np.array([R[2,1]-R[1,2],R[0,2]-R[2,0],R[1,0]-R[0,1]]);return rot(ax,ang*k/K)
    a0=B.H['upperarm01.R'];
    R=al(B.H['lowerarm01.R']-B.H['upperarm01.R'],np.array([-.07,-.05,-1.]))
    w=wt([n for n in B.W if n.endswith('.R') and any(x in n for x in('upperarm','lowerarm','wrist','finger','metacarpal'))])[:,None]
    P=rest*(1-w)+w*((rest-a0)@R.T+a0)
    sk=body.shape_key_add(name=f's{k}');sk.data.foreach_set('co',P[u].ravel())
    f0=6+(k-1)*5
    for fr,v in((f0,0),(f0+5,1),(f0+10,0) if k<K else(f0+5,1)):sk.value=v;sk.keyframe_insert('value',frame=fr)
c=body.modifiers.new('c','COLLISION');body.collision.thickness_outer=.003;body.collision.cloth_friction=8
sh,su=mk('shirt',rest,F)
sh.data.update();N=np.array([v.normal for v in sh.data.vertices]);co=np.array([v.co for v in sh.data.vertices])
low=np.clip((neck[2]-co[:,2])/.35,0,1);co=co+N*(.007+.022*low)[:,None]
sh.data.vertices.foreach_set('co',co.ravel())
s=sh.modifiers.new('s','SUBSURF');s.levels=2
bpy.context.view_layer.objects.active=sh;sh.select_set(True);bpy.ops.object.modifier_apply(modifier='s')
z=np.array([v.co for v in sh.data.vertices]);g=sh.vertex_groups.new(name='pin')
for i in np.where((np.linalg.norm(z-neck,axis=1)<.095))[0]:g.add([int(i)],1,'ADD')
cl=sh.modifiers.new('cl','CLOTH');S=cl.settings;S.quality=6;S.mass=.18;S.tension_stiffness=18;S.compression_stiffness=14;S.shear_stiffness=6;S.bending_stiffness=.12;S.vertex_group_mass='pin'
cl.collision_settings.distance_min=.003;cl.collision_settings.use_self_collision=False
cl.point_cache.frame_end=75
sc=bpy.context.scene;sc.frame_end=75
for f in range(1,72):
    sc.frame_set(f)
    if f==3:print('frame/s',time.time()-t0,len(sh.data.vertices),flush=True)
dg=bpy.context.evaluated_depsgraph_get();e=sh.evaluated_get(dg).data
V=np.array([v.co for v in e.vertices]);Fq=np.array([list(p.vertices) for p in e.polygons if len(p.vertices)==4])
np.savez(__file__.replace('cloth.py','tisort.npz'),V=V,F=Fq);print('bitti',time.time()-t0,V.min(0),V.max(0))
