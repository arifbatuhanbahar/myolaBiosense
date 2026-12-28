"use strict";
{
  const { $, clamp, still, glide, Emg, ratio, fit, Sweep, whileSeen, PINK } = Myola;
  const RAD = Math.PI / 180, text = {};
  const say = (id, s) => { if (text[id] !== s) { text[id] = s; $(id).textContent = s; } };
  const ORTEZ = { f: "K", K: 1, c: 1, b: 1, D: 0, u: 1 };

  /* Giriş: ortez kolu hedef açıya götürür. Sürükleyince bütün model döner. */
  const joint = { x: 90, v: 0 }, muscle = new Emg(11);
  let goal = 90, geldi = false, once = 0, elle = false;
  const giris = Myola.vitrin($("vOrtez"), (p, z) => {
    const dt = clamp(z - once, 0, 0.05); once = z; geldi = true;
    if (!elle && !still.matches) { const h = [90, 62, 104, 78][Math.floor((z + 2.4) / 4) % 4]; if (h !== goal) $("target").value = goal = h; }   // dokunulana kadar hedef kendi kendine değişir
    if (still.matches) joint.x = goal; else glide(joint, goal, dt, 3.6);
    const g = Math.round(goal), n = Math.round(joint.x);
    say("rGoal", g + "°"); say("rNow", n + "°"); say("rErr", Math.abs(g - n) + "°");
    return { ...ORTEZ, th: clamp(joint.x, 45, 117), x: 80, y: 40, z: 24, az: -18 + 5 * Math.sin(z * 0.35), el: 8, en: 380, boy: 400 };
  }, { dongu: true });
  $("target").addEventListener("input", (e) => { elle = true; goal = +e.target.value; if (still.matches) say("rGoal", goal + "°"); giris.yenile(); });

  // Kol hareket ettikçe ve ağırlık taşıdıkça pazı kası çalışır
  const heroTrace = new Sweep($("heroEmg"), [{ key: "clean", y: 0.5, gain: 0.5, color: PINK }], 3);
  whileSeen($("heroEmg"), (dt, t, tek) => {
    muscle.effort = clamp(0.1 * Math.sin(joint.x * RAD) + (geldi ? Math.max(0, joint.v) / 50 + Math.max(0, -joint.v) / 130 : 0), 0, 1);
    heroTrace.push(muscle, tek ? 3000 : Math.round(dt * 1000));
  });

  /* Sabit kol ve hareket eden kol yan yana */
  const YAN = { x: 88, y: 88, z: 20, az: 14, el: 7, en: 330, boy: 290 };
  Myola.vitrin($("vSabit"), () => ({ ...ORTEZ, b: 0, th: 90, ...YAN }));
  Myola.vitrin($("vHareket"), (p, z) => ({ ...ORTEZ, th: 82 - 26 * Math.cos(z * 0.9), ...YAN }), { dongu: true });

  /* Çalışma şekli: yazı ilerledikçe kamera ilgili parçaya yaklaşır */
  Myola.anlati($("vTur"), document.querySelectorAll("#calisma .satirlar>div"), [
    { ...ORTEZ, th: 64, x: 30, y: 92, z: 4, az: 52, el: 8, en: 210, boy: 200 },
    { ...ORTEZ, th: 72, x: 14, y: 84, z: 58, az: -24, el: 9, en: 170, boy: 180 },
    { ...ORTEZ, th: 98, x: 62, y: 48, z: 40, az: 6, el: 5, en: 220, boy: 190 },
    { ...ORTEZ, th: 80, x: 80, y: 92, z: 24, az: -30, el: 10, en: 330, boy: 300 },
  ]);
  Myola.vitrin($("vDot"), (p, z) => ({ x: -4, y: 4, z: 0, az: -10 + p * 70 + 4 * Math.sin(z * 0.4), el: 32, en: 92, boy: 64 }), { dongu: true });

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
    press.addEventListener("pointerdown", (e) => { try { press.setPointerCapture(e.pointerId); } catch { /* yakalama yoksa pencere olayları yeter */ } hold(true); });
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
