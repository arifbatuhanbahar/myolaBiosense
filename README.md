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
| `akis.js` | Sayfanın akışı: yumuşak kaydırma ([Lenis](https://github.com/darkroomengineering/lenis), MIT, `vendor/lenis.js`), eriyen sahne geçişleri, sayfa içi bağlantılar |
| `film.js` | Ana sayfanın filmi: sürüklenen kol, akan sinyaller, ortez, cihaza iniş ve cihazın içi; yazılar ve kamera aynı zaman çizelgesini izler |
| `tur.js` | Ortez turu: kaydırdıkça ilerleyen kamera (ortez sayfası) |
| `myola.js` | Ana sayfa: üç ölçüm, iki sinyal benzetimi, kaydırma hareketleri |
| `ortez.js` | Ortez sayfası: sürüklenen kol, EMG monitörü |

Yerelde çalıştırmak için: `npx --yes serve .`

GitHub Pages `main` dalının kökünü yayınlar. `main`'e giden her değişiklik canlıya çıkar. Alan adı Hostinger'da kayıtlıdır ve `CNAME` dosyasıyla bağlanır; bu dosyayı silmeyin.

## Görseller

Ana sayfa tek bir kesintisiz çekim gibi ilerler. Kareler `img/film/` altındadır, saydam arka planlıdır ve aynı kamera, aynı stüdyo ışığıyla render alınmıştır:

| Klasör | Kare | Sahne |
|---|---|---|
| `kol` | 25 | Sürüklenen kol, 45° ile 117° arası, 3° adım |
| `ortez` | 144 | Aynı kolda ortez; kamera elektrotlara, üniteye, makaraya uğrar ve başladığı yere döner |
| `inis` | 56 | Koldan Myola Dot'a iniş |
| `ic` | 176 | Cihaz koldan ayrılır, açılır, yeniden kapanır |

Bir setin son karesi sonrakinin ilk karesiyle aynı kameradadır, geçişler bu yüzden erimedir. Sonunda `-dik` olan klasörler telefon içindir. Ara konumlar ekran kartında, `yol.json` içindeki izdüşümle doldurulur.

`img/` içindeki görseller 3B modelden üretilmiş temsili görsellerdir, gerçek prototip fotoğrafı değildir. `img/kol/` sürüklenen kolun 45° ile 126° arasındaki kareleridir (`f` geniş ekran, `m` telefon). `img/tur/` ve `img/tur-mobil/` kaydırdıkça ilerleyen kamera sahnesidir; aradaki konumları `tur.js`, `yol.json` içindeki kamera yoluna göre ekran kartında doldurur. `img/emg/` elektrotların yakın planıdır. Vücut modeli [MakeHuman](https://github.com/makehumancommunity/makehuman) projesinden, CC0 lisanslıdır. Model ve sahne betikleri `kaynak/3b/` klasöründedir.

Kareleri yeniden üretmek için (Python 3.13, `pip install bpy==5.3.1 numpy pillow`, NVIDIA kart):

```bash
git clone --depth 1 https://github.com/makehumancommunity/makehuman ../makehuman
python kaynak/3b/render.py kol
python kaynak/3b/render.py tur
python kaynak/3b/render.py tur-mobil
```

Myola Dot'un 3B modeli bu herkese açık depoda durmaz, ekibin proje klasöründedir.
