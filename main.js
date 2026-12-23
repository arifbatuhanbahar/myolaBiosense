"use strict";
{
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
    // önce seyrek, sonra sık kareler
    async load(first, lead = []) {
      const order = [...new Set([first, ...lead])];
      const seen = new Set(order);
      for (const gap of lite ? [12, 6, 3] : [12, 6, 3, 1])
        for (let i = 0; i < this.count; i += gap) if (!seen.has(i)) { seen.add(i); order.push(i); }
      const worker = async () => { while (order.length) await this.fetchOne(order.shift()); };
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
  // Yalnızca ekrandayken çalışan döngü
  function whileSeen(el, frame) {
    let id = 0, last = 0;
    const tick = (t) => { const dt = Math.min(0.05, (t - last) / 1000); last = t; frame(dt, t); id = requestAnimationFrame(tick); };
    new IntersectionObserver(([e]) => {
      cancelAnimationFrame(id); id = 0;
      if (!e.isIntersecting) return;
      if (still.matches) frame(0, 0, true); else { last = performance.now(); id = requestAnimationFrame(tick); }
    }).observe(el);
  }
  const PINK = "#f5b5be";

  /* Sürüklenen kol: 45° ile 126° arasında her 0,75° için bir kare. 90° ön kol yatay. */
  const MIN = 45, MAX = 126, STEP = 0.75;
  const box = $("arm"), view = $("view"), aim = $("aim").getContext("2d");
  const size = box.clientWidth * devicePixelRatio > 800 ? "f" : "m";
  // Dirsek ekseninin ve hareket düzleminin 1200×1026 karedeki yeri (metre başına piksel)
  const EX = 178.7, EY = 661.7, FX = 2035, FY = 31.6, DX = 4.7, DY = 2114, RAD = Math.PI / 180;
  const point = (deg, r) => {
    const s = Math.sin(deg * RAD) * r, c = Math.cos(deg * RAD) * r;
    return [EX + s * FX + c * DX, EY + s * FY + c * DY];
  };
  // Ön kol, karenin açısıyla istenen açı arasındaki küçük fark kadar dirsek çevresinde döndürülür
  const ARM = `
    const mat2 G = mat2(${FX}., ${FY}, ${DX}, ${DY}.);
    vec2 at(vec2 p, vec4 q[3]){
      vec2 E = vec2(${EX}, ${EY}), S = vec2(1200., 1026.), d = inverse(G) * (p * S - E);
      float t = q[0].x, along = dot(d, vec2(sin(t), cos(t))), side = dot(d, vec2(cos(t), -sin(t)));
      float f = q[0].y * smoothstep(0., .06, along) * (1. - smoothstep(.07, .105, abs(side)));
      return (E + G * vec2(d.x*cos(f) + d.y*sin(f), d.y*cos(f) - d.x*sin(f))) / S;
    }`;
  const uni = new Float32Array(12);
  const arm = new Film(view, 109, (i) => `./img/kol/${size}${pad(i)}.webp`, ARM, (i, pos) => {
    uni[0] = (MIN + pos * STEP) * RAD;
    uni[1] = clamp((i - pos) * STEP, -1.6, 1.6) * RAD;
    return uni;
  }, 40);
  let goal = 90, held = 57, dragging = false, last = 0, loop = 0, grabbed = 0, moved = false;
  const joint = { x: 57, v: 0 }, muscle = new Emg(11);

  const text = {};
  const say = (id, s) => { if (text[id] !== s) { text[id] = s; $(id).textContent = s; } };
  function drawArm() {
    const angle = joint.x, g = Math.round(goal), n = Math.round(angle);
    say("rGoal", g + "°"); say("rNow", n + "°"); say("rErr", Math.abs(g - n) + "°");
    if (!arm.draw(clamp((angle - MIN) / STEP, 0, 108), (joint.v / STEP) / 60)) return;
    const far = Math.abs(goal - angle);
    aim.clearRect(0, 0, 1200, 1026);
    if (far > 0.05) {
      aim.fillStyle = "#1746d1";
      aim.beginPath();
      aim.moveTo(EX, EY);
      for (let i = 0; i <= 40; i++) aim.lineTo(...point(angle + ((goal - angle) * i) / 40, 0.4));
      aim.fill();
    }
    if (far > 8) {
      aim.globalAlpha = Math.min(1, (far - 8) / 6);
      aim.strokeStyle = "#221a24"; aim.lineWidth = 5; aim.lineCap = "round";
      aim.setLineDash([1, 15]);
      aim.beginPath(); aim.moveTo(...point(goal, 0.42)); aim.lineTo(...point(goal, 0.5)); aim.stroke();
      aim.setLineDash([]); aim.globalAlpha = 1;
    }
    box.classList.add("ready");
  }
  arm.onready = () => { if (!loop) drawArm(); };

  function step(t) {
    const dt = Math.min((t - last) / 1000, 0.05), end = dragging ? held : goal;
    last = t;
    glide(joint, end, dt, dragging ? 26 : 5.2);
    if (Math.abs(end - joint.x) < 0.01 && Math.abs(joint.v) < 0.05) { joint.x = end; joint.v = 0; loop = 0; }
    else loop = requestAnimationFrame(step);
    drawArm();
  }
  function run() {
    if (still.matches) { joint.x = dragging ? held : goal; joint.v = 0; drawArm(); return; }
    if (!loop) { last = performance.now(); loop = requestAnimationFrame(step); }
  }

  $("target").addEventListener("input", (e) => { goal = +e.target.value; moved = true; run(); });

  const pointer = (e) => {
    const r = view.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 1200 - EX, y = ((e.clientY - r.top) / r.height) * 1026 - EY;
    return [Math.atan2(x, y) / RAD, Math.hypot(x, y)];
  };
  view.addEventListener("pointerdown", (e) => {
    const [a, r] = pointer(e);
    if (r < 60 || Math.abs(a - joint.x) > 24) return;
    dragging = moved = true; held = joint.x; grabbed = a - joint.x;
    view.setPointerCapture(e.pointerId);
    box.classList.add("drag");
  });
  view.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    held = clamp(pointer(e)[0] - grabbed, MIN, MAX);
    run();
  });
  // Kol tutulduğunda dokunmatik kaydırmayı durdur, başka yerden sayfa kaymaya devam etsin
  view.addEventListener("touchmove", (e) => { if (dragging) e.preventDefault(); }, { passive: false });
  for (const type of ["pointerup", "pointercancel"]) {
    view.addEventListener(type, () => { if (dragging) { dragging = false; box.classList.remove("drag"); run(); } });
  }
  // İlk hareket, geçeceği kareler indikten sonra başlar
  const lead = [];
  for (let i = 16; i <= 60; i += 4) lead.push(i);
  for (let i = 16; i <= 60; i += 1) if (i % 4) lead.push(i);
  arm.onload = () => {
    if (!moved && !loop && lead.slice(0, 34).every((i) => arm.blobs[i])) { moved = true; setTimeout(run, 500); }
  };
  drawArm();
  arm.load(16, lead);

  // Kol hareket ettikçe ve ağırlık taşıdıkça pazı kası çalışır
  const heroTrace = new Sweep($("heroEmg"), [{ key: "clean", y: 0.5, gain: 0.5, color: PINK }], 3);
  whileSeen($("heroEmg"), (dt, t, once) => {
    muscle.effort = clamp(0.1 * Math.sin(joint.x * RAD) + Math.max(0, joint.v) / 50 + Math.max(0, -joint.v) / 130 + (dragging ? 0.12 : 0), 0, 1);
    heroTrace.push(muscle, once ? 3000 : Math.round(dt * 1000));
  });

  /* EMG bölümü: kası kasan düğme, ham sinyal ve zarfı */
  {
    const emg = new Emg(23), screen = $("emgScreen"), press = $("press"), tired = $("tired");
    const trace = new Sweep(screen, [
      { key: "clean", y: 0.33, gain: 0.165, color: PINK },
      { key: "env", y: 0.965, gain: 0.55, color: "#fff", area: true },
    ], 4);
    let down = false, touched = 0, power = 0, idle = 0;
    const hold = (on) => { down = on; touched = performance.now(); press.classList.toggle("on", on); };
    press.addEventListener("pointerdown", (e) => { press.setPointerCapture(e.pointerId); hold(true); });
    for (const n of ["pointerup", "pointercancel", "blur"]) press.addEventListener(n, () => hold(false));
    press.addEventListener("contextmenu", (e) => e.preventDefault());
    press.addEventListener("keydown", (e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); if (!down) hold(true); } });
    press.addEventListener("keyup", (e) => { if (e.key === " " || e.key === "Enter") hold(false); });
    tired.addEventListener("input", () => { emg.tired = tired.value / 100; });
    whileSeen(screen, (dt, t, once) => {
      idle += dt;
      // Dokunulmadıkça kendi kendine kasılıp gevşer
      const own = t - touched > 5000 || !touched, wave = idle % 4.2;
      const want = down ? 1 : own && wave > 0.9 && wave < 2.7 ? 0.62 : 0;
      power += (want - power) * (1 - Math.exp(-dt * (want > power ? 3.4 : 6)));
      if (once) power = 0.6;
      emg.effort = power;
      trace.push(emg, once ? 4000 : Math.round(dt * 1000));
      const e = clamp(emg.amp, 0, 1), help = Math.round(clamp(40 - 20 * e + 8 * emg.tired * e, 20, 40));
      say("eEffort", "%" + Math.round(e * 100));
      say("eHelp", "%" + help);
      say("eFreq", Math.round(emg.median) + " Hz");
      $("eBar").style.transform = `scaleX(${help / 100})`;
    });

    // Ham sinyalden zarfa dört adım, aynı 1,2 saniyelik kasılmadan
    const src = new Emg(5), data = { raw: [], clean: [], rect: [], env: [] };
    for (let i = 0; i < 1900; i++) {
      src.effort = i > 950 && i < 1420 ? 0.85 : 0;
      src.step();
      if (i >= 700) for (const k in data) data[k].push(src[k]);
    }
    const shape = { raw: [0.5, 0.36], clean: [0.5, 0.36], rect: [0.92, 0.6], env: [0.92, 1.5] };
    const plots = [...document.querySelectorAll("canvas[data-emg]")];
    const plot = () => plots.forEach((c) => {
      if (!fit(c)) return;
      const g = c.getContext("2d"), k = c.dataset.emg, [y0, gain] = shape[k], d = data[k];
      g.strokeStyle = g.fillStyle = PINK; g.lineWidth = 1.4 * ratio(); g.lineJoin = "round";
      g.beginPath();
      d.forEach((v, i) => g.lineTo((i / (d.length - 1)) * c.width, (y0 - v * gain) * c.height));
      if (k === "env") { g.lineTo(c.width, y0 * c.height); g.lineTo(0, y0 * c.height); g.fill(); } else g.stroke();
    });
    plot();
    addEventListener("resize", plot);
  }

  /* Kaydırdıkça cihaza yaklaşan kamera */
  const tour = $("tour"), section = $("calisma"), tall = matchMedia("(max-aspect-ratio:9/10)");
  const PLANE = `vec2 at(vec2 p, vec4 q[3]){ vec3 r = mat3(q[0].xyz, q[1].xyz, q[2].xyz) * vec3(p, 1.); return r.xy / r.z; }`;
  const mul = (a, b) => { const r = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) r.push(a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]); return r; };
  const inv = ([a, b, c, d, e, f, g, h, i]) => {
    const A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, t = a * A + b * B + c * C;
    return [A, c * h - b * i, b * f - c * e, B, a * i - c * g, c * d - a * f, C, b * g - a * h, a * e - b * d].map((x) => x / t);
  };
  let film = null, rolling = 0, before = 0;
  const cam = { x: 0, v: 0 };
  function progress() {
    const r = section.getBoundingClientRect(), v = clamp(-r.top / (r.height - innerHeight), 0, 1);
    return (still.matches ? Math.round(v * 4) / 4 : v) * (film.count - 1);
  }
  // Yakın planda cihaz yazının üstüne gelmesin diye görüntü sağa kayar. Karelerin sol kenarı düz zemin rengidir.
  const NEAR = { at: 0.25, width: 0.085, edge: 0.258 };
  let room = 0;
  function measure() {
    const c = film.canvas, W = c.clientWidth, full = Math.max(W, (c.clientHeight * 16) / 9);
    const text = section.querySelectorAll(".beat > div")[1].getBoundingClientRect().right;
    const edge = NEAR.edge * full - ((full - W) * parseFloat(getComputedStyle(c).objectPosition)) / 100;
    room = tall.matches ? 0 : Math.max(0, text + 0.018 * W - edge);
  }
  function show(speed) {
    const d = (cam.x / (film.count - 1) - NEAR.at) / NEAR.width;
    film.canvas.style.transform = room ? `translate3d(${(room * Math.exp(-d * d)).toFixed(2)}px,0,0)` : "";
    if (film.draw(clamp(cam.x, 0, film.count - 1), speed)) section.querySelector(".stage").classList.add("ready");
  }
  function roll(t) {
    const to = progress(), dt = Math.min((t - before) / 1000, 0.05);
    before = t;
    if (still.matches) { cam.x = to; cam.v = 0; } else glide(cam, to, dt, 8.5);
    if (Math.abs(to - cam.x) < 0.004 && Math.abs(cam.v) < 0.02) { cam.x = to; cam.v = 0; rolling = 0; }
    else rolling = requestAnimationFrame(roll);
    show(cam.v / 60);
  }
  const nudge = () => { if (film && !rolling) { before = performance.now(); rolling = requestAnimationFrame(roll); } };
  async function openFilm() {
    const dir = tall.matches ? "tur-mobil" : "tur", count = tall.matches ? 120 : 180;
    const path = await fetch(`./img/${dir}/yol.json`).then((r) => r.json());
    const H = path.map((h) => [...h.slice(0, 8), 1]);
    // Aradaki konumun izdüşümü, komşu iki karenin izdüşümünden bulunur
    const between = (pos) => { const i = Math.min(count - 2, Math.floor(pos)), f = pos - i; return H[i].map((v, n) => v + (H[i + 1][n] - v) * f); };
    const params = (i, pos) => { const m = mul(H[i], inv(between(pos))); return new Float32Array([m[0], m[3], m[6], 0, m[1], m[4], m[7], 0, m[2], m[5], m[8], 0]); };
    const old = tour.cloneNode();   // ekran yönü değişince temiz bir tuval
    const canvas = film ? (film.canvas.replaceWith(old), old) : tour;
    [canvas.width, canvas.height] = tall.matches ? [900, 1200] : [1920, 1080];
    section.querySelector(".stage").classList.remove("ready");
    const next = new Film(canvas, count, (i) => `./img/${dir}/${pad(i)}.webp`, PLANE, params, 22, true);
    next.onready = () => { if (film === next && !rolling) show(0); };
    film = next;
    measure();
    cam.x = progress(); cam.v = 0;
    film.load(Math.round(cam.x));
  }
  new IntersectionObserver((seen, io) => {
    if (!seen.some((e) => e.isIntersecting)) return;
    io.disconnect();
    openFilm();
    addEventListener("scroll", nudge, { passive: true });
    addEventListener("resize", () => { if (film) { measure(); nudge(); } });
    tall.addEventListener("change", openFilm);
  }, { rootMargin: "200% 0px" }).observe(section);

  $("trl").innerHTML = [1, 2, 3, 4, 5, 6, 7, 8, 9]
    .map((n) => `<i class="${n < 4 ? "done" : n === 4 ? "here" : ""}">${n}</i>`).join("");

  /* İletişim formu: FormSubmit üzerinden e-posta */
  const form = $("form"), status = $("formStatus");
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    if (data._honey) return;
    const button = form.querySelector("button");
    button.disabled = true;
    status.textContent = "Gönderiliyor…";
    try {
      const res = await fetch("https://formsubmit.co/ajax/arifbatuhanbahar@gmail.com", {
        method: "POST",
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify(data),
        signal: AbortSignal.timeout(12000),   // servis yanıt vermezse form asılı kalmasın
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || String(body.success) === "false") throw new Error("gönderilemedi");
      form.reset();
      status.textContent = "Mesajınız gönderildi, teşekkürler.";
    } catch {
      // Yazılanlar kaybolmasın: aynı mesaj ziyaretçinin e-posta programında hazır açılır
      const mail = document.createElement("a");
      mail.href = `mailto:arifbatuhanbahar@gmail.com?subject=${encodeURIComponent(data._subject)}&body=${encodeURIComponent(`${data.message}\n\n${data.name}\n${data.email}`)}`;
      mail.textContent = "Mesajı e-posta olarak gönderin";
      status.replaceChildren("Form servisi yanıt vermedi. ", mail, ", yazdıklarınız hazır gelecek.");
    } finally {
      button.disabled = false;
    }
  });
}
