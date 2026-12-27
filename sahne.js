/* Myola Dot'un gerçek zamanlı 3B sahnesi. Kaydırma kamerayı ve parçaları sürer, sürükleme cihazı çevirir.
   Model kaynak/dot/model.py ile yazılır. Birim mm; x uzun eksen, y yukarı. */
let U;   // three.js, bölüme yaklaşınca iner
const { $, clamp, still, glide, ratio } = Myola, akis = Myola.sahne(document.getElementById("dot"));
const en = document.documentElement.lang === "en", yaz = (tr, eng) => (en ? eng : tr);
const section = $("dot"), stage = section.querySelector(".stage"), canvas = $("uc");
const tall = matchMedia("(max-aspect-ratio:9/10)");

/* Duraklar. az, el: kameranın yönü (derece), d: uzaklığı, x y z: baktığı nokta,
   m: modülün yamadan yüksekliği, t: modülün devrilme açısı, a: açıklığı, y0: yamanın aşağı inişi,
   g: telefonda kadraja sığacak genişlik (mm), k: kas elektrotlarının atımı, l: laktat bölümünün atımı */
const DURAK = [
  { g: 82, az: 28, el: 30, d: 150, x: 0, y: 5, z: 0, m: 0, t: 0, a: 0, y0: 0, k: 0, l: 0 },
  { g: 80, az: -10, el: 15, d: 176, x: 3, y: 23, z: 0, m: 33, t: 64, a: 0, y0: 0, k: 0, l: 0 },
  { g: 80, az: 36, el: 27, d: 134, x: -1, y: 2, z: 0, m: 120, t: 20, a: 0, y0: 0, k: 1, l: 0 },
  { g: 44, az: 76, el: 47, d: 116, x: -9, y: 1, z: 1, m: 130, t: 0, a: 0, y0: 0, k: 0, l: 1 },
  { g: 64, az: 326, el: 25, d: 192, x: 7.6, y: 38, z: 0, m: 14, t: 0, a: 1, y0: 130, k: 0, l: 0 },
  { g: 86, az: 388, el: 36, d: 158, x: 0, y: 5, z: 0, m: 0, t: 0, a: 0, y0: 0, k: 0, l: 0 },
];
const SON = DURAK.length - 1;
const AYRIK = { ayak: 0, taban: 0, kart: 11, pil: 23, conta: 34, kapak: 42 };
const YER = { yama: 0, citcit: 0 };
const ETIKET = [
  [yaz("Elektrot çıtçıtları", "Electrode snaps"), "citcit", [17.6, 4.6, 7.1], 2],
  [yaz("Laktat bölümü", "Lactate section"), "yama", [-23.2, 2, 0], 3],
  [yaz("Kapak", "Cover"), "kapak", [27.5, 11, 6], 4],
  [yaz("Pil, 180 mAh", "Battery, 180 mAh"), "pil", [-10, 10.6, 0], 4, 1],
  [yaz("Kas sinyali çipi", "Muscle signal chip"), "kart", [5.6, 5.4, -0.4], 4, 1],
  [yaz("Bluetooth’lu işlemci", "Bluetooth processor"), "kart", [20.8, 6.3, 0], 4],
];

// Duraklar arasında hızı süren eğri: kamera hiçbir durakta aniden durmaz
function ara(p) {
  const i = clamp(Math.floor(p), 0, SON - 1), f = p - i, s = {}, A = DURAK[i], B = DURAK[i + 1], O = DURAK[Math.max(0, i - 1)], C = DURAK[Math.min(SON, i + 2)];
  const g = f;
  for (const k in A) {
    const d = B[k] - A[k], e0 = A[k] - O[k], e1 = C[k] - B[k];
    // tek yönlü kübik: ara değerler iki durağın dışına taşmaz
    const m0 = i && e0 * d > 0 ? (2 * e0 * d) / (e0 + d) : 0, m1 = i < SON - 1 && e1 * d > 0 ? (2 * e1 * d) / (e1 + d) : 0;
    const g2 = g * g, g3 = g2 * g;
    s[k] = (2 * g3 - 3 * g2 + 1) * A[k] + (g3 - 2 * g2 + g) * m0 * 0.5 + (3 * g2 - 2 * g3) * B[k] + (g3 - g2) * m1 * 0.5;
  }
  return s;
}

function studyo(r) {   // yansıyan ışıklar: büyük yumuşak kutular
  const s = new U.Scene(), kutu = new U.BoxGeometry(1, 1, 1);
  const koy = (c, g, x, y, z, w, h, d, side) => { const m = new U.Mesh(kutu, new U.MeshBasicMaterial({ color: new U.Color(c).multiplyScalar(g), side: side ?? U.FrontSide })); m.position.set(x, y, z); m.scale.set(w, h, d); s.add(m); };
  koy("#2a2030", 0.5, 0, 0, 0, 30, 30, 30, U.BackSide);
  koy("#fff4ef", 5.2, -6, 11, 3, 7, 0.2, 5);
  koy("#ff6f88", 6, 12, 2, -3, 0.2, 10, 5);
  koy("#3f6bff", 7, -12, 1, -3, 0.2, 9, 6);
  koy("#ffd9df", 4, 2, 5, -13, 14, 1.6, 0.2);
  koy("#4a2434", 0.5, 0, -13, 0, 26, 0.2, 26);
  const p = new U.PMREMGenerator(r), t = p.fromScene(s, 0.035).texture;
  p.dispose();
  return t;
}

const P = (color, roughness, o) => new U.MeshPhysicalMaterial({ color, roughness, ...o });
const MALZEME = {
  govde: () => P("#f1f0ef", 0.42, { clearcoat: 0.25, clearcoatRoughness: 0.38 }),
  kumas: () => P("#edeae8", 0.86, { sheen: 0.4, sheenRoughness: 0.6 }),
  bolge: () => P("#123fd0", 0.5), mavi: () => P("#1746d1", 0.45), pembe: () => P("#f08a9b", 0.5), murekkep: () => P("#221a24", 0.5),
  celik: () => P("#d5d7dc", 0.2, { metalness: 1 }), altin: () => P("#e2b45c", 0.26, { metalness: 1 }), kalkan: () => P("#c9ccd1", 0.32, { metalness: 1 }),
  kart: () => P("#17357c", 0.36, { clearcoat: 0.6, clearcoatRoughness: 0.2 }), cip: () => P("#1d1c20", 0.42), kond: () => P("#c9a47a", 0.5),
  pil: () => P("#c9cdd4", 0.32, { metalness: 0.75 }), etiket: () => P("#ffffff", 0.6),
  led: () => P("#dfe8ff", 0.3, { emissive: "#6f95ff", emissiveIntensity: 1 }),
};

async function modeli() {
  const r = await fetch("./model/dot.bin");
  if (!r.ok) throw new Error("model yok");
  const b = await new Response(new Blob([await r.arrayBuffer()]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  const n = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), o = 4 + n;
  const parca = {}, mat = {};
  const resim = new U.TextureLoader().load("./img/dot/logo.webp", () => uyan());
  resim.colorSpace = U.SRGBColorSpace; resim.anisotropy = 8;
  for (const q of h.parca) {
    const g = new U.BufferGeometry(), ham = new Int16Array(b, o + q.o[0], q.n * 3), yer = new Float32Array(q.n * 3), nor = new Float32Array(q.n * 3), hn = new Int8Array(b, o + q.o[1], q.n * 4);
    for (let i = 0; i < q.n; i++) {   // z yukarıdan y yukarıya
      yer[i * 3] = ham[i * 3] * h.olcek; yer[i * 3 + 1] = ham[i * 3 + 2] * h.olcek; yer[i * 3 + 2] = -ham[i * 3 + 1] * h.olcek;
      nor[i * 3] = hn[i * 4] / 127; nor[i * 3 + 1] = hn[i * 4 + 2] / 127; nor[i * 3 + 2] = -hn[i * 4 + 1] / 127;
    }
    g.setAttribute("position", new U.BufferAttribute(yer, 3)); g.setAttribute("normal", new U.BufferAttribute(nor, 3));
    g.setIndex(new U.BufferAttribute(new Uint16Array(b, o + q.o[2], q.i), 1));
    let m = mat[q.m];
    if (q.m === "logo") {
      const xs = [], zs = []; for (let i = 0; i < 4; i++) { xs.push(yer[i * 3]); zs.push(yer[i * 3 + 2]); }
      const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), uv = new Float32Array(8);
      for (let i = 0; i < 4; i++) { uv[i * 2] = (xs[i] - x0) / (x1 - x0); uv[i * 2 + 1] = (z1 - zs[i]) / (z1 - z0); }
      g.setAttribute("uv", new U.BufferAttribute(uv, 2));
      m = new U.MeshStandardMaterial({ map: resim, transparent: true, roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -2 });
    }
    m ||= mat[q.m] = MALZEME[q.m]();
    if (q.m === "kart") {
      const uv = new Float32Array(q.n * 2);
      for (let i = 0; i < q.n; i++) { uv[i * 2] = (yer[i * 3] - 7.6 + 21) / 42; uv[i * 2 + 1] = (13 - yer[i * 3 + 2]) / 26; }
      g.setAttribute("uv", new U.BufferAttribute(uv, 2));
      if (!m.map) { m.map = kartResmi(); m.color.set("#ffffff"); }
    }
    const e = new U.Mesh(g, m);
    e.castShadow = q.m !== "logo"; e.receiveShadow = true;
    (parca[q.p] ||= new U.Group()).add(e);
  }
  return { parca, mat };
}

function kartResmi() {   // kartın üstündeki yollar ve delikler, süs amaçlı
  const c = document.createElement("canvas"), k = 32; c.width = 42 * k; c.height = 26 * k;
  const g = c.getContext("2d");
  g.scale(k, k); g.fillStyle = "#17357c"; g.fillRect(0, 0, 42, 26); g.lineCap = g.lineJoin = "round";
  let q = 9; const rast = () => (q = (q * 16807) % 2147483647) / 2147483647;
  g.strokeStyle = "#2c55b4";
  for (let i = 0; i < 74; i++) {   // 45 derece kırılan yollar
    let x = Math.round(rast() * 84) / 2, y = Math.round(rast() * 52) / 2; g.lineWidth = rast() > 0.8 ? 0.5 : 0.17;
    g.beginPath(); g.moveTo(x, y);
    for (let j = 0; j < 3; j++) { const u = 1 + rast() * 5, s = rast() > 0.5 ? 1 : -1, n = j % 2; x += u * (rast() > 0.35 ? 1 : -1); if (n) y += u * s; g.lineTo(x, y); }
    g.stroke();
    g.fillStyle = "#c9a45a"; g.beginPath(); g.arc(x, y, 0.3, 0, 7); g.fill(); g.fillStyle = "#0b1a3f"; g.beginPath(); g.arc(x, y, 0.14, 0, 7); g.fill();
  }
  g.strokeStyle = "#e9edf8"; g.lineWidth = 0.13; g.strokeRect(16, 9.6, 6.2, 6.2); g.strokeRect(5, 5.2, 3.8, 3.8);
  g.fillStyle = "#e9edf8"; g.font = "700 1.7px 'Schibsted Grotesk', sans-serif"; g.fillText("MYOLA DOT", 3.4, 23.6);
  const t = new U.CanvasTexture(c); t.colorSpace = U.SRGBColorSpace; t.anisotropy = 8; return t;
}

function golgeResmi(w, h, r, blur) {   // zeminin yumuşak gölgesi
  const c = document.createElement("canvas"), k = 4; c.width = (w + blur * 6) * k; c.height = (h + blur * 6) * k;
  const g = c.getContext("2d");
  g.shadowColor = "#000000"; g.shadowBlur = blur * 2 * k; g.shadowOffsetX = c.width * 2;
  g.fillStyle = "#000"; g.beginPath(); g.roundRect(c.width / 2 - (w * k) / 2 - c.width * 2, c.height / 2 - (h * k) / 2, w * k, h * k, r * k); g.fill();
  const t = new U.CanvasTexture(c); t.colorSpace = U.SRGBColorSpace;
  const m = new U.Mesh(new U.PlaneGeometry(c.width / k, c.height / k), new U.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false }));
  m.rotation.x = -Math.PI / 2;
  return m;
}

let r, scene, cam, gunes, parca, mat, modul, golge, halka = [], notlar = [], raf = 0, last = 0, seen = false, zaman = 0;
const yol = { x: 0, v: 0 }, donus = { x: 0, v: 0 }, egim = { x: 0, v: 0 }, bakis = { x: 0, v: 0, y: 0, w: 0 }, gir = { x: 0, v: 0 };
let kalite = 1, yavas = 0, solma = 1;
let elle = null, elAz = 0, elEl = 0, faX = 0, faY = 0;

// Her yazı okunurken sahne de o duraktadır
const ilerleme = () => akis.konum();

function boyut() {
  const w = stage.clientWidth, h = stage.clientHeight, q = Math.min(ratio(), Math.sqrt(3.6e6 / (w * h))) * kalite;
  r.setPixelRatio(q); r.setSize(w, h, false);
  cam.aspect = w / h;
  // yazıya yer: geniş ekranda cihaz sağda, telefonda yukarıda
  if (tall.matches) cam.setViewOffset(w, h, 0, h * 0.15, w, h); else cam.setViewOffset(w, h, -w * 0.17, 0, w, h);
  cam.updateProjectionMatrix();
}

const v = {};
function ciz() {
  const p = clamp(yol.x, 0, SON), s = ara(p), w = stage.clientWidth, h = stage.clientHeight, D = Math.PI / 180;
  // modül gelirken yama hâlâ görünür: sahne hiç boş kalmaz
  if (s.m > 14) s.m = 14 + (s.m - 14) ** 2 / 112;
  s.y0 = s.y0 ** 2 / 130;
  const nefes = still.matches ? 0 : Math.sin(zaman * 1.1);
  const giris = 1 - gir.x;
  // dar ekranda aynı kadraj için kamera geri çekilir
  const uzak = tall.matches ? s.g / (0.4617 * cam.aspect) : s.d * clamp(1.62 / cam.aspect, 1, 1.5);
  const az = (s.az + donus.x + bakis.x * 7 - giris * 50) * D, el = clamp(s.el + egim.x + bakis.y * 5 + giris * 14, 4, 86) * D;
  v.hedef.set(s.x, s.y, s.z);
  cam.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(uzak).add(v.hedef);
  cam.lookAt(v.hedef);

  const sal = nefes * 0.5 * clamp(s.m / 12 + s.a, 0, 1);
  modul.position.set(7.6, s.m + sal + giris * 26, 0);
  modul.rotation.set(0, 0, 0);
  modul.rotation.x = -s.t * D; modul.rotation.z = s.t * 0.12 * D;
  for (const n in AYRIK) { const q = parca[n]; q.position.y = s.a * AYRIK[n]; if (s.a) q.position.y += nefes * s.a * (AYRIK[n] / 42) * 0.8; }
  modul.visible = s.m < 108;
  for (const n in YER) { parca[n].position.y = -s.y0; parca[n].visible = s.y0 < 125; }
  golge.material.opacity = 0.62 * clamp(1 - s.y0 / 12, 0, 1);

  halka.forEach((e, i) => {
    const kas = i < 6, g = kas ? s.k : s.l, f = still.matches ? 0.45 : (zaman * (kas ? 0.9 : 0.42) + (i % 2) * 0.5 + (kas ? Math.floor(i / 2) * 0.11 : 0)) % 1;
    e.visible = g > 0.01 && s.y0 < 100;
    if (!e.visible) return;
    const o = 1 + f * (kas ? 1.15 : 0.55);
    e.position.y = 2.08 - s.y0; e.scale.set(o, o, 1); e.material.opacity = g * g * (1 - f) * (1 - f) * 0.95;
  });
  mat.bolge.emissiveIntensity = s.l * (0.35 + 0.2 * Math.sin(zaman * 2.6));
  mat.led.emissiveIntensity = 1.1 + 0.9 * Math.sin(zaman * 2.2);

  gunes.shadow.intensity = s.a > 0.02 ? 0.45 + 0.4 * s.a : clamp(1 - s.m / 26, 0.18, 1);
  gunes.target.position.set(s.x, s.y, 0); gunes.position.set(s.x - 40, s.y + 95, 48);
  r.render(scene, cam);

  for (const [e, n, at, d, solda] of notlar) {
    const o = clamp(1.25 - Math.abs(p - d) * 3.4, 0, 1);
    e.style.visibility = o ? "visible" : "hidden";
    if (!o) continue;
    v.a.set(...at); if (n in AYRIK) v.a.x -= 7.6;
    parca[n].localToWorld(v.a); v.a.project(cam);
    const x = (v.a.x * 0.5 + 0.5) * w, y = (0.5 - v.a.y * 0.5) * h, gen = e.offsetWidth, sag = solda ? x - gen > 6 : x + gen + 6 > w;
    e.classList.toggle("sol", sag);
    e.style.opacity = o; e.style.transform = `translate3d(${(sag ? x - e.offsetWidth : x).toFixed(1)}px,${y.toFixed(1)}px,0)`;
  }
}

function tur(t) {
  raf = 0;
  if (!seen || !parca) return;
  const ham = t - last, dt = Math.min(ham / 1000, 0.05); last = t;
  // Ekran kartı yetişemiyorsa çözünürlük düşer, akıcılık korunur
  yavas = clamp(yavas + (ham > 21 ? 1 : -2), 0, 60);
  if (yavas === 60 && kalite > 0.6) { kalite *= 0.8; yavas = 0; boyut(); }
  const to = ilerleme(), gizli = akis.gorunur(scrollY) < 0.004;
  let solar = false;
  if (still.matches) {   // hareketi azaltılmış ekranda duraklar birbirine solarak geçer
    gir.x = 1;
    const uzak = to !== yol.x;
    solma = clamp(solma + (uzak ? -dt : dt) / 0.22, 0, 1); canvas.style.opacity = solma === 1 ? "" : solma;
    if (uzak && !solma) yol.x = to;
    solar = uzak || solma < 1;
  } else {
    zaman += dt;
    if (Math.abs(to - yol.x) > 2) { yol.x = to; yol.v = 0; } else glide(yol, to, dt, 8);
    glide(gir, akis.gorunur(scrollY) > 0.08 ? 1 : 0, dt, 2.4);
    const bx = { x: bakis.x, v: bakis.v }, by = { x: bakis.y, v: bakis.w };
    glide(bx, faX, dt, 4); glide(by, faY, dt, 4);
    Object.assign(bakis, { x: bx.x, v: bx.v, y: by.x, w: by.v });
  }
  if (elle) { glide(donus, elAz, dt, 16); glide(egim, elEl, dt, 16); }
  else {   // bırakınca kendi yönüne yavaşça döner
    glide(donus, 0, dt, 1.5); glide(egim, 0, dt, 1.8);
  }
  if (gizli) { yavas = 0; raf = 0; return; }   // görünmüyorsa çizme, kaydırma yeniden uyandırır
  ciz();
  const durgun = still.matches && !solar && !elle && Math.abs(donus.x) < 0.05 && Math.abs(egim.x) < 0.05;
  if (!durgun) raf = requestAnimationFrame(tur);
}
function uyan() { if (!raf && parca && seen) { last = performance.now(); raf = requestAnimationFrame(tur); } }

async function kur() {
  try {
    U = await import("./vendor/uc.js");
    r = new U.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
    if (typeof DecompressionStream === "undefined") throw new Error("eski tarayıcı");
    r.toneMapping = U.NeutralToneMapping; r.toneMappingExposure = 1;
    r.shadowMap.enabled = true; r.shadowMap.type = U.PCFShadowMap;
    scene = new U.Scene(); scene.environment = studyo(r); scene.environmentIntensity = 0.72;
    cam = new U.PerspectiveCamera(26, 1, 20, 1400);
    gunes = new U.DirectionalLight("#fffaf6", 1.75); gunes.castShadow = true;
    const q = gunes.shadow; q.mapSize.set(2048, 2048); q.camera.left = q.camera.bottom = -58; q.camera.right = q.camera.top = 58; q.camera.near = 10; q.camera.far = 260; q.bias = -0.0006; q.normalBias = 0.08; q.radius = 7;
    scene.add(gunes, gunes.target);
    v.hedef = new U.Vector3(); v.a = new U.Vector3();
    const M = await modeli();
    mat = M.mat; mat.bolge.emissive.set("#2f62ff");
    modul = new U.Group(); scene.add(modul);
    for (const n in AYRIK) { const g = M.parca[n]; g.children.forEach((e) => e.geometry.translate(-7.6, 0, 0)); modul.add(g); }
    for (const n in YER) scene.add(M.parca[n]);
    golge = golgeResmi(69, 35, 13, 3.2); golge.position.set(1.2, -0.15, 1.4); scene.add(golge);
    for (const [x, z] of [[-2.4, 7.1], [17.6, 7.1], [7.6, -7.7]]) for (let i = 0; i < 2; i++) halka.push(halkaYap("#e2465f", 5.3, 6.1, x, z));
    for (let i = 0; i < 2; i++) { halka.push(halkaYap("#1746d1", 0, 0, -23.2, 0)); }
    notlar = ETIKET.map(([metin, n, at, d, solda]) => { const e = document.createElement("span"); e.className = "etiket"; const i = document.createElement("i"); i.textContent = metin; e.append(i); stage.append(e); return [e, n, at, d, solda]; });
    boyut(); yol.x = ilerleme(); parca = M.parca;
    await r.compileAsync?.(scene, cam);   // gölgelendiriciler önceden derlenir, ilk görünüşte takılmaz
    ciz(); stage.classList.add("ready");
    uyan();
  } catch (e) { console.warn("3B sahne açılamadı:", e.message); stage.classList.add("yok"); }
}
function cerceve(Tur, w, h, k) {   // yuvarlak köşeli dikdörtgen çizgisi
  const c = new Tur(), x = w / 2, y = h / 2;
  c.moveTo(-x + k, -y); c.lineTo(x - k, -y); c.absarc(x - k, -y + k, k, -Math.PI / 2, 0); c.lineTo(x, y - k); c.absarc(x - k, y - k, k, 0, Math.PI / 2);
  c.lineTo(-x + k, y); c.absarc(-x + k, y - k, k, Math.PI / 2, Math.PI); c.lineTo(-x, -y + k); c.absarc(-x + k, -y + k, k, Math.PI, Math.PI * 1.5);
  return c;
}
function halkaYap(c, a, b, x, z) {   // a yoksa laktat bölümünün kenar çizgisi
  let g;
  if (a) g = new U.RingGeometry(a, b, 72); else { const s = cerceve(U.Shape, 14.6, 21.1, 5.5); s.holes.push(cerceve(U.Path, 13.4, 19.9, 4.9)); g = new U.ShapeGeometry(s, 16); }
  const m = new U.Mesh(g, new U.MeshBasicMaterial({ color: c, transparent: true, depthWrite: false, toneMapped: false }));
  m.rotation.x = -Math.PI / 2; m.position.set(x, 2.08, z); scene.add(m); return m;
}

canvas.addEventListener("pointerdown", (e) => { if (e.button) return; elle = { id: e.pointerId, x: e.clientX, y: e.clientY, a: donus.x, b: egim.x }; elAz = donus.x; elEl = egim.x; canvas.setPointerCapture(e.pointerId); stage.classList.add("tut"); uyan(); });
canvas.addEventListener("pointermove", (e) => {
  if (elle && e.pointerId === elle.id) { elAz = elle.a - (e.clientX - elle.x) * 0.45; elEl = clamp(elle.b + (e.clientY - elle.y) * 0.25, -40, 55); }
  else if (e.pointerType === "mouse") { faX = -(e.clientX / innerWidth - 0.5) * 2; faY = (e.clientY / innerHeight - 0.5) * 2; }
});
const birak = () => { elle = null; stage.classList.remove("tut"); };
canvas.addEventListener("pointerup", birak); canvas.addEventListener("pointercancel", birak); canvas.addEventListener("lostpointercapture", birak);
new IntersectionObserver((s, io) => { if (s.some((e) => e.isIntersecting)) { io.disconnect(); kur(); } }, { rootMargin: "300% 0px" }).observe(section);
new IntersectionObserver((s) => { seen = s.at(-1).isIntersecting; uyan(); }).observe(section);
addEventListener("scroll", uyan, { passive: true });
addEventListener("resize", () => { if (parca) { boyut(); uyan(); } });
