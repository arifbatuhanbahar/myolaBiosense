"use strict";
{
  const { $, clamp, still, glide, ratio, fit, whileSeen, PINK } = Myola;
  const BLUE = "#1746d1";
  const en = document.documentElement.lang === "en", yaz = (tr, eng) => (en ? eng : tr);

  /* Üç ölçüm aynı anda, aynı egzersizde: hangisi neyi, ne zaman gösteriyor. Temsili eğriler. */
  {
    const TUR = 11, BAS = 1.6, SON = 5.4, LAG = 2.3, INK = "#221a24", KIRMIZI = "#c64365", MAVI = "#1746d1";
    const L = (t) => t < BAS ? 0.08 : t < SON ? 0.08 + 0.86 * (1 - Math.exp(-(t - BAS) / 1.7)) : 0.08 + (0.86 * (1 - Math.exp(-(SON - BAS) / 1.7))) * Math.exp(-(t - SON) / 2.6);
    const gur = Array.from({ length: 900 }, (_, i) => { const v = Math.sin(i * 12.9898) * 43758.5453; return (v - Math.floor(v)) * (0.65 + 0.35 * Math.sin(i * 0.37)); });
    const cs = [...document.querySelectorAll("[data-dert]")];
    let cizildi = false, t = matchMedia("(pointer:coarse)").matches ? TUR : 0;   // telefonda üç eğri ayrı ayrı görünür, hazır bekler
    function draw() {
      const now = Math.min(t, TUR), sol = 1;
      for (const c of cs) {
        fit(c);
        const g = c.getContext("2d"), r = ratio(), W = c.width, H = c.height, x = (s) => (s / TUR) * W, y = (v) => H * 0.94 - v * H * 0.8;
        g.clearRect(0, 0, W, H); g.globalAlpha = sol;
        g.fillStyle = "#a92a4d12"; g.fillRect(x(BAS), 0, Math.max(0, x(Math.min(now, SON)) - x(BAS)), H);
        g.fillStyle = "#221a2438"; for (const s of [BAS, SON]) if (now >= s) g.fillRect(x(s) - r / 2, 0, r, H);
        if (c.dataset.dert === "emg" && now > BAS + 0.4) { const fs = Math.max(13, Math.min(16, W / r / 40)) * r; g.font = `600 ${fs}px "Schibsted Grotesk", system-ui, sans-serif`; g.fillStyle = "#221a24b8"; g.globalAlpha = sol * clamp((now - BAS - 0.4) * 0.5, 0, 1); g.fillText(yaz("egzersiz", "exercise"), x(BAS) + 10 * r, fs * 1.5); g.globalAlpha = sol; }
        if (now < TUR) { const s = g.createLinearGradient(x(now) - 90 * r, 0, x(now), 0); s.addColorStop(0, "#221a2400"); s.addColorStop(1, "#221a240f"); g.fillStyle = s; g.fillRect(x(now) - 90 * r, 0, 90 * r, H); g.fillStyle = "#221a2470"; g.fillRect(x(now) - r / 2, 0, r, H); }
        g.lineWidth = 3 * r; g.lineJoin = g.lineCap = "round";
        const cizgi = (f, to) => { g.beginPath(); for (let s = 0; s <= to; s += 0.05) g.lineTo(x(s), y(f(s))); g.stroke(); };
        if (c.dataset.dert === "emg") {
          // ham kas sinyali: her sütunun en yüksek ve en düşük değeri, art arda kasılmalar, dinlenirken ince taban gürültüsü
          g.strokeStyle = KIRMIZI; g.lineWidth = 1.3 * r; g.beginPath();
          for (let q = 0, i = 0; q < x(now); q += 2.1 * r, i++) {
            const s = (q / W) * TUR, e = s > BAS && s < SON ? Math.min(1, (s - BAS) * 5, (SON - s) * 4) * (0.45 + 0.55 * Math.abs(Math.sin((s - BAS) * 4.1 + 0.5))) : 0, a = Math.abs(gur[i % 900]), b = Math.abs(gur[(i * 7 + 311) % 900]);
            g.moveTo(q, H * 0.58 - H * 0.37 * Math.min(1, 0.012 + 0.02 * a + e * (0.16 + 0.84 * a * a))); g.lineTo(q, H * 0.58 + H * 0.37 * Math.min(1, 0.012 + 0.02 * b + e * (0.16 + 0.8 * b * b)));
          }
          g.stroke();
        } else if (c.dataset.dert === "kan") {
          for (const s of [0.8, 4.1, 7.4, 10.4]) {
            const k = clamp((now - s) * 1.6, 0, 1); if (!k) continue;
            const b = 1 + 1.7 * Math.sin(Math.min(1, k) * Math.PI);
            g.strokeStyle = "#221a2470"; g.lineWidth = 1.5 * r; g.beginPath(); g.moveTo(x(s), y(0)); g.lineTo(x(s), y(L(s))); g.stroke();
            g.fillStyle = INK; g.beginPath(); g.arc(x(s), y(L(s)), 7 * r * b * Math.min(1, k * 2), 0, 7); g.fill();
          }
        } else {
          g.strokeStyle = "#221a2490"; g.lineWidth = 2 * r; g.setLineDash([1, 7 * r]); cizgi(L, now); g.setLineDash([]);
          g.strokeStyle = MAVI; g.lineWidth = 3.4 * r; cizgi((s) => ((L(s - LAG - 0.3) + 2 * L(s - LAG) + L(s - LAG + 0.3)) / 4) * (0.82 + 0.1 * Math.sin(s * 1.9)), now);
        }
        g.globalAlpha = 1;
      }
    }
    whileSeen($("zaman"), (dt, _, once) => { if (once) t = TUR; else if (t < TUR) t += dt * 5.5; else if (cizildi) return; draw(); cizildi = t >= TUR; });   // bir kez çizilir, sonra durur: okurken dikkat dağıtmaz
    addEventListener("resize", draw);
  }

  /* Kaydırmaya bağlı küçük hareketler */
  // Yol haritasının çizgisi okundukça uzar
  {
    const ol = document.querySelector(".yol ol");
    const ciz = () => { const b = ol.getBoundingClientRect(); ol.style.setProperty("--iz", clamp((innerHeight * 0.72 - b.top) / b.height, 0, 1).toFixed(4)); };
    const yenile = () => {
      if (still.matches) { removeEventListener("scroll", ciz); removeEventListener("resize", ciz); ol.style.removeProperty("--iz"); }
      else { addEventListener("scroll", ciz, { passive: true }); addEventListener("resize", ciz); ciz(); }
    };
    still.addEventListener("change", yenile); yenile();
  }

  /* Aşağıdaki canlı görünümler */
  {
    // iki sinyal bir arada, elektrotlar, kapalı cihaz
    // tek ve yavaş bir hareket: aşağıdan girerken kapalı, yukarı çıktıkça modül yamadan ayrılır ve öyle kalır
    Myola.vitrin($("vDot"), (p) => {
      const k = clamp((p - 0.22) / 0.78, 0, 1), ac = k * k * (3 - 2 * k);
      return { x: -3, y: 4 + 13 * ac, z: 0, az: 34 - 58 * p, el: 36 - 16 * ac, en: 92, boy: 60 + 24 * ac, m: 30 * ac, k: ac, l: ac, gun: 1 };
    }, { yol: [1, 0.3] });
    Myola.vitrin($("vKart"), (p) => ({ x: 0, y: 5, z: 0, az: -58 + p * 104, el: 50 - p * 20, en: 54, boy: 40, yalniz: "kart", gun: 1 }));
  }

  /* Üç sorunun küçük çizimleri. Temsilidir, kaydırdıkça soldan sağa tamamlanır. */
  {
    const cs = [...document.querySelectorAll("[data-soru]")], ilk = cs.map(() => 0), son = cs.map(() => -1);
    const rast = (n) => { const v = Math.sin(n * 12.9898 + 4.137) * 43758.5453; return v - Math.floor(v); }, yum = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
    const tepe = (s, g) => yum(g, g + 0.2, s) * (1 - 0.8 * yum(g + 0.18, g + 0.62, s));
    const ciz = (c, p) => {
      fit(c);
      const g = c.getContext("2d"), r = ratio(), W = c.width, H = c.height, e = p * W, alt = H - 2 * r;
      g.clearRect(0, 0, W, H); g.lineJoin = g.lineCap = "round"; g.save(); g.beginPath(); g.rect(0, 0, e + 1, H); g.clip();
      const egri = (f, renk, en, a = 0, b = 1) => { g.strokeStyle = renk; g.lineWidth = en * r; g.beginPath(); for (let s = a; s <= b + 0.001; s += 0.008) g.lineTo(s * W, alt - 3 * r - f(s) * (H - 16 * r)); g.stroke(); };
      const emg = (a, b, orta, boy, renk, kaba) => { g.strokeStyle = renk; g.lineWidth = 1.3 * r; g.beginPath(); for (let q = a * W, i = Math.round(a * 400); q < b * W; q += 2.4 * r, i++) { const s = (q / W - a) / (b - a), z = Math.min(1, s * 12, (1 - s) * 12) * (kaba ? 1 : 0.5 + 0.5 * Math.abs(Math.sin(q / W * 24))), u = rast(i), v = rast(i + 700), k = kaba ? (rast(Math.floor(i / 5) + 40) - 0.5) * 0.7 * boy : 0; g.moveTo(q, orta + k - boy * z * (0.08 + 0.92 * u * u)); g.lineTo(q, orta + k + boy * z * (0.08 + 0.92 * v * v)); } g.stroke(); };
      if (c.dataset.soru === "an") {
        g.fillStyle = "#fdeef0"; g.fillRect(0.04 * W, 0, 0.2 * W, H);
        emg(0.04, 0.24, H * 0.3, H * 0.26, "#d0506d");
        egri((s) => 0.62 * tepe(s, 0.4), "#1746d140", 2.2, 0.24); egri((s) => 0.62 * tepe(s, 0.28), "#1746d173", 2.2, 0.24); egri((s) => 0.62 * tepe(s, 0.16), BLUE, 2.6, 0.1);
      } else if (c.dataset.soru === "bozuk") {
        g.fillStyle = "#221a240d"; g.fillRect(0.42 * W, 0, 0.24 * W, H);
        emg(0, 0.42, H / 2, H * 0.27, "#d0506d"); emg(0.42, 0.66, H / 2, H * 0.46, "#221a2459", true); emg(0.66, 1, H / 2, H * 0.27, "#d0506d");
      } else {
        const f = (s) => 0.14 + 0.62 * s * s + 0.022 * Math.sin(s * 21) * (s < 0.56 ? 1 : 0.2), y = (s, k) => alt - 3 * r - (f(s) + k * (s - 0.56) * 0.62) * (H - 16 * r);
        g.fillStyle = "#1746d11f"; g.beginPath(); g.moveTo(0.56 * W, y(0.56, 0)); for (let s = 0.56; s <= 1; s += 0.02) g.lineTo(s * W, y(s, 0.5)); for (let s = 1; s >= 0.56; s -= 0.02) g.lineTo(s * W, y(s, -0.8)); g.fill();
        egri(f, BLUE, 2.6, 0, 0.56); g.setLineDash([1, 7 * r]); egri(f, BLUE, 2.6, 0.56, 1); g.setLineDash([]);
        g.fillStyle = "#fff"; g.beginPath(); g.arc(0.56 * W, y(0.56, 0), 6.5 * r, 0, 7); g.fill(); g.fillStyle = BLUE; g.beginPath(); g.arc(0.56 * W, y(0.56, 0), 4.4 * r, 0, 7); g.fill();
      }
      g.restore(); g.strokeStyle = "#221a2429"; g.lineWidth = r; g.beginPath(); g.moveTo(0, alt); g.lineTo(W, alt); g.stroke();
    };
    if (cs.length) {
      const bak = () => cs.forEach((c, i) => { const b = c.getBoundingClientRect(); if (b.bottom < -innerHeight || b.top > innerHeight * 1.2) return; ilk[i] = still.matches ? 1 : Math.max(ilk[i], clamp((innerHeight * 0.96 - b.top) / (innerHeight * 0.4), 0, 1)); const im = ilk[i].toFixed(3) + c.clientWidth; if (im !== son[i]) { son[i] = im; ciz(c, ilk[i]); } });
      whileSeen(document.querySelector("#yenilik .satirlar"), bak); addEventListener("resize", bak);
    }
  }

  /* İki sinyal: kasın çabası hemen, ter laktatı dakikalar sonra. Benzetim. */
  {
    const HIZ = 120, SPAN = 36 * 60, DT = 2;   // 1 saniye = 2 dakika, ekranda 36 dakika, 2 saniyede bir örnek
    const canvas = $("saat"), hold = $("calis"), fix = $("duzelt"), delay = $("gecikme"), durum = $("durum");
    const N = Math.round((SPAN + 22 * 60) / DT), effort = [], load = [];
    let yuk = 0, down = false, touched = -1e9, idle = 0, bitis = 0, basildi = 0, simdi = 0, birakti = -1, kos = () => {}, rest = 0, shift = 0, wait = 480, shown = 480;
    let sayac = 0;
    function sample(e) {
      const tau = e > 0.05 ? 170 : 420;
      yuk += ((Math.pow(e, 1.3) - yuk) * DT) / tau;
      effort.push(e); load.push(yuk);
      sayac++;
      if (effort.length > N) { effort.shift(); load.shift(); }
    }
    const program = (t) => { const w = t % 1080; return w > 60 && w < 460 ? 0.78 : 0; };
    for (let i = 0; i < N; i++) sample(program(i * DT + 90));
    idle = (N * DT + 90) % 1080;

    const at = (a, sn) => { const p = a.length - 1 - sn / DT; if (p < 0) return a[0]; const i = Math.floor(p), f = p - i; return a[i] + ((a[Math.min(i + 1, a.length - 1)] - a[i]) * f); };
    // Gürültü zamana değil örneğin numarasına bağlı: eğri kayarken titremez, her açılışta aynıdır.
    const rast = (n) => { const v = Math.sin(n * 12.9898 + 4.137) * 43758.5453; return v - Math.floor(v); };
    const dalgali = (t) => { const i = Math.floor(t), f = t - i, k = f * f * (3 - 2 * f); return rast(i) + (rast(i + 1) - rast(i)) * k; };
    const TEKRAR = 46;   // art arda kasılmalar, benzetim saniyesi
    const kasilma = (t) => { const n = Math.floor(t / TEKRAR), f = t / TEKRAR - n; return (0.68 + 0.32 * rast(n + 900)) * (0.2 + 0.8 * (f < 0.18 ? f / 0.18 : 1 - 0.85 * ((f - 0.18) / 0.82) ** 2)); };
    const yumusak = (sn) => (at(load, sn + 56) + 2 * at(load, sn + 28) + 2 * at(load, sn) + 2 * at(load, Math.max(0, sn - 28)) + at(load, Math.max(0, sn - 56))) / 8;
    function draw() {
      fit(canvas);
      const g = canvas.getContext("2d"), r = ratio(), W = canvas.width, H = canvas.height, fs = Math.max(14, Math.min(17, W / r / 34)) * r;
      const R = W - 9 * r, son = sayac * DT, x = (sn) => R - (sn / SPAN) * R, dar = W / r < 480;
      const y1 = fs * 1.15, ust = y1 + fs * 0.9, low = H - fs * 2.1, orta = ust + (low - ust) * 0.4, eks = (ust + orta) / 2, h1 = (orta - ust) / 2;
      const y2 = orta + fs * 2.1, tepe = y2 + fs * 2.3, h2 = (low - tepe) / 0.78, cut = shift * shown, kalan = shown - cut;
      g.clearRect(0, 0, W, H); g.lineJoin = g.lineCap = "round"; g.textBaseline = "alphabetic";
      const yazi = (m, q, y, c, hiza = "left", kalin = 500) => { g.font = `${kalin} ${fs}px "Schibsted Grotesk", system-ui, sans-serif`; g.textAlign = hiza; g.fillStyle = c; g.fillText(m, q, y); };
      // kasın çalıştığı aralıklar: açık pembe şerit iki eğriyi de keser, laktatın geride kaldığı buradan görülür
      const setler = []; let bas = -1;
      for (let i = 0, n = effort.length; i <= n; i++) { const v = i < n && effort[i] > 0.12; if (v && bas < 0) bas = i; if (!v && bas >= 0) { setler.push([(n - 1 - bas) * DT, i === n ? 0 : (n - 1 - i) * DT, i === n]); bas = -1; } }
      for (const [a, b] of setler) { if (b >= SPAN) continue; const sol = Math.max(0, x(a)); g.fillStyle = "#fdeef0"; g.fillRect(sol, ust - fs * 0.2, x(b) - sol, low - ust + fs * 0.2); }
      // zaman ekseni
      g.strokeStyle = "#221a2440"; g.lineWidth = r; g.beginPath(); g.moveTo(0, low); g.lineTo(W, low); g.stroke();
      for (let m = 0; m < 40; m += dar ? 10 : 5) { const q = x(m * 60); if (q < 0) continue; g.beginPath(); g.moveTo(q, low); g.lineTo(q, low + (m % 10 ? 4 : 7) * r); g.stroke(); }
      for (let m = 10; m < 40; m += 10) yazi(`−${m} ${yaz("dk", "min")}`, x(m * 60), H - fs * 0.35, "#221a24b8", "center");
      yazi(yaz("şimdi", "now"), W, H - fs * 0.35, "#221a24", "right", 600);
      // EMG: her sütun kendi en yüksek ve en düşük değerini gösterir, kayıt cihazlarının ekranındaki gibi
      const adim = (dar ? 1.7 : 2) * r, dS = (adim / R) * SPAN, ilk = Math.ceil((son - SPAN) / dS), sonS = Math.floor(son / dS);
      g.lineWidth = (dar ? 1.1 : 1.25) * r; g.strokeStyle = "#d0506d"; g.beginPath();
      for (let n = ilk; n <= sonS; n++) {
        const t = n * dS, e = at(effort, son - t), zarf = e * kasilma(t), a = rast(n), b = rast(n + 5000), q = x(son - t);
        const yk = Math.min(1, 0.022 * (0.4 + a) + zarf * (0.22 + 0.78 * a * a + 0.12 * b)), as = Math.min(1, 0.022 * (0.4 + b) + zarf * (0.22 + 0.72 * b * b + 0.12 * a));
        g.moveTo(q, eks - yk * h1); g.lineTo(q, eks + as * h1);
      }
      g.stroke();
      yazi(yaz("Kasın çabası (EMG)", "Muscle effort (EMG)"), 0, y1, "#a92a4d", "left", 600);
      // ter laktatı: dakikalık ölçümler ve aralarından geçen eğri; düzeltmeden sonra boş kalan son dakikalar kesikli
      const Y = (sn) => low - (yumusak(sn + kalan) + 0.022 * (dalgali((son - sn) / 95) - 0.5)) * h2;
      const cizgi = (from, to) => { g.beginPath(); for (let sn = from; sn > to; sn -= 8) g.lineTo(x(sn), Y(sn)); g.lineTo(x(to), Y(to)); };
      cizgi(SPAN, cut); g.lineTo(x(cut), low); g.lineTo(0, low); g.closePath();
      const boya = g.createLinearGradient(0, tepe, 0, low); boya.addColorStop(0, "#1746d12e"); boya.addColorStop(1, "#1746d100"); g.fillStyle = boya; g.fill();
      const ara = dar ? 120 : 60; g.fillStyle = "#1746d166";
      for (let n = Math.ceil((son - SPAN) / ara); n * ara <= son - cut; n++) { const sn = son - n * ara; g.beginPath(); g.arc(x(sn), Y(sn) + (rast(n + 77) - 0.5) * 0.05 * h2, 2 * r, 0, 7); g.fill(); }
      g.strokeStyle = BLUE; g.lineWidth = 2.6 * r; cizgi(SPAN, cut); g.stroke();
      if (cut > 4) { g.setLineDash([1, 7 * r]); cizgi(cut, 0); g.stroke(); g.setLineDash([]); }
      g.fillStyle = "#fff"; g.beginPath(); g.arc(x(cut), Y(cut), 6.5 * r, 0, 7); g.fill(); g.fillStyle = BLUE; g.beginPath(); g.arc(x(cut), Y(cut), 4.4 * r, 0, 7); g.fill();
      const ad = shift > 0.5 ? yaz("Ter laktatı, zamanı düzeltilmiş", "Sweat lactate, time corrected") : yaz("Ter laktatı, ölçüldüğü anda", "Sweat lactate, as measured");
      yazi(ad, 0, y2, BLUE, "left", 600);
      if (cut > 60 && shift > 0.98 && !dar) yazi(yaz("öngörü", "forecast"), W, y2, "#221a24d0", "right");
      // gecikme ölçüsü: kasın durduğu an ile ter laktatının tepesi arası
      const olcu = setler.filter(([, b, acik]) => !acik && b >= kalan && b < SPAN * 0.94).at(-1);
      if (olcu && kalan > 45) {
        const a = x(olcu[1]), b = x(olcu[1] - kalan), y = tepe - fs * 0.35, m = `${Math.round(kalan / 60)} ${yaz("dk", "min")}`;
        g.globalAlpha = Math.min(1, (kalan - 45) / 60); g.strokeStyle = "#221a24"; g.lineWidth = 1.5 * r;
        g.beginPath(); g.moveTo(a, y - 5 * r); g.lineTo(a, y + 5 * r); g.moveTo(b, y - 5 * r); g.lineTo(b, y + 5 * r); g.moveTo(a, y); g.lineTo(b, y); g.stroke();
        g.setLineDash([2 * r, 4 * r]); g.strokeStyle = "#221a2466"; g.beginPath(); g.moveTo(a, orta); if (a < g.measureText(ad).width + 8 * r) { g.lineTo(a, y2 - fs * 1.1); g.moveTo(a, y2 + fs * 0.4); } g.lineTo(a, y - 7 * r); g.moveTo(b, y + 8 * r); g.lineTo(b, Y(olcu[1] - kalan) - 6 * r); g.stroke(); g.setLineDash([]);
        g.font = `600 ${fs}px "Schibsted Grotesk", system-ui, sans-serif`;
        const en = g.measureText(m).width, c = (a + b) / 2;
        if (en + 14 * r < b - a) { g.fillStyle = "#fff"; g.fillRect(c - en / 2 - 6 * r, y - fs * 0.7, en + 12 * r, fs * 1.4); yazi(m, c, y + fs * 0.34, "#221a24", "center", 600); }
        else yazi(m, b + 7 * r, y + fs * 0.34, "#221a24", "left", 600);
        g.globalAlpha = 1;
      }
    }
    // Basılı tutunca kas kasılır, bırakınca gevşer. Kısa bir tıklama da görünür bir kasılma yapar.
    const soyle = (m) => { if (durum.textContent !== m) durum.textContent = m; };
    // Ayar değişikliği, kas bırakılınca başlayan benzetimi yarıda kesmesin.
    const ayarla = () => kos(down ? 6e5 : Math.max(2500, touched + 16000 - performance.now()));
    const press = (on) => {
      if (on === down) return;
      down = on; touched = performance.now();
      if (on) { basildi = touched; birakti = -1; soyle(yaz("Kas çalışıyor. Kas sinyali anında yükseldi.", "The muscle is working. Its signal rose at once.")); }
      else { bitis = Math.max(touched, basildi + 1500); birakti = simdi; }
      ayarla();
    };
    hold.addEventListener("pointerdown", (e) => { if (e.button) return; e.preventDefault(); hold.classList.toggle("dokunus", e.pointerType === "touch"); hold.focus({ preventScroll: true }); try { hold.setPointerCapture(e.pointerId); } catch { /* yakalama desteklenmiyorsa pencere olayları yeter */ } press(true); });
    for (const n of ["pointerup", "pointercancel"]) addEventListener(n, () => press(false));
    hold.addEventListener("lostpointercapture", () => press(false));
    hold.addEventListener("blur", () => press(false)); addEventListener("blur", () => press(false));
    hold.addEventListener("contextmenu", (e) => e.preventDefault());
    hold.addEventListener("keydown", (e) => { hold.classList.remove("dokunus"); if (e.key === " " || e.key === "Enter") { e.preventDefault(); if (!e.repeat) press(true); } });
    hold.addEventListener("keyup", (e) => { if (e.key === " " || e.key === "Enter") press(false); });
    let fixed = false;
    fix.addEventListener("click", () => { fixed = !fixed; fix.setAttribute("aria-pressed", fixed); ayarla(); });
    delay.addEventListener("input", () => { wait = delay.value * 60; $("gDeger").textContent = `${delay.value} ${yaz("dk", "min")}`; ayarla(); });

    /* Pazı bükme: kas çalışırken gösterim kolu kalkar. Aynı 3B dünya, küçük tuvalde. */
    const DINLEN = 78, joint = { x: DINLEN, v: 0 };
    let eski = -1, faz = 0, now = 0;
    const KOL = { b: 0, B: 0, K: 1, D: 1, u: 0, c: 1, m: 0, t: 0, a: 0, y0: 0, k: 0, l: 0 };
    const kolCiz = () => {
      const D = Myola.dunya;
      if (!D || Math.abs(joint.x - eski) < 0.02) return;
      eski = joint.x; const kam = D.kamera({ f: "K", x: 80 + 6 * clamp((joint.x - DINLEN) / 34, 0, 1), y: 96, z: 20, az: 34, el: 10 }, D.w);
      const c = $("kivir");
      D.w.acil(1); D.w.ayarla({ ...KOL, th: clamp(joint.x, 60, 117) }, 0); D.w.kucuk({ ...kam, d: 480 * Math.min(1, (1.65 * c.clientHeight) / (c.clientWidth || 1)), x: 0, y: 0, gun: 1 }, c);   // kolun iki ucu da kadrajdan taşar
    };
    addEventListener("resize", () => { eski = -1; ayarla(); });
    addEventListener("myola:dunya", ayarla);

    kos = whileSeen(canvas, (dt, t, once) => {
      if (once) { draw(); kolCiz(); return; }
      const kasili = down || t < bitis, bekle = !kasili && t - touched > 16000, sim = bekle ? 0 : dt * HIZ, own = false;
      if (own) idle += sim;
      rest += sim; simdi += sim;
      const want = kasili ? 1 : own ? program(idle) : 0;
      now += (want - now) * (1 - Math.exp(-dt * (kasili ? 12 : 7)));
      hold.classList.toggle("on", kasili);
      if (birakti >= 0 && !kasili) {   // laktatın geriden gelişini anlat
        const kalan = Math.ceil((wait - (simdi - birakti)) / 60);
        if (own) { birakti = -1; soyle(""); }
        else soyle(kalan > 0 ? yaz(`Kas dinleniyor. Ter laktatı bunu ${kalan} dk sonra gösterecek.`, `The muscle is resting. Sweat lactate will show it in ${kalan} min.`) : yaz("Ter laktatı şimdi düşmeye başlıyor. Kas çoktan dinlenmişti.", "Sweat lactate is only now starting to fall. The muscle rested long ago."));
      }
      const hedef = fixed ? 1 : 0, degisti = rest >= DT || shift !== hedef || shown !== wait;
      for (; rest >= DT; rest -= DT) { sample(clamp(now * 0.94, 0, 1)); }
      shift += (hedef - shift) * (1 - Math.exp(-dt * 4.5));
      shown += (wait - shown) * (1 - Math.exp(-dt * 6));
      if (Math.abs(hedef - shift) < 0.002) shift = hedef;
      if (Math.abs(wait - shown) < 0.01) shown = wait;
      if (degisti) draw();
      {
        if (still.matches) { joint.x = kasili ? 112 : DINLEN; joint.v = 0; }
        else if (kasili) glide(joint, 112 + 2.2 * Math.sin(t / 90) * now, dt, 7);   // ziyaretçi kası kasınca kol kalkar ve orada titrer
        else {
          faz += dt * now * 2.5;
          if (now < 0.04) faz = 0;
          glide(joint, own && now > 0.04 ? 80 - 24 * Math.cos(faz) * Math.min(1, now * 1.6) : DINLEN, dt, own && now > 0.04 ? 9 : 3.8);
        }
        kolCiz();
      }
      if (bekle && shift === hedef && shown === wait && Math.abs(joint.x - DINLEN) < 0.02 && Math.abs(joint.v) < 0.1) return false;
    });
    addEventListener("resize", draw);
    document.fonts.ready.then(draw);
  }
}
