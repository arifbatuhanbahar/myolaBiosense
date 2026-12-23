# Myola BioSense, asistan rehberi

Omuz ve dirsek rehabilitasyonu için sensörlü dinamik ortez geliştiren girişimin tanıtım sitesi. Dil Türkçe.

- GitHub Pages, `main` dalı. Derleme yok, yollar göreli (`./style.css`).
- `index.html` herkese hitap eder. Mühendislik ayrıntısı `teknik.html`'e gider.
- Ürün laboratuvar prototipidir (TRL 4). Klinik sonuç, referans, ortak ya da sertifika bilgisi doğrulanmadan eklenmez; hedef değerler hedef olarak yazılır.
- Metin sade ve somut olur: slogan, kısaltma yığını, süs amaçlı ikon ve sayaç kullanılmaz.
- Form Web3Forms üzerinden AJAX ile e-posta gönderir. `index.html` içindeki `access_key` herkese açık bir anahtardır.
- Renk ve yazı tipi: `brand-assets/README.md`.
- `img/` altındaki kol ve ortez görselleri 3B render'dır; prototip fotoğrafı gibi sunulmaz. Kaynağı `kaynak/3b/`.
- Güvenlik: iki sayfanın başındaki Content-Security-Policy yalnızca sitenin kendi dosyalarına ve Web3Forms'a izin verir. HTML'e satır içi `style`/`script` yazılmaz; dışarıdan kaynak eklenirse politika da güncellenir. Yazı tipi `font/` klasöründen gelir (OFL). Parola ve gizli anahtar depoya konmaz, depo herkese açıktır.
