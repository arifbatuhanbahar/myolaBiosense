"""img/kol karelerinden hareket.jpg ve paylasim.jpg görsellerini üretir."""
import os
from PIL import Image
IMG=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','img');BG='#f5b5be'
def kare(derece):return Image.open(f'{IMG}/kol/f{round((derece-45)/.75):03d}.webp').convert('RGBA').crop((0,0,1200,900))
o=Image.new('RGBA',(1200,900),BG)
for a,k in((126,.42),(114,.55),(66,.55),(48,.42),(90,1)):
    x=kare(a);x.putalpha(x.getchannel('A').point(lambda v:int(v*k)));o.alpha_composite(x)
o.convert('RGB').save(f'{IMG}/hareket.jpg',quality=86,progressive=True)
x=Image.new('RGBA',(1200,900),BG);x.alpha_composite(kare(90));b=Image.new('RGB',(1200,630),BG);b.paste(x.convert('RGB').resize((840,630),Image.LANCZOS),(360,0))
l=Image.open(f'{IMG}/../brand-assets/logo.png').convert('RGBA');l=l.crop(l.getbbox());l.thumbnail((300,200),Image.LANCZOS);b.paste(l,(60,60),l);b.save(f'{IMG}/paylasim.jpg',quality=86)
