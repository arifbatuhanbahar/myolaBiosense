"use strict";
{
  const $ = (id) => document.getElementById(id);

  /* Sürüklenen kol: her 3 derece için bir kare (img/kol). 90° ön kol yatay. */
  const MIN = 45, MAX = 126, STEP = 3;
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const box = $("arm"), view = $("view"), ctx = view.getContext("2d");
  const size = box.clientWidth * devicePixelRatio > 800 ? "f" : "m";
  const frames = new Map();
  // Dirsek mafsalının ve hareket düzleminin 1200×1026 karedeki yeri (metre başına piksel)
  const EX = 178.7, EY = 661.7, FX = 2035, FY = 31.6, DX = 4.7, DY = 2114;
  const point = (deg, r) => {
    const a = (deg * Math.PI) / 180, s = Math.sin(a) * r, c = Math.cos(a) * r;
    return [EX + s * FX + c * DX, EY + s * FY + c * DY];
  };
  let goal = 90, angle = 57, speed = 0, dragging = false, last = 0, loop = 0, grabbed = 0;

  function nearest() {
    let best = null, gap = 999;
    for (const [a, img] of frames) {
      const d = Math.abs(a - angle);
      if (d < gap) { gap = d; best = img; }
    }
    return best;
  }
  function draw() {
    const g = Math.round(goal), n = Math.round(angle);
    $("rGoal").textContent = g + "°";
    $("rNow").textContent = n + "°";
    $("rErr").textContent = Math.abs(g - n) + "°";
    const img = nearest();
    if (!img) return;
    ctx.clearRect(0, 0, 1200, 1026);
    ctx.fillStyle = "#1746d1";
    ctx.beginPath();
    ctx.moveTo(EX, EY);
    for (let i = 0; i <= 40; i++) ctx.lineTo(...point(angle + ((goal - angle) * i) / 40, 0.4));
    ctx.fill();
    ctx.drawImage(img, 0, 0, 1200, 1026);
    if (Math.abs(goal - angle) > 10) {
      ctx.strokeStyle = "#221a24";
      ctx.lineWidth = 5;
      ctx.lineCap = "round";
      ctx.setLineDash([1, 15]);
      ctx.beginPath();
      ctx.moveTo(...point(goal, 0.42));
      ctx.lineTo(...point(goal, 0.5));
      ctx.stroke();
      ctx.setLineDash([]);
    }
    box.classList.add("ready");
  }

  const load = (a) => new Promise((done) => {
    const img = new Image();
    img.onload = () => { frames.set(a, img); done(); };
    img.onerror = done;
    img.src = `./img/kol/${size}${String(a).padStart(3, "0")}.webp`;
  });
  async function loadAll() {
    await load(57);
    draw();
    const order = [];
    for (const gap of [24, 12, 6, 3])
      for (let a = MIN; a <= MAX; a += gap) if (!order.includes(a) && a !== 57) order.push(a);
    while (order.length) await Promise.all(order.splice(0, 6).map(load));
    run();
  }

  function step(t) {
    const dt = Math.min((t - last) / 1000, 0.03);
    last = t;
    speed += ((goal - angle) * 14 - speed * 6.5) * dt;
    angle += speed * dt;
    if (Math.abs(goal - angle) < 0.2 && Math.abs(speed) < 0.5) {
      angle = goal; speed = 0; loop = 0;
    } else {
      loop = requestAnimationFrame(step);
    }
    draw();
  }
  function run() {
    if (dragging) return;
    if (still.matches) { angle = goal; draw(); return; }
    if (!loop) { last = performance.now(); loop = requestAnimationFrame(step); }
  }

  $("target").addEventListener("input", (e) => { goal = +e.target.value; draw(); run(); });

  const pointer = (e) => {
    const r = view.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 1200 - EX, y = ((e.clientY - r.top) / r.height) * 1026 - EY;
    return [(Math.atan2(x, y) * 180) / Math.PI, Math.hypot(x, y)];
  };
  view.addEventListener("pointerdown", (e) => {
    const [a, r] = pointer(e);
    if (r < 60 || Math.abs(a - angle) > 24) return;
    dragging = true; speed = 0; grabbed = a - angle;
    cancelAnimationFrame(loop); loop = 0;
    view.setPointerCapture(e.pointerId);
    box.classList.add("drag");
  });
  view.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    angle = Math.max(MIN, Math.min(MAX, pointer(e)[0] - grabbed));
    draw();
  });
  // Kol tutulduğunda dokunmatik kaydırmayı durdur, başka yerden sayfa kaymaya devam etsin
  view.addEventListener("touchmove", (e) => { if (dragging) e.preventDefault(); }, { passive: false });
  for (const type of ["pointerup", "pointercancel"]) {
    view.addEventListener(type, () => { if (dragging) { dragging = false; box.classList.remove("drag"); run(); } });
  }
  loadAll();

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
