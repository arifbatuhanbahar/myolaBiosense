import glob,os
from PIL import Image
O='/tmp/r3d/out/';D='/home/user/myolabiosense/img/';os.makedirs(D+'kol',exist_ok=True)
BG='#f5b5be';BOX=(0,14,1200,1040)
def flat(n,box):
    i=Image.open(O+n+'.png').convert('RGBA').crop(box);b=Image.new('RGBA',i.size,BG);b.alpha_composite(i);return b.convert('RGB')
for f in sorted(glob.glob(O+'f*.png')):
    a=os.path.basename(f)[1:4]
    if int(a)<45 or os.path.exists(D+f'kol/f{a}.webp'):continue
    try:i=Image.open(f).convert('RGBA').crop(BOX)
    except Exception:continue
    i.save(D+f'kol/f{a}.webp',quality=82,method=5,alpha_quality=80);i.resize((720,616),Image.LANCZOS).save(D+f'kol/m{a}.webp',quality=80,method=5,alpha_quality=75)
for n,o in(('bare36','kol-asagi'),('bare90','kol-90')):flat(n,(0,14,1140,1040)).resize((912,821),Image.LANCZOS).save(D+o+'.jpg',quality=86,progressive=True)
flat('sling',(0,14,1200,914)).save(D+'aski.jpg',quality=86,progressive=True)
flat('macro',(0,0,1600,1000)).save(D+'mafsal.jpg',quality=88,progressive=True)
G=[(126,.42),(114,.55),(66,.55),(48,.42)]
if all(os.path.exists(O+f'f{a:03d}.png') for a,_ in G+[(90,1)]):
    o=Image.new('RGBA',(1200,900),BG);bx=(0,14,1200,914)
    for a,k in G+[(102,.0),(90,1)]:
        if not k:continue
        x=Image.open(O+f'f{a:03d}.png').convert('RGBA').crop(bx);x.putalpha(x.getchannel('A').point(lambda v:int(v*k)));o.alpha_composite(x)
    o.convert('RGB').save(D+'hareket.jpg',quality=86,progressive=True)
if os.path.exists(O+'f090.png'):
    b=Image.new('RGB',(1200,630),BG);x=flat('f090',(0,14,1200,914)).resize((840,630),Image.LANCZOS);b.paste(x,(360,0));b.save(D+'paylasim.jpg',quality=86)
