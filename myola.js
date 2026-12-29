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
        g.fillStyle = "#ffffffa6"; g.fillRect(x(BAS), 0, Math.max(0, x(Math.min(now, SON)) - x(BAS)), H);
        g.fillStyle = "#221a2438"; for (const s of [BAS, SON]) if (now >= s) g.fillRect(x(s) - r / 2, 0, r, H);
        if (c.dataset.dert === "emg" && now > BAS + 0.4) { const fs = Math.max(13, Math.min(16, W / r / 40)) * r; g.font = `600 ${fs}px "Schibsted Grotesk", system-ui, sans-serif`; g.fillStyle = "#221a24b8"; g.globalAlpha = sol * clamp((now - BAS - 0.4) * 2, 0, 1); g.fillText(yaz("egzersiz", "exercise"), x(BAS) + 10 * r, fs * 1.5); g.globalAlpha = sol; }
        if (now < TUR) { const s = g.createLinearGradient(x(now) - 90 * r, 0, x(now), 0); s.addColorStop(0, "#221a2400"); s.addColorStop(1, "#221a240f"); g.fillStyle = s; g.fillRect(x(now) - 90 * r, 0, 90 * r, H); g.fillStyle = "#221a2470"; g.fillRect(x(now) - r / 2, 0, r, H); }
        g.lineWidth = 3 * r; g.lineJoin = g.lineCap = "round";
        const cizgi = (f, to) => { g.beginPath(); for (let s = 0; s <= to; s += 0.05) g.lineTo(x(s), y(f(s))); g.stroke(); };
        if (c.dataset.dert === "emg") {
          g.fillStyle = KIRMIZI;
          const d = 4 * r;
          for (let q = 0, i = 0; q < x(now); q += d, i++) {
            const s = (q / W) * TUR, e = s > BAS && s < SON ? 0.95 * Math.min(1, (s - BAS) * 6, (SON - s) * 6) : 0.05, h = Math.max(1.2 * r, gur[i % 900] * e * H * 0.8);
            g.fillRect(q, (H - h) / 2, 2.2 * r, h);
          }
        } else if (c.dataset.dert === "kan") {
          for (const s of [0.8, 4.1, 7.4, 10.4]) {
            const k = clamp((now - s) * 4, 0, 1); if (!k) continue;
            const b = 1 + 1.7 * Math.sin(Math.min(1, k) * Math.PI);
            g.strokeStyle = "#221a2470"; g.lineWidth = 1.5 * r; g.beginPath(); g.moveTo(x(s), y(0)); g.lineTo(x(s), y(L(s))); g.stroke();
            g.fillStyle = INK; g.beginPath(); g.arc(x(s), y(L(s)), 7 * r * b * Math.min(1, k * 2), 0, 7); g.fill();
          }
        } else {
          g.strokeStyle = "#221a2490"; g.lineWidth = 2 * r; g.setLineDash([1, 7 * r]); cizgi(L, now); g.setLineDash([]);
          g.strokeStyle = MAVI; g.lineWidth = 3.4 * r; cizgi((s) => L(s - LAG) * (0.82 + 0.1 * Math.sin(s * 1.9)), now);
        }
        g.globalAlpha = 1;
      }
    }
    whileSeen($("zaman"), (dt, _, once) => { if (once) t = TUR; else if (t < TUR) t += dt; else if (cizildi) return; draw(); cizildi = t >= TUR; });   // bir kez çizilir, sonra durur: okurken dikkat dağıtmaz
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
    Myola.anlati($("vDot"), document.querySelectorAll(".satirlar>div"), [
      { x: -7, y: 4, z: 0, az: 52, el: 42, en: 92, boy: 62, m: 0, t: 0, k: 1, l: 1 },
      { x: 0, y: 22, z: 0, az: -16, el: 16, en: 94, boy: 86, m: 33, t: 60, k: 1, l: 0 },
      { x: -4, y: 4, z: 0, az: -48, el: 30, en: 88, boy: 58, m: 0, t: 0, k: 0, l: 0 },
    ], { yol: true });
    Myola.vitrin($("vKart"), (p) => ({ x: 0, y: 5, z: 0, az: -58 + p * 104, el: 50 - p * 20, en: 54, boy: 40, yalniz: "kart" }));
  }

  /* İki sinyal: kasın çabası hemen, ter laktatı dakikalar sonra. Benzetim. */
  {
    const HIZ = 120, SPAN = 36 * 60, DT = 4;   // 1 saniye = 2 dakika, ekranda 36 dakika, 4 saniyede bir örnek
    const canvas = $("saat"), hold = $("calis"), fix = $("duzelt"), delay = $("gecikme"), durum = $("durum");
    const N = Math.round((SPAN + 22 * 60) / DT), effort = [], load = [];
    let yuk = 0, down = false, touched = -1e9, idle = 0, bitis = 0, basildi = 0, simdi = 0, birakti = -1, kos = () => {}, rest = 0, shift = 0, wait = 480, shown = 480, dalga = 0;
    function sample(e) {
      const tau = e > 0.05 ? 170 : 420;
      yuk += ((Math.pow(e, 1.3) - yuk) * DT) / tau;
      effort.push(e); load.push(yuk);
      if (effort.length > N) { effort.shift(); load.shift(); }
    }
    const program = (t) => { const w = t % 1080; return w > 60 && w < 460 ? 0.78 : 0; };
    for (let i = 0; i < N; i++) sample(program(i * DT + 90) * (0.95 + 0.04 * Math.sin(i * 0.31) + 0.03 * Math.sin(i * 0.83)));
    idle = (N * DT + 90) % 1080;

    const at = (a, sn) => { const p = a.length - 1 - sn / DT; if (p < 0) return a[0]; const i = Math.floor(p), f = p - i; return a[i] + ((a[Math.min(i + 1, a.length - 1)] - a[i]) * f); };
    function draw() {
      fit(canvas);
      const g = canvas.getContext("2d"), r = ratio(), W = canvas.width, H = canvas.height, fs = Math.max(14, Math.min(16, W / r / 34)) * r;
      const R = W - 4 * r, top = H * 0.09, mid = H * 0.44, low = H * 0.86, h1 = mid - top - fs * 1.7, h2 = low - mid - fs * 2.4;
      const x = (sn) => R - (sn / SPAN) * R;
      g.clearRect(0, 0, W, H);
      g.font = `500 ${fs}px "Schibsted Grotesk", system-ui, sans-serif`; g.textBaseline = "alphabetic";
      // dakika çizgileri
      g.strokeStyle = "#221a2424"; g.fillStyle = "#221a24b8"; g.lineWidth = r; g.textAlign = "center";
      for (let m = 10; m < 40; m += 10) { const q = Math.round(x(m * 60)) + 0.5; g.beginPath(); g.moveTo(q, top); g.lineTo(q, low); g.stroke(); g.fillText(`−${m} ${yaz("dk", "min")}`, q, H - fs * 0.5); }
      g.textAlign = "right"; g.fillText(yaz("şimdi", "now"), R, H - fs * 0.5); g.textAlign = "left";
      // Koyu kenar yalnızca çaba eğrisinde görünsün, dinlenirken gri ekseni örtmesin.
      g.save(); g.beginPath(); g.rect(0, 0, W, mid - r); g.clip();
      g.beginPath();
      for (let q = 0; q < R; q += 2 * r) g.lineTo(q, mid - at(effort, ((R - q) / R) * SPAN) * h1);
      g.lineTo(R, mid - effort.at(-1) * h1);
      g.strokeStyle = "#a92a4d"; g.lineWidth = 2 * r; g.lineJoin = "round"; g.stroke();
      g.restore();
      g.fillStyle = PINK; g.lineTo(R, mid); g.lineTo(0, mid); g.fill();
      // laktat: ölçülen kısım dolu çizgi, düzeltmeden sonra boş kalan son dakikalar kesikli
      const cut = shift * shown, curve = (from, to) => { g.beginPath(); for (let sn = from; sn >= to; sn -= 8) g.lineTo(x(sn), low - at(load, sn + shown - cut) * h2); g.stroke(); };
      g.strokeStyle = BLUE; g.lineWidth = 3.2 * r; g.lineJoin = g.lineCap = "round";
      curve(SPAN, cut);
      if (cut > 4) { g.setLineDash([1, 8 * r]); curve(cut, 0); g.setLineDash([]); }
      g.strokeStyle = "#221a2466"; g.lineWidth = r;
      for (const y of [mid, low]) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
      const tag = (s, y, c) => { const w = g.measureText(s).width; g.fillStyle = "#fff"; g.fillRect(0, y - fs * 1.1, w + 10 * r, fs * 1.5); g.fillStyle = c; g.fillText(s, 0, y); };
      tag(yaz("Kasın çabası (EMG)", "Muscle effort (EMG)"), top + fs * 0.3, "#a92a4d");
      tag(shift > 0.5 ? yaz("Ter laktatı, zamanı düzeltilmiş", "Sweat lactate, time corrected") : yaz("Ter laktatı, ölçüldüğü anda", "Sweat lactate, as measured"), mid + fs * 1.6, BLUE);
      if (cut > 60 && shift > 0.98) { g.textAlign = "right"; g.fillStyle = "#221a24d0"; g.fillText(yaz("öngörü", "forecast"), R, mid + fs * 1.6); g.textAlign = "left"; }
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
    hold.addEventListener("pointerdown", (e) => { if (e.button) return; e.preventDefault(); hold.focus({ preventScroll: true }); try { hold.setPointerCapture(e.pointerId); } catch { /* yakalama desteklenmiyorsa pencere olayları yeter */ } press(true); });
    for (const n of ["pointerup", "pointercancel"]) addEventListener(n, () => press(false));
    hold.addEventListener("lostpointercapture", () => press(false));
    hold.addEventListener("blur", () => press(false)); addEventListener("blur", () => press(false));
    hold.addEventListener("contextmenu", (e) => e.preventDefault());
    hold.addEventListener("keydown", (e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); if (!e.repeat) press(true); } });
    hold.addEventListener("keyup", (e) => { if (e.key === " " || e.key === "Enter") press(false); });
    let fixed = false;
    fix.addEventListener("click", () => { fixed = !fixed; fix.setAttribute("aria-pressed", fixed); ayarla(); });
    delay.addEventListener("input", () => { wait = delay.value * 60; $("gDeger").textContent = `${delay.value} ${yaz("dk", "min")}`; ayarla(); });

    /* Pazı bükme: kas çalışırken gösterim kolu kalkar. Aynı 3B dünya, küçük tuvalde. */
    const joint = { x: 75, v: 0 };
    let kam = null, eski = -1, faz = 0, now = 0;
    const KOL = { b: 0, B: 0, K: 1, D: 1, u: 0, c: 1, m: 0, t: 0, a: 0, y0: 0, k: 0, l: 0 };
    const kolCiz = () => {
      const D = Myola.dunya;
      if (!D || Math.abs(joint.x - eski) < 0.02) return;
      kam ||= D.kamera({ f: "K", x: 88, y: 92, z: 20, az: 24, el: 7 }, D.w); eski = joint.x;
      const c = $("kivir");
      D.w.acil(1); D.w.ayarla({ ...KOL, th: clamp(joint.x, 45, 117) }, 0); D.w.kucuk({ ...kam, d: 520 * Math.min(1, (1.65 * c.clientHeight) / (c.clientWidth || 1)), x: 0, y: 0, kol: ["#7f9bff", 0.55] }, c);   // kolun iki ucu da kadrajdan taşar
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
        else soyle(kalan > 0 ? yaz(`Kas dinleniyor. Ter laktatı ${kalan} dk geriden geliyor.`, `The muscle is resting. Sweat lactate is ${kalan} min behind.`) : yaz("Ter laktatı şimdi düşmeye başlıyor. Kas çoktan dinlenmişti.", "Sweat lactate is only now starting to fall. The muscle rested long ago."));
      }
      const hedef = fixed ? 1 : 0, degisti = rest >= DT || shift !== hedef || shown !== wait;
      for (; rest >= DT; rest -= DT) { dalga++; sample(clamp(now * (0.95 + 0.04 * Math.sin(dalga * 0.31) + 0.03 * Math.sin(dalga * 0.83)), 0, 1)); }
      shift += (hedef - shift) * (1 - Math.exp(-dt * 4.5));
      shown += (wait - shown) * (1 - Math.exp(-dt * 6));
      if (Math.abs(hedef - shift) < 0.002) shift = hedef;
      if (Math.abs(wait - shown) < 0.01) shown = wait;
      if (degisti) draw();
      {
        if (still.matches) { joint.x = kasili ? 112 : 60; joint.v = 0; }
        else if (kasili) glide(joint, 112 + 2.2 * Math.sin(t / 90) * now, dt, 7);   // ziyaretçi kası kasınca kol kalkar ve orada titrer
        else {
          faz += dt * now * 2.5;
          if (now < 0.04) faz = 0;
          glide(joint, own && now > 0.04 ? 80 - 24 * Math.cos(faz) * Math.min(1, now * 1.6) : 60, dt, own && now > 0.04 ? 9 : 3.8);
        }
        kolCiz();
      }
      if (bekle && shift === hedef && shown === wait && Math.abs(joint.x - 60) < 0.02 && Math.abs(joint.v) < 0.1) return false;
    });
    addEventListener("resize", draw);
    document.fonts.ready.then(draw);
  }
}
