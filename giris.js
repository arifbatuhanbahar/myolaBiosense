"use strict";
/* Giriş sahnesi: karanlık stüdyoda sürüklenen kol, kaydırınca kamera Myola Dot'a iner.
   Kareler kaynak/dot/kol.py (gece ve dal setleri) ile render alınır. Sinyaller benzetimdir. */
{
  const { $, pad, clamp, still, Film, glide, Emg, ratio, whileSeen, PINK } = Myola;
  const en = document.documentElement.lang === "en", yaz = (tr, eng) => (en ? eng : tr);
  const MIN = 45, MAX = 117, STEP = 3, SON = 24, RAD = Math.PI / 180, W = 1920, H = 1080;
  const tall = matchMedia("(max-aspect-ratio:9/10)");
  const boy = tall.matches || Myola.lite ? "k" : "";

  /* Bükülen kol: 45° ile 117° arasında 3 derecede bir kare. Aradaki açılar ekran kartında bükülür. */
  let yol = null;
  const yolu = () => (yol ||= fetch("./img/gece/yol.json").then((q) => q.json()));
  Myola.kolFilmi = async (canvas) => {
    const { E, G } = await yolu();
    const ARM = `
      const mat2 G = mat2(${G.map((v) => v.toFixed(3)).join(",")});
      vec2 at(vec2 p, vec4 q[3]){
        vec2 E = vec2(${E.map((v) => v.toFixed(2)).join(",")}), S = vec2(${W}., ${H}.), d = inverse(G) * (p * S - E);
        float t = q[0].x, along = dot(d, vec2(sin(t), cos(t))), side = dot(d, vec2(cos(t), -sin(t)));
        float f = q[0].y * smoothstep(0., .06, along) * (1. - smoothstep(.045 + .15 * along, .075 + .15 * along, abs(side)));
        return (E + G * vec2(d.x*cos(f) + d.y*sin(f), d.y*cos(f) - d.x*sin(f))) / S;
      }`;
    const uni = new Float32Array(12);
    const film = new Film(canvas, SON + 1, (i) => `./img/gece${boy}/${pad(i)}.webp`, ARM, (i, pos) => {
      uni[0] = (MIN + pos * STEP) * RAD; uni[1] = clamp((i - pos) * STEP, -3.2, 3.2) * RAD; return uni;
    }, 26);
    film.aci = (derece, hiz) => film.draw(clamp((derece - MIN) / STEP, 0, SON), hiz / STEP / 60);
    return film;
  };

  const bolum = $("ust"), sahne = $("sahneGiris"), kadraj = $("kadraj"), view = $("kol"), dal = $("dal"), range = $("kolAci"), iz = $("iz");
  const yazi = $("gYazi"), yakin = $("gYakin"), alt = $("gAlt"), nokta = $("nokta"), rings = sahne.querySelectorAll(".atim i"), atim = sahne.querySelector(".atim");
  const joint = { x: 78, v: 0 }, kam = { x: 0, v: 0 }, kas = new Emg(11);
  let kol = null, inis = null, E = null, G = null, plan = null, goal = 78, drag = null, touched = -1e9, faz = 0, effort = 0, S = {};

  /* Yerleşim: geniş ekranda görüntü sahneyi kaplar ve sağa yaslanır, telefonda üstte durur ve cihazı izler */
  const cihaz = (x) => {   // cihazın karedeki yeri
    if (!plan) return [939, 398];
    const p = clamp(x, 0, 1) * (plan.length - 1), i = Math.min(plan.length - 2, Math.floor(p)), f = p - i, a = plan[i], b = plan[i + 1];
    return [(a[2] + (b[2] - a[2]) * f) * W, (a[5] + (b[5] - a[5]) * f) * H];
  };
  // Ölçüler yalnızca boyut değişince okunur; her karede okumak tarayıcıyı yeniden yerleşime zorlar
  let M = null, eski = "";
  const olc = () => { M = { w: sahne.clientWidth, h: sahne.clientHeight, dar: tall.matches, yazi: yazi.offsetTop, sag: yakin.offsetLeft + yakin.offsetWidth, boy: bolum.offsetHeight - sahne.offsetHeight, ust: bolum.offsetTop }; eski = ""; };
  function yer() {
    if (!M) olc();
    const { w, h, dar } = M, [dx, dy] = cihaz(kam.x);
    const k = dar ? (h * 0.6) / H : Math.max(w / W, h / H);
    // yakın planda yazıya yer: dar pencerede görüntü sağa kayar
    const pay = dar ? 0 : clamp(M.sag + w * 0.03 - (w - W * k + 0.4 * W * k), 0, w * 0.2) * clamp(kam.x, 0, 1) ** 2;
    const x = dar ? clamp(w * (0.36 + 0.14 * kam.x) - dx * k, w - W * k, 0) : w - W * k + pay, y = dar ? 0 : (h - H * k) * 0.35;
    S = { w, h, k, x, y, dar, cx: x + dx * k, cy: y + dy * k };
    const yeni = `${k}|${x}|${y}|${S.cx}`;
    if (yeni === eski) return;
    eski = yeni;
    Object.assign(kadraj.style, { width: `${W * k}px`, height: `${H * k}px`, transform: `translate3d(${x}px,${y}px,0)` });
    atim.style.transform = `translate3d(${S.cx}px,${S.cy}px,0)`;
  }

  /* Sinyal izleri cihazdan çıkar ve gövdenin arkasından sola akar */
  const SPAN = 9, LAG = 2.4;
  let lo = [], hi = [], ter = [], acc = [1e9, -1e9], n = 0, yuk = 0, sutun = 0;
  function push(count) {
    const need = Math.ceil((S.dar ? S.w : S.cx) / 1.5) + 2, per = (SPAN * 1000) / need, room = need + Math.ceil((LAG / SPAN) * need);
    for (let i = 0; i < count; i++) {
      kas.effort = effort; kas.step();
      if (kas.clean < acc[0]) acc[0] = kas.clean;
      if (kas.clean > acc[1]) acc[1] = kas.clean;
      yuk += (Math.pow(kas.amp, 1.2) - yuk) / (kas.amp > yuk ? 1200 : 1400);
      if (++n >= per) { n -= per; lo.push(acc[0]); hi.push(acc[1]); ter.push(yuk); acc = [1e9, -1e9]; }
    }
    while (lo.length > need) { lo.shift(); hi.shift(); }
    while (ter.length > room) ter.shift();
    sutun = need;
  }
  function izler(sol) {
    const r = Math.min(ratio(), 1.5), w = Math.round(S.w * r), h = Math.round(S.h * r), g = iz.getContext("2d");
    if (iz.width !== w || iz.height !== h) { iz.width = w; iz.height = h; }
    g.clearRect(0, 0, w, h);
    if (sol < 0.01) return;
    g.globalAlpha = sol;
    // geniş ekranda izler, üst menüyle başlık arasındaki boşluğa sığar
    const bas = 74, yuk0 = M.yazi - 14 - bas, uc = (S.dar ? S.w : S.cx) * r;
    const y0 = (S.dar ? S.h * 0.47 : bas + yuk0 * 0.4) * r, a = (S.dar ? 0.05 * S.h : Math.min(yuk0 * 0.27, S.h * 0.12)) * r, y1 = (S.dar ? S.h * 0.585 : bas + yuk0 * 0.97) * r, b = (S.dar ? 0.05 * S.h : yuk0 * 0.17) * r;
    const off = (n / ((SPAN * 1000) / sutun)) * 1.5 * r, x = (i, len) => uc - (len - 1 - i) * 1.5 * r - off;
    const gec = (renk) => { const q = g.createLinearGradient(0, 0, uc, 0); q.addColorStop(0, renk + "00"); q.addColorStop(0.28, renk); return q; };
    const dalga = (kat, kalin) => {
      g.beginPath();
      for (let i = 0; i < hi.length; i++) g.lineTo(x(i, hi.length), y0 - Math.min(1.25, hi[i]) * a * kat - kalin * r);
      for (let i = lo.length - 1; i >= 0; i--) g.lineTo(x(i, lo.length), y0 - Math.max(-1.25, lo[i]) * a * kat + kalin * r);
      g.fill();
    };
    g.fillStyle = gec("#f5738a"); g.globalAlpha = sol * 0.16; dalga(1.12, 9); g.globalAlpha = sol * 0.22; dalga(1.04, 4);
    g.fillStyle = gec(PINK); g.globalAlpha = sol; dalga(1, 0.7);
    const len = ter.length - Math.round((LAG / SPAN) * sutun);
    g.beginPath();
    for (let i = 0; i < len; i++) g.lineTo(x(i, len), y1 - Math.min(1, ter[i] * 2.1) * b);
    g.lineJoin = "round"; g.strokeStyle = gec("#5b82ff");
    g.globalAlpha = sol * 0.25; g.lineWidth = 12 * r; g.stroke(); g.globalAlpha = sol; g.lineWidth = 2.6 * r; g.strokeStyle = gec("#9db3ff"); g.stroke();
    const fs = clamp(S.w / 90, 14, 17) * r, pay = Math.max(16, S.w * 0.04) * r;
    g.font = `600 ${fs}px "Schibsted Grotesk", system-ui, sans-serif`; g.textBaseline = "middle";
    const kisa = !S.dar && S.x + 0.37 * W * S.k < 270;   // kolun arkasında kalmasın
    g.fillStyle = PINK; g.fillText(kisa ? yaz("Kas sinyali", "Muscle") : yaz("Kas sinyali, anında", "Muscle signal, at once"), pay, y0 - a * 1.05 - fs * 0.6);
    g.fillStyle = "#b9c8ff"; g.fillText(kisa ? yaz("Ter laktatı", "Lactate") : yaz("Ter laktatı, sonradan", "Sweat lactate, later"), pay, y1 - b - fs * 0.4);
    g.globalAlpha = 1;
  }

  /* Kaydırma: 0 geniş plan, 1 yakın plan; en sonda modülün pembe noktası büyüyüp sonraki sahneye açılır */
  const yumusak = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const ilerleme = () => { if (!M) olc(); const v = clamp((scrollY - M.ust) / M.boy, 0, 1); return still.matches ? (v < 0.26 ? 0 : v < 0.7 ? 0.6 : Math.max(v, 0.88)) : v; };
  let kalan = 0;
  function sahnele(p, dt) {
    const v = clamp((p - 0.04) / 0.44, 0, 1);
    if (still.matches) { kam.x = v; kam.v = 0; } else glide(kam, v, dt, 9);
    yer();
    const y = 1 - yumusak(0.015, 0.14, p), z = yumusak(0.38, 0.5, p) * (1 - yumusak(0.69, 0.78, p));
    yazi.style.opacity = y; yazi.style.transform = `translate3d(0,${(-(1 - y) * 60).toFixed(1)}px,0)`; yazi.style.visibility = alt.style.visibility = y > 0.01 ? "visible" : "hidden"; alt.style.opacity = y;
    yakin.style.opacity = z; yakin.style.transform = `translate3d(0,${((1 - z) * 50).toFixed(1)}px,0)`; yakin.style.visibility = z > 0.01 ? "visible" : "hidden";
    // geniş planda kol, kamera inince ikinci film
    const iner = p > 0.03;
    if (kol && (!iner || !inis || !kalan) && kol.aci(joint.x, joint.v)) sahne.classList.add("hazir");
    if (inis && iner && Math.abs(joint.x - 78) < 0.7) kalan = inis.draw(kam.x * (plan.length - 1), (kam.v * (plan.length - 1)) / 60) ? 1 : 0; else kalan = 0;
    dal.style.visibility = kalan ? "visible" : "hidden"; view.style.visibility = kalan ? "hidden" : "visible";
    // modülün üstündeki pembe nokta
    const o = yumusak(0.68, 0.875, p);
    nokta.style.visibility = o > 0 ? "visible" : "hidden";
    if (o > 0 && plan) {
      const m = plan[plan.length - 1], X = NOKTA[0], Y = NOKTA[1], q = m[6] * X + m[7] * Y + 1, nx = S.x + ((m[0] * X + m[1] * Y + m[2]) / q) * W * S.k, ny = S.y + ((m[3] * X + m[4] * Y + m[5]) / q) * H * S.k;
      const son = Math.hypot(Math.max(nx, S.w - nx), Math.max(ny, S.h - ny)) * 3.5, ilk = 26 * S.k * 2;
      nokta.style.transform = `translate3d(${nx}px,${ny}px,0) scale(${((ilk + (son - ilk) * o ** 2.6) / 100).toFixed(4)})`;
    }
    izler(y * (1 - kam.x));
    atim.style.opacity = y;
  }
  const NOKTA = [0.0201, 0.0097];   // cihaz düzleminde metre

  const kur = async () => {
    try {
      ({ E, G } = await yolu());
      kol = await Myola.kolFilmi(view);
      kol.onready = () => { if (still.matches) sahnele(ilerleme(), 0); };
      kol.load(11, [15, 7, 19, 3, 23, 0]).then(async () => {
        plan = await fetch("./img/dal/yol.json").then((q) => q.json());
        const T = plan.map((h) => [...h, 1]), carp = Myola.carp, ters = Myola.ters;
        const ara = (p) => { const i = Math.min(T.length - 2, Math.floor(p)), f = p - i; return T[i].map((v, q) => v + (T[i + 1][q] - v) * f); };
        const params = (i, pos) => { const m = carp(T[i], ters(ara(pos))); return new Float32Array([m[0], m[3], m[6], 0, m[1], m[4], m[7], 0, m[2], m[5], m[8], 0]); };
        inis = new Film(dal, T.length, (i) => `./img/dal${boy}/${pad(i)}.webp`, "vec2 at(vec2 p, vec4 q[3]){ vec3 r = mat3(q[0].xyz, q[1].xyz, q[2].xyz) * vec3(p, 1.); return r.xy / r.z; }", params, 24);
        inis.onready = () => { if (still.matches) sahnele(ilerleme(), 0); };
        inis.load(0, [8, 16, 24, 32, 40, 47]);
      });
    } catch { /* kareler gelmezse durağan görsel kalır */ }
  };

  /* Ön kolu tutma */
  const pointer = (e) => {
    const x = (e.clientX - S.x) / S.k - E[0], y = (e.clientY - sahne.getBoundingClientRect().top - S.y) / S.k - E[1];
    const k = G[0] * G[3] - G[1] * G[2], dx = (G[3] * x - G[2] * y) / k, dy = (-G[1] * x + G[0] * y) / k;
    return [Math.atan2(dx, dy) / RAD, Math.hypot(x, y)];
  };
  const ustunde = (e) => { if (!E || ilerleme() > 0.05) return null; const [a, r] = pointer(e); return r > 90 && Math.abs(a - joint.x) < 20 ? a : null; };
  const mine = () => { touched = performance.now(); };
  view.addEventListener("pointerdown", (e) => {
    const a = ustunde(e);
    if (a === null) return;
    drag = a - joint.x; goal = joint.x; mine();
    view.setPointerCapture(e.pointerId); sahne.classList.add("tutuyor");
  });
  view.addEventListener("pointermove", (e) => {
    if (drag === null) { view.style.cursor = ustunde(e) === null ? "" : "grab"; return; }
    goal = clamp(pointer(e)[0] - drag, MIN, MAX); mine(); dur();
  });
  view.addEventListener("touchmove", (e) => { if (drag !== null) e.preventDefault(); }, { passive: false });
  for (const q of ["pointerup", "pointercancel"]) view.addEventListener(q, () => { drag = null; sahne.classList.remove("tutuyor"); });
  range.addEventListener("input", () => { goal = +range.value; mine(); dur(); });
  function dur() { if (still.matches) { joint.x = goal; joint.v = 0; sahnele(ilerleme(), 0); } }
  addEventListener("scroll", () => { if (still.matches) { if (ilerleme() > 0) joint.x = goal = 78; sahnele(ilerleme(), 0); } }, { passive: true });

  yer();
  whileSeen(sahne, (dt, t, once) => {
    if (!sutun) { yer(); for (let s = 0; s < 32; s++) { effort = s % 12 < 6 ? 0.55 : 0.06; push(500); } }
    if (once) { sahnele(ilerleme(), 0); return; }
    const p = ilerleme();
    if (p > 0.03) { goal = 78; if (drag !== null) { drag = null; sahne.classList.remove("tutuyor"); } }
    else if (drag === null && t - touched > 3500) {   // kimse tutmuyorsa kol kendi çalışır
      faz += dt;
      const w = faz % 7.6;
      goal = w < 4.2 ? 92 - 21 * Math.cos((w / 2.1) * Math.PI * 2) : 71;
    }
    glide(joint, goal, dt, drag !== null ? 24 : p > 0.03 ? 13 : 5.5);
    if (document.activeElement !== range) range.value = joint.x;
    effort = clamp(0.04 + 0.1 * Math.sin(joint.x * RAD) + Math.max(0, joint.v) / 90 + Math.max(0, -joint.v) / 240 + (drag !== null ? 0.08 : 0), 0, 1);
    push(Math.round(dt * 1000));
    sahnele(p, dt);
    rings.forEach((e, i) => {
      const f = (t / 1100 + i / rings.length) % 1;
      e.style.transform = `translate(-50%,-50%) scale(${(0.7 + f * (0.9 + kas.amp)).toFixed(3)})`;
      e.style.opacity = ((1 - f) * clamp(kas.amp * 1.6, 0.05, 0.9)).toFixed(3);
    });
  });
  addEventListener("resize", () => { M = null; if (still.matches) sahnele(ilerleme(), 0); });
  document.fonts.ready.then(() => { M = null; });
  kur();
}
