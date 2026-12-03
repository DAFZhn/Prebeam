
const hero = document.querySelector(".hero");
if (hero) {
  const preference = matchMedia("(prefers-reduced-motion: reduce)");
  let frame = 0;
  function update() {
    frame = 0;
    hero.style.setProperty("--progress", preference.matches ? "0" : String(Math.min(1, Math.max(0, scrollY / 380))));
  }
  function onScroll() { if (!frame && !preference.matches) frame = requestAnimationFrame(update); }
  addEventListener("scroll", onScroll, { passive: true });
  preference.addEventListener("change", update);
  update();
}
