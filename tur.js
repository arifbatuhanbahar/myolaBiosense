"use strict";
/* Ortez turu: ana sayfada ve ortez sayfasında aynı sahne. Bölüm #calisma, tuval #tour. */
{
  const { $, pad, clamp, still, Film, glide } = Myola;
  const tour = $("tour"), section = $("calisma"), tall = matchMedia("(max-aspect-ratio:9/10)");
  const PLANE = `vec2 at(vec2 p, vec4 q[3]){ vec3 r = mat3(q[0].xyz, q[1].xyz, q[2].xyz) * vec3(p, 1.); return r.xy / r.z; }`;
  const mul = Myola.carp, inv = Myola.ters;
  let film = null, rolling = 0, before = 0, solma = 1;
  const cam = { x: 0, v: 0 };
  const akis = Myola.sahne(section), progress = () => (akis.konum() / (akis.n - 1)) * (film.count - 1);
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
    if (still.matches) {   // kamera kaymaz: görüntü solar, yeni durakta geri gelir
      const c = film.canvas, uzak = Math.abs(to - cam.x) > 0.5;
      solma = clamp(solma + (uzak ? -dt : dt) / 0.22, 0, 1); c.style.opacity = solma;
      if (uzak && !solma) cam.x = to;
      if (uzak || solma < 1) { rolling = requestAnimationFrame(roll); show(0); return; }
      cam.v = 0;
    } else glide(cam, to, dt, 9);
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
  }, { rootMargin: "350% 0px" }).observe(section);
}
