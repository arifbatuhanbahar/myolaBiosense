"use strict";
/* Sayfanın akışı: yumuşak kaydırma, sabit sahnelerin eriyerek geçişi, zemin renginin karışması,
   içeriğin yavaşça belirmesi. Hareketi azaltılmış ekranda kayma ve yaklaşma olmaz, yalnızca saydamlık değişir. */
{
  const { clamp, still, glide } = Myola;
  const yum = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  Myola.yum = yum;

  /* Fare tekerleği basamak basamak değil, akarak kaydırır. Dokunmatik ekran kendi kaydırmasını kullanır. */
  const lenis = window.Lenis && !still.matches ? new Lenis({ autoRaf: true, lerp: 0.095, wheelMultiplier: 0.95 }) : null;
  Myola.lenis = lenis;
  const git = (y, hemen) => { if (lenis) lenis.scrollTo(y, { immediate: hemen, force: true, lerp: 0.075 }); else scrollTo({ top: y, behavior: "instant" }); };

  const ust = (e) => { let y = 0; for (; e; e = e.offsetParent) y += e.offsetTop; return y; };   // dönüşümlerden etkilenmeyen konum

  /* Sabit sahneler: yazılar aynı yerde birbirine erir, kamera her yazıda yavaşlar */
  const sahneler = [...document.querySelectorAll(".tour")].map((el) => {
    const stage = el.querySelector(".stage"), beats = [...el.querySelectorAll(".beat")], s = { el, stage, beats, n: beats.length, alfa: 1 };
    s.olc = () => {
      const c = getComputedStyle(el), v = stage.offsetHeight / 100, oku = (k) => (parseFloat(c.getPropertyValue(k)) || 0) * v;
      s.ust = ust(el); s.gir = oku("--gir"); s.cik = oku("--cik"); s.bas = s.gir + oku("--bek"); s.son = el.offsetHeight - stage.offsetHeight - s.cik - oku("--bek");
    };
    s.durak = (i) => s.ust + s.bas + ((s.son - s.bas) * i) / (s.n - 1);
    s.ham = (y) => clamp((y - s.ust - s.bas) / (s.son - s.bas), 0, 1) * (s.n - 1);
    // kameranın konumu: durakta oyalanır, arada akar
    s.konum = (y = scrollY) => { const p = s.ham(y); if (still.matches) return Math.round(p); const i = Math.min(s.n - 2, Math.floor(p)), f = p - i; return i + f + 0.72 * (f * f * (3 - 2 * f) - f); };
    s.gorunur = (y) => (s.gir ? yum(0, s.gir, y - s.ust) : 1) * (s.cik ? 1 - yum(0, s.cik * 0.9, y - s.ust - s.son - (s.bas - s.gir)) : 1);
    s.ciz = (y) => {
      const a = (s.alfa = s.gorunur(y)), p = s.ham(y);
      yaz(stage, "opacity", a.toFixed(3));
      stage.classList.toggle("acik", a > 0.5);
      beats.forEach((b, i) => {
        const d = p - i, o = 1 - yum(0.24, 0.49, Math.abs(d)), ic = b.firstElementChild;
        yaz(ic, "opacity", o.toFixed(3));
        yaz(ic, "transform", still.matches || !o ? "" : `translate3d(0,${(-d * 90).toFixed(1)}px,0)`);
        ic.classList.toggle("acik", o > 0.5);
      });
    };
    // klavyeyle gelinen bağlantının yazısı ekrana gelir
    beats.forEach((b, i) => b.addEventListener("focusin", () => { if (Math.abs(s.ham(scrollY) - i) > 0.3) git(s.durak(i), true); }));
    return s;
  });
  Myola.sahne = (el) => sahneler.find((s) => s.el === el);

  /* Akan bölümler: içerik ekrana girerken belirir, zemin rengi iki bölüm arasında karışır */
  const zemin = document.querySelector(".zemin"), bolumler = [];
  if (zemin) for (const el of document.querySelectorAll("main>section[data-zemin]")) {
    const parca = [...el.querySelectorAll("h2,.intro,.uclu>div,.ikili,.kumanda,.note,.yol>div>h3,.yol>div>ul,.yol figure,.yol li,.limits,.kisiler>div,.contact>div>p,form")];
    bolumler.push({ el, renk: +el.dataset.zemin, ic: el.querySelector(".wrap") || el, parca });
  }
  const eski = new WeakMap();
  const yaz = (e, k, v) => { let m = eski.get(e); if (!m) eski.set(e, (m = {})); if (m[k] !== v) { m[k] = v; e.style[k] = v; } };
  let vh = innerHeight, enson = 0;
  function olc() {
    vh = innerHeight; enson = document.documentElement.scrollHeight - vh;
    for (const s of sahneler) s.olc();
    for (const b of bolumler) { b.ust = ust(b.el); b.boy = b.el.offsetHeight; b.yer = b.parca.map((e) => ust(e)); }
  }
  function akan(y) {
    bolumler.forEach((b, i) => {
      const once = bolumler[i - 1], sonra = bolumler[i + 1];
      // bölüm sınırı ekranın ortasından geçerken renk değişir
      const giris = once && once.renk !== b.renk ? yum(0.8 * vh, 0.36 * vh, b.ust - y) : 1;
      const cikis = sonra && sonra.renk !== b.renk ? 1 - yum(0.8 * vh, 0.36 * vh, sonra.ust - y) : 1;
      if (b.ust - y > vh * 1.1 || b.ust + b.boy < y - 0.1 * vh) return;
      yaz(b.ic, "opacity", Math.min(yum(0.35, 1, giris), yum(0.35, 1, cikis)).toFixed(3));
      b.parca.forEach((e, j) => {
        const o = enson - y < 2 ? 1 : yum(0.99 * vh, 0.82 * vh, b.yer[j] - y);
        yaz(e, "opacity", o === 1 ? "" : o.toFixed(3));
        yaz(e, "transform", o === 1 || still.matches ? "" : `translate3d(0,${((1 - o) * 44).toFixed(1)}px,0)`);
      });
    });
    if (!zemin) return;
    let renk = bolumler[0].renk;   // sırayla her sınırda bir renkten ötekine
    for (let i = 1; i < bolumler.length; i++) renk += (bolumler[i].renk - renk) * yum(0.8 * vh, 0.36 * vh, bolumler[i].ust - y);
    yaz(zemin, "opacity", renk.toFixed(3));
  }

  const kay = { x: scrollY, v: 0 };
  let raf = 0, once = 0;
  const ciz = () => { for (const s of sahneler) s.ciz(kay.x); akan(kay.x); };
  function dongu(t) {
    const y = scrollY, dt = Math.min((t - once) / 1000, 0.05); once = t;
    if (Math.abs(y - kay.x) > 2.5 * vh) { kay.x = y; kay.v = 0; } else glide(kay, y, dt, 10);
    if (Math.abs(y - kay.x) < 0.3 && Math.abs(kay.v) < 4) { kay.x = y; kay.v = 0; raf = 0; } else raf = requestAnimationFrame(dongu);
    ciz();
  }
  const uyan = () => { if (!raf) { once = performance.now(); raf = requestAnimationFrame(dongu); } };
  const yenile = () => { olc(); kay.x = scrollY; kay.v = 0; ciz(); };
  addEventListener("scroll", uyan, { passive: true });
  addEventListener("resize", yenile);
  new ResizeObserver(yenile).observe(document.body);
  document.fonts.ready.then(yenile);
  yenile();

  /* Sayfa içi bağlantılar: yakına akarak, uzağa kısa bir kararmayla gider. Aradaki sahneler hızla sarılmaz. */
  const perde = document.createElement("div");
  perde.className = "perde"; document.body.append(perde);
  const hedefi = (el) => { const s = Myola.sahne(el); return clamp(s ? s.durak(0) : el.id === "ust" ? 0 : ust(el.querySelector("h2") || el) - 0.14 * vh, 0, enson); };
  let gecis = 0;
  function gotur(el) {
    olc();
    const y = hedefi(el);
    if (Math.abs(y - scrollY) < 1.3 * vh && !still.matches) { git(y); return; }
    clearTimeout(gecis); perde.classList.add("kapali");
    gecis = setTimeout(() => { olc(); git(hedefi(el), true); yenile(); gecis = setTimeout(() => perde.classList.remove("kapali"), 90); }, 340);
  }
  document.addEventListener("click", (e) => {
    const a = e.target.closest?.('a[href^="#"]');
    if (!a || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    const el = document.getElementById(a.hash.slice(1));
    if (!el || a.classList.contains("skip")) return;
    e.preventDefault();
    if (location.hash !== a.hash) history.pushState(null, "", a.hash);
    if (!el.hasAttribute("tabindex")) el.tabIndex = -1;
    el.focus({ preventScroll: true });
    gotur(el);
  });
  // Başka sayfadan #bölüm ile gelindiğinde doğru yere otur
  const ilk = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
  if (ilk) { const otur = () => { olc(); git(hedefi(ilk), true); yenile(); }; otur(); addEventListener("load", () => requestAnimationFrame(otur), { once: true }); }
  addEventListener("popstate", () => { const el = location.hash.length > 1 && document.getElementById(location.hash.slice(1)); if (el) gotur(el); });
}
