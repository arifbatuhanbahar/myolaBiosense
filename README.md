# Myola BioSense

[myolabiosense.com](https://myolabiosense.com) sitesinin kaynağı. Düz HTML, CSS ve JavaScript; derleme adımı yok.

| Dosya | İçerik |
|---|---|
| `index.html` | Ana sayfa: Myola Dot, EMG ve ter laktatı projesi |
| `en.html` | Ana sayfanın İngilizcesi; `index.html` değişirse bu da değişmeli |
| `ortez.html` | 2026'da iki ödül alan ilk proje, dinamik ortez (geliştirmesine ara verildi) |
| `teknik.html` | Ortezin veri akışı, kontrol kanunu, donanımı, kullanım sınırları |
| `404.html` | Bulunamayan sayfa |
| `style.css` | Bütün sayfaların ortak stili, renkler `:root` içinde |
| `ortak.js` | Kare oynatıcı, EMG benzetimi, iz çizimi, iletişim formu |
| `akis.js` | Sayfanın akışı: yumuşak kaydırma ([Lenis](https://github.com/darkroomengineering/lenis), MIT, `vendor/lenis.js`), eriyen sahne ve renk geçişleri, sayfa içi bağlantılar |
| `giris.js` | Giriş sahnesi: sürüklenen kol, akan sinyaller, kaydırınca cihaza inen kamera |
| `tur.js` | Ortez turu: kaydırdıkça ilerleyen kamera (ana sayfa ve ortez sayfası) |
| `sahne.js` | Gerçek zamanlı 3B Myola Dot |
| `myola.js` | Ana sayfa: üç ölçüm, iki sinyal benzetimi, kaydırma hareketleri |
| `ortez.js` | Ortez sayfası: sürüklenen kol, EMG monitörü |

Yerelde çalıştırmak için: `npx --yes serve .`

GitHub Pages `main` dalının kökünü yayınlar. `main`'e giden her değişiklik canlıya çıkar. Alan adı Hostinger'da kayıtlıdır ve `CNAME` dosyasıyla bağlanır; bu dosyayı silmeyin.

## Görseller

Ana sayfadaki cihaz gerçek zamanlı 3B'dir: `sahne.js` çizer, `model/dot.bin` modeldir (gzip ile sıkışık, yama yalnız dış görünümüyle), `vendor/uc.js` [three.js](https://threejs.org) 0.180'in kullandığımız kısmıdır (MIT). `img/gece/` giriş sahnesinde sürüklenen kolun kareleridir (45° ile 117° arası, 3° adım), `img/dal/` kola yaklaşan kameradır (48 kare). Sonunda `k` olan klasörler telefon içindir. Ara konumlar ekran kartında, `yol.json` içindeki izdüşümle doldurulur.

`img/` içindeki görseller 3B modelden üretilmiş temsili görsellerdir, gerçek prototip fotoğrafı değildir. `img/kol/` sürüklenen kolun 45° ile 126° arasındaki kareleridir (`f` geniş ekran, `m` telefon). `img/tur/` ve `img/tur-mobil/` kaydırdıkça ilerleyen kamera sahnesidir; aradaki konumları `tur.js`, `yol.json` içindeki kamera yoluna göre ekran kartında doldurur. `img/emg/` elektrotların yakın planıdır. Vücut modeli [MakeHuman](https://github.com/makehumancommunity/makehuman) projesinden, CC0 lisanslıdır. Model ve sahne betikleri `kaynak/3b/` klasöründedir.

Kareleri yeniden üretmek için (Python 3.13, `pip install bpy==5.3.1 numpy pillow`, NVIDIA kart):

```bash
git clone --depth 1 https://github.com/makehumancommunity/makehuman ../makehuman
python kaynak/3b/render.py kol
python kaynak/3b/render.py tur
python kaynak/3b/render.py tur-mobil
```

Myola Dot'un 3B modeli bu herkese açık depoda durmaz, ekibin proje klasöründedir.
