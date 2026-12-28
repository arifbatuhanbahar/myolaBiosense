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
| `uzay.js` | Canlı 3B dünya: modeller, malzemeler, stüdyo ışığı, ortezin takılması, kamera |
| `sahne.js` | Ana sayfanın sabit sahnesi: duraklar, yazılar, sinyal izleri, elle çevirme |
| `tur.js` | Ortez turu: kaydırdıkça ilerleyen kamera (ortez sayfası) |
| `myola.js` | Ana sayfa: üç ölçüm, iki sinyal benzetimi, kaydırma hareketleri |
| `ortez.js` | Ortez sayfası: sürüklenen kol, EMG monitörü |

Yerelde çalıştırmak için: `npx --yes serve .`

GitHub Pages `main` dalının kökünü yayınlar. `main`'e giden her değişiklik canlıya çıkar. Alan adı Hostinger'da kayıtlıdır ve `CNAME` dosyasıyla bağlanır; bu dosyayı silmeyin.

## Görseller

Ana sayfadaki Myola Dot, ortez ve gösterim kolu hazır kare değildir, ziyaretçinin ekran kartında canlı çizilir (three.js, `vendor/uc.js`). Modeller `model/dot.bin` ve `model/ortez.bin` içindedir: gzip ile sıkışık, konum, normal, çevresel gölge ve dokuma koordinatı. Duraklar ve kamera `sahne.js` içindeki `DURAK` listesindedir. Ekran kartı yetişemezse çözünürlük kendiliğinden düşer. `img/dot/ilk.webp` ve `ilk-dik.webp`, sahne açılana kadar görünen ilk karedir.

`img/` içindeki görseller 3B modelden üretilmiş temsili görsellerdir, gerçek prototip fotoğrafı değildir. `img/kol/` sürüklenen kolun 45° ile 126° arasındaki kareleridir (`f` geniş ekran, `m` telefon). `img/tur/` ve `img/tur-mobil/` kaydırdıkça ilerleyen kamera sahnesidir; aradaki konumları `tur.js`, `yol.json` içindeki kamera yoluna göre ekran kartında doldurur. `img/emg/` elektrotların yakın planıdır. Vücut modeli [MakeHuman](https://github.com/makehumancommunity/makehuman) projesinden, CC0 lisanslıdır. Model ve sahne betikleri `kaynak/3b/` klasöründedir.

Kareleri yeniden üretmek için (Python 3.13, `pip install bpy==5.3.1 numpy pillow`, NVIDIA kart):

```bash
git clone --depth 1 https://github.com/makehumancommunity/makehuman ../makehuman
python kaynak/3b/render.py kol
python kaynak/3b/render.py tur
python kaynak/3b/render.py tur-mobil
```

Myola Dot'un 3B modeli bu herkese açık depoda durmaz, ekibin proje klasöründedir.
