// Four-bar linkage in the hero. One input (the crank angle) sets every other position.
(() => {
  const figure = document.getElementById("linkage");
  const svg = figure.querySelector("svg");

  // Fixed pivots and link lengths, in SVG units.
  const A = { x: 150, y: 330 };
  const D = { x: 350, y: 330 };
  const CRANK = 70, COUPLER = 190, ROCKER = 150;
  const TRACER = { along: 80, up: 120 }; // tracer point, relative to the coupler
  const START = 50; // degrees

  // Position of every moving joint for a crank angle in degrees.
  function solve(deg) {
    const t = (deg * Math.PI) / 180;
    const B = { x: A.x + CRANK * Math.cos(t), y: A.y - CRANK * Math.sin(t) };
    // C is where the coupler's circle around B meets the rocker's circle around D.
    const dx = D.x - B.x, dy = D.y - B.y, dist = Math.hypot(dx, dy);
    const a = (COUPLER ** 2 - ROCKER ** 2 + dist ** 2) / (2 * dist);
    const h = Math.sqrt(COUPLER ** 2 - a ** 2);
    const C = { x: B.x + (a * dx + h * dy) / dist, y: B.y + (a * dy - h * dx) / dist };
    const ux = (C.x - B.x) / COUPLER, uy = (C.y - B.y) / COUPLER;
    const P = { x: B.x + TRACER.along * ux + TRACER.up * uy, y: B.y + TRACER.along * uy - TRACER.up * ux };
    return { B, C, P };
  }

  function add(tag, attrs, parent = svg) {
    const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
    return parent.appendChild(el);
  }
  const line = (el, p, q) => {
    el.setAttribute("x1", p.x); el.setAttribute("y1", p.y);
    el.setAttribute("x2", q.x); el.setAttribute("y2", q.y);
  };
  const place = (el, p) => el.setAttribute("transform", `translate(${p.x} ${p.y})`);
  const pair = (p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`;

  svg.setAttribute("viewBox", "55 100 350 320");

  const path = Array.from({ length: 181 }, (_, i) => pair(solve(START + i * 2).P));
  const curve = add("polyline", { class: "curve", points: path.join(" ") });

  for (const pivot of [A, D]) {
    add("path", { class: "ground", fill: "none", d: `M${pivot.x} ${pivot.y}l-16 28h32z` });
    add("line", { class: "ground", x1: pivot.x - 28, y1: pivot.y + 28, x2: pivot.x + 28, y2: pivot.y + 28 });
  }
  const coupler = add("polygon", { class: "coupler" });
  const crank = add("line", { class: "bar" });
  const rocker = add("line", { class: "bar" });
  place(add("circle", { class: "joint", r: 8 }), A);
  place(add("circle", { class: "joint", r: 8 }), D);
  const jointC = add("circle", { class: "joint", r: 8 });
  const tracer = add("circle", { class: "tracer", r: 6 });
  const handle = add("g", {
    class: "handle", tabindex: 0, role: "slider",
    "aria-label": "Crank angle", "aria-valuemin": 0, "aria-valuemax": 359,
  });
  add("circle", { class: "hit", r: 32 }, handle);
  add("circle", { class: "knob", r: 13 }, handle);

  let angle = START;
  function draw(deg) {
    angle = ((deg % 360) + 360) % 360;
    const { B, C, P } = solve(angle);
    line(crank, A, B);
    line(rocker, D, C);
    coupler.setAttribute("points", [B, C, P].map(pair).join(" "));
    place(jointC, C);
    place(tracer, P);
    place(handle, B);
    const shown = Math.round(angle) % 360;
    handle.setAttribute("aria-valuenow", shown);
    handle.setAttribute("aria-valuetext", `${shown} degrees`);
  }

  // On load, turn the crank once and trace the curve, then stop.
  let frame = 0;
  function finishIntro() {
    cancelAnimationFrame(frame);
    curve.setAttribute("points", path.join(" "));
  }
  function intro(duration = 4500) {
    let began;
    const step = (now) => {
      began ??= now;
      const t = Math.min((now - began) / duration, 1);
      const eased = t * t * (3 - 2 * t);
      const turned = 360 * eased;
      draw(START + turned);
      if (t === 1) return finishIntro();
      // End the line exactly at the tracer dot so the two never drift apart.
      const passed = path.slice(0, Math.floor(turned / 2) + 1);
      curve.setAttribute("points", [...passed, pair(solve(START + turned).P)].join(" "));
      frame = requestAnimationFrame(step);
    };
    curve.setAttribute("points", "");
    frame = requestAnimationFrame(step);
  }

  // Phones ignore touch-action on shapes inside an SVG, so stop the page scrolling here.
  handle.addEventListener("touchstart", (event) => event.preventDefault(), { passive: false });
  handle.addEventListener("pointerdown", (event) => {
    finishIntro();
    handle.setPointerCapture(event.pointerId);
  });
  handle.addEventListener("pointermove", (event) => {
    if (!handle.hasPointerCapture(event.pointerId)) return;
    const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(svg.getScreenCTM().inverse());
    draw((Math.atan2(A.y - p.y, p.x - A.x) * 180) / Math.PI);
  });
  handle.addEventListener("keydown", (event) => {
    const change = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5, PageUp: 30, PageDown: -30 }[event.key];
    if (change === undefined && event.key !== "Home" && event.key !== "End") return;
    event.preventDefault();
    finishIntro();
    draw(event.key === "Home" ? 0 : event.key === "End" ? 359 : angle + change);
  });

  draw(START);
  figure.hidden = false;
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) intro();
})();
