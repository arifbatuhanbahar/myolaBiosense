"use strict";
/* Sayfanın akışı: yumuşak kaydırma, sabit sahnelerin eriyerek geçişi, içeriğin yavaşça belirmesi. Hareketi azaltılmış ekranda kayma ve yaklaşma olmaz, yalnızca saydamlık değişir. */
{
  const { clamp, still, glide } = Myola;
  const yum = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  Myola.yum = yum;

  /* Fare tekerleği basamak basamak değil, akarak kaydırır. Dokunmatik ekran kendi kaydırmasını kullanır. */
  let lenis;
  const kaydirma = () => {
    lenis?.destroy();
    Myola.lenis = lenis = window.Lenis && !still.matches ? new Lenis({ autoRaf: true, lerp: 0.095, wheelMultiplier: 0.95, virtualScroll: (v) => { if (v.event.type === "wheel" && !v.event.ctrlKey && Myola.hamle) v.deltaY = Myola.hamle(v.deltaY, lenis.targetScroll, v.event.timeStamp); } }) : null;
  };
  kaydirma(); still.addEventListener("change", kaydirma);
  const parmak = matchMedia("(pointer:coarse)");   // dokunmatikte yazılarda durulur (style.css), kaydırmayı tarayıcı yürütür
  const git = (y, hemen) => { if (lenis && parmak.matches && !hemen) scrollTo({ top: y, behavior: "smooth" }); else if (lenis) lenis.scrollTo(y, { immediate: hemen, force: true, lerp: 0.075 }); else scrollTo({ top: y, behavior: "instant" }); };
  Myola.git = git;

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

  /* Akan bölümler: içerik ekrana girerken belirir */
  const bolumler = [...document.querySelectorAll("main section[data-akan]")].map((el) => ({
    el, parca: [...el.querySelectorAll("h2,.intro,.zaman>div,.ikili,.kumanda,.note,.satirlar>div,.hazirlar>h3,.hazirlar li,.yol li,.limits,.kisiler>div,.lab,.chain li,.sub,.cols>div,.phases,.inj>div,.safe li,.trl,.steps>div,.oduller li,.act,.contact>div>p,form")],
  }));
  const eski = new WeakMap();
  const yaz = (e, k, v) => { let m = eski.get(e); if (!m) eski.set(e, (m = {})); if (m[k] !== v) { m[k] = v; e.style[k] = v; } };
  let vh = innerHeight, enson = 0;
  function olc() {
    vh = innerHeight; enson = document.documentElement.scrollHeight - vh;
    for (const s of sahneler) s.olc();
    for (const b of bolumler) { b.ust = ust(b.el); b.boy = b.el.offsetHeight; b.yer = b.parca.map((e) => ust(e)); }
  }
  function akan(y) {
    if (parmak.matches) return;   // telefonda kaydırmaya bağlı hareket yok, aşağıdaki tek seferlik yerleşme var
    for (const b of bolumler) {
      if (b.ust - y > vh * 1.1 || b.ust + b.boy < y - 0.1 * vh) continue;
      b.parca.forEach((e, j) => {
        const o = enson - y < 2 ? 1 : yum(0.99 * vh, 0.78 * vh, b.yer[j] - y);
        yaz(e, "opacity", o === 1 ? "" : o.toFixed(3));
        yaz(e, "transform", o === 1 || still.matches ? "" : `translate3d(0,${((1 - o) * 24).toFixed(1)}px,0)`);
      });
    }
  }

  /* Telefon: başlık ve görseller ekrana girince bir kez yerine oturur. Ekrandakine ve üstte kalana dokunulmaz, metin hep hazırdır. */
  let atla = 0;
  if (parmak.matches && !still.matches && Element.prototype.animate) {
    const gor = new IntersectionObserver((s) => {
      for (const e of s) {
        if (!e.isIntersecting && e.boundingClientRect.top > 0) continue;
        gor.unobserve(e.target);
        if (e.isIntersecting && !still.matches && performance.now() > atla && e.boundingClientRect.top > innerHeight * 0.6) e.target.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600, easing: "cubic-bezier(.22,1,.36,1)" });
      }
    });
    for (const b of bolumler) for (const e of b.el.querySelectorAll("h2,.ikili,.vitrin,.hazirlar,.zaman>div")) gor.observe(e);
  }

  /* Tek ana cümle: ekranda yükseldikçe sözcük sözcük aydınlanır */
  const cumle = document.querySelector(".cumle");
  if (cumle && !still.matches) {
    const soz = cumle.textContent.trim().split(/\s+/).map((k) => Object.assign(document.createElement("span"), { textContent: k }));
    cumle.replaceChildren(...soz.flatMap((e, i) => (i ? [" ", e] : [e])));
    let yanan = -1, bekle = 0;
    const isit = () => { bekle = 0; const r = cumle.getBoundingClientRect(), n = Math.round(clamp((innerHeight * 0.86 - r.top) / (innerHeight * 0.42 + r.height * 0.5), 0, 1) * soz.length); if (n !== yanan) { yanan = n; soz.forEach((e, i) => e.classList.toggle("yandi", i < n)); } };
    addEventListener("scroll", () => { bekle ||= requestAnimationFrame(isit); }, { passive: true }); isit();
  }

  const kay = { x: scrollY, v: 0 };
  let raf = 0, once = 0;
  const ciz = () => { for (const s of sahneler) s.ciz(kay.x); akan(kay.x); };
  function dongu(t) {
    const y = scrollY, dt = Math.min((t - once) / 1000, 0.05); once = t;
    if (still.matches || Math.abs(y - kay.x) > 2.5 * vh) { kay.x = y; kay.v = 0; } else glide(kay, y, dt, 10);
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
  const hedefi = (el) => { const s = Myola.sahne(el), d = Myola.durakY?.(el) ?? null; return clamp(d !== null ? d : s ? s.durak(0) : el.id === "ust" ? 0 : ust(el.querySelector("h2") || el) - 0.14 * vh, 0, enson); };
  let gecis = 0;
  still.addEventListener("change", () => { perde.classList.remove("kapali"); yenile(); });
  Myola.gotur = gotur;
  function gotur(el) {
    atla = performance.now() + 4000;   // menüyle gidilen yer hazır görünür
    olc();
    const y = hedefi(el);
    clearTimeout(gecis);
    if (still.matches) { git(y, true); yenile(); return; }
    if (Math.abs(y - scrollY) < 1.3 * vh) { perde.classList.remove("kapali"); git(y); return; }
    perde.classList.toggle("ak", !!el.closest(".aydin")); perde.classList.add("kapali");
    gecis = setTimeout(() => { olc(); git(hedefi(el), true); yenile(); gecis = setTimeout(() => perde.classList.remove("kapali"), 90); }, 340);
  }
  document.addEventListener("click", (e) => {
    const a = e.target.closest?.('a[href^="#"]');
    if (!a || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    const el = document.getElementById(a.hash.slice(1));
    if (!el || a.classList.contains("skip")) return;
    e.preventDefault();
    history.replaceState({ ...history.state, yer: scrollY }, "");   // geri tuşu buraya döner
    history.pushState({ bolum: el.id }, "", location.pathname + location.search);   // adreste #bölüm kalmaz: kopyalanan ya da yenilenen sayfa ortadan başlamasın
    if (!el.hasAttribute("tabindex")) el.tabIndex = -1;
    el.focus({ preventScroll: true });
    gotur(el);
  });
  // Başka sayfadan #bölüm ile gelindiğinde doğru yere otur
  let ilk = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
  if (ilk) {
    // 3B bölümünün içine yalnız sitenin kendi sayfalarından gidilir; eski bir #calisma adresiyle ya da yenileyerek gelen baştan başlar
    const yenilendi = performance.getEntriesByType?.("navigation")[0]?.type === "reload", icten = document.referrer.startsWith(location.origin + "/");
    history.replaceState(history.state, "", location.pathname + location.search);
    if (ilk.closest(".giris") && (yenilendi || !icten)) { ilk = null; history.scrollRestoration = "manual"; const bas = () => git(0, true); bas(); addEventListener("load", () => { requestAnimationFrame(bas); setTimeout(() => { history.scrollRestoration = "auto"; }, 500); }, { once: true }); }
  }
  if (ilk) { const otur = () => { olc(); git(hedefi(ilk), true); yenile(); }; otur(); addEventListener("load", () => requestAnimationFrame(otur), { once: true }); }
  addEventListener("popstate", (e) => { if (e.state?.yer >= 0) { olc(); git(e.state.yer, true); yenile(); return; } const ad = e.state?.bolum || location.hash.slice(1), el = ad && document.getElementById(ad); if (el) gotur(el); });

  /* Ekranın en üstündeki şerit her an altındaki zeminin rengini taşır. iPhone saat ve dinamik ada çevresini bu renkle boyar, yazılar orada seçilmez.
     Renk durakları style.css'teki .aydin, #sinyal ve .kapanis geçişleriyle aynı tutulur. */
  const GECE = [12, 11, 13], BEYAZ = [255, 255, 255];
  const onalti = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const SAFAK = [[0, "#0c0b0d"], [0.1, "#150f15"], [0.22, "#2b1a27"], [0.35, "#5a3549"], [0.48, "#9c6279"], [0.6, "#d892a1"], [0.71, "#f5b5be"], [0.82, "#fad3d8"], [0.92, "#fdecee"], [1, "#ffffff"]].map(([k, h]) => [k, onalti(h)]);
  const KAPANIS = [[0, "#ffffff"], [0.14, "#fffafb"], [0.34, "#fef3f4"], [0.5, "#fdeef0"], [0.64, "#fdecee"], [1, "#fdecee"]].map(([k, h]) => [k, onalti(h)]);
  const MAVI = [[0, "#ffffff"], [0.16, "#eaefff"], [0.84, "#eaefff"], [1, "#ffffff"]].map(([k, h]) => [k, onalti(h)]);
  const arada = (d, k) => { let i = 0; while (i < d.length - 2 && k >= d[i + 1][0]) i++; const f = clamp((k - d[i][0]) / (d[i + 1][0] - d[i][0]), 0, 1); return d[i][1].map((v, j) => Math.round(v + (d[i + 1][1][j] - v) * f)); };
  const serit = document.querySelector(".serit"), aydin = document.querySelector("main .aydin"), kapanis = document.querySelector(".kapanis"), mavi = document.querySelector(".aydin>#sinyal"), not = document.querySelector(".geri"), tema = document.querySelector('meta[name="theme-color"]'), ustMenu = document.querySelector(".ana .top.over");
  let Z = null, simdiki = "";
  const zeminOlc = () => { Z = { a: aydin ? ust(aydin) : 1e9, s: aydin ? parseFloat(getComputedStyle(aydin).scrollMarginTop) || 1 : 1, k: kapanis ? ust(kapanis) : 1e9, b: kapanis?.offsetHeight || 1, m: mavi ? ust(mavi) : 1e9, h: mavi?.offsetHeight || 1, n: not?.offsetHeight || 0 }; if (not) ustMenu?.style.setProperty("--not", Z.n + "px"); };
  const zemin = () => {
    if (!Z) zeminOlc();
    const y = scrollY + 4, r = y < Z.n ? [23, 21, 26] : y < Z.a ? GECE : y < Z.a + Z.s ? arada(SAFAK, (y - Z.a) / Z.s) : y >= Z.m && y < Z.m + Z.h ? arada(MAVI, (y - Z.m) / Z.h) : y < Z.k ? BEYAZ : arada(KAPANIS, (y - Z.k) / Z.b), c = `rgb(${r.join(", ")})`;
    if (c === simdiki) return;
    simdiki = c; if (serit) serit.style.backgroundColor = c; ustMenu?.style.setProperty("--ust", c); if (tema) tema.content = c;
  };
  new ResizeObserver(() => { Z = null; zemin(); }).observe(document.body);
  addEventListener("scroll", zemin, { passive: true }); addEventListener("resize", () => { Z = null; zemin(); }); zemin();

  /* Üst menü: aşağı inerken çekilir, yukarı dönünce gelir; bulunulan bölümü gösterir */
  const menu = document.querySelector(".ana .top.over");
  if (menu) {
    const bag = [...menu.querySelectorAll('nav a[href^="#"]')].map((e) => [e, document.querySelector(e.getAttribute("href"))]).filter((q) => q[1]);
    const isik = document.querySelector("main .aydin");
    let eskiKim = null, son = scrollY, sakli = false, sahneli = false, isikta = false, isikUst = 1e9;
    const yerler = () => { if (isik) isikUst = ust(isik) + 0.4 * vh; for (const q of bag) { q[1] = document.querySelector(q[0].getAttribute("href")) || q[1]; q[2] = Myola.durakY?.(q[1]) ?? ust(q[1].querySelector("h2") || q[1]); } bag.sort((p, q) => p[2] - q[2]); };
    // en üstte tek satırlık menü tam menüye sıçramadan açılır: bağlantılar eski yerinden kayar, logo ve dil belirir
    const ac = () => {
      if (!menu.classList.contains("kisa")) return;
      const nav = menu.querySelector("nav"), a = nav.firstElementChild, gorunur = +getComputedStyle(menu).opacity > 0.05, once = a.getBoundingClientRect().top;
      menu.classList.remove("kisa");
      const fark = once - a.getBoundingClientRect().top;
      if (still.matches || !gorunur || Math.abs(fark) < 1 || !nav.animate) return;
      const nasil = { duration: 550, easing: "cubic-bezier(.4,0,.15,1)" };
      nav.animate([{ transform: `translateY(${fark}px)` }, { transform: "none" }], nasil);
      for (const e of menu.querySelectorAll(".brand,.dil")) e.animate([{ opacity: 0 }, { opacity: 1 }], nasil);
    };
    const bak = () => {
      if (performance.now() - (Myola.sessiz ?? -1e9) < 120) son = scrollY;   // sahnenin kendi hizalaması yön sayılmaz
      const y = scrollY, d = y - son, ustte = y < 60;
      if (ustte) { sakli = false; son = y; }
      else if (sakli ? d > 0 : d < 0) son = y;   // aynı yönde sürüyor, dönüş noktası onunla gider
      else if (Math.abs(d) > (sakli ? 24 : 12)) { sakli = !sakli; son = y; }   // parmağın küçük titremesi menüyü açıp kapatmaz
      menu.classList.toggle("sakli", sakli && !menu.contains(document.activeElement?.matches(":focus-visible") ? document.activeElement : null));
      menu.classList.toggle("yuzen", !ustte);
      if (ustte) ac(); else if (!sakli) menu.classList.add("kisa");   // telefonda geri gelen menü tek satırdır
      if (!sahneli && Myola.durakY) { sahneli = true; yerler(); } // sahne sonradan hazır olur
      if (isikta !== y > isikUst) { isikta = !isikta; document.body.classList.toggle("aydinda", isikta); }   // beyaz bölümlerde menü koyu yazılır
      let kim = null; if (!ustte) for (const q of bag) if (q[2] <= y + vh * 0.45) kim = q[0];
      if (kim !== eskiKim) { eskiKim = kim; if (kim) { const n = kim.parentElement; n.scrollTo({ left: kim.offsetLeft - (n.clientWidth - kim.offsetWidth) / 2, behavior: still.matches ? "instant" : "smooth" }); } }
      for (const [e] of bag) { if (e === kim) e.setAttribute("aria-current", "true"); else e.removeAttribute("aria-current"); }
    };
    // 3B bölümünde sayfa kaymadan yazı değişir: menü yönü sahneden öğrenir
    Myola.menuYon = (yon) => { sakli = yon > 0; son = scrollY; menu.classList.toggle("sakli", sakli); if (!sakli && scrollY >= 60) menu.classList.add("kisa"); };
    addEventListener("scroll", bak, { passive: true }); menu.addEventListener("focusin", bak);
    const kur = () => { yerler(); bak(); }; new ResizeObserver(kur).observe(document.body); setTimeout(kur, 0);
  }
}
