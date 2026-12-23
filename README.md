# Myola BioSense

[myolabiosense.com](https://myolabiosense.com) sitesinin kaynağı. Düz HTML, CSS ve JavaScript; derleme adımı yok.

| Dosya | İçerik |
|---|---|
| `index.html` | Girişim tanıtım sayfası |
| `teknik.html` | Veri akışı, kontrol kanunu, donanım, kullanım sınırları |
| `style.css` | İki sayfanın ortak stili, renkler `:root` içinde |
| `main.js` | Kol çizimi, ölçüm şeridi, iletişim formu (yalnızca ana sayfa) |

Yerelde çalıştırmak için: `npx --yes serve .`

GitHub Pages `main` dalının kökünü yayınlar. `main`'e giden her değişiklik canlıya çıkar. Alan adı Hostinger'da kayıtlıdır ve `CNAME` dosyasıyla bağlanır; bu dosyayı silmeyin.

## Görseller

`img/` içindeki görseller 3B modelden üretilmiş temsili görsellerdir, gerçek prototip fotoğrafı değildir. `img/kol/` sürüklenen kolun 45° ile 126° arasındaki kareleridir (`f` geniş ekran, `m` telefon). Vücut modeli [MakeHuman](https://github.com/makehumancommunity/makehuman) projesinden, CC0 lisanslıdır. Model ve sahne betikleri `kaynak/3b/` klasöründedir.
