"use strict";
{
  const $ = (id) => document.getElementById(id);

  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const lite = navigator.connection && navigator.connection.saveData;

  /* Kare dizisi: dosyalar seyrekten sıka iner, yalnızca gereken kareler çözülür.
     İki kare arasında kalınca ikisi karıştırılır, hareket basamaklı görünmez. */
  class Frames {
    constructor(canvas, count, url, keep = 26) {
      Object.assign(this, { canvas, count, url, keep, blobs: [], bitmaps: new Map(), busy: new Set(), pos: 0 });
      this.ctx = canvas.getContext("2d");
      this.onready = () => {};
    }
    async fetchOne(i) {
      if (this.blobs[i]) return;
      try {
        const res = await fetch(this.url(i));
        if (res.ok) { this.blobs[i] = await res.blob(); if (Math.abs(i - this.pos) < 12) this.onready(); }
      } catch { /* ağ hatası: en yakın kare kullanılır */ }
    }
    async load(first) {
      const order = [first];
      for (const gap of lite ? [16, 8, 4] : [16, 8, 4, 2, 1])
        for (let i = 0; i < this.count; i += gap) if (!order.includes(i)) order.push(i);
      const worker = async () => { while (order.length) await this.fetchOne(order.shift()); };
      await this.fetchOne(order.shift());
      await Promise.all(Array.from({ length: 6 }, worker));
    }
    decode(i) {
      if (!this.blobs[i] || this.bitmaps.has(i) || this.busy.has(i)) return;
      this.busy.add(i);
      createImageBitmap(this.blobs[i]).then((bmp) => {
        this.busy.delete(i);
        this.bitmaps.set(i, bmp);
        if (this.bitmaps.size > this.keep) {
          const far = [...this.bitmaps.keys()].sort((a, b) => Math.abs(b - this.pos) - Math.abs(a - this.pos))[0];
          this.bitmaps.get(far).close();
          this.bitmaps.delete(far);
        }
        this.onready();
      }, () => this.busy.delete(i));
    }
    // under: kareden önce çizilecekler
    draw(pos, under) {
      const ahead = Math.sign(pos - this.pos) || 1;
      this.pos = pos;
      const lo = Math.floor(pos), mix = pos - lo;
      for (const d of [0, 1, 2, 3, 4, 5, 6, 7, 8, -1, -2]) this.decode(Math.round(pos) + d * ahead);
      let a = this.bitmaps.get(lo), b = mix > 0.02 ? this.bitmaps.get(lo + 1) : null;
      if (!a) {
        a = b; b = null;
        if (!a) {
          let gap = 1e9;
          for (const [i, bmp] of this.bitmaps) if (Math.abs(i - pos) < gap) { gap = Math.abs(i - pos); a = bmp; }
          let near = -1; gap = 1e9;
          this.blobs.forEach((_, i) => { if (Math.abs(i - pos) < gap) { gap = Math.abs(i - pos); near = i; } });
          if (near >= 0) this.decode(near);
        }
      }
      if (!a) return false;
      const { ctx, canvas: { width: w, height: h } } = this;
      ctx.clearRect(0, 0, w, h);
      if (under) under(ctx);
      ctx.drawImage(a, 0, 0, w, h);
      if (b) { ctx.globalAlpha = mix; ctx.drawImage(b, 0, 0, w, h); ctx.globalAlpha = 1; }
      return true;
    }
  }
  const pad = (i) => String(i).padStart(3, "0");

  /* Sürüklenen kol: 45° ile 126° arasında her 0,75° için bir kare. 90° ön kol yatay. */
  const MIN = 45, MAX = 126, STEP = 0.75;
  const box = $("arm"), view = $("view");
  const size = box.clientWidth * devicePixelRatio > 800 ? "f" : "m";
  const arm = new Frames(view, 109, (i) => `./img/kol/${size}${pad(i)}.webp`);
  // Dirsek mafsalının ve hareket düzleminin 1200×1026 karedeki yeri (metre başına piksel)
  const EX = 178.7, EY = 661.7, FX = 2035, FY = 31.6, DX = 4.7, DY = 2114;
  const point = (deg, r) => {
    const a = (deg * Math.PI) / 180, s = Math.sin(a) * r, c = Math.cos(a) * r;
    return [EX + s * FX + c * DX, EY + s * FY + c * DY];
  };
  let goal = 90, angle = 57, held = 57, speed = 0, dragging = false, last = 0, loop = 0, grabbed = 0;

  function drawArm() {
    const g = Math.round(goal), n = Math.round(angle);
    $("rGoal").textContent = g + "°";
    $("rNow").textContent = n + "°";
    $("rErr").textContent = Math.abs(g - n) + "°";
    let pos = (angle - MIN) / STEP;
    if (!loop) pos = Math.round(pos);
    const drawn = arm.draw(Math.max(0, Math.min(108, pos)), (ctx) => {
      ctx.fillStyle = "#1746d1";
      ctx.beginPath();
      ctx.moveTo(EX, EY);
      for (let i = 0; i <= 40; i++) ctx.lineTo(...point(angle + ((goal - angle) * i) / 40, 0.4));
      ctx.fill();
    });
    if (!drawn) return;
    const ctx = arm.ctx, far = Math.abs(goal - angle);
    if (far > 8) {
      ctx.globalAlpha = Math.min(1, (far - 8) / 6);
      ctx.strokeStyle = "#221a24";
      ctx.lineWidth = 5;
      ctx.lineCap = "round";
      ctx.setLineDash([1, 15]);
      ctx.beginPath();
      ctx.moveTo(...point(goal, 0.42));
      ctx.lineTo(...point(goal, 0.5));
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }
    box.classList.add("ready");
  }
  arm.onready = () => { if (!loop) drawArm(); };

  function step(t) {
    const dt = Math.min((t - last) / 1000, 0.05);
    last = t;
    if (dragging) {
      angle += (held - angle) * (1 - Math.exp(-dt * 28));
      speed = 0;
    } else {
      for (let k = 0; k < 4; k++) {
        speed += ((goal - angle) * 22 - speed * 8.2) * (dt / 4);
        angle += speed * (dt / 4);
      }
    }
    const end = dragging ? held : goal;
    if (Math.abs(end - angle) < 0.05 && Math.abs(speed) < 0.2) { angle = end; speed = 0; loop = 0; }
    else loop = requestAnimationFrame(step);
    drawArm();
  }
  function run() {
    if (still.matches) { angle = dragging ? held : goal; drawArm(); return; }
    if (!loop) { last = performance.now(); loop = requestAnimationFrame(step); }
  }

  $("target").addEventListener("input", (e) => { goal = +e.target.value; run(); });

  const pointer = (e) => {
    const r = view.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 1200 - EX, y = ((e.clientY - r.top) / r.height) * 1026 - EY;
    return [(Math.atan2(x, y) * 180) / Math.PI, Math.hypot(x, y)];
  };
  view.addEventListener("pointerdown", (e) => {
    const [a, r] = pointer(e);
    if (r < 60 || Math.abs(a - angle) > 24) return;
    dragging = true; held = angle; grabbed = a - angle;
    view.setPointerCapture(e.pointerId);
    box.classList.add("drag");
  });
  view.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    held = Math.max(MIN, Math.min(MAX, pointer(e)[0] - grabbed));
    run();
  });
  // Kol tutulduğunda dokunmatik kaydırmayı durdur, başka yerden sayfa kaymaya devam etsin
  view.addEventListener("touchmove", (e) => { if (dragging) e.preventDefault(); }, { passive: false });
  for (const type of ["pointerup", "pointercancel"]) {
    view.addEventListener(type, () => { if (dragging) { dragging = false; box.classList.remove("drag"); run(); } });
  }
  drawArm();
  arm.load(16);
  setTimeout(run, 1400);

  /* Kaydırdıkça cihaza yaklaşan kamera */
  const tour = $("tour"), section = $("calisma"), tall = matchMedia("(max-aspect-ratio:9/10)");
  let film = null, shown = 0, ticking = 0, before = 0;
  function progress() {
    const r = section.getBoundingClientRect(), u = -r.top / (r.height - innerHeight);
    const v = Math.max(0, Math.min(1, u));
    return (still.matches ? Math.round(v * 4) / 4 : v) * (film.count - 1);
  }
  function roll(t) {
    const want = progress(), dt = Math.min((t - before) / 1000, 0.05);
    before = t;
    shown += (want - shown) * (still.matches ? 1 : 1 - Math.exp(-dt * 11));
    if (Math.abs(want - shown) < 0.04) { shown = Math.round(want); ticking = 0; }
    else ticking = requestAnimationFrame(roll);
    if (film.draw(shown)) tour.parentNode.classList.add("ready");
  }
  const nudge = () => { if (film && !ticking) { before = performance.now(); ticking = requestAnimationFrame(roll); } };
  function openFilm() {
    const m = tall.matches;
    [tour.width, tour.height] = m ? [720, 960] : [1600, 900];
    tour.parentNode.classList.remove("ready");
    const next = new Frames(tour, m ? 96 : 144, (i) => `./img/${m ? "tur-mobil" : "tur"}/${pad(i)}.webp`);
    next.onready = () => { if (film === next && !ticking && film.draw(shown)) tour.parentNode.classList.add("ready"); };
    film = next;
    shown = Math.round(progress());
    film.load(shown);
  }
  new IntersectionObserver((seen, io) => {
    if (!seen.some((e) => e.isIntersecting)) return;
    io.disconnect();
    openFilm();
    addEventListener("scroll", nudge, { passive: true });
    addEventListener("resize", nudge);
    tall.addEventListener("change", openFilm);
  }, { rootMargin: "150% 0px" }).observe(section);

  /* 20 ms'lik ölçüm şeridi */
  const row = (name, rate, every, cls) => {
    let marks = "";
    for (let t = 0; t < 20; t += every) marks += `<i style="left:${t * 5}%"></i>`;
    return `<div class="row"><span>${name}<small>${rate}</small></span><div class="track ${cls}">${marks}</div></div>`;
  };
  $("strip").innerHTML =
    row("Kas (EMG)", "saniyede 1000", 1, "") +
    row("Açı (IMU)", "saniyede 200’e kadar", 5, "") +
    row("Kontrol hesabı", "saniyede 200", 5, "c") +
    `<div class="row"><span>Laktat<small>30 saniyede 1</small></span><div class="track none">Bu ölçekte bir sonraki laktat ölçümüne kadar 6000 kontrol hesabı sığar.</div></div>`;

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
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || String(body.success) === "false") throw new Error("gönderilemedi");
      form.reset();
      status.textContent = "Mesajınız gönderildi, teşekkürler.";
    } catch {
      status.textContent = "Mesaj gönderilemedi. Lütfen arifbatuhanbahar@gmail.com adresine yazın.";
    } finally {
      button.disabled = false;
    }
  });
}
