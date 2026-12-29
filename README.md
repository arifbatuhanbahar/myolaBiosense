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
| `ortak.js` | EMG benzetimi, iz çizimi, iletişim formu |
| `adres.js` | Eski `.html` adresleriyle gelenlerin adres çubuğunu sadeleştirir (`/ortez.html` → `/ortez`) |
| `akis.js` | Sayfanın akışı: yumuşak kaydırma ([Lenis](https://github.com/darkroomengineering/lenis), MIT, `vendor/lenis.js`), eriyen sahne geçişleri, sayfa içi bağlantılar |
| `uzay.js` | Canlı 3B dünya: modeller, malzemeler, stüdyo ışığı, ortezin takılması, kamera |
| `sahne.js` | Ana sayfanın sabit sahnesi: duraklar, yazılar, sinyal izleri, elle çevirme |
| `vitrin.js` | Aşağıdaki bölümlerin canlı 3B görünümleri: elle çevrilen cihaz, kart ve ortez |
| `myola.js` | Ana sayfa: üç ölçüm, iki sinyal benzetimi, kaydırma hareketleri |
| `ortez.js` | Ortez sayfası: hedef açı, EMG monitörü, görünümlerin kamera ayarları |

Yerelde çalıştırmak için: `npx --yes serve .`

GitHub Pages `main` dalının kökünü yayınlar. `main`'e giden her değişiklik canlıya çıkar. Alan adı Hostinger'da kayıtlıdır ve `CNAME` dosyasıyla bağlanır; bu dosyayı silmeyin.

## Görseller

Myola Dot, ortez ve gösterim kolu hazır kare değildir, ziyaretçinin ekran kartında canlı çizilir (three.js, `vendor/uc.js`). Modeller `model/dot.bin`, `model/kol.bin` ve `model/cihaz.bin` (ortez, açılıştan sonra iner) içindedir: gzip ile sıkışık, konum, normal, çevresel gölge ve dokuma koordinatı. Duraklar ve kamera `sahne.js` içindeki `DURAK` listesindedir. Ekran kartı yetişemezse çözünürlük kendiliğinden düşer. `img/dot/ilk.webp` ve `ilk-dik.webp`, sahne açılana kadar görünen ilk karedir; ortez sayfasında bu iş `img/ortez.webp`'nindir.

Bütün görseller 3B tasarımdır, prototip fotoğrafı değildir. Gösterim kolunun biçimi [MakeHuman](https://github.com/makehumancommunity/makehuman) projesinden, CC0 lisanslıdır. Ortezin model betikleri `kaynak/3b/` klasöründedir.

Myola Dot'un 3B modeli bu herkese açık depoda durmaz, ekibin proje klasöründedir.
