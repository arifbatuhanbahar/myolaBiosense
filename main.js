"use strict";
{
  const $ = (id) => document.getElementById(id);

  /* Kol çizimi: 0° kol düz aşağı, 90° ön kol yatay. */
  const EX = 262, EY = 372;
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const point = (deg, r) => {
    const a = (deg * Math.PI) / 180;
    return [EX + r * Math.sin(a), EY + r * Math.cos(a)];
  };
  let goal = 90, angle = 58, speed = 0, dragging = false, last = 0, frame = 0;

  let ticks = "";
  for (let d = 0; d <= 180; d += 15) {
    const [x1, y1] = point(d, 28), [x2, y2] = point(d, 35);
    ticks += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
  }
  $("ticks").innerHTML = ticks;

  function draw() {
    $("fore").setAttribute("transform", `rotate(${-angle} ${EX} ${EY})`);
    const [gx, gy] = point(goal, 330);
    $("goal").setAttribute("x2", gx);
    $("goal").setAttribute("y2", gy);
    const [tx, ty] = point(goal + 4, 290);
    $("goalT").setAttribute("x", tx);
    $("goalT").setAttribute("y", ty);
    const [nx, ny] = point(angle, 26);
    $("needle").setAttribute("x2", nx);
    $("needle").setAttribute("y2", ny);
    const [ax, ay] = point(angle, 300), [bx, by] = point(goal, 300);
    $("wedge").setAttribute("d",
      `M${EX} ${EY}L${ax} ${ay}A300 300 0 0 ${goal > angle ? 0 : 1} ${bx} ${by}Z`);
    const [cx, cy] = point(angle, 70);
    $("cable").setAttribute("d", `M263 304Q${EX + 46} 340 ${cx} ${cy}`);
    const g = Math.round(goal), n = Math.round(angle);
    $("rGoal").textContent = g + "°";
    $("rNow").textContent = n + "°";
    $("rErr").textContent = Math.abs(g - n) + "°";
  }

  function step(t) {
    const dt = Math.min((t - last) / 1000, 0.03);
    last = t;
    speed += ((goal - angle) * 14 - speed * 6.5) * dt;
    angle += speed * dt;
    if (Math.abs(goal - angle) < 0.2 && Math.abs(speed) < 0.5) {
      angle = goal; speed = 0; frame = 0;
    } else {
      frame = requestAnimationFrame(step);
    }
    draw();
  }
  function run() {
    if (still.matches) { angle = goal; draw(); return; }
    if (!frame && !dragging) { last = performance.now(); frame = requestAnimationFrame(step); }
  }

  $("target").addEventListener("input", (e) => { goal = +e.target.value; draw(); run(); });

  const svg = $("arm"), grab = $("grab");
  grab.addEventListener("pointerdown", (e) => {
    dragging = true; speed = 0;
    cancelAnimationFrame(frame); frame = 0;
    grab.setPointerCapture(e.pointerId);
    svg.classList.add("drag");
  });
  grab.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
    const d = (Math.atan2(p.x - EX, p.y - EY) * 180) / Math.PI;
    angle = Math.max(10, Math.min(130, d < -90 ? 130 : d));
    draw();
  });
  for (const type of ["pointerup", "pointercancel"]) {
    grab.addEventListener(type, () => { dragging = false; svg.classList.remove("drag"); run(); });
  }
  draw();
  setTimeout(run, 1800);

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
