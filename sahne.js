"use strict";
/* Ana sayfanın sahnesi: Myola Dot, ortez ve cihazın içi, baştan sona tek canlı 3B dünyada (uzay.js).
   Kaydırma kamerayı ve parçaları sürer, sürükleme cismi çevirir. Sinyaller benzetimdir. */
{
  const { $, clamp, still, glide, Emg, ratio, whileSeen, PINK, yum } = Myola;
  const en = document.documentElement.lang === "en", yaz = (tr, eng) => (en ? eng : tr);
  const tall = matchMedia("(max-aspect-ratio:9/10)"), dokunma = matchMedia("(pointer:coarse),(max-aspect-ratio:9/10)");   // style.css ile aynı koşullar

  const bolum = $("ust"), sahne = $("sahneGiris"), gor = $("gor"), tuval = $("uzay"), isilti = $("isilti"), iz = $("iz"), yazi = $("gYazi"), alt = $("gAlt"), ipucu = sahne.querySelector(".ipucu");
  // Sıra, bir kaydırış tek değişim olacak biçimdedir: Dot kola oturur, ortez takılır, ortez gider, Dot koldan ayrılır, modül kalkar ...
  const kisaAnlatim = matchMedia("(pointer:coarse)").matches;
  const beats = [...sahne.querySelectorAll(".beat")].map((el) => ({ el, ic: el.firstElementChild, t: +el.dataset.t }));

  /* Duraklar. n: an; f: "D" cihazın, "K" kolun düzlemi; x y z: bakılan nokta (mm); az el: kameranın yönü (derece); d: uzaklık; g: dik ekranda sığacak genişlik (mm)
     th: dirsek; b: ortezin takılması; B, K, D: ortezin, kolun, Myola Dot'un ışığı; u: Dot'un uzaklaşması; c: yamanın kola uyması
     m, t, a: modülün yükselmesi, devrilmesi, açılması; y0: yamanın aşağı inmesi; k, l: kas ve laktat halkaları */
  const TEMEL = { th: 78, b: 0, B: 1, K: 0, D: 1, u: 0, c: 0, m: 0, t: 0, a: 0, y0: 0, k: 0, l: 0 };
  const DURAK = [
    { n: 0, f: "D", x: -4, y: 4, z: 0, az: 28, el: 32, d: 196, g: 88 },
    { n: 1, f: "K", x: 42, y: 118, z: 24, az: 38, el: 10, d: 500, g: 225, K: 1, c: 1, k: 0.6, l: 0.8 },
    { n: 2, f: "K", x: 66, y: 98, z: 24, az: -16, el: 7, d: 850, g: 400, K: 1, c: 1, b: 1, D: 0, u: 1 },
    { n: 3, f: "K", x: 58, y: 100, z: 20, az: 30, el: 9, d: 780, g: 380, K: 1, c: 1 },
    { n: 4, f: "D", x: 0, y: 5, z: 0, az: 30, el: 29, d: 196, g: 86 },
    { n: 5, f: "D", x: 0, y: 23, z: 0, az: -14, el: 14, d: 232, g: 96, m: 33, t: 64 },
    { n: 6, f: "D", x: -15, y: 1, z: 1, az: 70, el: 46, d: 176, g: 98, m: 132, l: 1 },
    { n: 7, f: "D", x: 0, y: 45, z: 0, az: -34, el: 24, d: 290, g: 100, m: 14, a: 1, y0: 130 },
    { n: 8, f: "D", x: 0, y: 12, z: 0, az: 28, el: 33, d: 270, g: 140 },
  ];
  // telefonda kamera bir kaydırışta en çok 55 derece kadar döner: büyük dönüşler küçük ekranda sert duruyordu
  if (kisaAnlatim) for (const s of DURAK) Object.assign(s, { 2: { az: -8 }, 5: { az: 0 }, 6: { az: 38 }, 7: { az: -14 } }[s.n]);
  // an -> durak sırası: kamera yazıların önünde yavaşlar
  const sira = (t) => {
    const s = DURAK, son = s.length - 1;
    if (t >= s[son].n) return son;
    let i = 0; while (i < son - 1 && t >= s[i + 1].n) i++;
    const f = clamp((t - s[i].n) / (s[i + 1].n - s[i].n), 0, 1);
    return i + f + (kisaAnlatim ? 0 : i ? 0.55 : 0.15) * (f * f * (3 - 2 * f) - f);   // telefonda model parmakla aynı anda kalkar
  };
  // iki durağın dışına taşmayan, hızı sıçramayan eğri
  let AD = null, TB = null;
  const egri = (p, c) => {
    const son = TB.length - 1, i = clamp(Math.floor(p), 0, son - 1), f = p - i, f2 = f * f, f3 = f2 * f;
    const v = TB, d = v[i + 1][c] - v[i][c], h = (a, b) => (a * b > 0 ? (2 * a * b) / (a + b) : 0), m0 = i ? h(v[i][c] - v[i - 1][c], d) : 0, m1 = i < son - 1 ? h(d, v[i + 2][c] - v[i + 1][c]) : 0;
    const e = (2 * f3 - 3 * f2 + 1) * v[i][c] + (f3 - 2 * f2 + f) * m0 + (3 * f2 - 2 * f3) * v[i + 1][c] + (f3 - f2) * m1;
    return kisaAnlatim ? e + 0.75 * (v[i][c] + d * f - e) : e;   // telefonda yumuşatmayı yay yapar: eğri durağa yaklaşırken yavaşlasaydı model yazıdan önce dururdu
  };

  const kas = new Emg(11);
  const ilk = $("ilk").querySelector("img");
  // Hazır karelerin kamera açıları (ilk duraktan farkı), uzaklığı ve görüntü oranı.
  const yatayKare = { az: 3.9, el: 1.52, d: 196.4, oran: 1920 / 1080, y: 0.01 };
  const dikKare = { az: 6.92, el: 1.74, d: 198.4, oran: 975 / 1015, y: -0.01 };
  const yayla = (s, to, dt, tepki) => { const w = (2 * Math.PI) / tepki, n = Math.max(1, Math.ceil(dt * 240)), h = dt / n; for (let i = 0; i < n; i++) { s.v += ((to - s.x) * w * w - 2 * SONUM * w * s.v) * h; s.x += s.v * h; } };
  let acilis = 0, izAc = 0, W = null, S = {}, durak = 0, solma = 1, effort = 0, zaman = 0, bakis = { x: 0, v: 0 }, bakisY = { x: 0, v: 0 }, faX = 0, faY = 0, sakin = 0, onceki = "";

  // Ölçüler yalnızca boyut değişince okunur
  let M = null;
  const olc = () => {
    const c = getComputedStyle(bolum), dar = tall.matches;
    M = { w: gor.clientWidth, h: gor.clientHeight, dar, yazi: yazi.offsetTop, ust: bolum.offsetTop, adim: (parseFloat(c.getPropertyValue("--adim")) * sahne.offsetHeight) / 100, boy: sahne.offsetHeight };
    M.kilit = dokunma.matches;
    M.ilkPay = ilk.offsetTop / M.h;
    M.yer = [0]; for (const e of [yazi, ...beats.map((b) => b.ic)].slice(0, -1)) M.yer.push(M.yer.at(-1) + (dar ? Math.max(0.37 * M.boy, e.offsetHeight + 36) : 0.5 * M.boy));
    S = { w: M.w, h: M.h, dar };
  };

  /* Sinyal izleri cihazdan çıkar, yükselip sola akar */
  const SPAN = 9, LAG = 2.4;
  let lo = [], hi = [], ter = [], acc = [1e9, -1e9], n = 0, yuk = 0, sutun = 0;
  function push(count) {
    const need = Math.ceil((S.dar ? S.w : S.cx) / 1.5) + 2, per = (SPAN * 1000) / need, room = need + Math.ceil((LAG / SPAN) * need);
    for (let i = 0; i < count; i++) {
      kas.effort = effort; kas.step();
      if (kas.clean < acc[0]) acc[0] = kas.clean;
      if (kas.clean > acc[1]) acc[1] = kas.clean;
      yuk += (Math.pow(kas.amp, 1.2) - yuk) / (kas.amp > yuk ? 1200 : 1400);
      if (++n >= per) { n -= per; lo.push(acc[0]); hi.push(acc[1]); ter.push(yuk); acc = [1e9, -1e9]; }
    }
    while (lo.length > need) { lo.shift(); hi.shift(); }
    while (ter.length > room) ter.shift();
    sutun = need;
  }
  // 3B yüklenmeden önce izler, hazır görseldeki cihazın ucuna bağlanır
  function cihazYeri() { const o = Math.min(M.w / 1920, M.h / 1080); S.cx = 0.67 * (M.w - 1920 * o) + 1004.4 * o; S.cy = 0.5 * (M.h - 1080 * o) + 460 * o; }
  function izler(sol) {
    const r = Math.min(ratio(), 2), w = Math.round(S.w * r), h = Math.round(S.h * r), g = iz.getContext("2d");
    if (iz.width !== w || iz.height !== h) { iz.width = w; iz.height = h; }
    g.clearRect(0, 0, w, h);
    if (sol < 0.01) return;
    g.globalAlpha = sol;
    // geniş ekranda izler, üst menüyle başlık arasındaki boşluğa sığar
    const bas = 74, yuk0 = M.yazi - 14 - bas; if (!S.dar && yuk0 < 80) return;   // yan çevrilmiş telefonda izlere yer yok
    const uc = (S.dar ? S.w : S.cx) * r, egim = (S.dar ? 0 : S.w * 0.2) * r;
    const y0 = (S.dar ? S.h * 0.79 : bas + yuk0 * 0.4) * r, a = (S.dar ? 0.056 * S.h : Math.min(yuk0 * 0.27, S.h * 0.12)) * r, y1 = (S.dar ? S.h * 0.945 : bas + yuk0 * 0.97) * r, b = (S.dar ? 0.034 * S.h : yuk0 * 0.17) * r;
    const off = (n / ((SPAN * 1000) / sutun)) * 1.5 * r, x = (i, len) => uc - (len - 1 - i) * 1.5 * r - off;
    // izler cihazın hizasından çıkar, sola giderken yerine oturur
    const in_ = (q, y) => { if (!egim) return 0; const f = clamp(1 - (uc - q) / egim, 0, 1); return f * f * (3 - 2 * f) * (S.cy * r - y); }, dar = (q) => (egim ? 1 - 0.75 * clamp(1 - (uc - q) / egim, 0, 1) : 1);
    const gec = (renk) => { const q = g.createLinearGradient(0, 0, uc, 0); q.addColorStop(0, renk + "00"); q.addColorStop(0.28, renk); return q; };
    const dalga = (kat, kalin) => {
      g.beginPath();
      for (let i = 0; i < hi.length; i++) { const q = x(i, hi.length); g.lineTo(q, y0 + in_(q, y0) - Math.min(1.25, hi[i]) * a * kat * dar(q) - kalin * r); }
      for (let i = lo.length - 1; i >= 0; i--) { const q = x(i, lo.length); g.lineTo(q, y0 + in_(q, y0) - Math.max(-1.25, lo[i]) * a * kat * dar(q) + kalin * r); }
      g.fill();
    };
    g.fillStyle = gec("#f5738a"); g.globalAlpha = sol * 0.16; dalga(1.12, 9); g.globalAlpha = sol * 0.22; dalga(1.04, 4);
    g.fillStyle = gec(PINK); g.globalAlpha = sol; dalga(1, 0.7);
    const len = ter.length - Math.round((LAG / SPAN) * sutun);
    g.beginPath();
    for (let i = 0; i < len; i++) { const q = x(i, len); g.lineTo(q, y1 + in_(q, y1) - Math.min(1, ter[i] * 2.1) * b * dar(q)); }
    g.lineJoin = "round"; g.strokeStyle = gec("#5b82ff");
    g.globalAlpha = sol * 0.25; g.lineWidth = 12 * r; g.stroke(); g.globalAlpha = sol; g.lineWidth = 2.6 * r; g.strokeStyle = gec("#9db3ff"); g.stroke();
    const fs = clamp(S.w / 90, 14, 17) * r, pay = Math.max(16, S.w * 0.04) * r;
    g.font = `600 ${fs}px "Schibsted Grotesk", system-ui, sans-serif`; g.textBaseline = "middle";
    const kisa = !S.dar && S.w < 1000;
    g.fillStyle = PINK; g.fillText(kisa ? yaz("Kas sinyali", "Muscle") : yaz("Kas sinyali, anında", "Muscle signal, at once"), pay, y0 - a * 1.05 - fs * 0.6);
    g.fillStyle = "#b9c8ff"; g.fillText(kisa ? yaz("Ter laktatı", "Lactate") : yaz("Ter laktatı, sonradan", "Sweat lactate, later"), pay, y1 - b - fs * 0.4);
    g.globalAlpha = 1;
  }


  /* Kaydırma */
  const SONAN = 8.4, duraklar = [0, ...beats.map((b) => b.t)];
  /* Dokunmatikte sahne, iPhone'un alttan kaydırma hareketi gibi davranır. Yer (q) parmağı birebir izler. Parmak kalkınca varılacak yazı, yer ile parmağın hızından kestirilir;
     yay o hızı devralıp oraya oturur. Hareket sürerken yeniden dokunulursa sahne olduğu yerde tutulur ve oradan sürer. Bir hareket en çok bir yazı ilerletir.
     3B bölümünün içinde parmak sayfayı değil sahneyi sürer (touchmove'da preventDefault). Sayfa da savrulsaydı, savrulma bitmeden gelen dokunuşu iPhone siteye hiç bildirmez,
     Android seyrek bildirir: kaydırış boşa düşerdi. Son yazıdan aşağı ve ilk yazıdan yukarı çekişte sayfa kendi kaydırmasıyla gider, bölümden çıkış serbesttir.
     Sahne ekranda sabit durduğu için, yazı oturunca sayfanın yeri görünmeden o yazının durağına alınır. */
  const ESIK = 0.6;     // yavaş bırakıldığında sıradaki yazıya geçiren ilerleme (0-1)
  const esigiGecti = (d) => Math.abs(d) >= ESIK - 1e-9;
  const CABUK = 0.6;    // çabuk kaydırışta, bırakılan hızla gidilecek yolun geçiren payı (ESIK'ten bağımsız)
  // Yazılar dik telefonda alt alta dizili bir sayfadır. İki yazı arasındaki yol (M.yer, piksel) öndekinin boyu kadardır: arada büyük siyah boşluk kalmaz, yazılar üst üste de binmez.
  const yol = (x) => { const P = M.yer, i = clamp(Math.floor(x), 0, P.length - 2); return P[i] + (P[i + 1] - P[i]) * (x - i); };
  const yazida = (p) => { const P = M.yer; let i = 0; while (i < P.length - 2 && p >= P[i + 1]) i++; return i + (p - P[i]) / (P[i + 1] - P[i]); };
  const SAVRUL = 400;   // bırakılan hızın kaç ms daha sürdüğü varsayılır; büyüdükçe küçük savurmalar da geçirir
  // iPhone yayı: model ve yazı parmağa birebir bağlıdır. Bırakınca aynı hızla sürer, çok az taşıp yerine oturur.
  const TEPKI = 1;   // yayın tepki süresi (sn): küçüldükçe daha çabuk oturur
  const SONUM = 0.74;   // 1: hiç taşmaz, küçüldükçe yaylanır
  const SONK = duraklar.length - 1, kilit = { k: 0, q: { x: 0, v: 0 }, an: 0, parmak: false, el: null, bas: null, gecti: false, ilk: 0, tuttu: false, serbest: true, dokunus: -1e9 };
  const yeri = () => (scrollY - M.ust) / M.adim, iceride = () => { const x = yeri(); return (x > -0.01 || !M.ust) && x < SONK + 0.04; };   // en üstte sayfa esnerken de dokunuş sayılır
  const ilerle = (yon) => { kilit.k = clamp(kilit.k + yon, 0, SONK); };
  const suruyor = () => kilit.el?.eksen === 1;
  const otur = () => { Myola.sessiz = performance.now(); const y = Math.round(M.ust + kilit.k * M.adim); if (Myola.git) Myola.git(y, true); else scrollTo({ top: y, behavior: "instant" }); kilit.bas = null; };
  addEventListener("click", () => { kilit.serbest = true; }, true);   // dokunup bir bağlantıya gidiş savrulma değildir
  addEventListener("touchstart", (e) => {
    kilit.parmak = true; kilit.an = kilit.dokunus = performance.now(); kilit.serbest = false; kilit.ilk = kilit.k; if (!M) olc();
    const d = e.touches[0], uc = kilit.k === 0 || kilit.k === SONK, dugme = !!e.target.closest?.("a,button"); kilit.tuttu = false; kilit.el = M.kilit && e.touches.length === 1 && iceride() ? { x: d.clientX, y: d.clientY, eksen: 0, iz: [[e.timeStamp, d.clientY]], q: kilit.q.x, son: d.clientY, sayfa: scrollY, an: kilit.an, ara: 0, hedef: kilit.q.x, bas: e.timeStamp, ilkY: d.clientY, dugme, sahnede: bolum.contains(e.target) } : null;
    if (!kilit.el) return;
    kilit.q.v = 0;
    if ((uc || dugme || !kilit.el.sahnede) && scrollY > 0 && Math.abs(yeri() - kilit.k) * M.adim > 2) { otur(); kilit.el.sayfa = scrollY; }   // sayfa kendi kaydırmasıyla gidebilir: önce yazının durağına alınır
  }, { passive: true });
  addEventListener("touchmove", (e) => {
    const q = kilit.el, d = e.touches[0]; kilit.an = performance.now();
    if (!q || e.touches.length > 1) return;
    if (q.tut === undefined) {   // ilk oynayışta karar verilir, hareketin sonuna kadar değişmez. Yan tutulan telefonda ilk kaydırış sayfanındır: tarayıcı üst çubuğunu ancak öyle toplar
      const yol = d.clientY - q.ilkY, disari = (kilit.k === 0 && (yol > 0 || (M.boy < 500 && !M.dar && yol < 0))) || (kilit.k === SONK && yol <= 0);
      q.tut = e.cancelable && q.sahnede && !disari && !(q.dugme && Math.hypot(yol, d.clientX - q.x) < 8);   // düğmede ufak titreme dokunuşu bozmasın
    }
    if (q.tut && e.cancelable) { e.preventDefault(); kilit.tuttu = true; }
    const dx = d.clientX - q.x, dy = q.y - d.clientY;
    if (!q.eksen) { if (Math.hypot(dx, dy) < 6) return; q.eksen = Math.abs(dy) >= Math.abs(dx) ? 1 : 2; q.y -= Math.sign(dy) * 6; if (q.eksen === 1) modeliBirak(); }   // sıçramasın diye yol buradan sayılır
    if (q.eksen === 2) return;   // yana sürükleme modeli çevirir
    q.iz.push([e.timeStamp, d.clientY]); while (q.iz.length > 2 && e.timeStamp - q.iz[0][0] > 90) q.iz.shift();
    q.ara = kilit.an - q.an; q.an = kilit.an; q.son = d.clientY; q.sayfa = scrollY; sur(q, d.clientY);
  }, { passive: false });
  function sur(q, y) {
    const x = yazida(yol(q.q) + q.y - y), alt = Math.max(0, kilit.k - 1), ust = Math.min(SONK, kilit.k + 1);
    const lastik = (v, uc) => (uc % SONK ? 0.12 * (1 - Math.exp(-v / 0.3)) : 0);   // bir yazıdan öteye çekilince direnir
    q.hedef = x > ust ? ust + lastik(x - ust, ust) : x < alt ? alt - lastik(alt - x, alt) : x; kilit.q.v = 0; uyan();   // sahne buraya karede yaklaşır (aşağıda)
  }
  for (const n of ["touchend", "touchcancel"]) addEventListener(n, (e) => {
    kilit.parmak = e.touches.length > 0; kilit.an = performance.now(); const q = kilit.el; kilit.el = null; kilit.dokunus = kilit.an; akin.yeni = false; akin.en = 0; akin.adim = akin.bas = kilit.an;
    if (e.type === "touchcancel" && q && q.eksen !== 2 && !kilit.tuttu) { akin.yeni = akin.kes = true; akin.say = safari; akin.yol = 0; akin.en = 1e-3; akin.adim = -1e9; uyan(); return; }   // tarayıcı kaydırmayı üstlendi: karar sayfanın hareketinden verilir
    if (q?.eksen === 1) {
      const son = e.changedTouches[0]; if (son && Math.abs(son.clientY - q.iz.at(-1)[1]) > 1) q.iz.push([e.timeStamp, son.clientY]);
      const ileri = q.hedef > kilit.k || (q.hedef === kilit.k && q.iz.at(-1)[1] < q.y), ara = clamp(ileri ? kilit.k : kilit.k - 1, 0, SONK - 1), parca = M.yer[ara + 1] - M.yer[ara], karar = parca / (0.5 * M.boy);   // ESIK ve CABUK yarım ekranlık yola göre seçildi: gereken parmak yolu (piksel) yazının boyuna bağlı değildir
      const [t0, y0] = q.iz[0], [t1, y1] = q.iz.at(-1), v = e.timeStamp - t1 > 80 || q.iz.length < 2 ? 0 : (y0 - y1) / Math.max(8, t1 - t0) / parca, at = v * SAVRUL * karar;   // v: yazı/ms
      const uzak = (q.hedef - kilit.k) * karar + at, boyu = (q.hedef - q.q) * karar, kisa = e.timeStamp - q.bas < 500 && Math.abs(boyu) > 0.12 && at * Math.sign(boyu) > -0.15;   // kısa ve çabuk kaydırış, parmak sonda yavaşlasa da geçer
      const yon = kisa ? Math.sign(boyu) : Math.abs(at) >= CABUK ? (at * boyu > 0 ? Math.sign(at) : 0) : esigiGecti(uzak) && uzak * boyu > 0 ? Math.sign(uzak) : 0;   // yazı, parmağın gitmediği yöne değişmez
      ilerle(yon); if (kilit.tuttu && yon) Myola.menuYon?.(yon);
      // Parmağın hızı bırakınca kesilmez, yaya geçer. Sınır, durağın yüzde birkaçından fazla aşılmasını önler.
      const kalan = Math.abs(kilit.k - kilit.q.x);
      const enHiz = Math.max(0.6, ((2 * Math.PI) / TEPKI) * 0.7 * kalan); kilit.q.v = clamp(v * 1000, -enHiz, enHiz);
    }
    uyan();
  }, { passive: true });
  /* Tarayıcılar, savrulan sayfayı durduran dokunuşu farklı işler: Safari siteye hiç bildirmez, Chrome bildirir ama kaydırmayı durdurtmaz, kimisi yarıda keser. Üçünde de sayfa parmakla kayar. Bölümün içindeyken böyle bir kayma sayfayı yürütmez:
     her olayda durağa geri alınır, savrulma söner. Kısa bir duruştan sonra hızın yükselmesi yeni bir kaydırıştır ve bir yazı ilerletir. Beyaz bölümden savrularak gelen, son yazıda durur. */
  const kaba = matchMedia("(pointer:coarse)"), safari = CSS.supports("-webkit-touch-callout", "none"), akin = { t: 0, ara: 16, bas: 0, en: 0, yol: 0, yeni: false, adim: -1e9, say: true, kes: false, kare: 0, y: 0, yt: 0, hizi: 0 };
  // Sayfa kayarken dokunuş geldiyse tarayıcı bu dokunuşları bildiriyordur: kaydırışı sayfanın hareketinden saymaya gerek yok. Karar her dokunuşta yenilenir.
  addEventListener("touchstart", (e) => { akin.kes = false; if (safari || e.touches.length !== 1) return; const n = performance.now(); akin.say = !((n - akin.yt < 50 && akin.hizi > 0.5) || n - akin.t < 50); }, { capture: true, passive: true });
  function yakala(simdi) {
    const d = scrollY - (M.ust + kilit.k * M.adim), yon = Math.sign(d);
    if (Math.abs(d) < 1) return;   // kendi hizalamamız
    if (kilit.k === SONK && d > 0 && kilit.ilk === SONK) return;   // aşağı çıkış serbest
    const ara = simdi - akin.t, hiz = Math.abs(d) / clamp(ara, 8, 250), takildi = simdi - akin.kare > 45, durdu = ara > 30 && ara > akin.ara * 1.9;   // takildi: arada kare de çizilmediyse boşluk parmaktan değil, sayfanın takılmasındandır
    akin.t = simdi; akin.ara += (Math.min(ara, 60) - akin.ara) * 0.3;
    if (akin.en && !takildi && (ara > 70 || (durdu && hiz > akin.en * 1.25) || (simdi - akin.bas > 300 && hiz > akin.en * 2.4 + 0.3))) { akin.yeni = true; akin.yol = 0; akin.en = hiz; akin.bas = simdi; }
    else if (!takildi || !akin.en) akin.en = !akin.en ? hiz : simdi - akin.bas < 300 ? Math.max(akin.en, hiz) : Math.min(akin.en, hiz);   // parmak hızlanırken tepe hız, sonra sönen hız tutulur: bırakılan sayfa ikinci kaydırış sayılmaz
    akin.yol += d;
    if ((akin.say || akin.kes) && akin.yeni && Math.abs(akin.yol) > 36 && simdi - akin.adim > 350) { akin.yeni = akin.kes = false; akin.adim = simdi; kilit.ilk = kilit.k; ilerle(Math.sign(akin.yol)); Myola.menuYon?.(yon); }
    otur(); uyan();
  }
  // parmak dışında kaydırma: tekerlek, klavye, menüden geliş. Bir hamle bir durak ilerletir.
  function kaydi() {
    const simdi = performance.now(), bos = simdi - kilit.an, el = kilit.el; kilit.an = simdi; if (!M) olc();
    // Android kaydırma sürerken dokunuşu seyrek bildirir (saniyede 15'e kadar iner): arada parmağın yeri sayfanın gittiği yoldan okunur, sahne basamaklanmaz
    if (el?.eksen === 1 && Math.max(simdi - el.an, el.ara) > 24 && Math.abs(scrollY - el.sayfa) < 0.3 * M.boy) sur(el, el.son - (scrollY - el.sayfa));
    if (M.kilit && yeri() > SONK + 0.04) { if (kilit.k < SONK && !kilit.serbest && kaba.matches && yeri() < SONK + 0.5) { yakala(simdi); return; } kilit.k = SONK; akin.yeni = false; akin.en = 0; akin.adim = simdi - 230; akin.bas = simdi; akin.hizi = kilit.parmak ? 0 : Math.abs(scrollY - akin.y) / clamp(simdi - akin.yt, 8, 250); akin.y = scrollY; akin.yt = simdi; return; }   // bölümden çıkıldı: geri dönüş son yazıdan başlar
    if (!M.kilit || kilit.parmak) return;
    if (bos > 250 && simdi - kilit.dokunus > 250) kilit.serbest = true;   // durağan sayfada dokunmadan başlayan kaydırma: tekerlek, klavye, durum çubuğu, menü
    if (kaba.matches && !kilit.serbest) { yakala(simdi); return; }
    const x = yeri();
    if (performance.now() - (Myola.sessiz ?? -1e9) < 120) return;
    if (kilit.bas === null) { kilit.bas = x; kilit.gecti = false; }
    const d = (x - kilit.bas) * M.adim;
    if (Math.abs(x - kilit.k) > 1.2) kilit.k = clamp(Math.round(x), 0, SONK); else if (!kilit.gecti && Math.abs(d) > 30 && iceride()) { kilit.gecti = true; ilerle(Math.sign(d)); }
  }
  function hizala() {
    if (!M?.kilit || kilit.parmak || performance.now() - kilit.an < 170) return;
    if (kilit.tuttu && Math.abs(kilit.q.x - kilit.k) > 0.004) return;   // sahne yerine otururken sayfa oynatılmaz
    const x = yeri(), yakin = clamp(Math.round(x), 0, SONK);
    if (kilit.bas !== null && Math.abs(x - yakin) * M.adim < 3) kilit.k = yakin;   // menüden tam durağa gelindi
    kilit.bas = null;
    if (Math.abs(x - kilit.k) * M.adim > 2 && x < SONK + 0.02 && x > -0.01) otur();
  }
  /* Bilgisayarda tekerlek durduğunda iki yazının arasında kalınmaz: sayfa gidilen yöndeki yazıya yumuşakça tamamlanır */
  // Uzun ilk aralıkta yalnızca yazı değişimini tamamla.
  const ilkBas = 0.42, ilkOrta = 0.5, ilkSon = 0.58;
  let teker = -1e9, tekerYon = 0;
  addEventListener("wheel", (e) => { if (e.ctrlKey || !e.deltaY) return; teker = performance.now(); tekerYon = Math.sign(e.deltaY); }, { passive: true });
  function tamamla() {
    const n = performance.now();
    if (!M || M.kilit || still.matches || tut || (!Myola.lenis && n - kilit.an < 160) || n - teker < 130 || n - teker > 2500) return;
    const t = ((Myola.lenis?.targetScroll ?? scrollY) - M.ust) / M.adim; if (t <= 0 || t >= duraklar[SONK]) return;
    let i = 0; while (t >= duraklar[i + 1]) i++;
    const ileri = t - duraklar[i], geri = duraklar[i + 1] - t; if (Math.min(ileri, geri) < 0.015) return;
    teker = -1e9; Myola.git?.(M.ust + duraklar[tekerYon > 0 ? (ileri > 0.07 ? i + 1 : i) : geri > 0.07 ? i : i + 1] * M.adim);
  }
  /* Bir savuruş bir yazı ilerletir: dokunmatik yüzeyin uzun süren kayması sıradaki yazıda durur, üç sahne birden geçmez. Tekerlek çevrilmeye devam ederse kısa bir duruştan sonra sıradakine geçer. */
  const hamle = { son: -1e9, yon: 0, boy: 0, tepe: 0, dip: 0, sinir: null, varis: 0 };
  Myola.hamle = (fark, yer, n) => {
    if (!M || M.kilit || still.matches || !fark) return fark;
    const yon = Math.sign(fark), t = (yer - M.ust) / M.adim, h = hamle, b = Math.abs(fark),
      ayni = yon === h.yon && h.sinir !== null && n - h.son < 450 && b > 40 && Math.abs(b - h.boy) < 0.2 * h.boy && Math.abs(yer - scrollY) > 0.04 * M.adim,   // seyrek çevrilen tekerleğin dişleri, sahne yoldayken aynı hamledir
      // duraktan sonra: sönen kuyruk sayılmaz; belirgin yeni bir itiş ya da aynı hızla dönmeye devam eden tekerlek sıradakine geçirir
      yeni = yon !== h.yon || (n - h.son > 180 && !ayni) || (h.varis && b > 40 && ((n - h.varis > 700 && b > 0.8 * h.tepe) || (n - h.varis > 200 && b > 2 * h.dip)));
    if (yeni) { const s = t < -0.01 || t > duraklar[SONK] + 0.01 ? undefined : yon > 0 ? duraklar.find((d) => d > t + 0.12) : duraklar.findLast((d) => d < t - 0.12); h.sinir = s === undefined ? null : M.ust + s * M.adim; h.varis = 0; h.tepe = b; h.dip = b; }
    h.son = n; h.yon = yon; h.boy = b; h.tepe = Math.max(h.tepe, b); h.dip = h.varis ? Math.min(h.dip, b) : b;
    if (h.sinir === null || (h.sinir - yer - fark) * yon > 0) return fark;
    h.varis ||= n; return h.sinir - yer;
  };
  const an = () => {
    if (!M) olc();
    if (!M.kilit) return Math.max(0, (scrollY - M.ust) / M.adim);
    const x = clamp(kilit.q.x, 0, SONK), j = Math.min(SONK - 1, Math.floor(x)); return duraklar[j] + (duraklar[j + 1] - duraklar[j]) * (x - j);
  };
  const st = (e, k, v) => { if (e.style[k] !== v) e.style[k] = v; };
  // Tab yalnız görünen yazının bağlantılarına gider. Diğer yazılar ekran okuyucuya açık kalır.
  const baglar = [yazi, ...beats.map((b) => b.ic)].map((e) => e.querySelectorAll("a")), etkinler = [];
  function etkin(i, acik) {
    if (etkinler[i] === acik) return;
    etkinler[i] = acik;
    for (const a of baglar[i]) { if (acik) a.removeAttribute("tabindex"); else a.tabIndex = -1; }
    if (i) beats[i - 1].ic.classList.toggle("acik", acik);
  }
  baglar.forEach((_, i) => etkin(i, i === 0));
  function yazilar(t) {
    st(ipucu, "visibility", t < 2.6 && (!M.dar || t > 1.4) ? "visible" : "hidden");
    if (M.kilit) {   // tek yazı: parmakla birlikte gider, sıradaki aynı yoldan gelir
      // Dik telefonda yazılar alt alta dizili bir sayfa gibidir: parmak ne kadar giderse yazı o kadar gider, giden yazı 3B alanın altına kayar. Yan tutulunca yazı modelin yanındadır, kısa yolda sönerek değişir.
      const simdiki = M.dar ? yol(kilit.q.x) : 0;
      const tek = (e, i) => { const d = kilit.q.x - i, u = Math.abs(d), o = M.dar && !still.matches ? 1 - yum(0.36, 1, u) : 1 - yum(0.32, 0.52, u); st(e, "opacity", o.toFixed(3)); st(e, "transform", still.matches || !o ? "" : `translate3d(0,${(M.dar ? M.yer[i] - simdiki : -d * 90).toFixed(1)}px,0)`); return o; };
      const y = tek(yazi, 0); yazi.classList.toggle("gitti", y < 0.5); st(yazi, "visibility", y > 0.01 ? "visible" : "hidden"); st(alt, "opacity", y.toFixed(3));
      etkin(0, y > 0.5);
      beats.forEach((b, i) => etkin(i + 1, tek(b.ic, i + 1) > 0.5));
      st(isilti, "opacity", "1"); return [y, 1];
    }
    // Aynı alanı paylaşan yazılar sırayla söner ve belirir. Arada boş bir aralık yok.
    const pay = t / duraklar[1], y = 1 - yum(ilkBas, ilkOrta, pay), cik = 1 - yum(SONAN, SONAN + 0.6, t);
    etkin(0, y > 0.5);
    st(yazi, "opacity", y.toFixed(3)); st(yazi, "transform", still.matches ? "" : `translate3d(0,${(-(1 - y) * 60).toFixed(1)}px,0)`);
    st(yazi, "visibility", y > 0.01 ? "visible" : "hidden"); st(alt, "opacity", y.toFixed(3)); st(alt, "visibility", y > 0.01 ? "visible" : "hidden");
    beats.forEach((b, i) => {
      const d = t - b.t, ilk = !i && d < 0, son = i === beats.length - 1, uzak = Math.abs(d);
      const o = ilk ? yum(ilkOrta, ilkSon, pay) : (1 - yum(0.31, 0.48, son && d > 0 ? 0 : uzak)) * (son ? cik : 1);   // okunurken yazı yerinde durur
      st(b.ic, "opacity", o.toFixed(3)); st(b.ic, "transform", still.matches || !o ? "" : `translate3d(0,${(ilk ? (1 - o) * 32 : -Math.sign(d) * Math.max(0, uzak - 0.31) * 170).toFixed(1)}px,0)`);
      etkin(i + 1, o > 0.5);
    });
    st(isilti, "opacity", cik.toFixed(3));
    return [y, cik];
  }
  Myola.durakY = (el) => { const b = beats.find((q) => q.el === el); if (!b) return null; olc(); return M.ust + (M.kilit ? duraklar.indexOf(b.t) : b.t) * M.adim; };


  /* İlerleme göstergesi: her yazı bir top. İki top arasındaki çizgi kaydırdıkça dolar, eşik çentiği geçilince sıradaki top yanar. */
  const gosterge = document.createElement("nav"), ray = document.createElement("div"), cerceve = document.createElement("div"), gec = document.createElement("button");
  gosterge.className = "gosterge"; gosterge.setAttribute("aria-label", yaz("Sahnedeki yazılar", "Chapters of the scene")); cerceve.className = "ray"; cerceve.append(ray); gosterge.append(cerceve, gec);
  gec.type = "button"; gec.className = "gec"; gec.title = yaz("Bu bölümü geç", "Skip this section"); gec.setAttribute("aria-label", gec.title); gec.addEventListener("click", () => Myola.gotur?.(document.querySelector("main .aydin section")));
  const toplar = [yazi, ...beats.map((b) => b.el)].map((el, i) => {
    const a = document.createElement("button"), s = document.createElement("span"), c = document.createElement("i"); a.type = "button"; s.textContent = i ? el.querySelector("h2").textContent : yaz("Başlangıç", "Start");
    a.setAttribute("aria-label", s.textContent); a.append(s, c); a.addEventListener("click", () => { olc(); if (M.kilit) { kilit.k = i; otur(); uyan(); } else Myola.git(i ? Myola.durakY(el) : 0); }); ray.append(a); return a;
  });
  ray.addEventListener("focusin", (e) => {
    if (e.target.matches(":focus-visible")) ray.style.setProperty("--odak", clamp(toplar.indexOf(e.target), 1, SONK - 2));
  });
  ray.addEventListener("focusout", () => ray.style.removeProperty("--odak"));
  sahne.append(gosterge);
  let secili = -1; const dolu = [];
  function goster() {
    let hedef, i;
    if (M.kilit) { hedef = kilit.q.x; const d = (kilit.el?.hedef ?? hedef) - kilit.k; i = clamp(suruyor() && esigiGecti(d) ? kilit.k + Math.sign(d) : kilit.k, 0, SONK); }
    else { const t = durak; let j = 0; while (j < SONK - 1 && t >= duraklar[j + 1]) j++; hedef = j + clamp((t - duraklar[j]) / (duraklar[j + 1] - duraklar[j]), 0, 1); i = hedef - j >= ESIK ? j + 1 : j; }
    const acik = M.kilit ? iceride() : durak < SONAN + 0.2; if (gosterge.classList.contains("acik") !== acik) gosterge.classList.toggle("acik", acik);
    toplar.forEach((e, j) => { const d = clamp(hedef - j, 0, 1).toFixed(3); if (dolu[j] !== d) { dolu[j] = d; e.style.setProperty("--d", d); } });
    if (i !== secili) {
      toplar.forEach((e, j) => { e.classList.toggle("gecildi", j < i); if (j === i) e.setAttribute("aria-current", "true"); else e.removeAttribute("aria-current"); });
      if (secili >= 0) { toplar[secili].classList.remove("pit"); toplar[i].classList.add("pit"); } secili = i; ray.style.setProperty("--sira", clamp(i, 1, SONK - 2));
    }
  }

  /* Elle çevirme: parmakla ya da fareyle sürükleyin, ok tuşlarını kullanın. Bırakınca hızıyla döner, kaydırınca kendi yönüne gelir. */
  const don = { x: 0, v: 0 }, egim = { x: 0, v: 0 };
  let tut = null, birakAn = 0;
  const modeliBirak = () => { if (tut?.dokun) { tut = null; don.v = egim.v = 0; sahne.classList.remove("tutuyor"); } };   // yukarı aşağı kaydırış modeli çevirmez
  const cevir = (dx, dy) => { don.x += dx; egim.x = clamp(egim.x + dy, -70, 70); };
  sahne.addEventListener("pointerdown", (e) => {
    if (!W || e.button || e.target.closest("a,button,input,nav") || (tall.matches && !gor.contains(e.target))) return;
    tut = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, vx: 0, vy: 0, dokun: e.pointerType === "touch" };
    if (!tut.dokun) e.preventDefault();
    try { sahne.setPointerCapture(e.pointerId); } catch { /* yakalama yoksa da çalışır */ }
    don.v = egim.v = 0; sahne.classList.add("tutuyor", "cevirdi"); uyan();
  });
  sahne.addEventListener("pointermove", (e) => {
    if (!tut) { if (e.pointerType === "mouse") { faX = (e.clientX / innerWidth - 0.5) * 2; faY = (e.clientY / innerHeight - 0.5) * 2; } return; }
    if (e.pointerId !== tut.id) return;
    const k = 300 / Math.min(900, M?.w || 900), dx = (e.clientX - tut.x) * k, dy = tut.dokun ? 0 : (e.clientY - tut.y) * k * 0.7, dt = Math.max(4, e.timeStamp - tut.t) / 1000;
    cevir(dx, dy); tut.vx += (dx / dt - tut.vx) * 0.35; tut.vy += (dy / dt - tut.vy) * 0.35; tut.x = e.clientX; tut.y = e.clientY; tut.t = e.timeStamp; uyan();
  });
  const birak = (e) => { if (!tut || (e.pointerId !== undefined && e.pointerId !== tut.id)) return; const eski = still.matches || e.timeStamp - tut.t > 90; don.v = eski ? 0 : clamp(tut.vx, -720, 720); egim.v = eski ? 0 : clamp(tut.vy, -300, 300); tut = null; birakAn = performance.now(); sahne.classList.remove("tutuyor"); };
  for (const q of ["pointerup", "pointercancel", "lostpointercapture"]) sahne.addEventListener(q, birak);
  tuval.addEventListener("keydown", (e) => { const y = { ArrowLeft: [-15, 0], ArrowRight: [15, 0] }[e.key]; if (!y) return; e.preventDefault(); if (still.matches) { cevir(y[0], 0); onceki = ""; } else don.v = y[0] * 6; birakAn = performance.now(); sahne.classList.add("cevirdi"); uyan(); });
  let anKayma = 0;
  function donus(dt, hiz) {
    if (still.matches) { don.v = egim.v = anKayma = 0; if (hiz && !tut) don.x = egim.x = 0; return !!tut; }
    if (tut) return true;
    const s = Math.exp(-dt * 2.6); don.x += don.v * dt; egim.x = clamp(egim.x + egim.v * dt, -70, 70); don.v *= s; egim.v *= s;
    anKayma = clamp(anKayma + (hiz > 0.02 ? dt * 5 : -dt * 2), 0, 1);
    if (anKayma > 0) {   // kaydırırken en yakın tam tura geri gelir
      const tam = Math.round(don.x / 360) * 360, k = 1 - Math.exp(-dt * 6 * anKayma);
      don.x += (tam - don.x) * k; egim.x -= egim.x * k; don.v *= 1 - k; egim.v *= 1 - k;
      if (Math.abs(don.x - tam) < 0.02 && Math.abs(don.v) < 0.1) don.x = 0;
    }
    return Math.abs(don.v) > 0.05 || Math.abs(egim.v) > 0.05 || (anKayma > 0 && Math.abs(don.x) + Math.abs(egim.x) > 0.02);
  }

  let Q = null, ortezAc = 0;   // ortez geç inerse kolun üstünde yavaşça belirir
  const G = {};
  /* Açılan Dot'ta işlemci ve pil: ince çizgi parçanın üstünde durur, model çevrilince onunla gider */
  const imler = [["kart", [18.5, 5.4, 0], yaz("İşlemci", innerWidth < 600 ? "Chip" : "Processor")], ["pil", [-18.5, 8.6, 0], innerWidth < 600 ? yaz("Pil", "Cell") : yaz("180 mAh pil", "Battery")]].map(([p, at, ad]) => { const kap = document.createElement("div"), e = document.createElement("div"); kap.className = "im-yer"; e.className = "im"; e.textContent = ad; kap.setAttribute("aria-hidden", "true"); kap.append(e); gor.append(kap); return { p, at, kap, e }; });
  function isaretle(o) {
    const yer = o > 0.01 ? imler.map((q) => W.ekranda(q.p, q.at)) : null;
    if (yer) o *= yum(0.28, 0.46, Math.abs(yer[0][0] - yer[1][0]) / Math.max(1, W.ekranda("taban", [0, 2, 0])[1] - W.ekranda("kapak", [0, 14, 0])[1]));   // yandan bakınca yazı modele binerdi
    imler.forEach((q, i) => { st(q.e, "opacity", o > 0.01 ? o.toFixed(3) : "0"); if (!yer) return; st(q.kap, "transform", `translate3d(${yer[i][0].toFixed(1)}px,${yer[i][1].toFixed(1)}px,0)`); q.e.classList.toggle("sol", yer[i][0] < yer[1 - i][0]); });
  }
  function sahnele(t, dt) {
    let [y, cik] = yazilar(t); if (M.kilit) y = 1 - yum(0, 1, clamp(t / duraklar[1], 0, 1));   // yazı parmakla, modelin yeri modelle gider
    if (W && cik > 0.002) {
      const p = sira(t); AD.forEach((k, c) => { G[k] = egri(p, c); });
      // İlk canlı kareyi hazır görselin object-fit:contain kadrajında sabit tut.
      // Yükleme süresi kamera hareketini ilerletmez. Kaydırma ve çevirme hemen yanıt verir.
      acilis = still.matches || t > 0.4 ? 1 : Math.min(1, acilis + dt / 2.4);
      const kare = M.dar ? dikKare : yatayKare;
      const bas = (1 - yum(0, 0.4, t)) * (still.matches ? 1 : 1 - yum(0.1, 0.85, acilis));
      const bosta = still.matches ? 0 : 1 - yum(0, 0.7, t);
      if (ilk.style.opacity !== "0") st(ilk, "opacity", t || tut || don.x || egim.x ? "0" : (1 - yum(0, 0.1, acilis)).toFixed(3));
      Q.q.set(G.qx, G.qy, G.qz, G.qw).normalize(); Q.T.set(G.Tx, G.Ty, G.Tz); Q.ust.set(G.ux, G.uy, G.uz).normalize();
      // sürükleme ve boşta salınma cismin dik ekseni çevresinde
      const az = -don.x + bas * kare.az + (1 - bas) * (bosta * 7 * Math.sin(zaman * 0.32) + bakis.x * 5);
      const el = egim.x + bas * kare.el + (1 - bas) * (bakisY.x * 3 + bosta * 2 * Math.sin(zaman * 0.47));
      Q.a.setFromAxisAngle(Q.ust, (az * Math.PI) / 180); Q.q.premultiply(Q.a);
      const gb = Q.b.set(0, 0, 1).applyQuaternion(Q.q), simdi = (Math.asin(clamp(gb.dot(Q.ust), -1, 1)) * 180) / Math.PI, yeni = clamp(simdi + el, -84, 84);
      Q.a.setFromAxisAngle(Q.b.set(1, 0, 0), (-(yeni - simdi) * Math.PI) / 180); Q.q.multiply(Q.a);
      const en_ = M.w / M.h; let d = M.dar ? Math.max(Math.exp(G.g) / (0.4617 * en_), Math.exp(G.d) * (0.82 + 0.15 * clamp(G.K, 0, 1))) : Math.exp(G.d) * clamp(1.62 / en_, 1, 1.5);
      // Işık soldan sağa yayılır. Kaydırmaya erken başlanırsa kol karanlık kalmaz.
      W.acil(0.4 + 0.6 * Math.max(yum(0, 0.8, acilis), yum(0, 0.4, t)));
      // telefonda cihaz, üst menüyle sinyal izlerinin arasına yerleşir: hangi yöne çevrilirse çevrilsin yazıların üstüne gelmez
      const bosluk = 0.71 * M.h - 98; if (M.dar) d /= 1 - y * (1 - clamp(bosluk / (0.48 * M.h), 0.6, 1));
      if (M.dar && y > 0) d *= 1 + y * 0.34 * Math.max(0, Math.abs(Math.sin(((28 - don.x) * Math.PI) / 180)) - 0.47) / 0.53;   // uzun kenarı bize dönünce boyu büyür, biraz uzaklaşır
      if (M.kilit) d *= 1 + 0.09 * Math.sin(Math.PI * kilit.q.x) ** 2;   // geçişte cisim biraz geri çekilir, durakta öne gelip oturur
      G.b = clamp((G.b - 0.42) / 0.58, 0, 1); if (G.u > 0.001) { G.D = yum(0.5, 0.95, G.D); G.u = 0; }   // Dot kolun üstündeyken söner, havada durmaz
      if (W.ortezVar && ortezAc < 1) { ortezAc = still.matches ? 1 : Math.min(1, ortezAc + dt / 0.5); W.kirli = true; } G.B = yum(0.12, 0.78, G.b) * yum(0, 1, ortezAc); G.b = 1;   // ortez parça parça değil, tek cisim olarak gelir ve gider
      if (G.y0 > 0.01) { const f = G.y0 / 130; G.m = 14 * f + (G.m - 14 * f) * (1 - yum(0, 0.55, f)); G.a = yum(0.36, 1, f); G.mo = 1; G.yp = G.yo = undefined; if (t < 7) { G.a = 1; G.m = 14 - 135 * (1 - f); G.mo = yum(0.12, 0.45, f); G.yp = 130 * f; G.yo = 1 - yum(0.4, 0.75, f); } } else { G.mo = 1; G.yp = G.yo = undefined; }   // yama yazıyla birlikte yukarı çıkar, modül açılmış hâliyle alttan gelir
        // önce biri söner, sonra diğeri gelir: ortezin kayışı Dot'un içinden geçmez
      W.ayarla(G, still.matches ? 1.4 : zaman);
      const olcek = Math.min(1 - M.ilkPay, en_ / kare.oran);
      const dy = M.dar ? -y * clamp((98 + bosluk / 2) / M.h - 0.5, 0, 0.12) : 0.01;
      W.cam.zoom = 1 + bas * (olcek - 1);
      // telefon: açılmış modülle birlikte alttan gelir, son iki durakta ekranda aynı yerde kalır
      const tf = clamp(t - 6, 0, 1), ust = M.dar ? 58 / M.h : 0; const ks = clamp(t - 4, 0, 1); if (M.dar) d *= 1 + tf * clamp(2.4 * ust - 0.24, 0, 0.5) + (ks - tf) * clamp(2 * ust - 0.28, 0, 0.4);   // telefonda menünün altındaki boşluğa sığar
      W.telefon(tf > 0.02 ? { q: Q.q, T: Q.T, d, x: M.dar ? 0.482 * en_ : 0.45, y: (M.dar ? 0.02 - ust * (0.25 - 0.15 * tf) : 0) - 0.9 * (1 - tf), boy: M.dar ? Math.min(0.88 - ust, 0.72 * en_) : 0.72, o: yum(0.12, 0.45, tf), e: yum(0.25, 0.85, t - 7), zaman: still.matches ? 3 : zaman } : null);
      W.ciz({ q: Q.q, T: Q.T, d: d + bas * (kare.d - d), x: M.dar ? -0.25 * tf + 0.035 * clamp(t - 7, 0, 1) : 0.17 - 0.125 * tf, y: dy - ks * ust * (0.25 + 0.15 * tf) + bas * (kare.y * olcek - M.ilkPay / 2 - dy) });
      W.cam.zoom = 1;   // aynı kamera küçük tuvalleri de çizer
      st(tuval, "opacity", (cik * solma).toFixed(3));
      if (y > 0) [S.cx, S.cy] = W.ekranda("yama", [-34, 1, 0]);
      isaretle(yum(0.86, 1, G.a) * (G.yp === undefined ? 1 : yum(0.7, 1, G.yp / 130)) * cik * solma);
      sahne.classList.add("hazir");
    } else if (!W) { cihazYeri(); }
    izAc = still.matches ? 1 : Math.min(1, izAc + dt / 0.5);   // sinyal modelin yüklenmesini beklemez
    izler(sahne.classList.contains("yok") ? 0 : (M.kilit ? 1 - yum(0.03, 0.26, kilit.q.x) : 1 - yum(0.06, 0.5, t)) * yum(0, 1, izAc));
  }

  /* Ekran kartı yetişemiyorsa çözünürlük düşer, akıcılık korunur */
  const sure = [];
  let ekranHizi = 17;   // ekranın kendi yenileme aralığı (ms), görülen en hızlı kareden
  function olcHiz(ham, canli) {
    sure.push(ham); if (sure.length < 24) return;
    const s = [...sure].sort((a, b) => a - b); sure.length = 0;
    ekranHizi = clamp(s[6], 4, ekranHizi);
    if (canli && W && s[12] > Math.max(19, ekranHizi * 1.45)) W.azalt(s[12] > 34 ? 0.5 : 0.72);   // saniyede 55 karenin altına düşmedikçe netlik korunur
  }

  const hedefAn = () => { const t = an(); return still.matches ? (t > SONAN ? t : duraklar.reduce((a, b) => (Math.abs(b - t) < Math.abs(a - t) ? b : a))) : t; };
  let surdur = () => {};
  function uyan() { if (still.matches) surdur(900); }
  const kur = async () => {
    try {
      const uzay = await import("./uzay.js?v=17");
      const w = await uzay.dunya(tuval), { U } = w;
      AD = null; TB = []; let onceQ = null;
      for (const s of DURAK) {
        const k = uzay.kamera(s, w); if (onceQ && k.q.dot(onceQ) < 0) k.q.set(-k.q.x, -k.q.y, -k.q.z, -k.q.w); onceQ = k.q;
        const o = { ...TEMEL }; for (const n in TEMEL) if (n in s) o[n] = s[n];
        Object.assign(o, { qx: k.q.x, qy: k.q.y, qz: k.q.z, qw: k.q.w, Tx: k.T.x, Ty: k.T.y, Tz: k.T.z, ux: k.ust.x, uy: k.ust.y, uz: k.ust.z, d: Math.log(s.d), g: Math.log(s.g) });
        AD ||= Object.keys(o); TB.push(AD.map((n) => o[n]));
      }
      Q = { q: new U.Quaternion(), a: new U.Quaternion(), T: new U.Vector3(), ust: new U.Vector3(), b: new U.Vector3() };
      // bütün parçalar bir kez çizilir: gölgelendiriciler ilk görünüşte takılmaz
      w.ayarla({ ...TEMEL, b: 1, K: 1, a: 0.5, m: 5, k: 1, l: 1 }); await w.derle?.();
      await new Promise((r) => setTimeout(r, 0));
      W = w; Myola.dunya = { w, kamera: uzay.kamera }; dispatchEvent(new Event("myola:dunya")); onceki = ""; tuval.style.opacity = 0; setTimeout(() => w.ortezKur().then(uyan, (e) => console.warn("Ortez açılamadı:", e.message)), 400);
      surdur(900);
    } catch (e) { console.warn("3B sahne açılamadı:", e.message); sahne.classList.add("yok"); }
  };

  still.addEventListener("change", () => {
    bakis.x = bakis.v = bakisY.x = bakisY.v = don.v = egim.v = 0;
    solma = 1; onceki = ""; teker = -1e9;
  });
  olc(); kilit.k = clamp(Math.round(yeri()), 0, SONK); kilit.q.x = kilit.k; durak = an();
  surdur = whileSeen(gor, (dt, t, once) => {
    if (!M) olc();
    if (!sutun) { cihazYeri(); for (let s = 0; s < 32; s++) { effort = s % 12 < 6 ? 0.55 : 0.06; push(500); } }
    akin.kare = performance.now(); hizala(); tamamla();
    if (M.kilit && !suruyor() && (!kilit.el || kilit.el.eksen === 2)) {
      const { q, k } = kilit, uzak = k - q.x; if (still.matches || Math.abs(uzak) > 2.5) { q.x = still.matches ? k : k - Math.sign(uzak) * 0.9; q.v = 0; }
      yayla(q, k, dt, k <= 1 && q.x < 1.02 ? TEPKI * 1.2 : TEPKI); if (Math.abs(k - q.x) < 0.0005 && Math.abs(q.v) < 0.004) { q.x = k; q.v = 0; }
    }
    // parmağın seyrek gelen yerleri arasını doldurur: yavaş kaydırmada sahne basamak basamak değil, akarak gider
    if (suruyor()) { const e = kilit.el, f = e.hedef - kilit.q.x; kilit.q.x += Math.abs(f) < 0.0004 || still.matches ? f : f * (1 - Math.exp(-dt * (e.ara > 24 ? 20 : 45))); }
    const p = hedefAn();
    if (once) { durak = p; sahnele(p, 0); goster(); return; }
    zaman += dt;
    if (!still.matches) { glide(bakis, tut ? 0 : -faX, dt, 3); glide(bakisY, tut ? 0 : faY, dt, 3); }
    // kas aralıklı kasılır: sinyal anında, ter laktatı sonradan yükselir
    const w = zaman % 9; effort += ((w > 1 && w < 5.4 ? 0.5 + 0.16 * Math.sin(zaman * 5) : 0.05) - effort) * (1 - Math.exp(-dt * 7));
    if (!still.matches && p < 0.6) push(Math.round(dt * 1000));
    // telefonda yazı parmağı birebir, model aynı yolu biraz yumuşatarak izler; bilgisayarda ikisi aynı yumuşatılmış zamanı izler
    const once_ = durak, sonuk = solma;
    if (still.matches) {
      const uzak = Math.abs(p - durak) > 0.01; solma = clamp(solma + (uzak ? -dt : dt) / 0.22, 0, 1); if (uzak && !solma) durak = p;
      if (uzak || solma < 1) surdur(600);   // yavaş bilgisayarda da geçiş yarıda kalmaz, model hep görünür
    } else if (Math.abs(p - durak) > 2.5 || M.kilit) durak = p;
    else { durak += (p - durak) * (1 - Math.exp(-dt * 9)); if (Math.abs(p - durak) < 0.0004) durak = p; }
    const doner = donus(dt, Math.abs(durak - once_) / Math.max(dt, 0.001));
    // duran görüntü yeniden çizilmez
    const canli = doner || acilis < 1 || durak !== once_ || solma !== sonuk || durak < 0.75 || Math.abs(bakis.v) + Math.abs(bakisY.v) > 0.01 || durak > 6.02 || G.k > 0.01 || G.l > 0.01 || G.a > 0.01 || G.m > 0.5;
    const imza = `${M.w}|${M.h}`;
    if (canli) { sakin = 0; if (W?.dur(false)) W.kirli = true; } else { sakin += dt; if (W && !M.kilit && sakin > 0.14 && W.dur(true)) W.kirli = true; }   // dokunmatikte çözünürlük değişmez: her kaydırışın başında tuvali yeniden kurmak takılma yapar
    if (canli || imza !== onceki || W?.kirli) { if (W) W.kirli = false; onceki = W ? imza : ""; sahnele(durak, dt); }
    goster(); olcHiz(dt * 1000, canli);
  });
  addEventListener("scroll", () => { kaydi(); uyan(); }, { passive: true });
  let boyutu = "";
  addEventListener("resize", () => {   // Safari'de adres çubuğu açılıp kapanınca da gelir: sahnenin boyu değişmediyse tuval yeniden kurulmaz
    M = null; const b = `${gor.clientWidth}|${gor.clientHeight}|${devicePixelRatio}`; if (b !== boyutu) { boyutu = b; onceki = ""; W?.boyut(); }
    if (still.matches) surdur(600);
  });
  document.fonts.ready.then(() => { M = null; onceki = ""; });
  kur();
}
