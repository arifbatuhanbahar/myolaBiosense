"""Kareleri render alır ve webp olarak paketler.

python render.py kol|tur|tur-mobil [--cihaz OPTIX|CPU] [--ornek 192] [--olcek 100] [--adim 1] [--cikti KLASÖR]
Var olan kareleri atlar; yarıda kalırsa aynı komutla kaldığı yerden devam eder.
"""
import argparse,time,os,math
ap=argparse.ArgumentParser();ap.add_argument('set',choices=['kol','tur','tur-mobil']);ap.add_argument('--cihaz',default='OPTIX');ap.add_argument('--ornek',type=int,default=192)
ap.add_argument('--olcek',type=int,default=100);ap.add_argument('--adim',type=int,default=1);ap.add_argument('--kareler');ap.add_argument('--cikti')
ARG=ap.parse_args()
from scene import *
from PIL import Image
OUT=os.path.abspath(ARG.cikti or os.path.join(HERE,'..','..','img',ARG.set));TMP=os.path.join(tempfile.gettempdir(),f'myola_{ARG.set}_{os.getpid()}.png');os.makedirs(OUT,exist_ok=True)
if ARG.cihaz!='CPU':
    pr=bpy.context.preferences.addons['cycles'].preferences;pr.compute_device_type=ARG.cihaz;pr.get_devices()
    for d in pr.devices:d.use=d.type==ARG.cihaz
    on=[d.name for d in pr.devices if d.use];assert on,'GPU bulunamadı';print('GPU',on,flush=True);sc.cycles.device='GPU'
    try:sc.cycles.denoiser='OPENIMAGEDENOISE';sc.cycles.denoising_use_gpu=True
    except Exception as e:print(e)
sc.cycles.samples=ARG.ornek;sc.cycles.adaptive_threshold=.01;sc.cycles.denoising_prefilter='ACCURATE';sc.render.use_persistent_data=True;sc.render.resolution_percentage=ARG.olcek;sc.render.filepath=TMP
# --- tur: kaydırdıkça ilerleyen kamera. Her durak: hedef, hedeften kameraya yön, uzaklık, odak, diyafram, dirsek açısı
EL=(U.pt(.640,math.radians(93),0)+U.pt(.699,math.radians(93),0))/2
MK=plane(*PC)
STOPS=[(E_+np.array([0,-.105,.045]),(-1,-.28,.04),1.62,85,16,57),
       (EL+np.array([0,.004,0]),(-.86,-.82,.16),.66,85,5.6,63,-.235),
       (cen+np.array([0,-.020,-.006]),(-1,-.50,.26),.52,85,5.6,70,-.20),
       (MK+np.array([0,-.030,.004]),(-1,-.42,.16),.70,85,7,96,-.22),
       (E_+np.array([0,-.115,.075]),(-1,-.62,.12),1.60,85,16,108)]
def smooth(x):return x*x*x*(x*(6*x-15)+10)
def tourcam(u,mobile):
    n=len(STOPS)-1;x=min(u*n,n-1e-9);i=int(x);f=smooth(x-i)
    p,q=STOPS[i],STOPS[i+1];L=lambda j:np.array(p[j],float)*(1-f)+np.array(q[j],float)*f
    d0,d1=[np.array(v[1],float)/np.linalg.norm(v[1]) for v in(p,q)];d=d0*(1-f)+d1*f;d/=np.linalg.norm(d)
    # geçişte hafif geri çekil: yay çizen yakınlaşma
    dist=math.exp(math.log(p[2])*(1-f)+math.log(q[2])*f)*(1+.10*math.sin(math.pi*f)*(0<i<3))
    if mobile:dist*=1.02+.26*smooth(min(1,min(u,1-u)*n))
    t=L(0);loc=t+d*dist;CO.location=loc;CO.rotation_euler=(Vector(t)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
    cam.lens=float(L(3));cam.dof.use_dof=True;cam.dof.focus_distance=dist-.02;cam.dof.aperture_fstop=float(L(4))
    cam.shift_x,cam.shift_y=(0,-.13) if mobile else((p[6] if len(p)>6 else -.17)*(1-f)+(q[6] if len(q)>6 else -.17)*f,0)
    return float(L(5))
if ARG.set=='kol':
    KEYS=[45+.75*i for i in range(109)]
    def setup(k):pose(k)
    names=[f'{i:03d}' for i in range(109)]
else:
    N=144 if ARG.set=='tur' else 96;mob=ARG.set!='tur';KEYS=[i/(N-1) for i in range(N)];names=[f'{i:03d}' for i in range(N)]
    sc.render.resolution_x,sc.render.resolution_y=(900,1200) if mob else(1600,900)
    def setup(k):pose(tourcam(k,mob))
def pack(n):
    i=Image.open(TMP).convert('RGBA')
    if ARG.set=='kol':
        s=ARG.olcek/100;i=i.crop((0,round(14*s),i.width,round(1040*s)))
        i.save(f'{OUT}/f{n}.webp',quality=80,method=6,alpha_quality=80);i.resize((720*i.width//1200,616*i.width//1200),Image.LANCZOS).save(f'{OUT}/m{n}.webp',quality=78,method=6,alpha_quality=75)
    else:
        b=Image.new('RGBA',i.size,'#f5b5be');b.alpha_composite(i);b=b.convert('RGB')
        if ARG.set=='tur-mobil':b=b.resize((b.width*4//5,b.height*4//5),Image.LANCZOS)
        b.save(f'{OUT}/{n}.webp',quality=76,method=6)
sel=[int(x) for x in ARG.kareler.split(',')] if ARG.kareler else range(0,len(KEYS),ARG.adim)
t0=time.time();done=0
for i in sel:
    p=f"{OUT}/{'f' if ARG.set=='kol' else ''}{names[i]}.webp"
    if os.path.exists(p):continue
    t=time.time();setup(KEYS[i]);bpy.context.view_layer.update();bpy.ops.render.render(write_still=True);pack(names[i]);done+=1
    print(f'KARE {ARG.set} {names[i]} {time.time()-t:.1f} sn',flush=True)
for f in(TMP,SKINMAP):
    if os.path.exists(f):os.remove(f)
print(f'BİTTİ {ARG.set} {done} kare {time.time()-t0:.0f} sn')
