# Myola BioSense, asistan rehberi

Kas yorgunluğunu EMG ve ter laktatıyla izleyen giyilebilir sistem (Myola Dot) geliştiren girişimin tanıtım sitesi. Dil Türkçe.

- GitHub Pages, `main` dalı. Derleme yok, yollar göreli (`./style.css`). Bağlantılarda dosya adı yazılmaz: `./`, `./en`, `./ortez`, `./teknik` (GitHub Pages `.html` ekini kendisi bulur). `adres.js` eski `.html` adreslerini adres çubuğunda sadeleştirir.
- `index.html` güncel projeyi herkese anlatır. `ortez.html` ve `teknik.html` 2026'da iki ödül alan, geliştirmesine ara verilen ortezi anlatır.
- Myola Dot tasarım aşamasındadır: kart üretilmedi, hiçbir parça insanda denenmedi. "Ölçüyor" yerine "ölçmeyi hedefliyor" yazılır. EMG ile laktatı birlikte ölçmek yenilik diye sunulmaz, önceki yayınlar var. Bütçe ve danışman adı yazılmaz. Yöntemin ayrıntısı (gecikme ve ağırlık hesabı, yama geometrisi) patent incelemesinden önce ne siteye ne bu herkese açık depoya yazılır. Klinik sonuç, referans, ortak ya da sertifika bilgisi doğrulanmadan eklenmez; hedef değerler hedef olarak yazılır.
- Metin sade ve somut olur: slogan, kısaltma yığını, süs amaçlı ikon ve sayaç kullanılmaz.
- Form Web3Forms üzerinden AJAX ile e-posta gönderir. `index.html` içindeki `access_key` herkese açık bir anahtardır.
- Görünüm: 3B sahne koyu, anlatım bölümleri (`.aydin`) beyaz zeminde marka pembesi ve mavisiyle, hareketsiz ve sade. Beyaz bölümlerde rengin anlamı vardır: kas sinyali pembe, ter laktatı mavi, kan laktatı koyu gri; Myola Dot çerçevesiz, beyaz zeminde kenarı olmayan açık mavi bir ışığın önünde durur (sabit duran pencere kullanılmaz), kart pembe zeminde; ekip adları siyahtır; bu bölümlerdeki kol gün ışığında ve cilt rengindedir (`uzay.js` `kucuk`, `gun`), koyu sahnedeki kol koyu kalır. Zemin renkleri değişirse `akis.js` içindeki duraklar da değişir. Koyudan beyaza geçiş `.aydin` üstündeki geçiş zeminiyle yapılır, sert kenar bırakılmaz. Telefonda model üstte, altta tek yazı durur. Yalnız 3B bölümde parmak sayfayı değil sahneyi sürer (bir kaydırış bir yazı, `sahne.js`); ilk yazıdan yukarı, son yazıdan aşağı ve beyaz bölümlerde kaydırma tarayıcınındır, tutulmaz.
- Telefonda 3B bölüm kısadır: `.beat.uzun` yazıları ve kamera durakları `sahne.js` tarafından atlanır. Yazı eklenir ya da çıkarılırsa `style.css` içindeki dokunmatik `.giris` yüksekliği (6.03 = durak sayısı + 0.03) güncellenir.
- Renk ve yazı tipi: `brand-assets/README.md`.
- `img/` altındaki kol ve ortez görselleri 3B render'dır; prototip fotoğrafı gibi sunulmaz. Kaynağı `kaynak/3b/`.
- `style.css` ya da betikler değişince HTML'deki `?v=` sayısı artırılır.
- Güvenlik: sayfaların başındaki Content-Security-Policy yalnızca sitenin kendi dosyalarına ve Web3Forms'a izin verir. HTML'e satır içi `style`/`script` yazılmaz; dışarıdan kaynak eklenirse politika da güncellenir. Yazı tipi `font/` klasöründen gelir (OFL). Parola ve gizli anahtar depoya konmaz, depo herkese açıktır.
