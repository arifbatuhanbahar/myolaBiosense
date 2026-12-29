/* Sitenin canlı 3B dünyası: Myola Dot, ortez ve gösterim kolu tek ışıkta, tek koordinatta.
   Birim mm, başlangıç dirsek; x öne, y yukarı, z izleyene. Modeller kaynak/dot/canli.py ve model.py ile yazılır. */
import * as U from "./vendor/uc.js?v=2";
const { clamp, glide } = Myola, RAD = Math.PI / 180;
export { U };
export const yumusa = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };

/* Dosyalar bir kez iner, iki sahne de aynı veriyi kullanır */
const acik = async (yol) => {
  const r = await fetch(yol);
  if (!r.ok) throw new Error(`${yol} yok`);
  const b = await new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  const n = new DataView(b).getUint32(0, true);
  return { b, h: JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), o: 4 + n };
};
const soluk = () => new Promise((t) => setTimeout(t, 0));   // uzun iş parçalara bölünür, sayfa arada nefes alır
let veri = null;
const oku = () => (veri ||= Promise.all([acik("./model/dot.bin?v=3"), acik("./model/kol.bin?v=1")]));
let ortezVeri = null;   // ortez açılışı bekletmez, ilk görüntüden sonra iner
const ortezOku = () => (ortezVeri ||= acik("./model/cihaz.bin?v=1"));
// sütun sütun, komşu farkı olarak yazılmış tablo
function sutun(Tip, b, o, n, m) {
  const h = new Tip(b, o, n * m), r = new Tip(n * m);
  for (let j = 0; j < m; j++) { let t = 0; for (let i = 0; i < n; i++) { r[i * m + j] = t + h[j * n + i]; t = r[i * m + j]; } }
  return r;
}

/* Dokuma ve ince pürüz: elde çizilen normal haritaları */
function doku(k, yukseklik) {
  const c = document.createElement("canvas"); c.width = c.height = k;
  const g = c.getContext("2d"), d = g.createImageData(k, k), H = new Float32Array(k * k);
  for (let y = 0; y < k; y++) for (let x = 0; x < k; x++) H[y * k + x] = yukseklik(x / k, y / k);
  const at = (x, y) => H[((y + k) % k) * k + ((x + k) % k)];
  for (let y = 0; y < k; y++) for (let x = 0; x < k; x++) {
    const a = at(x - 1, y) - at(x + 1, y), b = at(x, y + 1) - at(x, y - 1), l = Math.hypot(a, b, 1), i = (y * k + x) * 4;
    d.data[i] = 127.5 + (127.5 * a) / l; d.data[i + 1] = 127.5 + (127.5 * b) / l; d.data[i + 2] = 127.5 + 127.5 / l; d.data[i + 3] = 255;
  }
  g.putImageData(d, 0, 0);
  return c;
}
const kumasResmi = () => doku(128, (x, y) => {   // iki üst iki alt dokuma, 4 × 4 ilmek
  const u = x * 8, v = y * 8, i = Math.floor(u), j = Math.floor(v), fu = u - i - 0.5, fv = v - j - 0.5, ust = (i + j) % 4 < 2;
  const ip = (a, b) => Math.sqrt(Math.max(0, 1 - 3.6 * a * a)) * (0.75 + 0.35 * Math.cos(b * Math.PI));
  return 2.6 * (ust ? ip(fu, fv) : ip(fv, fu)) + 0.25 * Math.sin((ust ? v : u) * 40);
});

/* Stüdyo: yansıyan yumuşak kutular. Işık kameraya bağlıdır; cisim dönünce yansımalar üstünde gezinir. */
function studyo(r, gun) {
  const s = new U.Scene(), kutu = new U.BoxGeometry(1, 1, 1);
  const koy = (c, g, x, y, z, w, h, d, ic) => { const m = new U.Mesh(kutu, new U.MeshBasicMaterial({ color: new U.Color(c).multiplyScalar(g), side: ic ? U.BackSide : U.FrontSide })); m.position.set(x, y, z); m.scale.set(w, h, d); if (!ic) m.lookAt(0, 0, 0); s.add(m); };
  if (gun) {   // açık bölümler: bulutlu gün ışığı, renkli kenar şeridi yok
    koy("#eef1f7", 0.42, 0, 0, 0, 40, 40, 40, true);
    koy("#fff6ee", 9, -9, 9, 7, 8, 7, 0.1);
    koy("#ffffff", 1.6, 10, 3, 6, 4, 14, 0.1);
    koy("#ffffff", 3.2, 2, 12, -6, 13, 4, 0.1);
    koy("#c9b8ae", 0.5, 0, -12, 0, 18, 18, 0.1);
  } else {
  koy("#8a93a3", 0.045, 0, 0, 0, 40, 40, 40, true);
  koy("#fff4ec", 11, -8, 8, 5, 5, 4, 0.1);         // ana: sol üst ön
  koy("#fff4ec", 0.62, -9, 1, 9, 7, 12, 0.1);       // sol önde geniş, sönük perde: metale ve koyu kumaşa biçim verir
  koy("#9db8ff", 58, 11, 4, -5.5, 1.6, 15, 0.1);   // sağ kenar şeridi, markanın mavisi
  koy("#ff9cad", 21, -11, 2, -7, 1.6, 14, 0.1);    // sol arka şerit, markanın pembesi
  koy("#ffffff", 9, 2, 12, -7, 12, 1.5, 0.1);      // tepe: üst yüzeyde gezinen ince parıltı
  koy("#dfe6ff", 0.9, 8, 9, -9, 9, 9, 0.1);        // sağ arkada sönük geniş perde: parıltının yumuşak kuyruğu
  koy("#fff0ea", 2.6, 9, 2, 9, 1.2, 12, 0.1);      // sağ önden ince şerit
  }
  const p = new U.PMREMGenerator(r), t = p.fromScene(s, 0.02).texture;
  p.dispose();
  return t;
}

const MALZEME = {
  // Myola Dot
  govde: ["#d6d3cf", 0.42, { clearcoat: 0.6, clearcoatRoughness: 0.2 }], kumas: ["#c9c6c3", 0.9, { sheen: 0.5, sheenRoughness: 0.6 }],
  bolge: ["#0c30ac", 0.6, { clearcoat: 0.12, clearcoatRoughness: 0.4 }], mavi: ["#1746d1", 0.45], pembe: ["#ee7f92", 0.5], murekkep: ["#221a24", 0.5],
  celik: ["#c3c6cb", 0.24, { metalness: 1 }], altin: ["#e2b45c", 0.28, { metalness: 1 }], kalkan: ["#b4b8be", 0.34, { metalness: 1 }],
  kart: ["#ffffff", 0.38, { clearcoat: 0.6, clearcoatRoughness: 0.2 }], cip: ["#17171a", 0.42], kond: ["#b08c62", 0.5],
  pil: ["#b7bbc2", 0.34, { metalness: 0.75 }], etiket: ["#f2f2f2", 0.6], led: ["#dfe8ff", 0.3, { emissive: "#6f95ff" }],
  // ortez
  foam: ["#2a2a2e", 0.95], shell: ["#2c2b31", 0.46, { clearcoat: 0.15, clearcoatRoughness: 0.5 }], web: ["#212126", 0.82, { sheen: 0.35, sheenRoughness: 0.5 }], blue: ["#153fb4", 0.75, { sheen: 0.4, sheenRoughness: 0.5 }],
  white: ["#d4d1cd", 0.42, { clearcoat: 0.5, clearcoatRoughness: 0.24 }], dark: ["#141317", 0.5], alu: ["#8f9298", 0.4, { metalness: 1 }], steel: ["#a5a8ac", 0.22, { metalness: 1 }], blk: ["#0c0c0e", 0.5],
  elec: ["#e4e1dc", 0.65], sinyal: ["#ee7f92", 0.42], bluep: ["#1746d1", 0.4, { clearcoat: 0.3, clearcoatRoughness: 0.35 }], blued: ["#0d2f94", 0.5], kordon: ["#2a5cf0", 0.55],
  kol: ["#3a3a41", 0.46],
};

// kalıptan çıkmış plastiğin ince dokusu (mm)
const PURUZ = { govde: 0.006, white: 0.006, shell: 0.012, mavi: 0.005, bluep: 0.006, bolge: 0.01, kol: 0.02, cip: 0.012 };

function kartResmi() {   // kartın üstündeki yollar ve delikler, süs amaçlı
  const c = document.createElement("canvas"), k = 56; c.width = 42 * k; c.height = 26 * k;
  const g = c.getContext("2d");
  g.scale(k, k); g.fillStyle = "#17357c"; g.fillRect(0, 0, 42, 26); g.lineCap = g.lineJoin = "round";
  let q = 9; const rast = () => (q = (q * 16807) % 2147483647) / 2147483647;
  g.strokeStyle = "#2c55b4";
  for (let i = 0; i < 120; i++) {
    let x = Math.round(rast() * 84) / 2, y = Math.round(rast() * 52) / 2; g.lineWidth = rast() > 0.88 ? 0.44 : 0.13;
    g.beginPath(); g.moveTo(x, y);
    for (let j = 0; j < 3; j++) { const u = 1 + rast() * 5, s = rast() > 0.5 ? 1 : -1, n = j % 2; x += u * (rast() > 0.35 ? 1 : -1); if (n) y += u * s; g.lineTo(x, y); }
    g.stroke();
    g.fillStyle = "#c9a45a"; g.beginPath(); g.arc(x, y, 0.3, 0, 7); g.fill(); g.fillStyle = "#0b1a3f"; g.beginPath(); g.arc(x, y, 0.14, 0, 7); g.fill();
  }
  g.strokeStyle = "#e9edf8"; g.lineWidth = 0.13; g.strokeRect(16, 9.6, 6.2, 6.2); g.strokeRect(5, 5.2, 3.8, 3.8);
  g.fillStyle = "#e9edf8"; g.font = "700 1.7px 'Schibsted Grotesk', sans-serif"; g.fillText("MYOLA DOT", 3.4, 23.6);
  return c;
}

/* Parçaların takılma sırası: [başlangıç, bitiş, geldiği yön (mm), dönüş, gevşeklik] b = 0 dağınık, 1 takılı */
const TAKIM = {
  kovan: [0, 0.34, [-30, -10, 170]], on: [0.05, 0.39, [60, -30, 170]],
  emg: [0.2, 0.46, [120, 30, 90]],
  kayis1: [0.24, 0.52, null, "ust"], kayis2: [0.3, 0.58, null, "ust"], onkayis1: [0.28, 0.56, null, "on"], onkayis2: [0.34, 0.62, null, "on"],
  aski: [0.3, 0.62, [0, 110, 40]], kutu: [0.4, 0.74, [-60, 20, 190]], solenoid: [0.5, 0.82, [20, 60, 170]], mil: [0.5, 0.82, [20, 60, 170]],
  makara: [0.56, 0.88, [70, 10, 170]], teker: [0.56, 0.88, [70, 10, 170]], mandal: [0.5, 0.84, [70, -20, 150]],
};
const ONDE = new Set(["on", "onkayis1", "onkayis2", "mandal"]);
const AYRIK = { ayak: 0, taban: 0, kart: 11, pil: 23, conta: 34, kapak: 42 };

/* Canvas üstünde bir dünya kurar. ayarla(durum): parçaları yerleştirir. ciz(kamera): çizer. */
export async function dunya(canvas, { golge = 2048, enCok = 4.4e6 } = {}) {
  const r = new U.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
  const [D, O] = await oku();
  r.toneMapping = U.NoToneMapping; r.setClearColor(0, 0);
  r.shadowMap.enabled = true; r.shadowMap.type = U.PCFShadowMap;
  const sahne = new U.Scene(), kok = new U.Group(), dot = new U.Group(), modul = new U.Group(), onkol = new U.Group(), cam = new U.PerspectiveCamera(26, 1, 10, 4000);
  await soluk(); const karanlik = studyo(r); await soluk(); let gunduz = null; sahne.environment = karanlik; sahne.environmentIntensity = 1; sahne.add(kok); kok.add(dot, onkol); dot.add(modul);
  const gunes = new U.DirectionalLight("#fff2e8", 3.4); gunes.castShadow = true; gunes.shadow.mapSize.set(golge, golge); gunes.shadow.radius = 5; gunes.shadow.bias = -0.0008; gunes.shadow.intensity = 0.85;
  sahne.add(gunes, gunes.target);

  /* Malzeme: her kümenin kendi ışığı var. Işık 0 iken küme sayfanın karanlığına karışır, saydam sıralaması gerekmez. */
  const kume = {}, isik = (ad) => (kume[ad] ||= { value: 1 }), golgeli = { value: 0 }, temasi = { value: 1 }, uzaklik = { value: 200 }, acilis = { value: 1 }, ucDolu = { value: new U.Vector2() }, gunu = { value: 1 }, dokular = {};
  const yap = (tuval, o = {}) => Object.assign(new U.CanvasTexture(tuval), { anisotropy: 8, ...o });
  function malzeme(ad, k, { sol = false, map = null, cift = false, temas = false, dolu = false } = {}) {
    const [renk, rough, ek] = MALZEME[ad] || ["#ffffff", 0.55], m = new U.MeshPhysicalMaterial({ color: map ? "#ffffff" : renk, roughness: rough, ...ek });
    if (map) m.map = map;
    if (cift) m.side = U.DoubleSide;
    if (ad === "web" || ad === "blue" || ad === "foam" || ad === "kumas") {
      m.normalMap = dokular.kumas ||= yap(kumasResmi(), { wrapS: U.RepeatWrapping, wrapT: U.RepeatWrapping });
      m.normalScale = ad === "kumas" ? new U.Vector2(0.42, 0.42) : new U.Vector2(0.9, 0.9);
    }
    if (k !== "kol") { m.transparent = true; m.premultipliedAlpha = true; }   // ışığı kısılan parça kararmaz, saydamlaşır: altından cilt görünür
    const u = isik(k), puruz = PURUZ[ad] || 0;
    m.defines = { ...m.defines, ...(sol ? { SOLMA: "" } : {}), ...(dolu ? { DOLU: "" } : {}), ...(temas ? { TEMAS: "" } : {}), ...(puruz ? { PURUZ: puruz.toFixed(3) } : {}) };
    m.onBeforeCompile = (s) => {
      s.uniforms.uIsik = u; s.uniforms.uGolge = golgeli; s.uniforms.uTemas = temasi; s.uniforms.uUzak = uzaklik; s.uniforms.uAc = acilis; s.uniforms.uUc = ucDolu; s.uniforms.uGun = gunu;
      s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>
        attribute float aGolge; varying float vGolge; varying vec3 vYer;
        #ifdef SOLMA
          attribute vec2 aSol; varying float vSol; uniform float uGolge;
        #endif`).replace("#include <begin_vertex>", `#include <begin_vertex>
        vGolge = aGolge; vYer = position;
        #ifdef SOLMA
          vSol = aSol.x; vGolge = mix(aGolge, aSol.y, uGolge);
        #endif`);
      s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
        varying float vGolge; varying vec3 vYer; uniform float uIsik;
        float hs(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        float gur(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
          return mix(mix(mix(hs(i), hs(i + vec3(1,0,0)), f.x), mix(hs(i + vec3(0,1,0)), hs(i + vec3(1,1,0)), f.x), f.y), mix(mix(hs(i + vec3(0,0,1)), hs(i + vec3(1,0,1)), f.x), mix(hs(i + vec3(0,1,1)), hs(i + vec3(1,1,1)), f.x), f.y), f.z); }
        #ifdef SOLMA
          varying float vSol;
        #endif
        uniform float uTemas, uUzak, uAc, uGun; uniform vec2 uUc;`).replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        #ifdef DOLU
          { vec3 q2 = vYer * 1.5; float yakin = 1. - smoothstep(.3, 1., length(fwidth(q2))), n = gur(vYer * vec3(.05, .028, .05) + 4.) * .9 + gur(vYer * .3) * .035 + gur(q2) * .06 * yakin + gur(vYer * vec3(2.6, .9, 2.6)) * .04 * yakin;   // cilt: kas ve damarın hafif dalgası, yakında gözenek
            float a = dFdx(n), b = dFdy(n); vec3 X = dFdx(-vViewPosition), Y = dFdy(-vViewPosition), R1 = cross(Y, normal), R2 = cross(normal, X); float d = dot(X, R1); normal = normalize(abs(d) * normal - sign(d) * (a * R1 + b * R2)); }
        #endif
        #ifdef PURUZ
          { vec3 q = vYer * 7.5; float ayak = length(fwidth(q)), g = PURUZ * (1. - smoothstep(.35, 1.1, ayak));   // kalıp dokusu, uzaktan kaybolur
            if (g > .001) { float n = gur(q), a = dFdx(n), b = dFdy(n); vec3 X = dFdx(-vViewPosition), Y = dFdy(-vViewPosition), R1 = cross(Y, normal), R2 = cross(normal, X); float d = dot(X, R1);
              normal = normalize(abs(d) * normal - g * sign(d) * (a * R1 + b * R2)); } }
        #endif`).replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + (gur(vYer * .16) * .6 + gur(vYer * .7) * .4 - .5) * .16, .08, 1.);   // hiçbir yüzey kusursuz düz değil
        #ifdef DOLU
          { float genis = gur(vYer * .035), orta = gur(vYer * .13 + 7.), ince = gur(vYer * 1.1);   // cilt: tonu yer yer değişir, hafif kızarır
            vec3 cilt = mix(vec3(.60, .335, .225), vec3(.655, .385, .268), smoothstep(.2, .8, genis)); cilt = mix(cilt, vec3(.60, .285, .2), smoothstep(.35, 1., orta) * .3); cilt *= .93 + ince * .08 + gur(vYer * .42 + 2.) * .06; cilt = mix(cilt, cilt * vec3(.86, .93, 1.02), smoothstep(.6, .82, gur(vYer * vec3(.12, .035, .12) + 11.)) * .3);
            diffuseColor.rgb = mix(diffuseColor.rgb, cilt, uGun); roughnessFactor = mix(roughnessFactor, .5 + ince * .1, uGun); }
        #endif`).replace("#include <aomap_fragment>", `
        float ao = clamp(vGolge, 0., 1.);
        #ifdef TEMAS
          { vec2 q = abs(vYer.xz) - vec2(23., 15.) + 9.; float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - 9.; ao *= mix(1., mix(.32, 1., smoothstep(-1.5, 6.5, d)), uTemas); }
        #endif
        // ışık sol üstten düşer, sağ alta doğru söner; açılışta soldan sağa yayılır
        vec2 kadr = (-vViewPosition.xy) / uUzak; float egik = dot(kadr, vec2(.83, -.56));
        float dusus = mix(1.12, .4, smoothstep(-.12, .24, egik)) * (1. - smoothstep(uAc * 1.1 - .72, uAc * 1.1 - .42, egik));
        dusus = mix(dusus, 1., uGun * .8); ao = mix(ao, sqrt(ao), uGun);
        #ifdef DOLU
          #if NUM_DIR_LIGHTS > 0
            { float nl = dot(normal, directionalLights[0].direction), kenar = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 3.);   // ışık cildin içinde dağılır: gölge sınırı kızıl ve yumuşak
              reflectedLight.directDiffuse += uGun * diffuseColor.rgb * (vec3(.34, .1, .05) * smoothstep(-.5, .05, nl) * (1. - smoothstep(.05, .7, nl)) + vec3(.3, .2, .16) * kenar); }
          #endif
        #endif
        reflectedLight.directDiffuse *= dusus; reflectedLight.directSpecular *= dusus; reflectedLight.indirectDiffuse *= mix(.45, 1., dusus);
        reflectedLight.indirectDiffuse *= ao;
        reflectedLight.directDiffuse *= mix(1., ao, .45);
        #ifdef USE_CLEARCOAT
          clearcoatSpecularIndirect *= smoothstep(0., .55, ao);
        #endif
        #ifdef USE_SHEEN
          sheenSpecularIndirect *= ao;
        #endif
        reflectedLight.indirectSpecular *= smoothstep(0., .4, ao);`).replace("#include <tonemapping_fragment>", `
        { vec3 x = gl_FragColor.rgb * 1.5; float l = dot(x, vec3(.2126, .7152, .0722)) + 1e-5, t = l * (1. + l / 6.) / (1. + l);   // yumuşak omuz, renk tonu korunur
          vec3 a = x * (t / l), b = x * (1. + x / 6.) / (1. + x); a = mix(a, b, clamp(max(max(a.r, a.g), a.b), 0., 1.) * .8);
          a = pow(clamp(a, 0., 1.), vec3(1.12)) * 1.06; gl_FragColor.rgb = clamp(a, 0., 1.); }`).replace("#include <dithering_fragment>", `#include <dithering_fragment>
        float solar = uIsik;
        #ifdef DOLU
          { float dolu = vYer.x < 90. ? uUc.x : uUc.y;   // kolun ucu yandan karanlığa karışır; bize dönünce dolu ve kapalı görünür
            gl_FragColor.rgb *= mix(mix(.55, 1., vSol), 1., dolu * .6); solar *= mix(vSol, 1., dolu); if (solar < .004) discard; }
        #elif defined(SOLMA)
          solar *= vSol; if (solar < .004) discard;   // silinen uç arkasındakini örtmez
        #endif
        gl_FragColor *= solar;`);
    };
    m.customProgramCacheKey = () => `myola${sol ? "s" : ""}${dolu ? "d" : ""}${temas ? "t" : ""}${puruz}`;
    return m;
  }
  const nitelik = (g, ad, a, n, norm) => g.setAttribute(ad, new U.BufferAttribute(a, n, norm));
  let logoGeldi = () => {};
  const logoResmi = new U.TextureLoader().load("./img/dot/logo.webp?v=2", () => logoGeldi());
  logoResmi.colorSpace = U.SRGBColorSpace; logoResmi.anisotropy = 8;
  const logoMalzeme = (k) => { const m = malzeme("logo", k, { map: logoResmi }); m.transparent = true; m.polygonOffset = true; m.polygonOffsetFactor = -2; m.premultipliedAlpha = true; return m; };

  /* Ortez */
  const parca = {};
  for (const n in TAKIM) { parca[n] = new U.Group(); parca[n].userData.orta = new U.Vector3(); }
  for (const n in parca) (ONDE.has(n) ? onkol : kok).add(parca[n]);
  const V = (a) => new U.Vector3(...a), H = O.h, hx = V(H.hx).normalize(), eksen = { ust: V(H.ust).normalize(), on: V(H.bilek).normalize() };

  let ortezSoz = null;
  const ortezKur = () => (ortezSoz ||= (async () => {
    const O = await ortezOku(), yeni = []; let say = 0;
    for (const q of O.h.parca) {
      const g = new U.BufferGeometry(), P = sutun(Int16Array, O.b, O.o + q.o[0], q.n, 3), N = sutun(Int8Array, O.b, O.o + q.o[1], q.n, 4), yer = new Float32Array(q.n * 3), A = new Float32Array(q.n), nor = new Float32Array(q.n * 3);
      for (let i = 0; i < q.n; i++) { for (let j = 0; j < 3; j++) { yer[i * 3 + j] = P[i * 3 + j] * O.h.olcek; nor[i * 3 + j] = N[i * 4 + j] / 127; } A[i] = N[i * 4 + 3] / 127; }
      nitelik(g, "position", yer, 3); nitelik(g, "normal", nor, 3); nitelik(g, "aGolge", A, 1);
      if (q.o[2] >= 0) { const T = sutun(Int16Array, O.b, O.o + q.o[2], q.n, 2), uv = new Float32Array(q.n * 2), k = q.m === "logo" ? 1 / 15000 : q.m === "foam" ? 1 / 20 / 5 : 1 / 20 / 3.2; for (let i = 0; i < q.n * 2; i++) uv[i] = T[i] * k; nitelik(g, "uv", uv, 2); }
      g.setIndex(new U.BufferAttribute(new Uint16Array(sutun(Int16Array, O.b, O.o + q.o[3], q.i / 3, 3)), 1));
      const sol = q.p === "aski";
      if (sol) { const S = new Float32Array(q.n * 2); for (let i = 0; i < q.n; i++) { S[i * 2] = 1 - yumusa(196, 262, yer[i * 3 + 1]); S[i * 2 + 1] = A[i]; } nitelik(g, "aSol", S, 2); }
      const e = new U.Mesh(g, q.m === "logo" ? logoMalzeme(q.p) : malzeme(q.m, q.p, { sol }));
      e.receiveShadow = true; e.castShadow = q.m !== "logo";
      yeni.push([q.p, e]); if (++say % 6 === 0) await soluk();
    }
    for (const [n, e] of yeni) parca[n].add(e);
    // kayışlar kolun ekseni çevresinde gevşer: ortası parçanın merkezinin eksendeki izdüşümü
    for (const n in TAKIM) if (TAKIM[n][3]) { const g = parca[n], m = new U.Vector3(); let k = 0; for (const e of g.children) { const p = e.geometry.attributes.position.array; for (let i = 0; i < p.length; i += 3) { m.x += p[i]; m.y += p[i + 1]; m.z += p[i + 2]; k++; } } g.userData.orta = m.divideScalar(k); }
    await dunyaNesnesi.derle(); dunyaNesnesi.ortezVar = true; dunyaNesnesi.kirli = true;
  })());

  /* Gösterim kolu: beş açının arası doğrusal, iki ucu yuvarlak ve kapalı, karanlığa yaklaşır */
  const K = H.kol, kolG = new U.BufferGeometry(), kp = K.p.map((o) => sutun(Int16Array, O.b, O.o + o, K.n, 3)), kn = K.nn.map((o) => sutun(Int8Array, O.b, O.o + o, K.n, 3));
  {
    const A = sutun(Uint8Array, O.b, O.o + K.o[1], K.n, 2), S = new Float32Array(K.n * 2), a0 = new Float32Array(K.n), p90 = kp[2], q90 = kp[3];
    for (let i = 0; i < K.n; i++) {
      a0[i] = A[i * 2] / 255; S[i * 2 + 1] = A[i * 2 + 1] / 255;
      const y = ((p90[i * 3 + 1] + q90[i * 3 + 1]) / 2) * H.olcek, x = ((p90[i * 3] + q90[i * 3]) / 2) * H.olcek;
      S[i * 2] = (1 - yumusa(150, 236, y)) * (1 - yumusa(205, 306, x));
    }
    nitelik(kolG, "position", new Float32Array(K.n * 3), 3); nitelik(kolG, "normal", new Float32Array(K.n * 3), 3); nitelik(kolG, "aGolge", a0, 1); nitelik(kolG, "aSol", S, 2);
    kolG.setIndex(new U.BufferAttribute(new Uint16Array(sutun(Int16Array, O.b, O.o + K.o[0], K.i / 3, 3)), 1));
  }
  const ucOn = new U.Vector3();
  const kol = new U.Mesh(kolG, malzeme("kol", "kol", { sol: true, dolu: true })); kol.receiveShadow = true; kol.castShadow = true; kol.frustumCulled = false; kok.add(kol);

  /* Kordon: solenoidden iner, makaranın altından dolanır, ön koldaki mandala bağlanır */
  const KN = 64, KR = 8, kordon = new U.Mesh(new U.BufferGeometry(), malzeme("kordon", "kordon")), yuksuk = new U.Mesh(new U.BufferGeometry(), malzeme("steel", "kordon"));
  const boru = (e, n) => { const s = []; for (let i = 0; i < n - 1; i++) for (let j = 0; j < KR; j++) { const a = i * KR + j, b = i * KR + ((j + 1) % KR); s.push(a, b, a + KR, b, b + KR, a + KR); } nitelik(e.geometry, "position", new Float32Array(n * KR * 3), 3); nitelik(e.geometry, "normal", new Float32Array(n * KR * 3), 3); nitelik(e.geometry, "aGolge", new Float32Array(n * KR).fill(0.85), 1); e.geometry.setIndex(s); e.frustumCulled = false; e.castShadow = e.receiveShadow = true; kok.add(e); };
  boru(kordon, KN); boru(yuksuk, 2);
  const boruyaz = (e, N, cap) => {   // N: düzlemdeki noktalar [öne, yukarı]
    const p = e.geometry.attributes.position, q = e.geometry.attributes.normal, n = N.length;
    for (let i = 0; i < n; i++) {
      const a = N[Math.max(0, i - 1)], b = N[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l;
      for (let j = 0; j < KR; j++) {
        const w = (j / KR) * 2 * Math.PI, c = Math.cos(w), s = Math.sin(w), f = nx * c, u = ny * c;
        const X = H.xU[0] * f + H.yU[0] * u, Y = H.xU[1] * f + H.yU[1] * u, k = i * KR + j;
        q.setXYZ(k, X, Y, s); p.setXYZ(k, H.xU[0] * N[i][0] + H.yU[0] * N[i][1] + X * cap, H.xU[1] * N[i][0] + H.yU[1] * N[i][1] + Y * cap, H.z + s * cap);
      }
    }
    p.needsUpdate = q.needsUpdate = true;
  };
  const an0 = V(H.AN), gec = new U.Vector3(), mt = new U.Matrix4();
  function kablo(th) {
    gec.copy(an0).applyAxisAngle(hx, (th - 90) * RAD);
    const a = [gec.x * H.xU[0] + gec.y * H.xU[1], gec.x * H.yU[0] + gec.y * H.yU[1]], [cx, cy] = H.PC, vx = a[0] - cx, vy = a[1] - cy, L = Math.hypot(vx, vy), g = Math.acos(Math.min(1, H.RP / L));
    let t1 = Math.atan2(vy, vx) - g; while (t1 < -Math.PI) t1 += 2 * Math.PI; if (t1 > Math.PI / 2) t1 -= 2 * Math.PI;
    const N = [[H.SF, 58], [H.SF, cy + 2]];
    for (let i = 0; i < 40; i++) { const q = -Math.PI + ((t1 + Math.PI) * i) / 39; N.push([cx + H.RP * Math.cos(q), cy + H.RP * Math.sin(q)]); }
    const T = N[N.length - 1], dx = a[0] - T[0], dy = a[1] - T[1], l = Math.hypot(dx, dy), ex = dx / l, ey = dy / l;
    for (let k = 1; k <= KN - 42; k++) N.push([T[0] + (dx * k) / (KN - 42), T[1] + (dy * k) / (KN - 42)]);
    boruyaz(kordon, N, 1.35); boruyaz(yuksuk, [[a[0] - ex * 19, a[1] - ey * 19], [a[0] - ex * 3.5, a[1] - ey * 3.5]], 2.8);
    return t1 + Math.PI + l / H.RP;
  }
  const q90 = kablo(90), mk = [H.xU[0] * H.PC[0] + H.yU[0] * H.PC[1], H.xU[1] * H.PC[0] + H.yU[1] * H.PC[1], H.z];

  /* Myola Dot. Yama düz durur ya da kola uyar (c). */
  const mat = {}, egri = [];
  await soluk(); const kartDoku = yap(kartResmi(), { colorSpace: U.SRGBColorSpace });
  const [gx0, gxa, gxn] = H.dot.gx, [gy0, gya, gyn] = H.dot.gy, kk = H.dot.k;
  const izgara = (x, y) => {   // kola uyan yüzey, modülün düzleminde (x, y, yükseklik)
    const u = clamp((x - gx0) / gxa, 0, gxn - 1.001), v = clamp((y - gy0) / gya, 0, gyn - 1.001), i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, at = (a, b, k) => kk[(a * gyn + b) * 3 + k];
    return [0, 1, 2].map((k) => (at(i, j, k) * (1 - f) + at(i + 1, j, k) * f) * (1 - g) + (at(i, j + 1, k) * (1 - f) + at(i + 1, j + 1, k) * f) * g);
  };
  let parcaSay = 0;
  for (const q of D.h.parca) {
    const g = new U.BufferGeometry(), o = D.o, ham = new Int16Array(D.b, o + q.o[0], q.n * 3), hn = new Int8Array(D.b, o + q.o[1], q.n * 4), yer = new Float32Array(q.n * 3), nor = new Float32Array(q.n * 3), A = new Float32Array(q.n);
    for (let i = 0; i < q.n; i++) {
      yer[i * 3] = ham[i * 3] * D.h.olcek - 7.6; yer[i * 3 + 1] = ham[i * 3 + 2] * D.h.olcek; yer[i * 3 + 2] = -ham[i * 3 + 1] * D.h.olcek;
      nor[i * 3] = hn[i * 4] / 127; nor[i * 3 + 1] = hn[i * 4 + 2] / 127; nor[i * 3 + 2] = -hn[i * 4 + 1] / 127; A[i] = hn[i * 4 + 3] / 127;
    }
    nitelik(g, "position", yer, 3); nitelik(g, "normal", nor, 3); nitelik(g, "aGolge", A, 1); g.setIndex(new U.BufferAttribute(new Uint16Array(D.b, o + q.o[2], q.i), 1));
    let m;
    if (q.m === "logo") {
      const xs = [0, 1, 2, 3].map((i) => yer[i * 3]), zs = [0, 1, 2, 3].map((i) => yer[i * 3 + 2]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
      nitelik(g, "uv", new Float32Array([0, 1, 2, 3].flatMap((i) => [(xs[i] - x0) / (x1 - x0), (z1 - zs[i]) / (z1 - z0)])), 2);
      m = logoMalzeme("dot");
    } else if (q.m === "kart") {
      const uv = new Float32Array(q.n * 2); for (let i = 0; i < q.n; i++) { uv[i * 2] = (yer[i * 3] + 21) / 42; uv[i * 2 + 1] = (13 - yer[i * 3 + 2]) / 26; }
      nitelik(g, "uv", uv, 2); m = mat.kart = malzeme("kart", "dot", { map: kartDoku });
    } else { const yk = q.p === "yama" || q.p === "citcit"; m = mat[yk && q.m !== "bolge" ? "y_" + q.m : q.m] ||= malzeme(q.m, yk ? "yama" : "dot", { temas: q.p === "yama" }); }
    if (q.m === "kumas") { const uv = new Float32Array(q.n * 2); for (let i = 0; i < q.n; i++) { uv[i * 2] = yer[i * 3] / 2.4; uv[i * 2 + 1] = (yer[i * 3 + 2] + yer[i * 3 + 1]) / 2.4; } nitelik(g, "uv", uv, 2); }
    const e = new U.Mesh(g, m); e.receiveShadow = true; e.castShadow = q.m !== "logo";
    if (q.p === "yama" || q.p === "citcit" || q.p === "taban") {
      const Y = yer.slice(), M = nor.slice(), Y2 = new Float32Array(q.n * 3), M2 = new Float32Array(q.n * 3);
      for (let i = 0; i < q.n; i++) {
        const x = Y[i * 3] + 7.6, y = -Y[i * 3 + 2], z = Y[i * 3 + 1];
        if (q.p === "taban") { Y2.set([Y[i * 3], z < 2.3 ? z - Math.min(3.2, (y * y) / 92) : z, Y[i * 3 + 2]], i * 3); M2.set(M.subarray(i * 3, i * 3 + 3), i * 3); continue; }
        const a = izgara(x, y), b = izgara(x + 0.6, y), c = izgara(x, y + 0.6);
        const X = new U.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), W = new U.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]).normalize(), n = X.clone().cross(W);
        const t = [a[0] + n.x * z, a[1] + n.y * z, a[2] + n.z * z + 1], mx = M[i * 3], my = -M[i * 3 + 2], mz = M[i * 3 + 1], d = [0, 1, 2].map((k) => X.getComponent(k) * mx + W.getComponent(k) * my + n.getComponent(k) * mz);
        Y2.set([t[0], t[2], -t[1]], i * 3); M2.set([d[0], d[2], -d[1]], i * 3);
      }
      egri.push([g, Y, Y2, M, M2]); e.frustumCulled = false;
    }
    (parca[q.p] ||= new U.Group()).add(e); if (++parcaSay % 4 === 0) await soluk();
  }
  for (const n in AYRIK) modul.add(parca[n]);
  dot.add(parca.yama, parca.citcit);
  mat.bolge.emissive.set("#2f62ff"); mat.bolge.emissiveIntensity = 0;
  { const d = H.dot, x = V(d.x), y = V(d.y), z = V(d.z); mt.makeBasis(x, y, z); dot.quaternion.setFromRotationMatrix(mt); dot.position.copy(V(d.o)).addScaledVector(y, -1); }
  dot.userData = { yer: dot.position.clone(), n: V(H.dot.y), don: dot.quaternion.clone() };

  /* Yamanın üstündeki halkalar */
  const halka = [];
  const cerceve = (Tur, w, h, k) => { const c = new Tur(), x = w / 2, y = h / 2; c.moveTo(-x + k, -y); c.lineTo(x - k, -y); c.absarc(x - k, -y + k, k, -Math.PI / 2, 0); c.lineTo(x, y - k); c.absarc(x - k, y - k, k, 0, Math.PI / 2); c.lineTo(-x + k, y); c.absarc(-x + k, y - k, k, Math.PI / 2, Math.PI); c.lineTo(-x, -y + k); c.absarc(-x + k, -y + k, k, Math.PI, Math.PI * 1.5); return c; };
  const halkaYap = (c, a, b, x, z) => { let g; if (a) g = new U.RingGeometry(a, b, 72); else { const s = cerceve(U.Shape, 13.6, 18.2, 5.2); s.holes.push(cerceve(U.Path, 12.4, 17, 4.6)); g = new U.ShapeGeometry(s, 16); } const m = new U.Mesh(g, new U.MeshBasicMaterial({ color: c, transparent: true, depthWrite: false, toneMapped: false })); m.rotation.x = -Math.PI / 2; m.position.set(x - 7.6, 2.08, z); dot.add(m); halka.push(m); };
  for (const [x, z] of [[-2.4, 7.1], [17.6, 7.1], [7.6, -7.7]]) for (let i = 0; i < 2; i++) halkaYap("#ff6f88", 5.3, 6.1, x, z);
  for (let i = 0; i < 2; i++) halkaYap("#4a78ff", 0, 0, -23.2, 0);

  /* Telefon: verinin gideceği yer. Ekranında önce kas sinyali akar, sonra iki sinyal tek göstergeye iner. */
  const tel = new U.Group(), ekranT = document.createElement("canvas"), ekranR = ekranT.getContext("2d"); ekranT.width = 420; ekranT.height = 880; let ekranAn = -1;
  const ekranD = yap(ekranT, { colorSpace: U.SRGBColorSpace });
  {
    const en = 36, boy = 75.6, kr = 6.2, halkalar = [[1.5, -3.6], [0.55, -3.25], [0.12, -2.6], [0, -1.9], [0, 1.9], [0.12, 2.6], [0.55, 3.25], [1.5, 3.6]], N = 72, P = [], I = [];
    for (const [ic, z] of halkalar) for (let i = 0; i < N; i++) { const a = (i / N) * 2 * Math.PI, c = Math.cos(a), q = Math.sin(a), R = kr - Math.min(ic, kr - 0.5); P.push(Math.sign(c) * (en / 2 - kr) + c * R, Math.sign(q) * (boy / 2 - kr) + q * R, z); }
    for (let k = 0; k < halkalar.length - 1; k++) for (let i = 0; i < N; i++) { const a = k * N + i, b = k * N + ((i + 1) % N); I.push(a, b, b + N, a, b + N, a + N); }
    for (const [k, on] of [[0, 0], [halkalar.length - 1, 1]]) for (let i = 1; i < N - 1; i++) I.push(k * N, k * N + (on ? i : i + 1), k * N + (on ? i + 1 : i));
    const g = new U.BufferGeometry(); nitelik(g, "position", new Float32Array(P), 3); nitelik(g, "aGolge", new Float32Array(P.length / 3).fill(1), 1); g.setIndex(I); g.computeVertexNormals();
    MALZEME.telefon = ["#23232b", 0.34, { metalness: 0.75 }];
    const e = new U.Mesh(g, malzeme("telefon", "telefon")); e.frustumCulled = false; tel.add(e);
    const s = cerceve(U.Shape, en - 3, boy - 3, kr - 1.5), cam_ = new U.ShapeGeometry(s, 20), p = cam_.attributes.position, uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getX(i) / (en - 3) + 0.5; uv[i * 2 + 1] = p.getY(i) / (boy - 3) + 0.5; } nitelik(cam_, "uv", uv, 2);
    const y = new U.Mesh(cam_, new U.MeshBasicMaterial({ map: ekranD, transparent: true, toneMapped: false })); y.position.z = 3.75; y.renderOrder = 2; tel.add(y); tel.userData.yuz = y.material; tel.visible = false; kok.add(tel);
  }
  function ekranCiz(z, e) {
    const g = ekranR, W = 420, H = 880; g.globalAlpha = 1; g.fillStyle = "#f7f7fb"; g.fillRect(0, 0, W, H);
    g.fillStyle = "#221a24"; g.beginPath(); g.roundRect(W / 2 - 52, 22, 104, 26, 13); g.fill();
    const en = document.documentElement.lang === "en", yaz = (m, x, y, k, r, ag = 600) => { g.font = `${ag} ${k}px "Schibsted Grotesk", system-ui, sans-serif`; g.fillStyle = r; g.fillText(m, x, y); };
    g.textAlign = "left"; g.textBaseline = "alphabetic";
    const kart = (y, h, r) => { g.fillStyle = r; g.beginPath(); g.roundRect(24, y, W - 48, h, 30); g.fill(); };
    const yumu = (a, b) => { const q = Math.min(1, Math.max(0, (e - a) / (b - a))); return q * q * (3 - 2 * q); }, a = 1 - yumu(0, 0.42); e = yumu(0.46, 1);   // önce sinyaller söner, sonra gösterge gelir
    if (a > 0.01) {   // iki sinyal
      g.globalAlpha = a; g.save(); g.translate(0, -40 * (1 - a));
      kart(96, 340, "#fdebee"); yaz(en ? "Muscle" : "Kas", 52, 156, 44, "#a92a4d", 700);
      g.strokeStyle = "#d0506d"; g.lineWidth = 4; g.lineCap = "round"; g.beginPath();
      for (let x = 52; x <= W - 52; x += 7) { const n = Math.floor(x / 7) + Math.floor(z * 14), u = (n * 0.0714 + 100) % 4.6, v = u > 0.9 && u < 3 ? 1 : 0.07, h = (0.25 + 0.75 * Math.abs(Math.sin(n * 12.9898) * 43758.5453 % 1)) * v * 100; g.moveTo(x, 300 - h); g.lineTo(x, 300 + h); }
      g.stroke();
      kart(460, 340, "#eaefff"); yaz(en ? "Sweat" : "Ter", 52, 520, 44, "#1746d1", 700);
      g.strokeStyle = "#1746d1"; g.lineWidth = 8; g.beginPath();
      for (let x = 52; x <= W - 52; x += 6) { const q = x * 0.0102 + z * 1; g.lineTo(x, 680 - 62 * Math.sin(q * 1.37) * (0.8 + 0.2 * Math.sin(q * 0.6))); } g.stroke(); g.restore();
    }
    if (e > 0.01) {   // tek gösterge
      g.globalAlpha = e; const as = 40 * (1 - e), cy = 440 + as, R = 138, b0 = Math.PI * 0.8, b1 = Math.PI * 2.2, d = 0.62 * e + 0.012 * Math.sin(z * 1.3);
      yaz(en ? "Fatigue" : "Yorgunluk", W / 2 - (en ? 92 : 122), 190 + as, 50, "#221a24", 700);
      g.lineWidth = 34; g.lineCap = "round"; g.strokeStyle = "#e4e4ee"; g.beginPath(); g.arc(W / 2, cy, R, b0, b1); g.stroke();
      const q = g.createLinearGradient(W / 2 - R, 0, W / 2 + R, 0); q.addColorStop(0, "#1746d1"); q.addColorStop(1, "#f5738a"); g.strokeStyle = q; g.beginPath(); g.arc(W / 2, cy, R, b0, b0 + (b1 - b0) * d); g.stroke();
      const t = b0 + (b1 - b0) * d; g.fillStyle = "#fff"; g.beginPath(); g.arc(W / 2 + R * Math.cos(t), cy + R * Math.sin(t), 25, 0, 7); g.fill(); g.lineWidth = 9; g.strokeStyle = "#221a24"; g.stroke();
      g.textAlign = "center"; yaz(en ? "Medium" : "Orta", W / 2, cy + 20, 58, "#221a24", 700); yaz(en ? "Sample screen" : "Örnek ekran", W / 2, 760, 34, "#221a24b0", 600); g.textAlign = "left";
    }
    g.globalAlpha = 1; ekranD.needsUpdate = true;
  }

  /* ---------- durum */
  let eskiTh = null, eskiC = null, tekti = null;
  const gor = (n, k, golge = true) => { const g = parca[n]; isik(n).value = k; g.visible = k > 0.004; for (const e of g.children) e.castShadow = golge && k > 0.6 && e.material.map !== logoResmi; };
  function ayarla(s, zaman = 0) {
    // kol ve ön kol
    if (eskiTh === null || Math.abs(s.th - eskiTh) > 0.01) {
      eskiTh = s.th;
      const f = clamp((s.th - K.aci[0]) / (K.aci[1] - K.aci[0]), 0, K.aci.length - 1.0001), i = Math.floor(f), k = f - i, p = kolG.attributes.position, n = kolG.attributes.normal, A = kp[i], B = kp[i + 1], C = kn[i], E = kn[i + 1], ol = H.olcek;
      for (let j = 0; j < p.array.length; j++) { p.array[j] = (A[j] + (B[j] - A[j]) * k) * ol; n.array[j] = (C[j] + (E[j] - C[j]) * k) / 127; }
      p.needsUpdate = n.needsUpdate = true;
      onkol.quaternion.setFromAxisAngle(hx, (s.th - 90) * RAD);
      const g = parca.teker, d = kablo(s.th) - q90; g.userData.don = d;
    }
    isik("kol").value = s.K; kol.visible = s.K > 0.004; kol.castShadow = s.K > 0.5; golgeli.value = yumusa(0.15, 0.5, s.b) * s.B;
    // ortezin takılması
    for (const n in TAKIM) {
      const [a, b, yon, hal] = TAKIM[n], g = parca[n], h = clamp((s.b - a) / (b - a), 0, 1), k = 1 - Math.pow(1 - h, 3) * (1 + 0 * h);
      g.matrixAutoUpdate = false; g.matrix.identity();
      if (hal) { const e = 1 + 0.55 * (1 - k), o = g.userData.orta, w = eksen[hal]; // eksene dik büyüme: S = e I + (1 - e) w wT
        const t = 1 - e; mt.set(e + t * w.x * w.x, t * w.x * w.y, t * w.x * w.z, 0, t * w.y * w.x, e + t * w.y * w.y, t * w.y * w.z, 0, t * w.z * w.x, t * w.z * w.y, e + t * w.z * w.z, 0, 0, 0, 0, 1);
        gec.copy(o).applyMatrix4(mt); mt.setPosition(o.x - gec.x, o.y - gec.y, o.z - gec.z); g.matrix.copy(mt);
      } else if (n === "teker") { mt.makeRotationZ(g.userData.don || 0); g.matrix.makeTranslation(mk[0] + yon[0] * (1 - k), mk[1] + yon[1] * (1 - k), mk[2] + yon[2] * (1 - k)).multiply(mt).multiply(mt.clone().makeTranslation(-mk[0], -mk[1], -mk[2]));
      } else g.matrix.makeTranslation(yon[0] * (1 - k), yon[1] * (1 - k), yon[2] * (1 - k));
      g.matrixWorldNeedsUpdate = true;
      gor(n, yumusa(0.15, 0.5, h) * s.B, n !== "aski");   // askının silinen ucu kola gölge düşürmez
    }
    { const h = clamp((s.b - 0.84) / 0.16, 0, 1); isik("kordon").value = s.B * yumusa(0, 0.2, h); kordon.visible = yuksuk.visible = h > 0 && s.B > 0.004; kordon.castShadow = yuksuk.castShadow = s.B > 0.5; kordon.geometry.setDrawRange(0, Math.floor(h * (KN - 1)) * KR * 6); yuksuk.visible &&= h > 0.98; }
    // Myola Dot
    dot.visible = s.D > 0.004; isik("dot").value = s.D * (s.mo ?? 1) * (1 - yumusa(36, 72, s.m)); isik("yama").value = s.D * (s.yo ?? 1 - yumusa(10, 66, s.y0));   // aşağı inen yama kadrajın kenarına varmadan söner
   
    if (dot.visible) {
      dot.position.copy(dot.userData.yer).addScaledVector(dot.userData.n, s.u * 130); dot.position.x += s.u * 60; dot.position.y -= s.u * 40;
      if (eskiC === null || Math.abs(s.c - eskiC) > 0.0005) { eskiC = s.c; for (const [g, A, B, M, N] of egri) { const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.array.length; i++) { p.array[i] = A[i] + (B[i] - A[i]) * s.c; n.array[i] = M[i] + (N[i] - M[i]) * s.c; } p.needsUpdate = n.needsUpdate = true; } }
      const nefes = Math.sin(zaman * 1.1), sal = nefes * 0.5 * clamp(s.m / 12 + s.a, 0, 1), m = s.m > 14 ? 14 + (s.m - 14) ** 2 / 112 : s.m, y0 = s.yp === undefined ? s.y0 ** 2 / 130 : -s.yp;
      modul.position.set(0, m + sal, 0); modul.rotation.set(-s.t * RAD, 0, s.t * 0.12 * RAD); modul.visible = s.m < 80 && (s.mo ?? 1) > 0.004; temasi.value = s.yp === undefined ? 1 - yumusa(0, 16, m) : 0;
      for (const n in AYRIK) parca[n].position.y = s.a * AYRIK[n] * (1 + nefes * 0.02);
      const ic = s.m > 0.05 || s.a > 0.005; for (const n of ["ayak", "kart", "pil"]) parca[n].visible = ic && (n === "ayak" || s.m < 40 || s.a > 0.5);   // yarı saydam kabuğun içinden kart görünmez
      for (const n of ["yama", "citcit"]) { if ((parca[n].userData.golge ??= true) !== (s.yp === undefined)) { parca[n].userData.golge = s.yp === undefined; parca[n].traverse((e) => { if (e.isMesh) { e.userData.g ??= e.castShadow; e.castShadow = e.userData.g && s.yp === undefined; } }); } parca[n].position.y = -y0; parca[n].visible = s.y0 < 125; }
      parca.citcit.visible &&= ic;
      const tek = s.yalniz || null; if (tek) for (const n of [...Object.keys(AYRIK), "yama", "citcit"]) parca[n].visible = n === tek;
      else if (tekti) for (const n in AYRIK) if (!["ayak", "kart", "pil"].includes(n)) parca[n].visible = true;
      tekti = tek;
      halka.forEach((e, i) => { const kas = i < 6, g = kas ? s.k : s.l, f = (zaman * (kas ? 0.9 : 0.42) + (i % 2) * 0.5 + (kas ? Math.floor(i / 2) * 0.11 : 0)) % 1; e.visible = g > 0.01 && s.y0 < 60; if (!e.visible) return; const o = 1 + f * (kas ? 1.15 : 0.55); e.position.y = 2.08 - y0; e.scale.set(o, o, 1); e.material.opacity = isik("yama").value * g * g * (1 - f) * (1 - f) * 0.95; });
      mat.bolge.emissiveIntensity = s.l * (0.35 + 0.2 * Math.sin(zaman * 2.6)); mat.led.emissiveIntensity = 1.1 + 0.9 * Math.sin(zaman * 2.2);
    }
  }

  /* ---------- kamera: hedef, yön (quaternion), uzaklık. Işık kamerayla gelir. */
  let kalite = 1, durgun = false, boyBekler = false, kucukte = false, w = 1, h = 1;
  const yon = new U.Vector3(), qe = new U.Quaternion(), ters = new U.Euler();
  // hareketliyken ekranın kendi çözünürlüğü; ekran kartı yetişemezse kalite düşer, görüntü durunca tam çözünürlüğe döner
  const oran = (dur) => Math.min(Math.max(Math.min(devicePixelRatio || 1, 2), 1.5), Math.sqrt(enCok / (w * h))) * (dur ? 1 : kalite);
  function boyut() {
    w = canvas.clientWidth || 1; h = canvas.clientHeight || 1;
    r.setPixelRatio(oran(durgun)); r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
  }
  function ciz(k) {   // k: { T, q, d, x, y } x, y: görüntünün kayması (ekran oranı)
    if (boyBekler && !kucukte) { boyBekler = false; boyut(); }
    cam.quaternion.copy(k.q); cam.position.set(0, 0, k.d).applyQuaternion(k.q).add(k.T); uzaklik.value = k.d; cam.near = Math.max(4, k.d * 0.25); cam.far = k.d + 900;
    cam.setViewOffset(w, h, -w * k.x, h * k.y, w, h);
    const R = k.d * 0.3, s = gunes.shadow; s.camera.left = s.camera.bottom = -R; s.camera.right = s.camera.top = R; s.camera.near = 1; s.camera.far = R * 7; s.normalBias = R * 0.004; s.camera.updateProjectionMatrix();
    yon.set(-0.62, 0.86, 0.62).applyQuaternion(k.q).normalize(); gunes.target.position.copy(k.T); gunes.position.copy(k.T).addScaledVector(yon, R * 3.5);
    ters.setFromQuaternion(qe.copy(k.q).invert()); sahne.environmentRotation.set(-ters.x, -ters.y, -ters.z);   // three açıları eksiyle okur: sonuç kameranın dönüşü
    yon.set(0, 0, 1).applyQuaternion(k.q); ucOn.copy(eksen.on).applyQuaternion(onkol.quaternion);
    ucDolu.value.set(yumusa(0.3, 0.55, yon.dot(eksen.ust)), yumusa(0.6, 0.85, yon.dot(ucOn))); if (k.gun) ucDolu.value.set(1, 1);   // açık zeminde kolun ucu silinmez, kadrajdan taşar
    r.render(sahne, cam);
  }
  // aynı dünyayı başka bir küçük tuvale çizer: ikinci bir ekran kartı bağlamı ve derleme gerekmez
  function kucuk(k, hedef) {
    const o = Math.min(devicePixelRatio || 1, 2), en = Math.min(canvas.width, Math.round(hedef.clientWidth * o)), boy = Math.min(canvas.height, Math.round(hedef.clientHeight * o)), pr = r.getPixelRatio();
    if (!en || !boy) return;
    if (hedef.width !== en || hedef.height !== boy) { hedef.width = en; hedef.height = boy; }
    const [a, b] = [w, h]; w = en; h = boy; cam.aspect = en / boy; cam.updateProjectionMatrix(); r.setViewport(0, 0, en / pr, boy / pr);
    if (k.gun) { sahne.environment = gunduz ||= studyo(r, true); gunes.intensity = 3; gunes.shadow.intensity = 0.6; }   // açık bölümde gün ışığı; cilt rengi iki sahnede de aynı
    tel.visible = false; kucukte = true; ciz(k); kucukte = false;
    if (k.gun) { sahne.environment = karanlik; gunes.intensity = 3.4; gunes.shadow.intensity = 0.85; }
    const g = hedef.getContext("2d"); g.clearRect(0, 0, en, boy); g.drawImage(canvas, 0, canvas.height - boy, en, boy, 0, 0, en, boy);
    w = a; h = b; cam.aspect = w / h; cam.updateProjectionMatrix(); r.setViewport(0, 0, canvas.width / pr, canvas.height / pr); r.clear(); dunyaNesnesi.kirli = true;
  }
  const nokta = new U.Vector3();
  const dunyaNesnesi = {
    ayarla, ciz, kucuk, boyut, r, cam, dot, parca, U, ortezKur, ortezVar: false,
    azalt(alt = 0.72) { if (kalite > alt) { kalite *= 0.9; boyBekler = true; return true; } return false; },   // boy değişimi tuvali siler: sıradaki çizimin hemen öncesinde yapılır, boş kare görünmez
    dur(v) { if (v === durgun) return false; durgun = v; if (Math.abs(oran(v) / r.getPixelRatio() - 1) < 0.02) return false; boyut(); return true; },
    ekranda(ad, at) { nokta.set(...at); parca[ad].localToWorld(nokta).project(cam); return [(nokta.x * 0.5 + 0.5) * w, (0.5 - nokta.y * 0.5) * h]; },
    // k: { q, T, d, x, y, boy, o, e, zaman }: yer ve boy görüntü yüksekliğinin payıdır, telefon hep kameraya bakar
    telefon(k) {
      tel.visible = !!k && k.o > 0.004; if (!tel.visible) return;
      const uz = k.d * 0.2, hv = 0.4617 * (k.d + uz), egim = 0.2;
      tel.position.set(k.x * hv, k.y * hv, -uz).applyQuaternion(k.q).add(k.T); tel.quaternion.copy(k.q).multiply(qe.setFromAxisAngle(nokta.set(0, 1, 0), -egim)); tel.scale.setScalar((k.boy * hv) / 75.6);
      isik("telefon").value = k.o; tel.userData.yuz.opacity = k.o; const an = Math.floor(k.zaman * 30) + k.e * 1e4; if (an !== ekranAn) { ekranAn = an; ekranCiz(k.zaman, k.e); }
    },
    acil(v) { acilis.value = v; },   // 0 karanlık, 1 bütün ışıklar açık
    // gölgelendiriciler ve modeller önceden yüklenir: ilk geçişte takılma olmaz
    derle: async () => {
      await r.compileAsync?.(sahne, cam);
      // modeller ekran kartına beşer beşer gider
      const hepsi = []; sahne.traverse((o) => { if (o.isMesh && !o.userData.gitti) hepsi.push(o); });
      for (let i = 0; i < hepsi.length; i += 5) {
        const dilim = new Set(hepsi.slice(i, i + 5)), eski = []; await soluk();
        sahne.traverse((o) => { eski.push([o, o.visible, o.frustumCulled]); if (!o.isLight) o.visible = !o.isMesh || dilim.has(o); o.frustumCulled = false; });
        r.setViewport(0, 0, 2, 2); r.render(sahne, cam); r.clear();
        for (const [o, v, f] of eski) { o.visible = v; o.frustumCulled = f; }
        for (const o of dilim) o.userData.gitti = true;
        r.setViewport(0, 0, canvas.width / r.getPixelRatio(), canvas.height / r.getPixelRatio()); dunyaNesnesi.kirli = true;
      }
    }, kirli: true,
  };
  logoGeldi = () => { dunyaNesnesi.kirli = true; };
  boyut();
  return dunyaNesnesi;
}

/* Kamera durakları: f "D" Myola Dot'un, "K" kolun düzleminde az, el (derece) ve hedef (mm) */
export function kamera(d, W) {
  const z = new U.Vector3(Math.sin(d.az * RAD) * Math.cos(d.el * RAD), Math.sin(d.el * RAD), Math.cos(d.az * RAD) * Math.cos(d.el * RAD)), x = new U.Vector3(0, 1, 0).cross(z).normalize(), y = z.clone().cross(x);
  const q = new U.Quaternion().setFromRotationMatrix(new U.Matrix4().makeBasis(x, y, z)), T = new U.Vector3(d.x, d.y, d.z), ust = new U.Vector3(0, 1, 0);
  if (d.f === "D") { const o = W.dot.userData; q.premultiply(o.don); T.applyQuaternion(o.don).add(o.yer); ust.applyQuaternion(o.don); }
  return { q, T, ust };
}
