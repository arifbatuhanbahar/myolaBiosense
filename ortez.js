"use strict";
{
  const { $, pad, clamp, still, Film, glide, Emg, ratio, fit, Sweep, whileSeen, PINK } = Myola;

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
    let kos = () => {};
    const hold = (on) => { if (down === on) return; down = on; touched = performance.now(); press.classList.toggle("on", on); kos(on ? 6e5 : 4000); };
    press.addEventListener("pointerdown", (e) => { press.setPointerCapture(e.pointerId); hold(true); });
    for (const n of ["pointerup", "pointercancel", "blur"]) press.addEventListener(n, () => hold(false));
    press.addEventListener("contextmenu", (e) => e.preventDefault());
    press.addEventListener("keydown", (e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); if (!down) hold(true); } });
    press.addEventListener("keyup", (e) => { if (e.key === " " || e.key === "Enter") hold(false); });
    tired.addEventListener("input", () => { emg.tired = tired.value / 100; kos(3000); });
    kos = whileSeen(screen, (dt, t, once) => {
      idle += dt;
      // Dokunulmadıkça kendi kendine kasılıp gevşer
      const own = !still.matches && (t - touched > 5000 || !touched), wave = idle % 4.2;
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

  $("trl").innerHTML = [1, 2, 3, 4, 5, 6, 7, 8, 9]
    .map((n) => `<i class="${n < 4 ? "done" : n === 4 ? "here" : ""}">${n}</i>`).join("");
}
