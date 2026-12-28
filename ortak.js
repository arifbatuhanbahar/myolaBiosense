"use strict";
/* İki sayfanın ortak parçaları: kare oynatıcı, EMG benzetimi, iz çizimi, iletişim formu */
const Myola = (() => {
  const $ = (id) => document.getElementById(id);
  const pad = (i) => String(i).padStart(3, "0");
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const lite = navigator.connection && navigator.connection.saveData;

  /* Render karelerinden kesintisiz hareket.
     Eldeki iki komşu kare, tam o anki konuma göre bükülüp karıştırılır (WebGL).
     Böylece hareket kare sayısına değil ekranın yenileme hızına bağlı akar.
     WebGL yoksa en yakın kare olduğu gibi çizilir. */
  const VERT = `#version 300 es
    out vec2 v;
    void main(){ vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.; v = p; gl_Position = vec4(p.x*2.-1., 1.-p.y*2., 0, 1); }`;
  const FRAG = (warp) => `#version 300 es
    precision highp float;
    in vec2 v; out vec4 o;
    uniform sampler2D a, b; uniform float k; uniform vec4 pa[3], pb[3];
    ${warp}
    void main(){ o = mix(texture(a, at(v, pa)), texture(b, at(v, pb)), k); }`;

  class Film {
    constructor(canvas, count, url, warp, params, keep, opaque = false) {
      const decoding = { premultiplyAlpha: opaque ? "none" : "premultiply", colorSpaceConversion: "none" };
      Object.assign(this, { canvas, count, url, warp, params, keep, decoding, blobs: [], busy: new Set(), ready: new Map(), tex: new Map(), pos: 0, stride: 1, gap: 0 });
      this.onready = () => {};
      this.start();
      canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); this.gl = null; this.tex.clear(); });
      canvas.addEventListener("webglcontextrestored", () => { this.start(); this.onready(); });
    }
    start() {
      const gl = this.canvas.getContext("webgl2", { antialias: false, powerPreference: "high-performance" });
      if (!gl) { this.flat = this.canvas.getContext("2d"); return; }
      const prog = gl.createProgram();
      for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG(this.warp)]]) {
        const s = gl.createShader(type);
        gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(prog, s);
      }
      gl.linkProgram(prog); gl.useProgram(prog);
      this.at = {};
      for (const n of ["a", "b", "k", "pa", "pb"]) this.at[n] = gl.getUniformLocation(prog, n);
      gl.uniform1i(this.at.a, 0); gl.uniform1i(this.at.b, 1);
      gl.bindVertexArray(gl.createVertexArray());
      this.gl = gl;
    }
    async fetchOne(i) {
      if (this.blobs[i]) return;
      try {
        const res = await fetch(this.url(i));
        if (res.ok) { this.blobs[i] = await res.blob(); this.onload?.(i); if (Math.abs(i - this.pos) < 9) this.onready(); }
      } catch { /* ağ hatası: komşu kareler kullanılır */ }
    }
    // önce seyrek, sonra sık kareler; sıklar bulunulan yere yakın olandan başlar ve menzil dışındakiler oraya gelinince iner
    async load(first, lead = [], menzil = 1e9) {
      const order = [...new Set([first, ...lead])];
      const seen = new Set(order), sik = new Set();
      for (const gap of lite ? [12, 6, 3] : [12, 6, 3, 1])
        for (let i = 0; i < this.count; i += gap) if (!seen.has(i)) { seen.add(i); if (gap > 3) order.push(i); else sik.add(i); }
      const siradaki = () => {
        if (order.length) return order.shift();
        let en = -1, d = menzil;
        for (const i of sik) if (Math.abs(i - this.pos) < d) { d = Math.abs(i - this.pos); en = i; }
        sik.delete(en); return en;
      };
      const worker = async () => {
        while (order.length || sik.size) {
          const i = siradaki();
          if (i < 0) await new Promise((r) => setTimeout(r, 300)); else await this.fetchOne(i);
        }
      };
      await this.fetchOne(order.shift());
      await Promise.all(Array.from({ length: 8 }, worker));
    }
    has(i) { return this.tex.has(i) || this.ready.has(i); }
    decode(i) {
      if (i < 0 || i >= this.count || !this.blobs[i] || this.has(i) || this.busy.has(i) || this.busy.size > 5) return;
      if (this.ready.size > 7 && Math.abs(i - this.pos) > 2) return;   // yükleme sırası doluysa yalnızca en gerekli kare
      this.busy.add(i);
      createImageBitmap(this.blobs[i], this.decoding).then((bmp) => { this.busy.delete(i); this.ready.set(i, bmp); this.onready(); }, () => this.busy.delete(i));
    }
    // speed: karede kaç kare ilerlendiği; hızlı harekette aradakiler atlanır
    want(pos, speed) {
      const step = clamp(Math.round(Math.abs(speed) / 1.5), 1, 8), dir = speed < 0 ? -1 : 1, base = Math.round(pos / step) * step;
      this.decode(Math.floor(pos)); this.decode(Math.ceil(pos));
      for (let n = 0; n < 9; n++) this.decode(base + n * step * dir);
      if (step === 1) for (let n = 1; n < 5; n++) this.decode(base - n * dir);
      if (!this.nearest(pos, 12)) {
        let best = -1, gap = 1e9;
        this.blobs.forEach((_, i) => { if (Math.abs(i - pos) < gap) { gap = Math.abs(i - pos); best = i; } });
        this.decode(best);
      }
    }
    nearest(pos, within) { for (const m of [this.tex, this.ready]) for (const i of m.keys()) if (Math.abs(i - pos) <= within) return true; return false; }
    // Çizim başına tek yükleme, her seferinde yeni doku: kullanımdaki dokunun üstüne yazmak tümleşik ekran kartında kareyi geciktiriyor
    upload(pos) {
      const { gl } = this, near = (a, b) => Math.abs(a - pos) - Math.abs(b - pos);
      for (const [i, bmp] of this.ready) if (Math.abs(i - pos) > 40) { bmp.close(); this.ready.delete(i); }
      for (const i of [...this.ready.keys()].sort(near).slice(0, this.tex.size ? 1 : 2)) {
        const bmp = this.ready.get(i), t = gl.createTexture();
        this.ready.delete(i);
        if (this.tex.size >= this.keep) { const far = [...this.tex.keys()].sort(near).pop(); gl.deleteTexture(this.tex.get(far)); this.tex.delete(far); }
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bmp);
        for (const [p, q] of [["MIN_FILTER", "LINEAR"], ["MAG_FILTER", "LINEAR"], ["WRAP_S", "CLAMP_TO_EDGE"], ["WRAP_T", "CLAMP_TO_EDGE"]]) gl.texParameteri(gl.TEXTURE_2D, gl["TEXTURE_" + p], gl[q]);
        this.tex.set(i, t);
        bmp.close();
      }
    }
    draw(pos, speed = 0) {
      this.pos = pos;
      this.want(pos, speed);
      const { gl, flat, canvas: { width: w, height: h } } = this;
      if (flat) {
        let best = null, gap = 1e9;
        for (const [i, b] of this.ready) if (Math.abs(i - pos) < gap) { gap = Math.abs(i - pos); best = b; }
        if (!best) return false;
        flat.clearRect(0, 0, w, h); flat.drawImage(best, 0, 0, w, h);
        if (this.ready.size > 24) { const far = [...this.ready.keys()].sort((a, b) => Math.abs(b - pos) - Math.abs(a - pos))[0]; this.ready.get(far).close(); this.ready.delete(far); }
        return true;
      }
      if (!gl) return false;
      this.upload(pos);
      let lo = -1, hi = 1e9;
      for (const i of this.tex.keys()) { if (i <= pos && i > lo) lo = i; if (i >= pos && i < hi) hi = i; }
      if (lo < 0 && hi === 1e9) return false;
      if (lo < 0) lo = hi; else if (hi === 1e9) hi = lo;
      let k = hi > lo ? (pos - lo) / (hi - lo) : 0;
      if (hi - lo > 4) { if (k < 0.5) hi = lo; else lo = hi; k = 0; }
      this.gap = Math.max(Math.abs(pos - lo), Math.abs(hi - pos));
      gl.viewport(0, 0, w, h);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex.get(lo));
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.tex.get(hi));
      gl.uniform1f(this.at.k, k);
      gl.uniform4fv(this.at.pa, this.params(lo, pos)); gl.uniform4fv(this.at.pb, this.params(hi, pos));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return true;
    }
  }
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
  function whileSeen(el, frame) {
    let id = 0, last = 0, seen = false, until = 0;
    const tick = (t) => {
      const dt = clamp((t - last) / 1000, 0, 0.05); last = t; frame(dt, t);
      id = !still.matches || t < until ? requestAnimationFrame(tick) : 0;
    };
    const run = () => { if (!id && seen) { last = performance.now(); id = requestAnimationFrame(tick); } };
    new IntersectionObserver((s) => {
      const now = s.at(-1).isIntersecting;
      if (now === seen) return;
      seen = now;
      if (!seen) { cancelAnimationFrame(id); id = 0; } else if (still.matches) frame(0, 0, true); else run();
    }).observe(el);
    return (ms = 12000) => { until = performance.now() + ms; run(); };
  }
  // 3×3 izdüşüm matrisleri
  const carp = (a, b) => { const r = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) r.push(a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]); return r; };
  const ters = ([a, b, c, d, e, f, g, h, i]) => {
    const A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, t = a * A + b * B + c * C;
    return [A, c * h - b * i, b * f - c * e, B, a * i - c * g, c * d - a * f, C, b * g - a * h, a * e - b * d].map((x) => x / t);
  };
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
      const body = await res.json().catch(() => ({}));
      if (!res.ok || String(body.success) === "false") throw new Error("gönderilemedi");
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

  return { $, pad, clamp, still, lite, Film, glide, Emg, ratio, fit, Sweep, whileSeen, PINK, carp, ters };
})();
