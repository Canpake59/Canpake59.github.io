// PMKS+ loop: plays silently while on screen, with a pause button.
// Visitors who prefer reduced motion start with it paused.
(() => {
  const video = document.getElementById("pmks-video");
  const button = document.getElementById("pmks-toggle");
  let wanted = !matchMedia("(prefers-reduced-motion: reduce)").matches;
  let onScreen = false;

  function update() {
    button.textContent = wanted ? "Pause video" : "Play video";
    if (wanted && onScreen) video.play().catch(() => { wanted = false; update(); });
    else video.pause();
  }

  button.addEventListener("click", () => { wanted = !wanted; update(); });
  new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    update();
  }, { threshold: 0.25 }).observe(video);

  button.hidden = false;
  update();
})();
