"""Bütün kare setlerini sırayla render alır ve kareler.zip olarak paketler. RENDER.bat bunu çağırır."""
import os,subprocess,sys,time,zipfile
HERE=os.path.dirname(os.path.abspath(__file__));IMG=os.path.normpath(os.path.join(HERE,'..','..','img'));KOK=os.path.normpath(os.path.join(HERE,'..','..','..'))
SET=[('emg','600',1),('kol','192',218),('tur','192',181),('tur-mobil','192',121)]
OUT=os.path.join(KOK,'yeni-kareler');t0=time.time()
for ad,ornek,adet in SET:
    d=os.path.join(OUT,ad);print(f'\n=== {ad} ===',flush=True)
    for deneme in range(3):   # yarıda kalırsa kaldığı yerden devam eder
        subprocess.run([sys.executable,os.path.join(HERE,'render.py'),ad,'--ornek',ornek,'--cikti',d])
        n=len(os.listdir(d)) if os.path.isdir(d) else 0
        if n>=adet:break
    if n<adet:sys.exit(f'HATA: {ad} setinde {n}/{adet} dosya var. Bu pencerenin ekran görüntüsünü Claude\'a gönder.')
Z=os.path.join(KOK,'kareler-yeni.zip')
with zipfile.ZipFile(Z+'.tmp','w') as z:
    for ad,_,_ in SET:
        for f in sorted(os.listdir(os.path.join(OUT,ad))):z.write(os.path.join(OUT,ad,f),f'{ad}/{f}')
os.replace(Z+'.tmp',Z);print(f'\nBITTI. {(time.time()-t0)/60:.0f} dakika. Claude\'a "bitti" yaz.')
