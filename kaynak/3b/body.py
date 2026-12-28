import json, numpy as np, os
HERE=os.path.dirname(os.path.abspath(__file__))
D=os.path.join(os.environ.get('MAKEHUMAN',os.path.join(HERE,'..','..','..','makehuman')),'makehuman','data','')
def load():
    V=[];F=[];FU=[];UV=[];G=[];g=''
    for l in open(D+'3dobjs/base.obj'):
        p=l.split()
        if not p: continue
        if p[0]=='v':V.append([float(x) for x in p[1:4]])
        elif p[0]=='vt':UV.append([float(x) for x in p[1:3]])
        elif p[0]=='g':g=p[1]
        elif p[0]=='f':
            F.append([int(x.split('/')[0])-1 for x in p[1:]]);FU.append([int(x.split('/')[1])-1 for x in p[1:]]);G.append(g)
    V=np.array(V)
    def tgt(n,w):
        for l in open(D+'targets/macrodetails/'+n+'.target'):
            if l[0]=='#' or not l.strip():continue
            a=l.split();V[int(a[0])]+=w*np.array([float(x) for x in a[1:4]])
    tgt('caucasian-male-young',1)
    tgt('universal-male-young-averagemuscle-averageweight',.62)
    tgt('universal-male-young-maxmuscle-averageweight',.38)
    kas=float(os.environ.get('KAS','0'))   # koldaki kas belirginliği (gövde ve giysi değişmez)
    if kas:
        d=np.zeros_like(V)
        for n,w in(('universal-male-young-maxmuscle-averageweight',1),('universal-male-young-averagemuscle-averageweight',-1)):
            for l in open(D+'targets/macrodetails/'+n+'.target'):
                if l[0]=='#' or not l.strip():continue
                a=l.split();d[int(a[0])]+=w*np.array([float(x) for x in a[1:4]])
        W=json.load(open(D+'rigs/default_weights.mhw'))['weights'];m=np.zeros(len(V))
        for b,q in W.items():
            k=1 if 'lowerarm' in b else .85 if 'upperarm02' in b else .45 if 'upperarm01' in b else .5 if 'wrist' in b else 0
            for i,x in q:m[i]+=k*x
        V+=d*(np.clip(m,0,1)*kas)[:,None]
    return V,F,FU,np.array(UV),G
def rot(ax,a):
    ax=np.array(ax,float);ax/=np.linalg.norm(ax);K=np.array([[0,-ax[2],ax[1]],[ax[2],0,-ax[0]],[-ax[1],ax[0],0]])
    return np.eye(3)+np.sin(a)*K+(1-np.cos(a))*K@K
def align(a,b):
    a=a/np.linalg.norm(a);b=b/np.linalg.norm(b);c=np.cross(a,b);s=np.linalg.norm(c)
    return np.eye(3) if s<1e-9 else rot(c,np.arctan2(s,a@b))
def sang(a,b,ax):
    ax=ax/np.linalg.norm(ax);a=a-ax*(a@ax);b=b-ax*(b@ax);return np.arctan2(np.cross(a,b)@ax,a@b)
class Body:
    def __init__(s):
        V,s.F,s.FU,s.UV,s.G=load()
        s.V=np.stack([V[:,0],-V[:,2],V[:,1]],1)*.1   # Blender eksenleri, metre
        sk=json.load(open(D+'rigs/default.mhskel'));s.sk=sk
        J={k:s.V[v].mean(0) for k,v in sk['joints'].items()}
        s.H={b:J[d['head']] for b,d in sk['bones'].items()};s.T={b:J[d['tail']] for b,d in sk['bones'].items()}
        s.par={b:d['parent'] for b,d in sk['bones'].items()}
        s.W=json.load(open(D+'rigs/default_weights.mhw'))['weights']
        s.order=[];
        def add(b):
            if b in s.order:return
            if s.par[b]:add(s.par[b])
            s.order.append(b)
        for b in s.par:add(b)
    def pose(s,theta):
        """theta: dirsek bükülmesi, 0 düz. Her kemik için (R,t) döner."""
        H=s.H;L={}                        # L: kemik -> ebeveyn pozundan sonra uygulanan dünya dönüşü
        up=H['lowerarm01.R']-H['upperarm01.R'];fo=H['wrist.R']-H['lowerarm01.R']
        n=np.cross(up,fo)                 # menteşe ekseni
        down=np.array([-.07,-.05,-1.]);down/=np.linalg.norm(down)
        A=align(up,down);n1=A@n
        X=np.array([1.,0,0])
        # ön kol öne (-y) bükülmeli: cross(aşağı, ön)=cross(-z,-y)=-x
        A=rot(down,sang(n1,-X,down))@A
        fo1=A@fo;hx=np.cross(down,[0,-1,0]);hx/=np.linalg.norm(hx)
        cur=sang(down,fo1,hx)
        B=rot(hx,np.radians(theta)-cur);fdir=B@fo1;fdir/=np.linalg.norm(fdir)
        R={};t={}
        def setw(b,Rw,pivot_parent=True):
            p=s.par[b];h=H[b];hp=R[p]@h+t[p] if p else h
            R[b]=Rw;t[b]=hp-Rw@h
        BA=B@A
        # el: parmak yönü ön kolla aynı, avuç içe (+x) baksın
        m=H['finger3-1.R']-H['wrist.R'];ac=H['finger5-1.R']-H['finger2-1.R']
        pn=np.cross(m,ac);pn/=np.linalg.norm(pn)   # işareti aşağıda seçilir
        th=H['finger1-3.R']-H['wrist.R']
        HR=align(BA@m,fdir)@BA
        upv=np.cross(hx,fdir)             # başparmak yönü
        tw=sang(HR@(-ac),upv,fdir)
        s.dbg=(np.degrees(cur),np.degrees(tw))
        for b in s.order:
            p=s.par[b]
            if b=='upperarm01.R':setw(b,A)
            elif b=='shoulder01.R':
                setw(b,rot([0,1,0],0)@R[p])
            elif b=='upperarm02.R':setw(b,A)
            elif b=='lowerarm01.R':setw(b,rot(fdir,tw*.25)@BA)
            elif b=='lowerarm02.R':setw(b,rot(fdir,tw*.65)@BA)
            elif b=='wrist.R':setw(b,rot(fdir,tw)@HR)
            elif b.startswith('finger') and b.endswith('.R'):
                f=int(b[6]);j=int(b[8])
                W=R['wrist.R'];axis=W@(-ac)
                if f==1: c=[0,14,18,16][j];axis=W@(-ac)*.5+W@m*.5
                else: c=-[0,15+5*(f-2),24+4*(f-2),15+2*(f-2)][j]   # eksi: avuç içine doğru
                if j==1 and f in(2,4,5):
                    pnw=np.cross(W@m,W@ac);pnw/=np.linalg.norm(pnw);g=lambda q:R[p]@(H[f'finger{q}-2.R']-H[f'finger{q}-1.R'])
                    g3=R['wrist.R']@(H['finger3-2.R']-H['finger3-1.R']);sp=sang(R[p]@(H[f'finger{f}-2.R']-H[f'finger{f}-1.R']),g3,pnw)
                    setw(b,rot(axis,-np.radians(c)*s.curl)@rot(pnw,sp*.78)@R[p]);continue
                setw(b,rot(axis,-np.radians(c)*s.curl)@R[p])
            elif p is None:R[b]=np.eye(3);t[b]=np.zeros(3)
            else:setw(b,R[p])
        s.R,s.t=R,t;s.fdir=fdir;s.down=down;s.hx=hx
        s.E=R['lowerarm01.R']@H['lowerarm01.R']+t['lowerarm01.R'];s.S=R['upperarm01.R']@H['upperarm01.R']+t['upperarm01.R'];s.Wr=R['wrist.R']@H['wrist.R']+t['wrist.R']
        return R,t
    curl=1
    def skin(s,theta):
        # Ortezin altındaki üst kol ve ön kol, 90 derecedeki biçimini rijit olarak korur
        P90=s.raw(90);E=s.E.copy();P=s.raw(theta)
        a,b,c=s.H['upperarm01.R'],s.H['lowerarm01.R'],s.H['wrist.R']
        ss=lambda x:np.clip(x,0,1)**2*(3-2*np.clip(x,0,1))
        w=np.zeros(len(s.V))
        for n,vw in s.W.items():
            if vw and n.endswith('.R') and any(q in n for q in('upperarm','lowerarm','wrist','finger','metacarpal')):w[[x[0] for x in vw]]+=[x[1] for x in vw]
        tu=(s.V-a)@(b-a)/((b-a)@(b-a));tf=(s.V-b)@(c-b)/((c-b)@(c-b))
        ku=(ss((1.0-tu)/.16)*(tf<.12)*w)[:,None];kf=(ss((tf-.06)/.2)*(tu>.9)*(w>.5))[:,None]
        P=P*(1-ku)+P90*ku
        R=rot(s.hx,np.radians(theta-90));Q=(P90-E)@R.T+E
        return P*(1-kf)+Q*kf
    def raw(s,theta):
        R,t=s.pose(theta);O=np.zeros_like(s.V);w=np.zeros(len(s.V))
        for b,vw in s.W.items():
            if not vw:continue
            i=np.array([x[0] for x in vw]);k=np.array([x[1] for x in vw])
            O[i]+=k[:,None]*(s.V[i]@R[b].T+t[b]);w[i]+=k
        m=w>1e-6;O[m]/=w[m,None];O[~m]=s.V[~m];s.has=m
        return O
