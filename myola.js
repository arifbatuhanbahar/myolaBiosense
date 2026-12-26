"use strict";
{
  const { $, clamp, still, glide, ratio, fit, whileSeen, PINK } = Myola;
  const BLUE = "#7f9cff";
  const en = document.documentElement.lang === "en", yaz = (tr, eng) => (en ? eng : tr);

  /* Üç ölçüm aynı anda, aynı egzersizde: hangisi neyi, ne zaman gösteriyor. Temsili eğriler. */
  {
    const TUR = 11, BAS = 1.6, SON = 5.4, LAG = 2.3, INK = "#fff", KIRMIZI = "#f5b5be", MAVI = "#7f9cff";
    const L = (t) => t < BAS ? 0.08 : t < SON ? 0.08 + 0.86 * (1 - Math.exp(-(t - BAS) / 1.7)) : 0.08 + (0.86 * (1 - Math.exp(-(SON - BAS) / 1.7))) * Math.exp(-(t - SON) / 2.6);
    const gur = Array.from({ length: 900 }, (_, i) => { const v = Math.sin(i * 12.9898) * 43758.5453; return (v - Math.floor(v)) * (0.65 + 0.35 * Math.sin(i * 0.37)); });
    const cs = [...document.querySelectorAll("[data-dert]")];
    let t = 4.6;
    function draw() {
      const now = Math.min(t, TUR), sol = clamp((TUR + 1.4 - t) / 0.5, 0, 1);
      for (const c of cs) {
        fit(c);
        const g = c.getContext("2d"), r = ratio(), W = c.width, H = c.height, x = (s) => (s / TUR) * W, y = (v) => H - v * H * 0.88 - 2 * r;
        g.clearRect(0, 0, W, H); g.globalAlpha = sol;
        g.fillStyle = "#ffffff12"; g.fillRect(x(BAS), 0, Math.max(0, x(Math.min(now, SON)) - x(BAS)), H);
        g.lineWidth = 3 * r; g.lineJoin = g.lineCap = "round";
        const cizgi = (f, to) => { g.beginPath(); for (let s = 0; s <= to; s += 0.05) g.lineTo(x(s), y(f(s))); g.stroke(); };
        if (c.dataset.dert === "emg") {
          g.fillStyle = KIRMIZI;
          const d = 3 * r;
          for (let q = 0, i = 0; q < x(now); q += d, i++) {
            const s = (q / W) * TUR, e = s > BAS && s < SON ? 0.95 * Math.min(1, (s - BAS) * 6, (SON - s) * 6) : 0.05, h = Math.max(1.2 * r, gur[i % 900] * e * H * 0.92);
            g.fillRect(q, (H - h) / 2, 1.8 * r, h);
          }
        } else if (c.dataset.dert === "kan") {
          for (const s of [0.8, 4.1, 7.4, 10.4]) {
            const k = clamp((now - s) * 4, 0, 1); if (!k) continue;
            const b = 1 + 1.7 * Math.sin(Math.min(1, k) * Math.PI);
            g.strokeStyle = "#ffffff70"; g.lineWidth = 1.5 * r; g.beginPath(); g.moveTo(x(s), H); g.lineTo(x(s), y(L(s))); g.stroke();
            g.fillStyle = INK; g.beginPath(); g.arc(x(s), y(L(s)) + 6 * r, 6 * r * b * Math.min(1, k * 2), 0, 7); g.fill();
          }
        } else {
          g.strokeStyle = "#ffffff90"; g.lineWidth = 2 * r; g.setLineDash([1, 7 * r]); cizgi(L, now); g.setLineDash([]);
          g.strokeStyle = MAVI; g.lineWidth = 3.4 * r; cizgi((s) => L(s - LAG) * (0.82 + 0.1 * Math.sin(s * 1.9)), now);
        }
        g.globalAlpha = 1;
      }
    }
    whileSeen(document.querySelector(".sorun .uclu"), (dt, _, once) => { if (once) t = TUR; else { t += dt; if (t > TUR + 1.8) t = 0; } draw(); });
    addEventListener("resize", draw);
  }

  /* Kaydırmaya bağlı küçük hareketler */
  // Yol haritasının çizgisi okundukça uzar
  if (!still.matches) {
    const ol = document.querySelector(".yol ol");
    const ciz = () => { const b = ol.getBoundingClientRect(); ol.style.setProperty("--iz", clamp((innerHeight * 0.72 - b.top) / b.height, 0, 1).toFixed(4)); };
    addEventListener("scroll", ciz, { passive: true }); addEventListener("resize", ciz); ciz();
  }

  /* İki sinyal: kasın çabası hemen, ter laktatı dakikalar sonra. Benzetim. */
  {
    const HIZ = 60, SPAN = 40 * 60, DT = 4;   // 1 saniye = 1 dakika, ekranda 40 dakika, 4 saniyede bir örnek
    const canvas = $("saat"), hold = $("calis"), fix = $("duzelt"), delay = $("gecikme");
    const N = Math.round((SPAN + 22 * 60) / DT), effort = [], load = [];
    let yuk = 0, down = false, touched = 0, idle = 0, rest = 0, shift = 0, wait = 480, shown = 480, dalga = 0;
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
      g.strokeStyle = "#ffffff2e"; g.fillStyle = "#ffffffb8"; g.lineWidth = r; g.textAlign = "center";
      for (let m = 10; m < 40; m += 10) { const q = Math.round(x(m * 60)) + 0.5; g.beginPath(); g.moveTo(q, top); g.lineTo(q, low); g.stroke(); g.fillText(`−${m} ${yaz("dk", "min")}`, q, H - fs * 0.5); }
      g.textAlign = "right"; g.fillText(yaz("şimdi", "now"), R, H - fs * 0.5); g.textAlign = "left";
      // çaba
      g.fillStyle = PINK; g.beginPath(); g.moveTo(0, mid);
      for (let q = 0; q <= W; q += 2 * r) g.lineTo(q, mid - at(effort, ((R - q) / R) * SPAN) * h1);
      g.lineTo(W, mid); g.fill();
      // laktat: ölçülen kısım dolu çizgi, düzeltmeden sonra boş kalan son dakikalar kesikli
      const cut = shift * shown, curve = (from, to) => { g.beginPath(); for (let sn = from; sn >= to; sn -= 8) g.lineTo(x(sn), low - at(load, sn + shown - cut) * h2); g.stroke(); };
      g.strokeStyle = BLUE; g.lineWidth = 3.2 * r; g.lineJoin = g.lineCap = "round";
      curve(SPAN, cut);
      if (cut > 4) { g.setLineDash([1, 8 * r]); curve(cut, 0); g.setLineDash([]); }
      g.strokeStyle = "#ffffff66"; g.lineWidth = r;
      for (const y of [mid, low]) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
      const tag = (s, y, c) => { const w = g.measureText(s).width; g.fillStyle = "#120d14"; g.fillRect(0, y - fs * 1.1, w + 10 * r, fs * 1.5); g.fillStyle = c; g.fillText(s, 0, y); };
      tag(yaz("Kasın çabası (EMG)", "Muscle effort (EMG)"), top + fs * 0.3, PINK);
      tag(shift > 0.5 ? yaz("Ter laktatı, zamanı düzeltilmiş", "Sweat lactate, time corrected") : yaz("Ter laktatı, ölçüldüğü anda", "Sweat lactate, as measured"), mid + fs * 1.6, BLUE);
      if (cut > 60 && shift > 0.98) { g.textAlign = "right"; g.fillStyle = "#ffffffd0"; g.fillText(yaz("öngörü", "forecast"), R, mid + fs * 1.6); g.textAlign = "left"; }
    }
    const press = (on) => { down = on; touched = performance.now(); hold.classList.toggle("on", on); };
    hold.addEventListener("pointerdown", (e) => { hold.setPointerCapture(e.pointerId); press(true); });
    for (const n of ["pointerup", "pointercancel", "blur"]) hold.addEventListener(n, () => { if (down) press(false); });
    hold.addEventListener("contextmenu", (e) => e.preventDefault());
    hold.addEventListener("keydown", (e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); if (!down) press(true); } });
    hold.addEventListener("keyup", (e) => { if (e.key === " " || e.key === "Enter") press(false); });
    let fixed = false;
    fix.addEventListener("click", () => { fixed = !fixed; fix.setAttribute("aria-pressed", fixed); if (still.matches) { shift = +fixed; draw(); } });
    delay.addEventListener("input", () => { wait = delay.value * 60; $("gDeger").textContent = `${delay.value} ${yaz("dk", "min")}`; if (still.matches) { shown = wait; draw(); } });

    /* Pazı bükme: kas çalışırken kol iner kalkar. Kareler giriş sahnesiyle ortaktır. */
    const joint = { x: 75, v: 0 };
    let film = null, faz = 0, now = 0;
    new IntersectionObserver((q, io) => {
      if (!q.some((e) => e.isIntersecting)) return;
      io.disconnect();
      Myola.kolFilmi($("kivir")).then((f) => {
        f.show = () => { if (f.aci(joint.x, joint.v)) $("pazi").classList.add("ready"); };
        f.onready = f.show; f.load(11); film = f;
      }).catch(() => {});
    }, { rootMargin: "80% 0px" }).observe($("pazi"));

    whileSeen(canvas, (dt, t, once) => {
      if (once) { draw(); return; }
      const sim = dt * HIZ, own = !touched || (t - touched > 14000 && !down);
      idle += sim; rest += sim;
      const want = down ? 1 : own ? program(idle) : 0;
      now += (want - now) * (1 - Math.exp(-dt * 7));
      for (; rest >= DT; rest -= DT) { dalga++; sample(clamp(now * (0.95 + 0.04 * Math.sin(dalga * 0.31) + 0.03 * Math.sin(dalga * 0.83)), 0, 1)); }
      shift += ((fixed ? 1 : 0) - shift) * (1 - Math.exp(-dt * 4.5));
      shown += (wait - shown) * (1 - Math.exp(-dt * 6));
      if (Math.abs((fixed ? 1 : 0) - shift) < 0.002) shift = fixed ? 1 : 0;
      draw();
      if (film && film.show) {
        faz += dt * now * 2.5;
        if (now < 0.04) faz = 0;
        glide(joint, now > 0.04 ? 84 - 32 * Math.cos(faz) * Math.min(1, now * 1.6) : 60, dt, now > 0.04 ? 9 : 3.4);
        film.show();
      }
    });
    addEventListener("resize", draw);
    document.fonts.ready.then(draw);
  }
}
