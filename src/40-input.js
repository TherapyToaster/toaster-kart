/* Keyboard + on-screen touch controls */
(function (G) {
  const keys = Object.create(null);
  const map = {
    ArrowUp: "accel", KeyW: "accel",
    ArrowDown: "brake", KeyS: "brake",
    ArrowLeft: "left", KeyA: "left",
    ArrowRight: "right", KeyD: "right",
    Space: "drift", ShiftLeft: "drift", ShiftRight: "drift",
    KeyX: "item", KeyE: "item",
    Enter: "start",
    KeyC: "crt",
    KeyQ: "quality",
  };

  const touch = { accel: false, brake: false, left: false, right: false, drift: false, item: false, start: false, crt: false, quality: false };
  let itemEdge = false, startEdge = false, crtEdge = false, qualityEdge = false;
  const prev = { item: false, start: false, crt: false, quality: false };
  const queued = { item: false, start: false, crt: false, quality: false };

  G.input = {
    keys, touch,
    down(name) { return !!(keys[name] || touch[name]); },
    pressed(name) {
      if (name === "item") return itemEdge;
      if (name === "start") return startEdge;
      if (name === "crt") return crtEdge;
      if (name === "quality") return qualityEdge;
      return false;
    },
    endFrame() {
      const i = this.down("item"), s = this.down("start"), c = this.down("crt");
      itemEdge = i && !prev.item;
      startEdge = s && !prev.start;
      crtEdge = c && !prev.crt;
      prev.item = i; prev.start = s; prev.crt = c;
    },
    /* called at start of frame BEFORE endFrame? We compute edges at beginning. */
    beginFrame() {
      const i = this.down("item"), s = this.down("start"), c = this.down("crt");
      const q = this.down("quality");
      itemEdge = queued.item || (i && !prev.item);
      startEdge = queued.start || (s && !prev.start);
      crtEdge = queued.crt || (c && !prev.crt);
      qualityEdge = queued.quality || (q && !prev.quality);
      queued.item = queued.start = queued.crt = queued.quality = false;
      prev.item = i; prev.start = s; prev.crt = c; prev.quality = q;
    },
  };

  window.addEventListener("keydown", (e) => {
    const n = map[e.code];
    if (!n) return;
    if (!e.repeat && (n === "item" || n === "start" || n === "crt" || n === "quality")) queued[n] = true;
    keys[n] = true;
    if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
  }, { passive: false });
  window.addEventListener("keyup", (e) => {
    const n = map[e.code];
    if (n) keys[n] = false;
  });
  window.addEventListener("blur", () => { for (const k of Object.keys(keys)) keys[k] = false; });

  /* Hit-test canvas buttons. Layout computed in render, stored on G.touchButtons */
  G.touchButtons = [];
  G.showTouch = false;

  function bindPointer() {
    const c = document.getElementById("hud") || document.getElementById("c");
    if (!c) return;
    const setFrom = (ev, down) => {
      const hits = evTouches(ev, c);
      if (hits.length) G.showTouch = true;
      /* clear momentary? hold-based: rebuild touch state from current pointers */
    };
    const pointers = new Map();
    const update = () => {
      const st = { accel: false, brake: false, left: false, right: false, drift: false, item: false, start: false, crt: false };
      pointers.forEach((p) => {
        const b = hitBtn(p.x, p.y);
        if (b) st[b] = true;
      });
      Object.assign(touch, st);
    };
    const evToLocal = (e) => {
      const target = document.getElementById("hud") || c;
      const r = target.getBoundingClientRect();
      const HW = (window.TK && window.TK.HW) || 1280;
      const HH = (window.TK && window.TK.HH) || 720;
      return {
        x: (e.clientX - r.left) / r.width * HW,
        y: (e.clientY - r.top) / r.height * HH,
      };
    };
    c.addEventListener("pointerdown", (e) => {
      G.showTouch = true;
      c.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, evToLocal(e));
      update();
      e.preventDefault();
    }, { passive: false });
    c.addEventListener("pointermove", (e) => {
      if (!pointers.has(e.pointerId)) return;
      pointers.set(e.pointerId, evToLocal(e));
      update();
      e.preventDefault();
    }, { passive: false });
    const up = (e) => { pointers.delete(e.pointerId); update(); };
    c.addEventListener("pointerup", up);
    c.addEventListener("pointercancel", up);
    window.addEventListener("touchstart", () => { G.showTouch = true; }, { passive: true });
  }
  function hitBtn(x, y) {
    const btns = G.touchButtons;
    for (let i = 0; i < btns.length; i++) {
      const b = btns[i];
      if (x >= b.x && y >= b.y && x <= b.x + b.w && y <= b.y + b.h) return b.id;
    }
    return null;
  }
  G.bindInput = bindPointer;
})(window.TK = window.TK || {});
