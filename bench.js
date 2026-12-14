// The toys on the workbench: chord buttons, PC fan, 3D printer and controller.
(() => {
  const mat = document.querySelector(".mat");
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.getElementById("toys").hidden = false;

  // Light the whole mat in one colour for a moment.
  let lampTimer;
  function light(color) {
    clearTimeout(lampTimer);
    mat.classList.add("lit");
    mat.style.setProperty("--lamp", color);
    lampTimer = setTimeout(() => {
      mat.classList.remove("lit");
      mat.style.removeProperty("--lamp");
    }, 700);
  }
  const colorOf = (el) => getComputedStyle(el).getPropertyValue("--c").trim();

  // ---- Chords ----
  const SEMITONE = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 };
  const frequency = (note) => 440 * 2 ** ((SEMITONE[note[0]] + (note[1] - 4) * 12) / 12);
  const display = document.getElementById("notes");
  let audio, out;

  function play(notes) {
    if (!audio) {
      audio = new AudioContext();
      out = audio.createDynamicsCompressor();
      out.connect(audio.destination);
    }
    audio.resume();
    const now = audio.currentTime + 0.01;
    notes.forEach((note, i) => {
      // A fundamental plus a quieter octave, struck and left to fade, like an electric piano.
      for (const [ratio, level, decay] of [[1, 0.16, 1.6], [2, 0.05, 0.7]]) {
        const osc = audio.createOscillator();
        const gain = audio.createGain();
        const start = now + i * 0.018;
        osc.type = ratio === 1 ? "triangle" : "sine";
        osc.frequency.value = frequency(note) * ratio;
        gain.gain.setValueAtTime(0, start);
        gain.gain.linearRampToValueAtTime(level, start + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + decay);
        osc.connect(gain).connect(out);
        osc.start(start);
        osc.stop(start + decay);
      }
    });
  }

  for (const dome of document.querySelectorAll(".dome")) {
    const press = () => {
      play(dome.dataset.notes.split(" "));
      display.textContent = dome.dataset.notes;
      light(colorOf(dome));
      dome.classList.add("on");
      setTimeout(() => dome.classList.remove("on"), 180);
    };
    // A mouse plays on the way down so it feels instant. Touch and keyboard play on click.
    let played = false;
    dome.addEventListener("pointerdown", (event) => {
      played = event.pointerType === "mouse" && event.button === 0;
      if (played) press();
    });
    dome.addEventListener("click", () => {
      if (!played) press();
      played = false;
    });
  }

  // ---- Fan: each press adds speed, friction takes it away ----
  const blades = document.getElementById("blades");
  let turn = 0, speed = 0, fanFrame = 0, fanTime = 0;
  function spin(now) {
    const dt = Math.min((now - fanTime) / 1000, 0.05);
    fanTime = now;
    turn = (turn + speed * dt) % 360;
    speed *= Math.exp(-0.55 * dt);
    blades.setAttribute("transform", `rotate(${turn.toFixed(2)} 100 100)`);
    fanFrame = speed > 4 ? requestAnimationFrame(spin) : 0;
  }
  document.getElementById("fan").addEventListener("click", () => {
    speed = Math.min(speed + (calm ? 90 : 700), calm ? 90 : 2100);
    if (!fanFrame) {
      fanTime = performance.now();
      fanFrame = requestAnimationFrame(spin);
    }
  });

  // ---- 3D printer: reveals the squid one layer at a time ----
  const layers = document.getElementById("layers");
  const gantry = document.getElementById("gantry");
  const nozzle = document.getElementById("nozzle");
  const BED = 151, TOP = 46, LAYER = 3;
  let printFrame = 0;
  function showPrint(height, side) {
    const y = BED - height;
    layers.setAttribute("y", y);
    layers.setAttribute("height", height);
    gantry.setAttribute("transform", `translate(0 ${y - 46})`);
    nozzle.setAttribute("transform", `translate(${side} 0)`);
  }
  document.getElementById("printer").addEventListener("click", () => {
    cancelAnimationFrame(printFrame);
    const total = Math.ceil((BED - TOP) / LAYER);
    const began = performance.now();
    const step = (now) => {
      const pass = (now - began) / (calm ? 1 : 150); // milliseconds per layer
      if (pass >= total) return showPrint(BED - TOP + 2, 0);
      const across = pass % 1;
      const sweep = Math.floor(pass) % 2 ? 1 - across : across;
      showPrint(Math.ceil(pass) * LAYER, -36 + 72 * sweep);
      printFrame = requestAnimationFrame(step);
    };
    printFrame = requestAnimationFrame(step);
  });
  showPrint(BED - TOP + 2, 0);

  // ---- Controller: drag the sticks, use the arrow keys, or plug in a real one ----
  const pad = document.getElementById("pad");
  const sticks = [...pad.querySelectorAll(".stick")];
  const face = [...pad.querySelectorAll(".face [data-button]")];
  const arrowPad = [...pad.querySelectorAll(".dpad [data-button]")];
  const REACH = 12;
  function tilt(stick, x, y) {
    const length = Math.max(1, Math.hypot(x, y));
    stick.style.transform = `translate(${(x / length) * REACH}px, ${(y / length) * REACH}px)`;
  }
  for (const stick of sticks) {
    let from;
    // Phones ignore touch-action on shapes inside an SVG, so stop the page scrolling here.
    stick.addEventListener("touchstart", (event) => event.preventDefault(), { passive: false });
    stick.addEventListener("pointerdown", (event) => {
      from = { x: event.clientX, y: event.clientY };
      stick.setPointerCapture(event.pointerId);
      stick.classList.add("held");
    });
    stick.addEventListener("pointermove", (event) => {
      if (from) tilt(stick, (event.clientX - from.x) / 22, (event.clientY - from.y) / 22);
    });
    stick.addEventListener("lostpointercapture", () => {
      from = null;
      stick.classList.remove("held");
      tilt(stick, 0, 0);
    });
  }
  for (const button of face) button.addEventListener("pointerdown", () => light(colorOf(button)));

  const held = new Set();
  const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  function tiltFromKeys() {
    let x = 0, y = 0;
    for (const key of held) { x += arrows[key][0]; y += arrows[key][1]; }
    tilt(sticks[0], x, y);
  }
  pad.addEventListener("keydown", (event) => {
    if (!arrows[event.key]) return;
    event.preventDefault();
    held.add(event.key);
    tiltFromKeys();
  });
  pad.addEventListener("keyup", (event) => { if (held.delete(event.key)) tiltFromKeys(); });
  pad.addEventListener("blur", () => { held.clear(); tiltFromKeys(); });

  // Some keyboards and other devices also register as gamepads, so being listed isn't enough.
  // Follow whichever device was last actually moved or pressed.
  const caption = document.getElementById("pad-caption");
  const captionBefore = caption.innerHTML;
  const DEAD = 0.15;
  const resting = new Map(); // device index -> axis values when first seen
  let polling = false;
  let active = null; // device index
  let wasDown = [];

  const inUse = (device) =>
    device.buttons.some((button) => button.pressed) ||
    device.axes.some((value, i) => Math.abs(value - (resting.get(device.index)[i] ?? 0)) > 0.35);

  function follow(device) {
    active = device.index;
    wasDown = [];
    const name = document.createElement("strong");
    name.textContent = `${device.id.replace(/\s*\(.*$/, "") || "Your controller"} is connected.`;
    caption.replaceChildren(name, " Move the sticks and press the face buttons.");
  }
  function letGo() {
    active = null;
    caption.innerHTML = captionBefore;
    sticks.forEach((stick) => tilt(stick, 0, 0));
    for (const lit of pad.querySelectorAll(".on")) lit.classList.remove("on");
  }

  function poll() {
    const devices = [...navigator.getGamepads()].filter((device) => device?.connected);
    for (const device of devices) {
      if (!resting.has(device.index)) resting.set(device.index, [...device.axes]);
    }
    let current = devices.find((device) => device.index === active);
    if (active !== null && !current) letGo();
    if (!current || !inUse(current)) {
      const other = devices.find((device) => device !== current && inUse(device));
      if (other) follow(current = other);
    }
    if (current) show(current);
    polling = devices.length > 0;
    if (polling) requestAnimationFrame(poll);
  }

  function show(device) {
    const axis = (i) => (Math.abs(device.axes[i] ?? 0) < DEAD ? 0 : device.axes[i]);
    sticks.forEach((stick, i) => {
      if (!stick.classList.contains("held")) tilt(stick, axis(i * 2), axis(i * 2 + 1));
    });
    for (const button of face) {
      const i = Number(button.dataset.button);
      const down = Boolean(device.buttons[i]?.pressed);
      button.classList.toggle("on", down);
      if (down && !wasDown[i]) light(colorOf(button));
      wasDown[i] = down;
    }
    for (const arrow of arrowPad) {
      arrow.classList.toggle("on", Boolean(device.buttons[arrow.dataset.button]?.pressed));
    }
  }

  function startPolling() {
    if (!polling) { polling = true; poll(); }
  }
  addEventListener("gamepadconnected", startPolling);
  addEventListener("gamepaddisconnected", (event) => resting.delete(event.gamepad?.index));
  if ([...navigator.getGamepads()].some(Boolean)) startPolling();
})();
