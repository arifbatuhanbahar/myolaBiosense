"use strict";
/* Ana sayfanın filmi: sürüklenen kol, ortez turu, cihaza iniş ve cihazın içi. Hepsi tek sahnede, aynı ışıkta.
   Kareler kaynak/dot/film.py ile render alınır. Sinyaller benzetimdir. */
{
  const { $, pad, clamp, still, Film, glide, Emg, ratio, whileSeen, PINK, carp, ters, yum } = Myola;
  const en = document.documentElement.lang === "en", yaz = (tr, eng) => (en ? eng : tr);
  const MIN = 45, MAX = 117, STEP = 3, SON = 24, RAD = Math.PI / 180;
  const tall = matchMedia("(max-aspect-ratio:9/10)");
  const dik = tall.matches ? "-dik" : "", [W, H] = tall.matches ? [1080, 1440] : [1920, 1080];

  /* Bükülen kol: 45° ile 117° arasında 3 derecede bir kare. Aradaki açılar ekran kartında bükülür. */
  const yollar = {}, yolu = (ek) => (yollar[ek] ||= fetch(`./img/film/kol${ek}/yol.json`).then((q) => q.json()));
  Myola.kolFilmi = async (canvas, ek = "") => {
    const { E, G, boy } = await yolu(ek);
    const ARM = `
      const mat2 G = mat2(${G.map((v) => v.toFixed(3)).join(",")});
      vec2 at(vec2 p, vec4 q[3]){
        vec2 E = vec2(${E.map((v) => v.toFixed(2)).join(",")}), S = vec2(${boy[0]}., ${boy[1]}.), d = inverse(G) * (p * S - E);
        float t = q[0].x, along = dot(d, vec2(sin(t), cos(t))), side = dot(d, vec2(cos(t), -sin(t)));
        float f = q[0].y * smoothstep(0., .06, along) * (1. - smoothstep(.045 + .15 * along, .075 + .15 * along, abs(side)));
        return (E + G * vec2(d.x*cos(f) + d.y*sin(f), d.y*cos(f) - d.x*sin(f))) / S;
      }`;
    const uni = new Float32Array(12);
    [canvas.width, canvas.height] = boy;
    const film = new Film(canvas, SON + 1, (i) => `./img/film/kol${ek}/${pad(i)}.webp`, ARM, (i, pos) => {
      uni[0] = (MIN + pos * STEP) * RAD; uni[1] = clamp((i - pos) * STEP, -3.2, 3.2) * RAD; return uni;
    }, 26);
    film.aci = (derece, hiz) => film.draw(clamp((derece - MIN) / STEP, 0, SON), hiz / STEP / 60);
    return film;
  };

  const bolum = $("ust"), sahne = $("sahneGiris"), kadraj = $("kadraj"), view = $("kol"), perde = $("film"), range = $("kolAci"), iz = $("iz");
  const yazi = $("gYazi"), alt = $("gAlt"), rings = sahne.querySelectorAll(".atim i"), atim = sahne.querySelector(".atim");
  const beats = [...sahne.querySelectorAll(".beat")].map((el) => ({ el, ic: el.firstElementChild, t: +el.dataset.t }));

  /* Zaman çizelgesi. Birim: --adim (ekran yüksekliğinin yüzdesi). Her satır [an, kare]; arada kamera yazılarda yavaşlar.
     Aynı kareyle biten ve başlayan setler arasındaki tek karelik adım uzun bir erime olur. */
  const SET = [["ortez", 144], ["inis", 56], ["ic", 176]], O = 0, I = 144, C = 200, N = 376;
  const ic = (k) => C + (175 * k) / 6;
  const CIZELGE = [[0.8, O], [1.15, O], [2, 35.75], [3, 71.5], [4, 107.25], [4.9, I - 1], [5.2, I - 1], [5.75, I], [6.7, C - 1], [7.05, C - 1], [7.6, C], [8.25, ic(1)], [9.2, ic(2)], [10.15, ic(3)], [11.1, ic(4)], [12.1, ic(5)], [13.1, ic(6)]];
  const kare = (t) => {
    if (t <= CIZELGE[0][0]) return 0;
    for (let i = 1; i < CIZELGE.length; i++) {
      const [a, p] = CIZELGE[i - 1], [b, q] = CIZELGE[i];
      if (t < b) { const f = (t - a) / (b - a); return p + (q - p) * (f + 0.7 * (f * f * (3 - 2 * f) - f)); }
    }
    return N - 1;
  };

  const joint = { x: 78, v: 0 }, kam = { x: 0, v: 0 }, kas = new Emg(11);
  let kol = null, film = null, E = null, G = null, D = null, goal = 78, drag = null, touched = -1e9, faz = 0, effort = 0, S = {}, solma = 1, durak = 0, acil = 0, onceT = 0, sakin = 0;

  // Ölçüler yalnızca boyut değişince okunur
  let M = null, eski = "";
  const olc = () => {
    const c = getComputedStyle(bolum), sag = Math.max(...beats.map((b) => b.ic.offsetLeft + b.ic.offsetWidth));
    M = { w: sahne.clientWidth, h: sahne.clientHeight, dar: tall.matches, yazi: yazi.offsetTop, sag, ust: bolum.offsetTop, adim: (parseFloat(c.getPropertyValue("--adim")) * sahne.offsetHeight) / 100 }; eski = "";
  };
  function yer(t) {
    if (!M) olc();
    const { w, h, dar } = M, hh = dar ? h * 0.62 : h, k = Math.max(w / W, hh / H);
    // dar pencerede görüntü sağa kayar, yazı konunun üstüne gelmez
    const pay = dar ? 0 : clamp(M.sag + w * 0.025 - (w - W * k + 0.36 * W * k), 0, w * 0.24);
    const x = dar ? (w - W * k) / 2 : w - W * k + pay, y = dar ? 0 : (h - H * k) * 0.4, [dx, dy] = D || [0.55 * W, 0.37 * H];
    S = { w, h, k, x, y, dar, cx: x + dx * k, cy: y + dy * k };
    const yeni = `${k}|${x}|${y}`;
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
    const kisa = !S.dar && S.x + 0.42 * W * S.k < 270;   // kolun arkasında kalmasın
    g.fillStyle = PINK; g.fillText(kisa ? yaz("Kas sinyali", "Muscle") : yaz("Kas sinyali, anında", "Muscle signal, at once"), pay, y0 - a * 1.05 - fs * 0.6);
    g.fillStyle = "#b9c8ff"; g.fillText(kisa ? yaz("Ter laktatı", "Lactate") : yaz("Ter laktatı, sonradan", "Sweat lactate, later"), pay, y1 - b - fs * 0.4);
    g.globalAlpha = 1;
  }

  /* Kaydırma */
  const an = () => { if (!M) olc(); return Math.max(0, (scrollY - M.ust) / M.adim); };
  const SONAN = 13.5, duraklar = [0, ...beats.map((b) => b.t)];
  const st = (e, k, v) => { if (e.style[k] !== v) e.style[k] = v; };
  function sahnele(t, dt) {
    yer(t);
    const y = 1 - yum(0.05, 0.42, t), cik = 1 - yum(SONAN, SONAN + 0.75, t);
    st(yazi, "opacity", y.toFixed(3)); st(yazi, "transform", still.matches ? "" : `translate3d(0,${(-(1 - y) * 60).toFixed(1)}px,0)`);
    st(yazi, "visibility", y > 0.01 ? "visible" : "hidden"); st(alt, "opacity", y.toFixed(3)); st(alt, "visibility", y > 0.01 ? "visible" : "hidden");
    beats.forEach((b, i) => {
      const d = t - b.t, son = i === beats.length - 1, o = Math.max(0, 1.08 * (1 - yum(0.2, 0.48, son && d > 0 ? 0 : Math.abs(d))) - 0.08) * (son ? cik : 1);
      st(b.ic, "opacity", o.toFixed(3)); st(b.ic, "transform", still.matches || !o ? "" : `translate3d(0,${(-clamp(d, -1, 1) * 80).toFixed(1)}px,0)`);
      b.ic.classList.toggle("acik", o > 0.5);
    });
    // kol ile filmin ilk karesi aynı duruştur: ortez kolun üstünde belirir
    const a = film ? yum(0.45, 0.95, t) * yum(3, 0.6, Math.abs(joint.x - 78)) : 0;
    // kaydırma durunca yarım kalan erime tamamlanır: ekranda üst üste binmiş iki görüntü beklemez
    const duruyor = dt && !still.matches && Math.abs(t - onceT) < 0.0012; onceT = t; sakin = duruyor ? sakin + dt : 0;
    const otur = sakin > 0.12, hedef = otur ? (a < 0.25 ? 0 : 1) : a;
    acil = dt ? acil + clamp(hedef - acil, -dt * 4, dt * 4) : a;
    if (kol && acil < 1 && kol.aci(joint.x, joint.v)) sahne.classList.add("hazir");
    let oldu = false;
    if (film && t > 0.1) {
      const p = kare(t);
      if (still.matches) {
        const uzak = Math.abs(p - kam.x) > 0.5; solma = dt ? clamp(solma + (uzak ? -dt : dt) / 0.25, 0, 1) : 1;
        if (uzak && (!solma || !dt)) kam.x = p;
      } else if (Math.abs(p - kam.x) > 60) { kam.x = p; kam.v = 0; } else glide(kam, otur ? Math.round(p) : p, dt, otur ? 7 : 11);
      oldu = film.draw(clamp(kam.x, 0, N - 1), kam.v / 60);
    }
    st(perde, "opacity", (oldu ? acil * solma : 0).toFixed(3));
    st(view, "opacity", (oldu && acil >= 1 ? 0 : 1).toString());
    st(kadraj, "opacity", cik.toFixed(3));
    izler(y); st(atim, "opacity", y.toFixed(3));
  }
  Myola.durakY = (el) => { const b = beats.find((q) => q.el === el); if (!b) return null; olc(); return M.ust + b.t * M.adim; };
  beats.forEach((b) => b.el.addEventListener("focusin", () => { if (Math.abs(an() - b.t) > 0.35) (Myola.git || scrollTo)(Myola.durakY(b.el), true); }));

  const kur = async () => {
    try {
      ({ E, G, D } = await yolu(dik));
      kol = await Myola.kolFilmi(view, dik);
      await kol.load(11, [15, 7, 19, 3, 23, 0]);
      const P = await Promise.all(SET.map(([ad]) => fetch(`./img/film/${ad}${dik}/yol.json`).then((q) => q.json())));
      const BIR = [1, 0, 0, 0, 1, 0, 0, 0, 1], Z = [];   // Z[i]: i. kareden sonrakine izdüşüm
      P.forEach((L, i) => { if (i) Z.push(BIR); for (const h of L) Z.push([...h, 1]); });
      const T = Z.map(ters), ad = []; for (const [s, n] of SET) for (let i = 0; i < n; i++) ad.push(`${s}${dik}/${pad(i)}`);
      const params = (i, pos) => {
        const j = Math.min(N - 2, Math.floor(pos)), f = pos - j; let m = ters(BIR.map((v, q) => v + (Z[j][q] - v) * f));
        for (let q = j; q < i; q++) m = carp(Z[q], m);
        for (let q = j - 1; q >= i; q--) m = carp(T[q], m);
        return new Float32Array([m[0], m[3], m[6], 0, m[1], m[4], m[7], 0, m[2], m[5], m[8], 0]);
      };
      [perde.width, perde.height] = [W, H];
      const f = new Film(perde, N, (i) => `./img/film/${ad[i]}.webp`, "vec2 at(vec2 p, vec4 q[3]){ vec3 r = mat3(q[0].xyz, q[1].xyz, q[2].xyz) * vec3(p, 1.); return r.xy / r.z; }", params, 24);
      f.load(0, [I - 1, I, C - 1, C, N - 1], 80); film = f; ciz();
    } catch { /* kareler gelmezse durağan görsel kalır */ }
  };

  /* Ön kolu tutma */
  const pointer = (e) => {
    const x = (e.clientX - S.x) / S.k - E[0], y = (e.clientY - sahne.getBoundingClientRect().top - S.y) / S.k - E[1];
    const k = G[0] * G[3] - G[1] * G[2], dx = (G[3] * x - G[2] * y) / k, dy = (-G[1] * x + G[0] * y) / k;
    return [Math.atan2(dx, dy) / RAD, Math.hypot(x, y)];
  };
  const ustunde = (e) => { if (!E || an() > 0.12) return null; const [a, r] = pointer(e); return r > 90 && Math.abs(a - joint.x) < 20 ? a : null; };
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
  let surdur = () => {};
  function dur() { if (still.matches) surdur(1500); }
  const hedefAn = () => { const t = an(); return still.matches ? (t > SONAN ? t : duraklar.reduce((a, b) => (Math.abs(b - t) < Math.abs(a - t) ? b : a))) : t; };
  function ciz() { if (still.matches) surdur(900); }

  yer(0);
  surdur = whileSeen(sahne, (dt, t, once) => {
    if (!sutun) { yer(0); for (let s = 0; s < 32; s++) { effort = s % 12 < 6 ? 0.55 : 0.06; push(500); } }
    const p = hedefAn();
    if (once) { durak = p; sahnele(p, 0); return; }
    if (p > 0.1) { goal = 78; if (drag !== null) { drag = null; sahne.classList.remove("tutuyor"); } }
    else if (drag === null && !still.matches && t - touched > 3500) {   // kimse tutmuyorsa kol kendi çalışır
      faz += dt;
      const w = faz % 7.6;
      goal = w < 4.2 ? 92 - 21 * Math.cos((w / 2.1) * Math.PI * 2) : 71;
    }
    glide(joint, goal, dt, drag !== null ? 24 : p > 0.1 ? 13 : 5.5);
    if (document.activeElement !== range) range.value = joint.x;
    effort = clamp(0.04 + 0.1 * Math.sin(joint.x * RAD) + Math.max(0, joint.v) / 90 + Math.max(0, -joint.v) / 240 + (drag !== null ? 0.08 : 0), 0, 1);
    if (p < 0.6) push(Math.round(dt * 1000));
    // yazılar ve kamera aynı yumuşatılmış zamanı izler
    if (still.matches || Math.abs(p - durak) > 2.5) durak = p; else durak += (p - durak) * (1 - Math.exp(-dt * 12));
    sahnele(durak, dt);
    rings.forEach((e, i) => {
      const f = (t / 1100 + i / rings.length) % 1;
      e.style.transform = `translate(-50%,-50%) scale(${(0.7 + f * (0.9 + kas.amp)).toFixed(3)})`;
      e.style.opacity = ((1 - f) * clamp(kas.amp * 1.6, 0.05, 0.9)).toFixed(3);
    });
  });
  addEventListener("scroll", ciz, { passive: true });
  addEventListener("resize", () => { M = null; ciz(); });
  document.fonts.ready.then(() => { M = null; });
  tall.addEventListener("change", () => location.reload());
  kur();
}
