"use strict";
/* Sayfaların ortak parçaları: EMG benzetimi, iz çizimi, iletişim formu */
const Myola = (() => {
  const $ = (id) => document.getElementById(id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  const still = matchMedia("(prefers-reduced-motion: reduce)");

  // Hedefe kritik sönümlü yaklaşma: hız hiçbir anda sıçramaz
  const glide = (s, to, dt, w) => {
    const x = s.x - to, e = Math.exp(-w * dt), c = s.v + w * x;
    s.x = to + (x + c * dt) * e;
    s.v = (s.v - w * c * dt) * e;
  };

  /* Yüzey EMG benzetimi, saniyede 1000 örnek. Hasta verisi değildir. */
  class Emg {
    constructor(seed = 7) { Object.assign(this, { seed, t: 0, effort: 0, tired: 0, amp: 0, z: new Float64Array(12), raw: 0, clean: 0, rect: 0, env: 0 }); }
    noise() {
      let s = 0;
      for (let i = 0; i < 4; i++) { this.seed = (this.seed * 16807) % 2147483647; s += this.seed / 2147483647; }
      return (s - 2) * 1.73;
    }
    biquad(x, o, b0, b1, b2, a1, a2) {
      const z = this.z, y = b0 * x + z[o];
      z[o] = b1 * x - a1 * y + z[o + 1]; z[o + 1] = b2 * x - a2 * y;
      return y;
    }
    get median() { return 92 - 34 * this.tired; }
    step() {
      this.t += 0.001;
      this.amp += (this.effort - this.amp) * 0.011;
      const f0 = this.median * 0.92, q = 0.75, w = (2 * Math.PI * f0) / 1000, al = Math.sin(w) / (2 * q), a0 = 1 + al;
      const mus = this.biquad(this.noise(), 0, al / a0, 0, -al / a0, (-2 * Math.cos(w)) / a0, (1 - al) / a0);
      const unit = mus * (0.03 + 1.25 * Math.pow(this.amp, 1.15)) * (0.86 + 0.2 * Math.sin(this.t * 21) * Math.sin(this.t * 8.3));
      const hum = 0.055 * Math.sin(2 * Math.PI * 50 * this.t), drift = 0.17 * Math.sin(2 * Math.PI * 0.55 * this.t) + 0.07 * Math.sin(2 * Math.PI * 1.3 * this.t);
      this.raw = unit + hum + drift;
      this.clean = unit;
      this.rect = Math.abs(unit);
      this.env = Math.max(0, this.biquad(this.rect, 4, 0.000241, 0.000483, 0.000241, -1.95558, 0.956543));
      return this;
    }
  }
  const ratio = () => Math.min(2, devicePixelRatio || 1);
  function fit(c) {
    const w = Math.round(c.clientWidth * ratio()), h = Math.round(c.clientHeight * ratio());
    if (w && (c.width !== w || c.height !== h)) { c.width = w; c.height = h; return true; }
    return false;
  }
  /* Hasta başı monitörü gibi soldan sağa süpüren iz */
  class Sweep {
    constructor(canvas, lanes, span) { Object.assign(this, { canvas, lanes, span, ctx: canvas.getContext("2d"), n: 0, col: 0, acc: null }); }
    push(emg, count) {
      const { canvas: c, ctx, lanes } = this;
      if (fit(c)) { this.col = 0; this.n = 0; this.acc = null; }
      const per = (this.span * 1000) / c.width, r = ratio();
      for (let i = 0; i < count; i++) {
        emg.step();
        this.acc ||= lanes.map(() => [1e9, -1e9]);
        lanes.forEach((l, j) => { const v = emg[l.key], a = this.acc[j]; if (v < a[0]) a[0] = v; if (v > a[1]) a[1] = v; });
        this.n++;
        while (this.n >= per) {
          this.n -= per;
          const x = this.col;
          ctx.clearRect(x, 0, Math.min(22 * r, c.width - x), c.height);
          if (x + 22 * r > c.width) ctx.clearRect(0, 0, x + 22 * r - c.width, c.height);
          lanes.forEach((l, j) => {
            let [a, b] = this.acc[j];
            const y0 = l.y * c.height, g = l.gain * c.height;
            ctx.fillStyle = l.color;
            if (l.area) ctx.fillRect(x, y0 - b * g, 1, b * g);
            else {
              if (l.end !== undefined) { a = Math.min(a, l.end); b = Math.max(b, l.start); }
              const t = 1.1 * r;
              ctx.fillRect(x, y0 - b * g - t / 2, 1, (b - a) * g + t);
              l.end = this.acc[j][1]; l.start = this.acc[j][0];
            }
          });
          this.acc = lanes.map(() => [1e9, -1e9]);
          this.col = (x + 1) % c.width;
        }
      }
    }
  }
  // Yalnızca ekrandayken çalışan döngü. Hareketi azaltılmış ekranda kendiliğinden değil,
  // yalnızca ziyaretçi bir düğmeye dokununca (dönen işlev çağrılınca) bir süre çalışır.
  // Kare işlevi false döndürürse yeni bir çağrıya ya da görünür olana kadar durur.
  function whileSeen(el, frame) {
    let id = 0, last = 0, seen = false, until = 0;
    const tick = (t) => {
      const dt = clamp((t - last) / 1000, 0, 0.05); last = t;
      const devam = frame(dt, t) !== false;
      id = devam && (!still.matches || t < until) ? requestAnimationFrame(tick) : 0;
    };
    const run = () => { if (!id && seen) { last = performance.now(); id = requestAnimationFrame(tick); } };
    const baslat = () => {
      if (!seen) return;
      if (still.matches) frame(0, 0, true);
      if (!still.matches || performance.now() < until) run();
    };
    still.addEventListener("change", () => { cancelAnimationFrame(id); id = 0; baslat(); });
    new IntersectionObserver((s) => {
      const now = s.at(-1).isIntersecting;
      if (now === seen) return;
      seen = now;
      if (!seen) { cancelAnimationFrame(id); id = 0; } else baslat();
    }).observe(el);
    return (ms = 12000) => { until = performance.now() + ms; run(); };
  }
  const PINK = "#f5b5be";

  /* İletişim formu: Web3Forms üzerinden e-posta. Anahtar gizli değildir */
  const form = $("form"), status = $("formStatus"), yaz = (tr, eng) => (document.documentElement.lang === "en" ? eng : tr);
  if (form) form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const { _honey, ...data } = Object.fromEntries(new FormData(form));
    if (_honey) return;
    const button = form.querySelector("button");
    button.disabled = true;
    status.textContent = yaz("Gönderiliyor…", "Sending…");
    try {
      const res = await fetch(form.action, {
        method: "POST",
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify(data),
        signal: AbortSignal.timeout(12000),   // servis yanıt vermezse form asılı kalmasın
      });
      const body = await res.json();
      if (!res.ok || (body?.success !== true && body?.success !== "true")) throw new Error("gönderilemedi");
      form.reset();
      status.textContent = yaz("Mesajınız gönderildi, teşekkürler.", "Your message was sent. Thank you.");
    } catch {
      // Yazılanlar kaybolmasın: aynı mesaj ziyaretçinin e-posta programında hazır açılır
      const mail = document.createElement("a");
      mail.href = `mailto:arifbatuhanbahar@gmail.com?subject=${encodeURIComponent(data.subject)}&body=${encodeURIComponent(`${data.message}\n\n${data.name}\n${data.email}`)}`;
      mail.textContent = yaz("Mesajı e-posta olarak gönderin", "Send the message by email");
      status.replaceChildren(yaz("Form servisi yanıt vermedi. ", "The form service did not respond. "), mail, yaz(", yazdıklarınız hazır gelecek.", ", with your text already filled in."));
    } finally {
      button.disabled = false;
    }
  });

  /* Kaydırıcının üstünden sayfayı kaydıran parmak ayarı değiştirmez: tarayıcı kaydırmaya geçince eski değer geri gelir */
  for (const e of document.querySelectorAll("input[type=range]")) {
    let ilk = null, x = 0, y = 0;
    const geri = () => { if (ilk !== null && e.value !== ilk) { e.value = ilk; e.dispatchEvent(new Event("input", { bubbles: true })); } };
    e.addEventListener("touchstart", (o) => { ilk = null; if (o.touches.length === 1) { ilk = e.value; x = o.touches[0].clientX; y = o.touches[0].clientY; } }, { passive: true, capture: true });
    e.addEventListener("touchmove", (o) => { const t = o.touches[0]; if (ilk !== null && Math.abs(t.clientX - x) > 10 && Math.abs(t.clientX - x) > Math.abs(t.clientY - y)) ilk = null; }, { passive: true });
    for (const n of ["touchcancel", "pointercancel"]) e.addEventListener(n, () => { geri(); setTimeout(geri, 0); setTimeout(() => { ilk = null; }, 50); });
  }

  return { $, clamp, still, glide, Emg, ratio, fit, Sweep, whileSeen, PINK };
})();
