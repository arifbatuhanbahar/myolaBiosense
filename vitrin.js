"use strict";
/* Canlı vitrinler: aynı 3B dünya, sayfanın aşağısındaki tuvallere de çizilir. Sürükleyince döner, bırakınca hızıyla süzülür.
   Myola.vitrin(tuval, poz): poz(p, zaman) sahnenin durumunu ve bakışı verir. p, tuvalin ekrandaki yolu (0 alttan girerken, 1 üstten çıkarken). */
{
  const { clamp, still, glide, whileSeen } = Myola;
  const TEMEL = { th: 78, b: 0, B: 1, K: 0, D: 1, u: 0, c: 0, m: 0, t: 0, a: 0, y0: 0, k: 0, l: 0 };
  const parmak = matchMedia("(pointer:coarse)");
  const ACI = 0.4617;   // görüş yüksekliği / uzaklık

  Myola.vitrin = (c, poz, ayar = {}) => {
    const { serbest = true, dikey = 40, dongu = false } = ayar;
    const yer = { x: 0, v: 0 }, don = { x: 0, v: 0 }, egim = { x: 0, v: 0 };
    let tut = null, ilk = true, kirli = true, zaman = 0, son = "";
    // telefonda kaydırırken yeniden çizilmez, kaydırma akıcı kalır
    const ilerleme = () => { if (parmak.matches) return 0.5; const b = c.getBoundingClientRect(); return clamp((innerHeight - b.top) / (innerHeight + b.height), 0, 1); };
    const uyan = () => { kirli = true; if (still.matches) kos(700); };
    if (serbest) {
      c.classList.add("cevrilir"); c.tabIndex = 0;
      c.addEventListener("pointerdown", (e) => { if (e.button) return; tut = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, vx: 0, vy: 0, dokun: e.pointerType === "touch" }; if (!tut.dokun) e.preventDefault(); try { c.setPointerCapture(e.pointerId); } catch { /* yakalama yoksa da çalışır */ } don.v = egim.v = 0; c.classList.add("tutuyor"); uyan(); });
      c.addEventListener("pointermove", (e) => {
        if (!tut || e.pointerId !== tut.id) return;
        const k = 260 / Math.min(700, c.clientWidth || 700), dx = (e.clientX - tut.x) * k, dy = tut.dokun ? 0 : (e.clientY - tut.y) * k * 0.7, dt = Math.max(4, e.timeStamp - tut.t) / 1000;
        don.x += dx; egim.x = clamp(egim.x + dy, -dikey, dikey); tut.vx += (dx / dt - tut.vx) * 0.35; tut.vy += (dy / dt - tut.vy) * 0.35; tut.x = e.clientX; tut.y = e.clientY; tut.t = e.timeStamp; uyan();
      });
      const birak = (e) => { if (!tut || e.pointerId !== tut.id) return; const bekledi = e.timeStamp - tut.t > 90; don.v = bekledi ? 0 : clamp(tut.vx, -720, 720); egim.v = bekledi ? 0 : clamp(tut.vy, -300, 300); tut = null; c.classList.remove("tutuyor"); uyan(); };
      for (const n of ["pointerup", "pointercancel", "lostpointercapture"]) c.addEventListener(n, birak);
      c.addEventListener("keydown", (e) => { const y = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!y) return; e.preventDefault(); if (still.matches) don.x += y * 15; else don.v = y * 90; uyan(); });
    }
    const ciz = () => {
      const D = Myola.dunya; if (!D) return false;
      const s = { ...TEMEL, x: 0, y: 0, z: 0, az: 0, el: 20, en: 90, boy: 60, f: "D", ...poz(yer.x, zaman) };
      const oran = (c.clientWidth || 1) / (c.clientHeight || 1), k = D.kamera({ ...s, az: s.az - don.x, el: clamp(s.el + egim.x, -80, 86) }, D.w);
      D.w.acil(1); D.w.ayarla(s, zaman); D.w.kucuk({ ...k, d: Math.max(s.en / (ACI * oran), s.boy / ACI), x: 0, y: 0 }, c);
      c.classList.add("hazir"); return true;
    };
    const kos = whileSeen(c, (dt, t, once) => {
      const p = ilerleme();
      if (once || still.matches) { yer.x = p; ciz(); return; }
      zaman += dt;
      if (ilk) { yer.x = p; ilk = false; }
      glide(yer, p, dt, 7);
      if (!tut) { const f = Math.exp(-dt * 2.4); don.x += don.v * dt; egim.x = clamp(egim.x + egim.v * dt, -dikey, dikey); don.v *= f; egim.v *= f; }
      const imza = `${yer.x.toFixed(4)}|${don.x.toFixed(2)}|${egim.x.toFixed(2)}|${c.clientWidth}|${c.clientHeight}`;
      if (((typeof dongu === "function" ? dongu() : dongu) || kirli || imza !== son) && ciz()) { son = imza; kirli = false; }
    });
    addEventListener("resize", uyan); addEventListener("scroll", () => { if (still.matches) kos(300); }, { passive: true });
    addEventListener("myola:dunya", uyan);
    return { yenile: uyan };
  };

  /* Yanında yazı satırları olan vitrin: ekranın ortasındaki satır görünümü belirler, görünümler birbirine akar */
  Myola.anlati = (c, satirlar, pozlar, { yol = false } = {}) => {   // yol: görünüm satırlara değil, tuvalin ekrandaki yerine bağlı
    const satir = [...satirlar], son = pozlar.length - 1, yer = { x: 0, v: 0 };
    let kac = 0, once = 0, isaret = -1;
    const oku = () => { if (yol) { const b = c.getBoundingClientRect(), u = clamp((0.62 - (b.top + b.height / 2) / innerHeight) / 0.3, 0, 1) * son; kac = parmak.matches || still.matches ? Math.round(u) : u; const n = Math.round(kac); if (n !== isaret) { isaret = n; satir.forEach((e, i) => e.classList.toggle("simdi", i === n)); } return; } const o = innerHeight * 0.52; let en = 1e9; satir.forEach((e, i) => { const b = e.getBoundingClientRect(), d = Math.abs(b.top + b.height / 2 - o); if (d < en) { en = d; kac = i; } }); };
    return Myola.vitrin(c, (p, z) => {
      oku(); if (still.matches) yer.x = kac; else glide(yer, kac, clamp(z - once, 0, 0.05), 4); once = z;
      const u = clamp(yer.x, 0, son), i = Math.min(son - 1, Math.floor(u)), k = u - i, a = pozlar[i], b = pozlar[i + 1], o = {};
      for (const n in a) o[n] = typeof a[n] === "number" ? a[n] + (b[n] - a[n]) * k : a[n];
      return o;
    }, { dongu: () => { oku(); return Math.abs(yer.x - kac) > 0.002 || Math.abs(yer.v) > 0.002; } });   // yazı okunurken görüntü durur
  };

  /* Sahnesi olmayan sayfalar dünyayı görünmeyen bir tuvalde açar */
  const arka = document.getElementById("dunya");
  if (arka) (async () => {
    try {
      const u = await import("./uzay.js?v=6"), w = await u.dunya(arka);
      w.ayarla({ ...TEMEL, b: 1, K: 1 }); await w.derle?.();
      Myola.dunya = { w, kamera: u.kamera }; dispatchEvent(new Event("myola:dunya"));
      let en = innerWidth; addEventListener("resize", () => { if (innerWidth !== en || !matchMedia("(pointer:coarse)").matches) { en = innerWidth; w.boyut(); } });
    } catch (e) { console.warn("3B görünüm açılamadı:", e.message); document.documentElement.classList.add("uc-yok"); }
  })();
}
