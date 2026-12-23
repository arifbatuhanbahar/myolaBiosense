"""Kareleri render alır ve webp olarak paketler.

python render.py kol|tur|tur-mobil|emg [--cihaz OPTIX|CPU] [--ornek 192] [--olcek 100] [--adim 1] [--cikti KLASÖR]
Var olan kareleri atlar; yarıda kalırsa aynı komutla kaldığı yerden devam eder.
"""
import argparse,time,os,math
ap=argparse.ArgumentParser();ap.add_argument('set',choices=['kol','tur','tur-mobil','emg']);ap.add_argument('--cihaz',default='OPTIX');ap.add_argument('--ornek',type=int,default=192)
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
EL=(U.pt(.630,math.radians(96),0)+U.pt(.704,math.radians(96),0))/2
MK=plane(*PC)
STOPS=[(E_+np.array([0,-.105,.045]),(-1,-.28,.04),1.62,16,57,-.17),
       (EL+np.array([-.004,.004,-.002]),(-.62,-1,.13),.42,6.3,63,-.25),
       (cen+np.array([0,-.020,-.006]),(-1,-.50,.26),.54,6.3,72,-.20),
       (MK+np.array([0,-.030,.004]),(-1,-.42,.16),.70,7,95,-.22),
       (E_+np.array([0,-.115,.075]),(-1,-.62,.12),1.60,16,108,-.17)]
# Duraklardan durmadan geçen C2 eğrisi (doğal kübik spline): kaydırırken kamera dur-kalk yapmaz
SP=np.array([[*s_[0],*(np.array(s_[1],float)/np.linalg.norm(s_[1])),math.log(s_[2]),math.log(s_[3]),s_[4],s_[5]] for s_ in STOPS])
def spline(Y,x):
    n=len(Y)-1;M=np.zeros((n+1,n+1));r=np.zeros_like(Y);M[0,0]=M[n,n]=1
    for i in range(1,n):M[i,i-1:i+2]=(1,4,1);r[i]=6*(Y[i-1]-2*Y[i]+Y[i+1])
    m=np.linalg.solve(M,r);i=min(int(x),n-1);f=x-i;g=1-f
    return m[i]*g**3/6+m[i+1]*f**3/6+(Y[i]-m[i]/6)*g+(Y[i+1]-m[i+1]/6)*f
def tourcam(u,mobile):
    n=len(STOPS)-1;v=spline(SP,u*n);d=v[3:6]/np.linalg.norm(v[3:6]);dist=math.exp(v[6])
    if mobile:dist*=1.02+.26*math.sin(math.pi*u)**.8
    t=v[:3];loc=t+d*dist;CO.location=loc;CO.rotation_euler=(Vector(t)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
    cam.lens=85;cam.dof.use_dof=True;cam.dof.focus_distance=dist-.02;cam.dof.aperture_fstop=math.exp(v[7])
    cam.shift_x,cam.shift_y=(0,-.13) if mobile else(v[9],0)
    return float(v[8])
def homografi():
    """Cihaz düzleminden (dirsek ekseninden öne a, yukarı b, metre) görüntüye (0..1) izdüşüm; site iki kare arasını bununla doldurur."""
    bpy.context.view_layer.update();r=sc.render
    M=np.array(CO.calc_matrix_camera(dg(),x=r.resolution_x,y=r.resolution_y))@np.array(CO.matrix_world.inverted())
    B4=np.stack([np.r_[xU,0],np.r_[yU,0],np.r_[plane(0,0),1]],1);K=M@B4;H=np.stack([(K[0]+K[3])/2,(K[3]-K[1])/2,K[3]]);H/=H[2,2]
    e=M@np.r_[EL,1];return [float(f'{x:.6g}') for x in H.ravel()[:8]]+[round((e[0]/e[3]+1)/2,4),round((1-e[1]/e[3])/2,4)]
if ARG.set=='kol':
    KEYS=[45+.75*i for i in range(109)]
    def setup(k):pose(k)
    names=[f'{i:03d}' for i in range(109)]
elif ARG.set=='emg':   # elektrotların yakın çekimi, tek kare
    KEYS=[70];names=['yakin']
    def setup(k):pose(k);closeup(EL+np.array([-.012,0,0]),EL+np.array([-.15,-.27,.045]),85,8,1800,1200)
else:
    N=180 if ARG.set=='tur' else 120;mob=ARG.set!='tur';KEYS=[i/(N-1) for i in range(N)];names=[f'{i:03d}' for i in range(N)]
    sc.render.resolution_x,sc.render.resolution_y=(900,1200) if mob else(1920,1080)
    def setup(k):pose(tourcam(k,mob))
def pack(n):
    i=Image.open(TMP).convert('RGBA')
    if ARG.set=='kol':
        s=ARG.olcek/100;i=i.crop((0,round(14*s),i.width,round(1040*s)))
        i.save(f'{OUT}/f{n}.webp',quality=80,method=6,alpha_quality=80);i.resize((720*i.width//1200,616*i.width//1200),Image.LANCZOS).save(f'{OUT}/m{n}.webp',quality=78,method=6,alpha_quality=75)
    else:
        b=Image.new('RGBA',i.size,'#f5b5be');b.alpha_composite(i);b=b.convert('RGB')
        b.save(f'{OUT}/{n}.webp',quality=72,method=6)
if ARG.set.startswith('tur'):
    import json
    yol=[]
    for k in KEYS:tourcam(k,mob);yol.append(homografi())
    json.dump(yol,open(f'{OUT}/yol.json','w'),separators=(',',':'))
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
